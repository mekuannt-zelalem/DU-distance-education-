from rest_framework import serializers

from .models import Course, CourseOffering


class CourseSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    instructor_name = serializers.CharField(source="instructor.full_name", read_only=True)
    students = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = [
            "id",
            "code",
            "title",
            "department",
            "department_name",
            "instructor",
            "instructor_name",
            "credits",
            "students",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["created_at"]

    def get_students(self, obj: Course) -> int:
        return obj.enrollments.filter(status="APPROVED").count()


class CourseOfferingSerializer(serializers.ModelSerializer):
    course_code = serializers.CharField(source="course.code", read_only=True)
    course_title = serializers.CharField(source="course.title", read_only=True)
    instructor_name = serializers.SerializerMethodField()

    class Meta:
        model = CourseOffering
        fields = [
            "id",
            "course",
            "course_code",
            "course_title",
            "academic_year",
            "term",
            "section",
            "instructor",
            "instructor_name",
            "capacity",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["created_at"]

    def get_instructor_name(self, obj: CourseOffering) -> str:
        if obj.instructor:
            return obj.instructor.full_name
        if obj.course and obj.course.instructor:
            return obj.course.instructor.full_name
        return ""
