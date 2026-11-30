import re
from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.core.utils import resolve_course

from .models import Exam, ExamAttempt


class ExamSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    courseId = serializers.IntegerField(source="course_id", read_only=True)
    course = serializers.CharField(source="course.title", read_only=True)
    courseCode = serializers.CharField(source="course.code", read_only=True)
    type = serializers.CharField(source="get_exam_type_display", read_only=True)
    date = serializers.SerializerMethodField()
    scheduledAt = serializers.DateTimeField(source="scheduled_at", read_only=True)
    duration = serializers.SerializerMethodField()
    durationMinutes = serializers.IntegerField(source="duration_minutes", read_only=True)
    totalMarks = serializers.IntegerField(source="total_marks", read_only=True)
    status = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Exam
        fields = [
            "id",
            "courseId",
            "course",
            "courseCode",
            "title",
            "type",
            "date",
            "scheduledAt",
            "duration",
            "durationMinutes",
            "totalMarks",
            "instructions",
            "status",
        ]

    def get_id(self, obj: Exam) -> str:
        return str(obj.pk)

    def get_date(self, obj: Exam) -> str:
        return timezone.localtime(obj.scheduled_at).strftime("%b %d, %Y")

    def get_duration(self, obj: Exam) -> str:
        return f"{obj.duration_minutes} min"


class ExamWriteSerializer(serializers.Serializer):
    course = serializers.CharField(required=False)
    courseId = serializers.IntegerField(required=False)
    courseCode = serializers.CharField(required=False)
    title = serializers.CharField(max_length=180, required=False)
    type = serializers.CharField(required=False)
    examType = serializers.CharField(required=False)
    scheduledAt = serializers.DateTimeField(required=False)
    durationMinutes = serializers.IntegerField(required=False, min_value=5, max_value=360)
    duration = serializers.CharField(required=False)
    totalMarks = serializers.IntegerField(required=False, min_value=1, max_value=1000)
    instructions = serializers.CharField(required=False, allow_blank=True)
    status = serializers.CharField(required=False)

    TYPE_MAP = {
        "MIDTERM": Exam.ExamType.MIDTERM,
        "FINAL": Exam.ExamType.FINAL,
        "QUIZ": Exam.ExamType.QUIZ,
    }
    STATUS_MAP = {
        "DRAFT": Exam.Status.DRAFT,
        "SCHEDULED": Exam.Status.SCHEDULED,
        "PENDING RESULTS": Exam.Status.PENDING_RESULTS,
        "PENDING_RESULTS": Exam.Status.PENDING_RESULTS,
        "PUBLISHED": Exam.Status.PUBLISHED,
    }

    def validate(self, attrs):
        is_create = self.instance is None
        if is_create and not attrs.get("title"):
            raise serializers.ValidationError({"title": "Exam title is required."})
        if any(k in attrs for k in ("course", "courseId", "courseCode")) or is_create:
            course = resolve_course(
                course_id=attrs.get("courseId"),
                course=attrs.get("course"),
                course_code=attrs.get("courseCode"),
            )
            if not course:
                raise serializers.ValidationError({"course": "Valid course ID, code, or title is required."})
            attrs["_course"] = course

        raw_type = attrs.get("examType") or attrs.get("type")
        if raw_type:
            t_key = raw_type.strip().upper()
            if t_key not in self.TYPE_MAP:
                raise serializers.ValidationError({"type": f"Invalid exam type '{raw_type}'."})
            attrs["_type"] = self.TYPE_MAP[t_key]

        if "status" in attrs:
            s_key = attrs["status"].strip().upper()
            if s_key not in self.STATUS_MAP:
                raise serializers.ValidationError({"status": f"Invalid status '{attrs['status']}'."})
            attrs["_status"] = self.STATUS_MAP[s_key]

        if "durationMinutes" in attrs:
            attrs["_duration"] = attrs["durationMinutes"]
        elif "duration" in attrs:
            match = re.search(r"\d+", attrs["duration"])
            if match:
                attrs["_duration"] = max(5, min(360, int(match.group(0))))

        if "scheduledAt" in attrs:
            attrs["_scheduled_at"] = attrs["scheduledAt"]
        elif is_create:
            attrs["_scheduled_at"] = timezone.now() + timedelta(days=7)

        return attrs

    def create(self, validated_data):
        return Exam.objects.create(
            course=validated_data["_course"],
            title=validated_data["title"].strip(),
            exam_type=validated_data.get("_type", Exam.ExamType.MIDTERM),
            scheduled_at=validated_data["_scheduled_at"],
            duration_minutes=validated_data.get("_duration", 90),
            total_marks=validated_data.get("totalMarks", 100),
            instructions=validated_data.get("instructions", ""),
            status=validated_data.get("_status", Exam.Status.SCHEDULED),
            created_by=self.context.get("user"),
        )

    def update(self, instance: Exam, validated_data):
        if "_course" in validated_data:
            instance.course = validated_data["_course"]
        if "title" in validated_data:
            instance.title = validated_data["title"].strip()
        if "_type" in validated_data:
            instance.exam_type = validated_data["_type"]
        if "_scheduled_at" in validated_data:
            instance.scheduled_at = validated_data["_scheduled_at"]
        if "_duration" in validated_data:
            instance.duration_minutes = validated_data["_duration"]
        if "totalMarks" in validated_data:
            instance.total_marks = validated_data["totalMarks"]
        if "instructions" in validated_data:
            instance.instructions = validated_data["instructions"]
        if "_status" in validated_data:
            instance.status = validated_data["_status"]
        instance.save()
        return instance


class ExamAttemptSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)

    class Meta:
        model = ExamAttempt
        fields = [
            "id",
            "exam",
            "student",
            "student_name",
            "answers",
            "score",
            "status",
            "started_at",
            "submitted_at",
        ]
        read_only_fields = ["started_at"]
