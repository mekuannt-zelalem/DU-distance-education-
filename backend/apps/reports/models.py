from django.conf import settings
from django.db import models


class ReportSnapshot(models.Model):
    class ReportType(models.TextChoices):
        ENROLLMENT = "ENROLLMENT", "Enrollment"
        ACADEMIC = "ACADEMIC", "Academic"
        FINANCE = "FINANCE", "Finance"
        ATTENDANCE = "ATTENDANCE", "Attendance"

    title = models.CharField(max_length=180)
    report_type = models.CharField(
        max_length=20, choices=ReportType.choices, default=ReportType.ACADEMIC
    )
    summary = models.JSONField(default=dict, blank=True)
    generated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="generated_reports",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.title} ({self.get_report_type_display()})"
