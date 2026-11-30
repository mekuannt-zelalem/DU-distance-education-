import re
from datetime import datetime, timedelta

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import serializers

from apps.core.security import is_valid_hostname, sanitize_hostname
from apps.courses.models import Course
from apps.instructors.models import Instructor
from apps.students.models import Student

from .models import CourseUnit, LearningMaterial, LessonProgress, LiveClass
from .validators import validate_learning_material_file


class LearningMaterialSerializer(serializers.ModelSerializer):
    materialType = serializers.ChoiceField(
        source="material_type", choices=LearningMaterial.MaterialType.choices, required=False
    )
    externalUrl = serializers.URLField(source="external_url", required=False, allow_blank=True)
    originalFilename = serializers.CharField(source="original_filename", read_only=True)
    contentType = serializers.CharField(source="content_type", read_only=True)
    fileSize = serializers.IntegerField(source="file_size", read_only=True)
    durationSeconds = serializers.IntegerField(source="duration_seconds", required=False, min_value=0)
    fileUrl = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = LearningMaterial
        fields = [
            "id",
            "unit",
            "title",
            "materialType",
            "file",
            "fileUrl",
            "externalUrl",
            "originalFilename",
            "contentType",
            "fileSize",
            "durationSeconds",
            "order",
            "createdAt",
        ]
        extra_kwargs = {
            "file": {"write_only": True, "required": False, "allow_null": True},
        }

    def get_fileUrl(self, obj: LearningMaterial) -> str:
        if not obj.file:
            return ""
        url = obj.file.url
        request = self.context.get("request")
        if request and url.startswith("/"):
            return request.build_absolute_uri(url)
        return url

    def validate(self, attrs):
        uploaded_file = attrs.get("file") or (self.instance.file if self.instance else None)
        external_url = attrs.get("external_url", self.instance.external_url if self.instance else "")
        material_type = attrs.get(
            "material_type",
            self.instance.material_type if self.instance else LearningMaterial.MaterialType.DOCUMENT,
        )

        if not uploaded_file and not external_url:
            raise serializers.ValidationError("Provide either an uploaded file or an externalUrl.")
        if material_type == LearningMaterial.MaterialType.LINK and not external_url:
            raise serializers.ValidationError({"externalUrl": "External link materials require an externalUrl."})

        if attrs.get("file") is not None:
            try:
                validate_learning_material_file(attrs["file"], expected_material_type=material_type)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({"file": list(exc.messages)}) from exc

        return attrs


class CourseUnitSerializer(serializers.ModelSerializer):
    durationMinutes = serializers.IntegerField(source="duration_minutes", required=False, min_value=1, max_value=600)
    isPublished = serializers.BooleanField(source="is_published", required=False)
    materials = LearningMaterialSerializer(many=True, read_only=True)

    class Meta:
        model = CourseUnit
        fields = [
            "id",
            "course",
            "title",
            "description",
            "order",
            "durationMinutes",
            "isPublished",
            "materials",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]


