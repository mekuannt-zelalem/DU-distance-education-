from django.conf import settings
from django.db import models

from apps.learning.validators import validate_learning_material_file


class Assignment(models.Model):
    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        GRADING = "GRADING", "Grading"
        SUBMITTED = "SUBMITTED", "Submitted"
        CLOSED = "CLOSED", "Closed"

    course = models.ForeignKey(
        "courses.Course", on_delete=models.CASCADE, related_name="assignments"
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    due_date = models.DateTimeField()
    max_score = models.PositiveSmallIntegerField(default=100)
    total_students = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="created_assignments",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-due_date", "-id"]

    def __str__(self):
        return f"{self.course.code} · {self.title}"


class AssignmentSubmission(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "SUBMITTED", "Submitted"
        LATE = "LATE", "Late"
        GRADED = "GRADED", "Graded"

    assignment = models.ForeignKey(
        Assignment, on_delete=models.CASCADE, related_name="submissions"
    )
    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="assignment_submissions"
    )
    submission_text = models.TextField(blank=True)
    attachment = models.FileField(
        upload_to="assignments/submissions/",
        blank=True,
        null=True,
        validators=[validate_learning_material_file],
    )
    score = models.DecimalField(max_digits=6, decimal_places=2, null=True, blank=True)
    feedback = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.SUBMITTED
    )
    graded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="graded_submissions",
    )
    submitted_at = models.DateTimeField(auto_now_add=True)
    graded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-submitted_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["assignment", "student"], name="unique_assignment_submission"
            )
        ]

    def __str__(self):
        return f"{self.student} → {self.assignment}"
