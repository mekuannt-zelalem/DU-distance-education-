from django.contrib import admin

from .models import Exam, ExamAttempt


@admin.register(Exam)
class ExamAdmin(admin.ModelAdmin):
    list_display = ("title", "course", "exam_type", "scheduled_at", "duration_minutes", "status")
    list_filter = ("exam_type", "status", "course")


@admin.register(ExamAttempt)
class ExamAttemptAdmin(admin.ModelAdmin):
    list_display = ("exam", "student", "score", "status", "started_at", "submitted_at")
    list_filter = ("status",)
