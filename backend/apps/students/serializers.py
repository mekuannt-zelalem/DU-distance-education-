from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Student

User = get_user_model()


class StudentSerializer(serializers.ModelSerializer):
    program_name = serializers.CharField(source="program.name", read_only=True)
    year = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    # A temporary password for the student's login account. Accepted only when
    # creating a student; never returned in read responses.
    password = serializers.CharField(write_only=True, required=False, min_length=8)

    class Meta:
        model = Student
        fields = [
            "id",
            "user",
            "student_id",
            "full_name",
            "email",
            "password",
            "program",
            "program_name",
            "year_of_study",
            "year",
            "status",
            "enrolled_at",
        ]
        read_only_fields = ["user", "enrolled_at"]

    def get_year(self, obj):
        return f"Year {obj.year_of_study}"

    def get_status(self, obj):
        return obj.get_status_display()

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        if Student.objects.filter(email__iexact=email).exclude(
            pk=self.instance.pk if self.instance else None
        ).exists():
            raise serializers.ValidationError("A student with this email already exists.")
        return email

    def validate_password(self, value: str) -> str:
        if value:
            validate_password(value)
        return value

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        if not password:
            raise serializers.ValidationError(
                {"password": "Provide a temporary password so the student can sign in."}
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
            role=User.Role.STUDENT,
        )

        return Student.objects.create(user=user, **validated_data)

    def update(self, instance, validated_data):
        # Password changes go through the dedicated change-password endpoint.
        validated_data.pop("password", None)
        # Email changes must keep the linked user account in sync.
        new_email = validated_data.get("email")
        if new_email and instance.user and new_email.lower() != instance.user.email.lower():
            instance.user.email = new_email.lower()
            instance.user.save(update_fields=["email"])
        return super().update(instance, validated_data)
