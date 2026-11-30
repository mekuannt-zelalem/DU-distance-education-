import datetime

from django.utils import timezone
from rest_framework import serializers

from apps.core.utils import resolve_course, resolve_student
from apps.enrollments.models import Enrollment

from .models import AttendanceMark, AttendanceRecord, AttendanceSession


class AttendanceRecordSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    studentId = serializers.CharField(source="student.student_id", read_only=True)
    student = serializers.CharField(source="student.full_name", read_only=True)
    courseId = serializers.IntegerField(source="course_id", read_only=True)
    course = serializers.CharField(source="course.title", read_only=True)
    courseCode = serializers.CharField(source="course.code", read_only=True)
    attended = serializers.IntegerField(source="attended_sessions", read_only=True)
    sessions = serializers.IntegerField(source="total_sessions", read_only=True)
    rate = serializers.SerializerMethodField()
    status = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = AttendanceRecord
        fields = [
            "id",
            "student",
            "studentId",
            "courseId",
            "course",
            "courseCode",
            "live_class",
            "attended",
            "sessions",
            "rate",
            "status",
            "notes",
            "updated_at",
        ]

    def get_id(self, obj: AttendanceRecord) -> str:
        return str(obj.pk)

    def get_rate(self, obj: AttendanceRecord) -> int:
        if obj.total_sessions <= 0:
            return 0
        return round((obj.attended_sessions / obj.total_sessions) * 100)


