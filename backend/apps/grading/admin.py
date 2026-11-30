from django.contrib import admin

from .models import GradeRecord


@admin.register(GradeRecord)
class GradeRecordAdmin(admin.ModelAdmin):
    list_display = ("student", "course", "assessment", "score", "out_of", "letter_grade", "status")
    list_filter = ("status", "course")
