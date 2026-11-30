from django.contrib import admin

from .models import AttendanceRecord


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    list_display = ("student", "course", "attended_sessions", "total_sessions", "status", "updated_at")
    list_filter = ("status", "course")
