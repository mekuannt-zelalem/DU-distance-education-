from django.contrib import admin

from .models import Department, Program


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "head_name", "is_active", "created_at")


@admin.register(Program)
class ProgramAdmin(admin.ModelAdmin):
    list_display = ("name", "department", "level", "duration_years", "is_active", "created_at")
