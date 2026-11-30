from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Exam(models.Model):
    class ExamType(models.TextChoices):
        MIDTERM = "MIDTERM", "Midterm"
        FINAL = "FINAL", "Final"
        QUIZ = "QUIZ", "Quiz"

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        SCHEDULED = "SCHEDULED", "Scheduled"
        PENDING_RESULTS = "PENDING_RESULTS", "Pending results"
        PUBLISHED = "PUBLISHED", "Published"

    course = models.ForeignKey(
        "courses.Course", on_delete=models.CASCADE, related_name="exams"
    )
    title = models.CharField(max_length=180)
    exam_type = models.CharField(
        max_length=20, choices=ExamType.choices, default=ExamType.MIDTERM
    )
    scheduled_at = models.DateTimeField()
    duration_minutes = models.PositiveSmallIntegerField(
        default=90, validators=[MinValueValidator(5), MaxValueValidator(360)]
    )
    total_marks = models.PositiveSmallIntegerField(default=100)
    instructions = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="created_exams",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-scheduled_at", "-id"]

    def __str__(self):
        return f"{self.course.code} · {self.title}"


class ExamAttempt(models.Model):
    class Status(models.TextChoices):
        IN_PROGRESS = "IN_PROGRESS", "In progress"
        SUBMITTED = "SUBMITTED", "Submitted"
        GRADED = "GRADED", "Graded"

    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name="attempts")
    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="exam_attempts"
    )
    answers = models.JSONField(default=dict, blank=True)
    score = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.IN_PROGRESS
    )
    started_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    graded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="graded_exam_attempts",
    )

    class Meta:
        ordering = ["-started_at"]
        constraints = [
            models.UniqueConstraint(fields=["exam", "student"], name="unique_exam_attempt")
        ]

    def __str__(self):
        return f"{self.student} · {self.exam}"
