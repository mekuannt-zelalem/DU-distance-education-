from django.contrib import admin

from .models import Course, CourseOffering


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ("code", "title", "department", "instructor", "credits", "is_active", "created_at")


@admin.register(CourseOffering)
class CourseOfferingAdmin(admin.ModelAdmin):
    list_display = ("course", "academic_year", "term", "section", "instructor", "capacity", "is_active")
    list_filter = ("academic_year", "term", "is_active")
