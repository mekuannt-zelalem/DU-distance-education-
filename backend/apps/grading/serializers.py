from rest_framework import serializers

from apps.core.utils import resolve_course, resolve_student

from .models import GradeRecord, compute_letter_grade


class GradeRecordSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    studentId = serializers.CharField(source="student.student_id", read_only=True)
    student = serializers.CharField(source="student.full_name", read_only=True)
    courseId = serializers.IntegerField(source="course_id", read_only=True)
    course = serializers.CharField(source="course.title", read_only=True)
    courseCode = serializers.CharField(source="course.code", read_only=True)
    score = serializers.FloatField(read_only=True)
    outOf = serializers.FloatField(source="out_of", read_only=True)
    grade = serializers.CharField(source="letter_grade", read_only=True)
    status = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = GradeRecord
        fields = [
            "id",
            "student",
            "studentId",
            "courseId",
            "course",
            "courseCode",
            "offering",
            "assessment",
            "score",
            "outOf",
            "grade",
            "status",
            "remarks",
            "approved_at",
            "updated_at",
        ]

    def get_id(self, obj: GradeRecord) -> str:
        return str(obj.pk)


class GradeRecordWriteSerializer(serializers.Serializer):
    student = serializers.CharField(required=False)
    studentId = serializers.CharField(required=False)
    studentCode = serializers.CharField(required=False)
    course = serializers.CharField(required=False)
    courseId = serializers.IntegerField(required=False)
    courseCode = serializers.CharField(required=False)
    assessment = serializers.CharField(max_length=120, required=False)
    score = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=0, required=False)
    outOf = serializers.DecimalField(max_digits=6, decimal_places=2, min_value=1, required=False)
    grade = serializers.CharField(max_length=5, required=False, allow_blank=True)
    status = serializers.CharField(required=False)
    remarks = serializers.CharField(max_length=255, required=False, allow_blank=True)

    STATUS_MAP = {
        "PENDING": GradeRecord.Status.PENDING,
        "APPROVED": GradeRecord.Status.APPROVED,
        "PUBLISHED": GradeRecord.Status.PUBLISHED,
    }

    def validate(self, attrs):
        is_create = self.instance is None
        if any(k in attrs for k in ("student", "studentId", "studentCode")) or is_create:
            student = resolve_student(
                student_id=attrs.get("studentId"),
                student=attrs.get("student"),
                student_code=attrs.get("studentCode"),
            )
            if not student:
                raise serializers.ValidationError({"student": "Valid student ID, code, or name is required."})
            attrs["_student"] = student

        if any(k in attrs for k in ("course", "courseId", "courseCode")) or is_create:
            course = resolve_course(
                course_id=attrs.get("courseId"),
                course=attrs.get("course"),
                course_code=attrs.get("courseCode"),
            )
            if not course:
                raise serializers.ValidationError({"course": "Valid course ID, code, or title is required."})
            attrs["_course"] = course

        if is_create and not attrs.get("assessment"):
            raise serializers.ValidationError({"assessment": "Assessment name is required."})
        if is_create and attrs.get("score") is None:
            raise serializers.ValidationError({"score": "Score is required."})

        score = attrs.get("score", self.instance.score if self.instance else None)
        out_of = attrs.get("outOf", self.instance.out_of if self.instance else 100)
        if score is not None and out_of is not None and score > out_of:
            raise serializers.ValidationError({"score": "Score cannot exceed outOf."})

        if "status" in attrs:
            key = attrs["status"].strip().upper()
            if key not in self.STATUS_MAP:
                raise serializers.ValidationError({"status": f"Invalid status '{attrs['status']}'."})
            attrs["_status"] = self.STATUS_MAP[key]

        return attrs

    def create(self, validated_data):
        score = validated_data["score"]
        out_of = validated_data.get("outOf", 100)
        grade = validated_data.get("grade") or compute_letter_grade(float(score), float(out_of))
        return GradeRecord.objects.create(
            student=validated_data["_student"],
            course=validated_data["_course"],
            assessment=validated_data["assessment"].strip(),
            score=score,
            out_of=out_of,
            letter_grade=grade,
            status=validated_data.get("_status", GradeRecord.Status.PENDING),
            remarks=validated_data.get("remarks", ""),
            submitted_by=self.context.get("user"),
        )

    def update(self, instance: GradeRecord, validated_data):
        if "_student" in validated_data:
            instance.student = validated_data["_student"]
        if "_course" in validated_data:
            instance.course = validated_data["_course"]
        if "assessment" in validated_data:
            instance.assessment = validated_data["assessment"].strip()
        if "score" in validated_data:
            instance.score = validated_data["score"]
        if "outOf" in validated_data:
            instance.out_of = validated_data["outOf"]
        if "grade" in validated_data and validated_data["grade"]:
            instance.letter_grade = validated_data["grade"]
        elif "score" in validated_data or "outOf" in validated_data:
            instance.letter_grade = compute_letter_grade(float(instance.score), float(instance.out_of))
        if "_status" in validated_data:
            instance.status = validated_data["_status"]
        if "remarks" in validated_data:
            instance.remarks = validated_data["remarks"]
        instance.save()
        return instance
