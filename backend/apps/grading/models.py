from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


def compute_letter_grade(score: float, out_of: float) -> str:
    if out_of <= 0:
        return "F"
    pct = (score / out_of) * 100
    if pct >= 90:
        return "A+"
    if pct >= 85:
        return "A"
    if pct >= 80:
        return "A-"
    if pct >= 75:
        return "B+"
    if pct >= 70:
        return "B"
    if pct >= 65:
        return "B-"
    if pct >= 60:
        return "C+"
    if pct >= 50:
        return "C"
    if pct >= 45:
        return "D"
    return "F"


class GradeRecord(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        PUBLISHED = "PUBLISHED", "Published"

    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="grade_records"
    )
    course = models.ForeignKey(
        "courses.Course", on_delete=models.CASCADE, related_name="grade_records"
    )
    offering = models.ForeignKey(
        "courses.CourseOffering",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="grade_records",
    )
    assessment = models.CharField(max_length=120)
    score = models.DecimalField(
        max_digits=6, decimal_places=2, validators=[MinValueValidator(0)]
    )
    out_of = models.DecimalField(
        max_digits=6, decimal_places=2, default=100, validators=[MinValueValidator(1)]
    )
    letter_grade = models.CharField(max_length=5, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    remarks = models.CharField(max_length=255, blank=True)
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="submitted_grades",
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_grades",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]

    def save(self, *args, **kwargs):
        if not self.letter_grade:
            self.letter_grade = compute_letter_grade(float(self.score), float(self.out_of))
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.student} · {self.course.code} ({self.letter_grade})"