class LessonProgressSerializer(serializers.ModelSerializer):
    completionPercent = serializers.IntegerField(
        source="completion_percent", required=False, min_value=0, max_value=100
    )
    lastPositionSeconds = serializers.IntegerField(
        source="last_position_seconds", required=False, min_value=0
    )
    status = serializers.ChoiceField(choices=LessonProgress.Status.choices, required=False)
    completedAt = serializers.DateTimeField(source="completed_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = LessonProgress
        fields = [
            "id",
            "student",
            "user",
            "unit",
            "status",
            "completionPercent",
            "lastPositionSeconds",
            "completedAt",
            "updatedAt",
        ]
        read_only_fields = ["user", "completedAt", "updatedAt"]


class LessonProgressTrackSerializer(serializers.Serializer):
    unit = serializers.PrimaryKeyRelatedField(queryset=CourseUnit.objects.all())
    student = serializers.PrimaryKeyRelatedField(
        queryset=Student.objects.all(), required=False, allow_null=True
    )
    status = serializers.ChoiceField(choices=LessonProgress.Status.choices, required=False)
    completionPercent = serializers.IntegerField(min_value=0, max_value=100, required=False)
    lastPositionSeconds = serializers.IntegerField(min_value=0, required=False)


class LearningCourseSerializer(serializers.ModelSerializer):
    """Formats courses + units + materials + user progress for `/api/v1/learning/`."""

    id = serializers.SerializerMethodField()
    courseId = serializers.IntegerField(source="pk", read_only=True)
    name = serializers.CharField(source="title", read_only=True)
    instructor = serializers.SerializerMethodField()
    progress = serializers.SerializerMethodField()
    lessons = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = ["id", "courseId", "name", "code", "instructor", "progress", "lessons"]

    def get_id(self, obj: Course) -> str:
        return str(obj.pk)

    def get_instructor(self, obj: Course) -> str:
        return obj.instructor.full_name if obj.instructor else "Unassigned"

    def _progress_map(self) -> dict[int, LessonProgress]:
        return self.context.get("progress_by_unit", {})

    def _visible_units(self, obj: Course) -> list[CourseUnit]:
        include_unpublished = self.context.get("include_unpublished", False)
        units = list(obj.units.all())
        if include_unpublished:
            return units
        return [u for u in units if u.is_published]

    def get_progress(self, obj: Course) -> int:
        units = self._visible_units(obj)
        if not units:
            return 0
        progress_map = self._progress_map()
        total = sum(progress_map[u.id].completion_percent if u.id in progress_map else 0 for u in units)
        return round(total / len(units))

    def get_lessons(self, obj: Course) -> list[dict]:
        units = self._visible_units(obj)
        progress_map = self._progress_map()
        is_staff = self.context.get("include_unpublished", False)
        items = []
        blocked = False
        for unit in units:
            prog = progress_map.get(unit.id)
            if prog:
                status_label = prog.get_status_display()
                pct = prog.completion_percent
                last_pos = prog.last_position_seconds
            else:
                status_label = "In progress"
                pct = 0
                last_pos = 0

            # Students progress sequentially: an incomplete unit stays locked
            # while any earlier unit in the course is incomplete. Units the
            # student already finished remain reviewable.
            if not is_staff:
                if pct >= 100 or status_label == "Completed":
                    pass
                elif blocked:
                    status_label = "Locked"
                else:
                    blocked = True

            materials_data = LearningMaterialSerializer(
                unit.materials.all(), many=True, context=self.context
            ).data
            items.append(
                {
                    "id": str(unit.id),
                    "unitId": unit.id,
                    "title": unit.title,
                    "description": unit.description,
                    "order": unit.order,
                    "duration": f"{unit.duration_minutes} min",
                    "durationMinutes": unit.duration_minutes,
                    "isPublished": unit.is_published,
                    "status": status_label,
                    "completionPercent": pct,
                    "lastPositionSeconds": last_pos,
                    "materials": materials_data,
                }
            )
        return items


class LiveClassSerializer(serializers.ModelSerializer):
    """Supports both Django-native payloads and the frontend LiveClass schema."""

    id = serializers.SerializerMethodField()
    courseId = serializers.IntegerField(source="course_id", read_only=True)
    course = serializers.SerializerMethodField()
    courseCode = serializers.CharField(source="course.code", read_only=True)
    instructor = serializers.SerializerMethodField()
    day = serializers.SerializerMethodField()
    month = serializers.SerializerMethodField()
    time = serializers.SerializerMethodField()
    duration = serializers.SerializerMethodField()
    durationMinutes = serializers.IntegerField(source="duration_minutes", required=False, min_value=10, max_value=480)
    scheduledStart = serializers.DateTimeField(source="scheduled_start", required=False)
    jitsiDomain = serializers.CharField(source="jitsi_domain", required=False, allow_blank=True)
    jitsiRoomName = serializers.CharField(source="jitsi_room_name", required=False, allow_blank=True)
    joinUrl = serializers.URLField(source="join_url", read_only=True)
    recordingUrl = serializers.URLField(source="recording_url", required=False, allow_blank=True)
    status = serializers.SerializerMethodField()

    class Meta:
        model = LiveClass
        fields = [
            "id",
            "courseId",
            "course",
            "courseCode",
            "instructor",
            "title",
            "description",
            "scheduledStart",
            "day",
            "month",
            "time",
            "duration",
            "durationMinutes",
            "platform",
            "jitsiDomain",
            "jitsiRoomName",
            "joinUrl",
            "recordingUrl",
            "status",
        ]

    def get_id(self, obj: LiveClass) -> str:
        return str(obj.pk)

    def get_course(self, obj: LiveClass) -> str:
        return obj.course.title

    def get_instructor(self, obj: LiveClass) -> str:
        if obj.instructor:
            return obj.instructor.full_name
        if obj.course and obj.course.instructor:
            return obj.course.instructor.full_name
        return "Instructor"

    def _local_start(self, obj: LiveClass) -> datetime:
        return timezone.localtime(obj.scheduled_start)

    def get_day(self, obj: LiveClass) -> str:
        return self._local_start(obj).strftime("%d")

    def get_month(self, obj: LiveClass) -> str:
        return self._local_start(obj).strftime("%b").upper()

    def get_time(self, obj: LiveClass) -> str:
        return self._local_start(obj).strftime("%I:%M %p").lstrip("0")

    def get_duration(self, obj: LiveClass) -> str:
        return f"{obj.duration_minutes} min"

    def get_status(self, obj: LiveClass) -> str:
        return obj.get_status_display()


class LiveClassWriteSerializer(serializers.Serializer):
    """Flexible input serializer for creating/updating Jitsi Meet live sessions."""

    course = serializers.CharField(required=False)
    courseId = serializers.IntegerField(required=False)
    courseCode = serializers.CharField(required=False)
    instructorId = serializers.IntegerField(required=False, allow_null=True)
    title = serializers.CharField(max_length=180, required=False)
    description = serializers.CharField(required=False, allow_blank=True)
    scheduledStart = serializers.DateTimeField(required=False)
    scheduled_start = serializers.DateTimeField(required=False)
    time = serializers.CharField(required=False, allow_blank=True)
    durationMinutes = serializers.IntegerField(required=False, min_value=10, max_value=480)
    duration_minutes = serializers.IntegerField(required=False, min_value=10, max_value=480)
    duration = serializers.CharField(required=False, allow_blank=True)
    platform = serializers.CharField(max_length=80, required=False, default="Jitsi Meet")
    jitsiDomain = serializers.CharField(max_length=160, required=False, allow_blank=True)
    jitsiRoomName = serializers.CharField(max_length=160, required=False, allow_blank=True)
    recordingUrl = serializers.URLField(required=False, allow_blank=True)
    status = serializers.CharField(required=False)

    STATUS_MAP = {
        "LIVE": LiveClass.Status.LIVE,
        "UPCOMING": LiveClass.Status.UPCOMING,
        "ENDED": LiveClass.Status.ENDED,
        "CANCELLED": LiveClass.Status.CANCELLED,
    }

    def validate_jitsiDomain(self, value: str) -> str:
        # Reject schemes / paths / credentials so the stored domain cannot be
        # used to build a malicious or injected join URL (OWASP A03).
        if not value:
            return ""
        if not is_valid_hostname(value):
            raise serializers.ValidationError("Enter a valid Jitsi domain (e.g. meet.jit.si).")
        return sanitize_hostname(value)

    def _resolve_course(self, data: dict) -> Course | None:
        course_id = data.get("courseId")
        course_val = data.get("course")
        course_code = data.get("courseCode")

        if course_id is not None:
            return Course.objects.filter(pk=course_id).first()
        if course_code:
            match = Course.objects.filter(code__iexact=course_code.strip()).first()
            if match:
                return match
        if course_val is not None:
            raw = str(course_val).strip()
            if raw.isdigit():
                match = Course.objects.filter(pk=int(raw)).first()
                if match:
                    return match
            match = Course.objects.filter(code__iexact=raw).first() or Course.objects.filter(title__iexact=raw).first()
            if match:
                return match
        return None

    def _resolve_duration(self, data: dict) -> int | None:
        if data.get("durationMinutes") is not None:
            return data["durationMinutes"]
        if data.get("duration_minutes") is not None:
            return data["duration_minutes"]
        if data.get("duration"):
            digits = re.search(r"\d+", data["duration"])
            if digits:
                return max(10, min(480, int(digits.group(0))))
        return None

    def _resolve_start(self, data: dict) -> datetime | None:
        if data.get("scheduledStart"):
            return data["scheduledStart"]
        if data.get("scheduled_start"):
            return data["scheduled_start"]
        if data.get("time"):
            raw_time = data["time"].strip()
            parsed_dt = parse_datetime(raw_time)
            if parsed_dt:
                return timezone.make_aware(parsed_dt) if timezone.is_naive(parsed_dt) else parsed_dt
            for fmt in ("%I:%M %p", "%H:%M"):
                try:
                    t = datetime.strptime(raw_time, fmt).time()
                    base_date = timezone.localdate() + timedelta(days=1)
                    return timezone.make_aware(datetime.combine(base_date, t))
                except ValueError:
                    continue
        return None

    def validate(self, attrs):
        is_create = self.instance is None
        if is_create and not attrs.get("title"):
            raise serializers.ValidationError({"title": "Session title is required."})

        if any(k in attrs for k in ("course", "courseId", "courseCode")) or is_create:
            course = self._resolve_course(attrs)
            if not course:
                raise serializers.ValidationError({"course": "Valid course ID, code, or title is required."})
            attrs["_course"] = course

        if "status" in attrs:
            normalized = attrs["status"].strip().upper()
            if normalized not in self.STATUS_MAP:
                raise serializers.ValidationError({"status": f"Invalid status '{attrs['status']}'."})
            attrs["_status"] = self.STATUS_MAP[normalized]

        if "instructorId" in attrs:
            inst_id = attrs["instructorId"]
            attrs["_instructor"] = Instructor.objects.filter(pk=inst_id).first() if inst_id else None

        duration = self._resolve_duration(attrs)
        if duration is not None:
            attrs["_duration_minutes"] = duration

        start = self._resolve_start(attrs)
        if start is not None:
            attrs["_scheduled_start"] = start
        elif is_create:
            attrs["_scheduled_start"] = timezone.now() + timedelta(days=1)

        room = attrs.get("jitsiRoomName")
        if room:
            qs = LiveClass.objects.filter(jitsi_room_name=room)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({"jitsiRoomName": "This Jitsi room name is already in use."})

        return attrs

    def create(self, validated_data):
        course: Course = validated_data["_course"]
        instructor = validated_data.get("_instructor") or course.instructor
        domain = validated_data.get("jitsiDomain") or getattr(settings, "JITSI_MEET_DOMAIN", "meet.jit.si")
        return LiveClass.objects.create(
            course=course,
            instructor=instructor,
            title=validated_data["title"].strip(),
            description=validated_data.get("description", ""),
            scheduled_start=validated_data["_scheduled_start"],
            duration_minutes=validated_data.get("_duration_minutes", 60),
            platform=validated_data.get("platform") or "Jitsi Meet",
            jitsi_domain=domain,
            jitsi_room_name=validated_data.get("jitsiRoomName", ""),
            recording_url=validated_data.get("recordingUrl", ""),
            status=validated_data.get("_status", LiveClass.Status.UPCOMING),
            created_by=self.context.get("user"),
        )

    def update(self, instance: LiveClass, validated_data):
        if "_course" in validated_data:
            instance.course = validated_data["_course"]
        if "_instructor" in validated_data:
            instance.instructor = validated_data["_instructor"]
        if "title" in validated_data:
            instance.title = validated_data["title"].strip()
        if "description" in validated_data:
            instance.description = validated_data["description"]
        if "_scheduled_start" in validated_data:
            instance.scheduled_start = validated_data["_scheduled_start"]
        if "_duration_minutes" in validated_data:
            instance.duration_minutes = validated_data["_duration_minutes"]
        if "platform" in validated_data:
            instance.platform = validated_data["platform"]
        if "jitsiDomain" in validated_data and validated_data["jitsiDomain"]:
            instance.jitsi_domain = validated_data["jitsiDomain"]
            instance.join_url = ""
        if "jitsiRoomName" in validated_data and validated_data["jitsiRoomName"]:
            instance.jitsi_room_name = validated_data["jitsiRoomName"]
            instance.join_url = ""
        if "recordingUrl" in validated_data:
            instance.recording_url = validated_data["recordingUrl"]
        if "_status" in validated_data:
            instance.status = validated_data["_status"]
        instance.save()
        return instance
