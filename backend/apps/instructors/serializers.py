from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from apps.students.models import Student

from .models import Instructor

User = get_user_model()


class InstructorSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)
    courses = serializers.SerializerMethodField()
    learners = serializers.SerializerMethodField()
    # A temporary password for the new instructor's login account. Accepted only
    # when creating an instructor; never returned in read responses.
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = Instructor
        fields = [
            "id",
            "user",
            "full_name",
            "email",
            "academic_title",
            "department",
            "department_name",
            "status",
            "password",
            "courses",
            "learners",
            "created_at",
        ]
        read_only_fields = ["created_at"]

    def get_courses(self, obj: Instructor) -> int:
        return obj.courses.count()

    def get_learners(self, obj: Instructor) -> int:
        return Student.objects.filter(enrollments__course__instructor=obj).distinct().count()

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        if Instructor.objects.filter(email__iexact=email).exclude(pk=self.instance.pk if self.instance else None).exists():
            raise serializers.ValidationError("An instructor with this email already exists.")
        return email

    def validate_password(self, value: str) -> str:
        if value:
            validate_password(value)
        return value

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        if not password:
            raise serializers.ValidationError(
                {"password": "Provide a temporary password so the instructor can sign in."}
            )

        email = validated_data["email"]
        full_name = validated_data["full_name"].strip()
        parts = full_name.split(None, 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""

        base_username = email.split("@")[0][:120]
        username = base_username
        suffix = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}_{suffix}"
            suffix += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            role=User.Role.INSTRUCTOR,
        )

        instructor = Instructor.objects.create(user=user, **validated_data)
        return instructor

    def update(self, instance, validated_data):
        # Password changes go through the dedicated change-password endpoint.
        validated_data.pop("password", None)
        # Email changes must keep the linked user account in sync.
        new_email = validated_data.get("email")
        if new_email and instance.user and new_email.lower() != instance.user.email.lower():
            instance.user.email = new_email.lower()
            instance.user.save(update_fields=["email"])
        return super().update(instance, validated_data)