class AttendanceRecordWriteSerializer(serializers.Serializer):
    student = serializers.CharField(required=False)
    studentId = serializers.CharField(required=False)
    studentCode = serializers.CharField(required=False)
    course = serializers.CharField(required=False)
    courseId = serializers.IntegerField(required=False)
    courseCode = serializers.CharField(required=False)
    attended = serializers.IntegerField(min_value=0, required=False)
    sessions = serializers.IntegerField(min_value=0, required=False)
    status = serializers.CharField(required=False)
    notes = serializers.CharField(max_length=255, required=False, allow_blank=True)

    STATUS_MAP = {
        "GOOD": AttendanceRecord.Status.GOOD,
        "AT RISK": AttendanceRecord.Status.AT_RISK,
        "AT_RISK": AttendanceRecord.Status.AT_RISK,
        "LOW": AttendanceRecord.Status.LOW,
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
                raise serializers.ValidationError({"student": "Valid student is required."})
            attrs["_student"] = student

        if any(k in attrs for k in ("course", "courseId", "courseCode")) or is_create:
            course = resolve_course(
                course_id=attrs.get("courseId"),
                course=attrs.get("course"),
                course_code=attrs.get("courseCode"),
            )
            if not course:
                raise serializers.ValidationError({"course": "Valid course is required."})
            attrs["_course"] = course

        if "status" in attrs:
            key = attrs["status"].strip().upper()
            if key not in self.STATUS_MAP:
                raise serializers.ValidationError({"status": f"Invalid status '{attrs['status']}'."})
            attrs["_status"] = self.STATUS_MAP[key]

        return attrs

    def create(self, validated_data):
        attended = validated_data.get("attended", 0)
        sessions = validated_data.get("sessions", 0)
        status_val = validated_data.get("_status") or AttendanceRecord.derive_status(attended, sessions)
        return AttendanceRecord.objects.create(
            student=validated_data["_student"],
            course=validated_data["_course"],
            attended_sessions=attended,
            total_sessions=sessions,
            status=status_val,
            notes=validated_data.get("notes", ""),
        )

    def update(self, instance: AttendanceRecord, validated_data):
        if "attended" in validated_data:
            instance.attended_sessions = validated_data["attended"]
        if "sessions" in validated_data:
            instance.total_sessions = validated_data["sessions"]
        instance.status = validated_data.get("_status") or AttendanceRecord.derive_status(
            instance.attended_sessions, instance.total_sessions
        )
        if "notes" in validated_data:
            instance.notes = validated_data["notes"]
        instance.save()
        return instance


class AttendanceMarkSerializer(serializers.ModelSerializer):
    studentId = serializers.CharField(source="student.student_id", read_only=True)
    studentName = serializers.CharField(source="student.full_name", read_only=True)

    class Meta:
        model = AttendanceMark
        fields = ["id", "student", "studentId", "studentName", "status"]


class AttendanceSessionSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    courseId = serializers.IntegerField(source="course_id", read_only=True)
    courseCode = serializers.CharField(source="course.code", read_only=True)
    courseTitle = serializers.CharField(source="course.title", read_only=True)
    sessionDate = serializers.DateField(source="session_date", read_only=True)
    markedBy = serializers.SerializerMethodField()
    present = serializers.SerializerMethodField()
    absent = serializers.SerializerMethodField()
    late = serializers.SerializerMethodField()
    marks = AttendanceMarkSerializer(many=True, read_only=True)

    class Meta:
        model = AttendanceSession
        fields = [
            "id", "courseId", "courseCode", "courseTitle", "sessionDate",
            "notes", "markedBy", "created_at", "present", "absent", "late", "marks",
        ]

    def get_id(self, obj):
        return str(obj.pk)

    def get_markedBy(self, obj):
        if not obj.marked_by:
            return ""
        return obj.marked_by.get_full_name() or obj.marked_by.username

    def _count(self, obj, status):
        return sum(1 for m in obj.marks.all() if m.status == status)

    def get_present(self, obj):
        return self._count(obj, AttendanceMark.Status.PRESENT)

    def get_absent(self, obj):
        return self._count(obj, AttendanceMark.Status.ABSENT)

    def get_late(self, obj):
        return self._count(obj, AttendanceMark.Status.LATE)


class AttendanceSessionWriteSerializer(serializers.Serializer):
    """Bulk-mark one course session. Only academic staff may call this (view permission)."""

    MARK_STATUSES = {s.value for s in AttendanceMark.Status}

    courseId = serializers.IntegerField()
    sessionDate = serializers.DateField()
    notes = serializers.CharField(max_length=255, required=False, allow_blank=True)
    marks = serializers.ListField(child=serializers.DictField(), allow_empty=False)

    def validate_courseId(self, value):
        if not resolve_course(course_id=value):
            raise serializers.ValidationError("Course not found.")
        return value

    def validate_sessionDate(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Attendance cannot be recorded for a future date.")
        return value

    def validate_marks(self, marks):
        cleaned = []
        seen = set()
        for index, mark in enumerate(marks):
            student_ref = mark.get("studentId") or mark.get("studentCode") or mark.get("student")
            status_value = str(mark.get("status", "")).strip().upper()
            if not student_ref:
                raise serializers.ValidationError({"marks": f"Mark #{index + 1} is missing a student."})
            if status_value not in self.MARK_STATUSES:
                raise serializers.ValidationError({"marks": f"Mark #{index + 1} has an invalid status."})
            student = resolve_student(
                student_id=mark.get("studentId") if str(mark.get("studentId", "")).isdigit() else None,
                student_code=student_ref,
                student=student_ref,
            )
            if not student:
                raise serializers.ValidationError({"marks": f"Student '{student_ref}' not found."})
            key = student.pk
            if key in seen:
                raise serializers.ValidationError({"marks": f"Student '{student.full_name}' is marked twice."})
            seen.add(key)
            cleaned.append({"student": student, "status": status_value})
        return cleaned

    def _require_enrolled(self, course, marks):
        enrolled_ids = set(
            Enrollment.objects.filter(
                course=course, status=Enrollment.Status.APPROVED
            ).values_list("student_id", flat=True)
        )
        not_enrolled = [m["student"].full_name for m in marks if m["student"].pk not in enrolled_ids]
        if not_enrolled:
            raise serializers.ValidationError(
                {"marks": f"Not enrolled (approved) in this course: {', '.join(not_enrolled[:5])}"}
            )

    def create(self, validated_data):
        from apps.courses.models import Course

        course = Course.objects.get(pk=validated_data["courseId"])
        self._require_enrolled(course, validated_data["marks"])

        session, _ = AttendanceSession.objects.get_or_create(
            course=course,
            session_date=validated_data["sessionDate"],
            defaults={
                "notes": validated_data.get("notes", ""),
                "marked_by": self.context["request"].user,
            },
        )
        if not _:
            session.notes = validated_data.get("notes", session.notes)
            session.marked_by = self.context["request"].user
            session.save(update_fields=["notes", "marked_by"])
        session.marks.all().delete()
        AttendanceMark.objects.bulk_create(
            [
                AttendanceMark(session=session, student=m["student"], status=m["status"])
                for m in validated_data["marks"]
            ]
        )

        # Recompute the aggregate AttendanceRecord rows for affected students.
        total_sessions = course.attendance_sessions.count()
        for mark in session.marks.select_related("student"):
            student = mark.student
            attended = AttendanceMark.objects.filter(
                session__course=course, student=student, status=AttendanceMark.Status.PRESENT
            ).count()
            record, _ = AttendanceRecord.objects.get_or_create(
                student=student, course=course,
                defaults={"attended_sessions": 0, "total_sessions": total_sessions},
            )
            record.attended_sessions = attended
            record.total_sessions = total_sessions
            record.status = AttendanceRecord.derive_status(attended, total_sessions)
            record.save()

        session.refresh_from_db()
        return session
