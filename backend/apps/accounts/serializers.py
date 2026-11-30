import logging

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.utils import timezone
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers

from apps.core.security import client_ip

User = get_user_model()

logger = logging.getLogger("dudem.security")


class UserSummarySerializer(serializers.ModelSerializer):
    roleDisplay = serializers.CharField(source="get_role_display", read_only=True)
    name = serializers.CharField(required=False, allow_blank=False)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "name",
            "role",
            "roleDisplay",
            "phone_number",
            "is_verified",
            "is_active",
        ]
        read_only_fields = ["id", "username", "role", "is_verified", "is_active"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["name"] = instance.get_full_name() or instance.username
        return data

    def update(self, instance, validated_data):
        name = validated_data.pop("name", None)
        if name:
            parts = name.strip().split(None, 1)
            instance.first_name = parts[0]
            instance.last_name = parts[1] if len(parts) > 1 else ""
        return super().update(instance, validated_data)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False)
    username = serializers.CharField(required=False)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = (attrs.get("email") or "").strip()
        username = (attrs.get("username") or "").strip()
        password = attrs.get("password") or ""

        if not email and not username:
            raise serializers.ValidationError("Provide an email or username.")

        user = None
        if email and not username:
            candidate = User.objects.filter(email__iexact=email).first()
            if candidate:
                username = candidate.username
        if username:
            user = authenticate(username=username, password=password)

        if not user:
            # Never reveal whether the account exists; log for monitoring (A09).
            logger.warning(
                "Failed login attempt identifier=%s ip=%s",
                email or username,
                client_ip(self.context.get("request")),
            )
            raise serializers.ValidationError("Invalid credentials.")
        if not user.is_active:
            logger.warning(
                "Login attempt for inactive account username=%s ip=%s",
                user.username,
                client_ip(self.context.get("request")),
            )
            raise serializers.ValidationError("This account is inactive.")

        attrs["user"] = user
        return attrs


class RegisterSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    phone_number = serializers.CharField(max_length=30, required=False, allow_blank=True)
    role = serializers.CharField(required=False, allow_blank=True)

    # Public registration is limited to learners. Staff accounts are created by administrators.
    SELF_REGISTER_ROLES = {
        User.Role.STUDENT,
    }

    _ROLE_LOOKUP = {code.lower(): code for code in User.Role.values} | {
        label.lower(): code for code, label in User.Role.choices
    }

    def validate_role(self, value: str) -> str:
        code = self._ROLE_LOOKUP.get((value or "").strip().lower())
        if not code:
            raise serializers.ValidationError("Unknown role.")
        if code not in self.SELF_REGISTER_ROLES:
            raise serializers.ValidationError("This role cannot be self-registered.")
        return code

    def validate_email(self, value: str) -> str:
        if User.objects.filter(email__iexact=value.strip()).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.strip().lower()

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value

    def create(self, validated_data):
        parts = validated_data["name"].strip().split(None, 1)
        first_name = parts[0]
        last_name = parts[1] if len(parts) > 1 else ""
        email = validated_data["email"]
        base_username = email.split("@")[0][:120]
        username = base_username
        suffix = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}_{suffix}"
            suffix += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=validated_data["password"],
            first_name=first_name,
            last_name=last_name,
            role=validated_data.get("role") or User.Role.STUDENT,
            phone_number=validated_data.get("phone_number", ""),
        )

        # Self-registered learners get a Student profile so their dashboard and
        # directory entry exist as soon as they sign in.
        if user.role == User.Role.STUDENT:
            from apps.students.models import Student  # local import avoids app-load cycles

            year = timezone.now().year
            sequence = Student.objects.count() + 1
            student_id = f"DU-{year}-{sequence:04d}"
            while Student.objects.filter(student_id=student_id).exists():
                sequence += 1
                student_id = f"DU-{year}-{sequence:04d}"
            Student.objects.create(
                user=user,
                student_id=student_id,
                full_name=validated_data["name"].strip(),
                email=email,
                status=Student.Status.PENDING,
            )

        return user


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        try:
            user_id = force_str(urlsafe_base64_decode(attrs["uid"]))
            user = User.objects.get(pk=user_id)
        except (User.DoesNotExist, ValueError, OverflowError, TypeError) as exc:
            raise serializers.ValidationError("This reset link is invalid or has expired.") from exc
        if not default_token_generator.check_token(user, attrs["token"]):
            raise serializers.ValidationError("This reset link is invalid or has expired.")
        validate_password(attrs["new_password"], user=user)
        attrs["user"] = user
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_current_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value: str) -> str:
        validate_password(value, user=self.context["request"].user)
        return value
