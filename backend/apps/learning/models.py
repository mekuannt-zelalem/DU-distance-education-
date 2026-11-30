import re
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from django.utils.text import slugify

from apps.core.security import sanitize_hostname

from .validators import material_upload_path, validate_learning_material_file


class CourseUnit(models.Model):
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="units",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=1)
    duration_minutes = models.PositiveIntegerField(default=45)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["course", "order", "id"]

    def __str__(self):
        return f"{self.course.code} · {self.order}. {self.title}"


class LearningMaterial(models.Model):
    class MaterialType(models.TextChoices):
        VIDEO = "VIDEO", "Video"
        DOCUMENT = "DOCUMENT", "Document"
        SLIDES = "SLIDES", "Slides"
        AUDIO = "AUDIO", "Audio"
        LINK = "LINK", "External Link"

    unit = models.ForeignKey(
        CourseUnit,
        on_delete=models.CASCADE,
        related_name="materials",
    )
    title = models.CharField(max_length=180)
    material_type = models.CharField(
        max_length=20, choices=MaterialType.choices, default=MaterialType.DOCUMENT
    )
    file = models.FileField(
        upload_to=material_upload_path,
        blank=True,
        null=True,
        validators=[validate_learning_material_file],
    )
    external_url = models.URLField(blank=True)
    original_filename = models.CharField(max_length=255, blank=True)
    content_type = models.CharField(max_length=120, blank=True)
    file_size = models.BigIntegerField(default=0)
    duration_seconds = models.PositiveIntegerField(default=0)
    order = models.PositiveIntegerField(default=1)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="uploaded_materials",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "id"]

    def clean(self):
        super().clean()
        has_file = bool(self.file and getattr(self.file, "name", ""))
        has_url = bool(self.external_url)
        if not has_file and not has_url:
            raise ValidationError("Provide either an uploaded file or an external URL.")
        if self.material_type == self.MaterialType.LINK and not has_url:
            raise ValidationError("External link materials require an external_url.")
        if has_file and hasattr(self.file, "file"):
            validate_learning_material_file(self.file.file, expected_material_type=self.material_type)

    def save(self, *args, **kwargs):
        if self.file and hasattr(self.file, "file"):
            raw_file = self.file.file
            if not self.original_filename:
                self.original_filename = getattr(raw_file, "name", "") or self.file.name
            if not self.content_type:
                self.content_type = getattr(raw_file, "content_type", "") or ""
            if not self.file_size:
                self.file_size = getattr(raw_file, "size", 0) or 0
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.unit.title} · {self.title}"


class LessonProgress(models.Model):
    """Tracks per-unit learning/video progress separately from attendance."""

    class Status(models.TextChoices):
        LOCKED = "LOCKED", "Locked"
        IN_PROGRESS = "IN_PROGRESS", "In progress"
        COMPLETED = "COMPLETED", "Completed"

    student = models.ForeignKey(
        "students.Student",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="lesson_progress",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="lesson_progress",
    )
    unit = models.ForeignKey(
        CourseUnit,
        on_delete=models.CASCADE,
        related_name="progress_records",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.IN_PROGRESS
    )
    completion_percent = models.PositiveSmallIntegerField(
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    last_position_seconds = models.PositiveIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "unit"],
                condition=models.Q(student__isnull=False),
                name="unique_student_unit_progress",
            ),
            models.UniqueConstraint(
                fields=["user", "unit"],
                condition=models.Q(user__isnull=False),
                name="unique_user_unit_progress",
            ),
        ]

    def clean(self):
        super().clean()
        if not self.student_id and not self.user_id:
            raise ValidationError("Either student or user must be set on LessonProgress.")

    def save(self, *args, **kwargs):
        if self.completion_percent >= 100 or self.status == self.Status.COMPLETED:
            self.completion_percent = 100
            self.status = self.Status.COMPLETED
            if not self.completed_at:
                self.completed_at = timezone.now()
        else:
            self.completed_at = None
        super().save(*args, **kwargs)

    def __str__(self):
        actor = self.student or self.user
        return f"{actor} · {self.unit.title} ({self.completion_percent}%)"


class LiveClass(models.Model):
    class Status(models.TextChoices):
        LIVE = "LIVE", "Live"
        UPCOMING = "UPCOMING", "Upcoming"
        ENDED = "ENDED", "Ended"
        CANCELLED = "CANCELLED", "Cancelled"

    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="live_classes",
    )
    instructor = models.ForeignKey(
        "instructors.Instructor",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="live_classes",
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    scheduled_start = models.DateTimeField()
    duration_minutes = models.PositiveSmallIntegerField(
        default=60, validators=[MinValueValidator(10), MaxValueValidator(480)]
    )
    platform = models.CharField(max_length=80, default="Jitsi Meet")
    jitsi_domain = models.CharField(max_length=160, blank=True)
    jitsi_room_name = models.CharField(max_length=160, unique=True, blank=True)
    join_url = models.URLField(blank=True)
    recording_url = models.URLField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.UPCOMING
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="scheduled_live_classes",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-scheduled_start", "-id"]

    @staticmethod
    def build_room_name(course_code: str, title: str) -> str:
        prefix = getattr(settings, "JITSI_ROOM_PREFIX", "du-dems")
        raw = slugify(f"{prefix}-{course_code}-{title}")[:100]
        clean = re.sub(r"[^a-zA-Z0-9-]", "-", raw).strip("-") or prefix
        return f"{clean}-{uuid.uuid4().hex[:6]}"

    def save(self, *args, **kwargs):
        # Normalise the domain before it is used to build the join URL so a
        # stored value can never inject a scheme, path or credentials.
        default_domain = getattr(settings, "JITSI_MEET_DOMAIN", "meet.jit.si")
        self.jitsi_domain = sanitize_hostname(self.jitsi_domain) or default_domain
        if not self.jitsi_room_name:
            course_code = self.course.code if self.course_id else "class"
            self.jitsi_room_name = self.build_room_name(course_code, self.title)
        else:
            self.jitsi_room_name = re.sub(r"[^a-zA-Z0-9_-]", "-", self.jitsi_room_name).strip("-")
        if not self.join_url:
            self.join_url = f"https://{self.jitsi_domain}/{self.jitsi_room_name}"
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.course.code} · {self.title} ({self.get_status_display()})"
