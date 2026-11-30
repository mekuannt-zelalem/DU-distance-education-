from django.contrib import admin

from .models import CourseUnit, LearningMaterial, LessonProgress, LiveClass


@admin.register(CourseUnit)
class CourseUnitAdmin(admin.ModelAdmin):
    list_display = ("course", "order", "title", "duration_minutes", "is_published", "created_at")
    list_filter = ("is_published", "course")
    search_fields = ("title", "course__code", "course__title")


@admin.register(LearningMaterial)
class LearningMaterialAdmin(admin.ModelAdmin):
    list_display = ("title", "unit", "material_type", "original_filename", "file_size", "created_at")
    list_filter = ("material_type",)
    search_fields = ("title", "original_filename", "unit__title")


@admin.register(LessonProgress)
class LessonProgressAdmin(admin.ModelAdmin):
    list_display = ("unit", "student", "user", "status", "completion_percent", "updated_at")
    list_filter = ("status",)


@admin.register(LiveClass)
class LiveClassAdmin(admin.ModelAdmin):
    list_display = ("title", "course", "instructor", "scheduled_start", "duration_minutes", "platform", "status")
    list_filter = ("status", "platform", "course")
    search_fields = ("title", "jitsi_room_name", "course__code")
