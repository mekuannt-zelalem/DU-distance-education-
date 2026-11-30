from django.conf import settings
from django.db import models


class AttendanceSession(models.Model):
    """One recorded class/meeting for a course on a given date."""

    course = models.ForeignKey(
        "courses.Course", on_delete=models.CASCADE, related_name="attendance_sessions"
    )
    session_date = models.DateField()
    live_class = models.ForeignKey(
        "learning.LiveClass",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="attendance_sessions",
    )
    notes = models.CharField(max_length=255, blank=True)
    marked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="marked_attendance_sessions",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-session_date", "course__code"]
        constraints = [
            models.UniqueConstraint(
                fields=["course", "session_date"], name="unique_course_session_date"
            )
        ]

    def __str__(self):
        return f"{self.course.code} · {self.session_date}"


class AttendanceMark(models.Model):
    """A single student's status for one attendance session."""

    class Status(models.TextChoices):
        PRESENT = "PRESENT", "Present"
        ABSENT = "ABSENT", "Absent"
        LATE = "LATE", "Late"

    session = models.ForeignKey(
        AttendanceSession, on_delete=models.CASCADE, related_name="marks"
    )
    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="attendance_marks"
    )
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PRESENT
    )

    class Meta:
        ordering = ["student__full_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["session", "student"], name="unique_session_student_mark"
            )
        ]

    def __str__(self):
        return f"{self.student} · {self.get_status_display()}"


class AttendanceRecord(models.Model):
    """Live/classroom session attendance kept separate from video progress."""

    class Status(models.TextChoices):
        GOOD = "GOOD", "Good"
        AT_RISK = "AT_RISK", "At risk"
        LOW = "LOW", "Low"

    student = models.ForeignKey(
        "students.Student", on_delete=models.CASCADE, related_name="attendance_records"
    )
    course = models.ForeignKey(
        "courses.Course", on_delete=models.CASCADE, related_name="attendance_records"
    )
    live_class = models.ForeignKey(
        "learning.LiveClass",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="attendance_records",
    )
    attended_sessions = models.PositiveIntegerField(default=0)
    total_sessions = models.PositiveIntegerField(default=0)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.GOOD
    )
    notes = models.CharField(max_length=255, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["course__code", "student__full_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "course"], name="unique_student_course_attendance"
            )
        ]

    @staticmethod
    def derive_status(attended: int, total: int) -> str:
        if total <= 0:
            return AttendanceRecord.Status.GOOD
        pct = (attended / total) * 100
        if pct >= 75:
            return AttendanceRecord.Status.GOOD
        if pct >= 55:
            return AttendanceRecord.Status.AT_RISK
        return AttendanceRecord.Status.LOW

    def save(self, *args, **kwargs):
        if self.attended_sessions > self.total_sessions and self.total_sessions > 0:
            self.attended_sessions = self.total_sessions
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.student} · {self.course.code} ({self.attended_sessions}/{self.total_sessions})"
