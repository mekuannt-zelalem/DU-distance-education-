from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.core.utils import resolve_course

from .models import Assignment, AssignmentSubmission


class AssignmentSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    courseId = serializers.IntegerField(source="course_id", read_only=True)
    course = serializers.CharField(source="course.title", read_only=True)
    courseCode = serializers.CharField(source="course.code", read_only=True)
    due = serializers.SerializerMethodField()
    dueDate = serializers.DateTimeField(source="due_date", read_only=True)
    maxScore = serializers.IntegerField(source="max_score", read_only=True)
    submissions = serializers.SerializerMethodField()
    total = serializers.SerializerMethodField()
    status = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Assignment
        fields = [
            "id",
            "courseId",
            "course",
            "courseCode",
            "title",
            "description",
            "due",
            "dueDate",
            "maxScore",
            "submissions",
            "total",
            "status",
        ]

    def get_id(self, obj: Assignment) -> str:
        return str(obj.pk)

    def get_due(self, obj: Assignment) -> str:
        return timezone.localtime(obj.due_date).strftime("%b %d, %Y")

    def get_submissions(self, obj: Assignment) -> int:
        return getattr(obj, "submissions_count", obj.submissions.count())

    def get_total(self, obj: Assignment) -> int:
        return obj.total_students or obj.course.enrollments.filter(status="APPROVED").count()


class AssignmentWriteSerializer(serializers.Serializer):
    course = serializers.CharField(required=False)
    courseId = serializers.IntegerField(required=False)
    courseCode = serializers.CharField(required=False)
    title = serializers.CharField(max_length=180, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    dueDate = serializers.DateTimeField(required=False)
    due_date = serializers.DateTimeField(required=False)
    maxScore = serializers.IntegerField(required=False, min_value=1, max_value=1000)
    total = serializers.IntegerField(required=False, min_value=0)
    status = serializers.CharField(required=False)

    STATUS_MAP = {
        "OPEN": Assignment.Status.OPEN,
        "GRADING": Assignment.Status.GRADING,
        "SUBMITTED": Assignment.Status.SUBMITTED,
        "CLOSED": Assignment.Status.CLOSED,
    }

    def validate(self, attrs):
        is_create = self.instance is None
        if is_create and not attrs.get("title"):
            raise serializers.ValidationError({"title": "Assignment title is required."})
        if any(k in attrs for k in ("course", "courseId", "courseCode")) or is_create:
            course = resolve_course(
                course_id=attrs.get("courseId"),
                course=attrs.get("course"),
                course_code=attrs.get("courseCode"),
            )
            if not course:
                raise serializers.ValidationError({"course": "Valid course ID, code, or title is required."})
            attrs["_course"] = course
        if "status" in attrs:
            key = attrs["status"].strip().upper()
            if key not in self.STATUS_MAP:
                raise serializers.ValidationError({"status": f"Invalid status '{attrs['status']}'."})
            attrs["_status"] = self.STATUS_MAP[key]
        due = attrs.get("dueDate") or attrs.get("due_date")
        if due:
            attrs["_due"] = due
        elif is_create:
            attrs["_due"] = timezone.now() + timedelta(days=7)
        return attrs

    def create(self, validated_data):
        return Assignment.objects.create(
            course=validated_data["_course"],
            title=validated_data["title"].strip(),
            description=validated_data.get("description", ""),
            due_date=validated_data["_due"],
            max_score=validated_data.get("maxScore", 100),
            total_students=validated_data.get("total", 0),
            status=validated_data.get("_status", Assignment.Status.OPEN),
            created_by=self.context.get("user"),
        )

    def update(self, instance: Assignment, validated_data):
        if "_course" in validated_data:
            instance.course = validated_data["_course"]
        if "title" in validated_data:
            instance.title = validated_data["title"].strip()
        if "description" in validated_data:
            instance.description = validated_data["description"]
        if "_due" in validated_data:
            instance.due_date = validated_data["_due"]
        if "maxScore" in validated_data:
            instance.max_score = validated_data["maxScore"]
        if "total" in validated_data:
            instance.total_students = validated_data["total"]
        if "_status" in validated_data:
            instance.status = validated_data["_status"]
        instance.save()
        return instance


class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="student.full_name", read_only=True)
    student_code = serializers.CharField(source="student.student_id", read_only=True)
    attachmentUrl = serializers.SerializerMethodField()

    class Meta:
        model = AssignmentSubmission
        fields = [
            "id",
            "assignment",
            "student",
            "student_name",
            "student_code",
            "submission_text",
            "attachment",
            "attachmentUrl",
            "score",
            "feedback",
            "status",
            "submitted_at",
            "graded_at",
        ]
        read_only_fields = ["submitted_at", "graded_at"]
        # The (assignment, student) UniqueConstraint would otherwise make DRF
        # force `student` to be a required input. Students are inferred by the
        # view, so drop the auto validator and check uniqueness there instead.
        validators: list = []
        extra_kwargs = {
            # Students submit for themselves; the view infers the student from
            # the authenticated user when it is omitted by the client.
            "student": {"required": False},
            "attachment": {"required": False, "allow_null": True},
        }

    def get_attachmentUrl(self, obj: AssignmentSubmission) -> str:
        if not obj.attachment:
            return ""
        url = obj.attachment.url
        request = self.context.get("request")
        if request and url.startswith("/"):
            return request.build_absolute_uri(url)
        return url
