from rest_framework import serializers

from apps.courses.models import Course
from apps.students.models import Student

from .models import Department, Program


class DepartmentSerializer(serializers.ModelSerializer):
    instructors = serializers.SerializerMethodField()
    courses = serializers.SerializerMethodField()
    students = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = [
            "id",
            "name",
            "code",
            "head_name",
            "is_active",
            "instructors",
            "courses",
            "students",
            "created_at",
        ]
        read_only_fields = ["created_at"]

    def validate_name(self, value: str) -> str:
        name = value.strip()
        matches = Department.objects.filter(name__iexact=name)
        if self.instance:
            matches = matches.exclude(pk=self.instance.pk)
        if matches.exists():
            raise serializers.ValidationError("A department with this name already exists.")
        return name

    def validate_code(self, value: str) -> str:
        code = value.strip().upper()
        matches = Department.objects.filter(code__iexact=code)
        if self.instance:
            matches = matches.exclude(pk=self.instance.pk)
        if matches.exists():
            raise serializers.ValidationError("A department with this code already exists.")
        return code

    def get_instructors(self, obj: Department) -> int:
        return obj.instructors.count()

    def get_courses(self, obj: Department) -> int:
        return Course.objects.filter(department=obj).count()

    def get_students(self, obj: Department) -> int:
        return Student.objects.filter(program__department=obj).distinct().count()


class ProgramSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    students = serializers.SerializerMethodField()

    class Meta:
        model = Program
        fields = [
            "id",
            "name",
            "department",
            "department_name",
            "level",
            "duration_years",
            "is_active",
            "students",
            "created_at",
        ]
        read_only_fields = ["created_at"]

    def get_students(self, obj: Program) -> int:
        return obj.students.count()
