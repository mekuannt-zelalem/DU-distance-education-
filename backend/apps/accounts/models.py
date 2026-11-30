import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    class Role(models.TextChoices):
        SUPER_ADMIN = "SUPER_ADMIN", "Super Admin"
        COORDINATOR = "COORDINATOR", "Distance Education Coordinator"
        REGISTRAR = "REGISTRAR", "Registrar"
        DEPARTMENT_HEAD = "DEPARTMENT_HEAD", "Department Head"
        INSTRUCTOR = "INSTRUCTOR", "Instructor"
        STUDENT = "STUDENT", "Student"
        FINANCE = "FINANCE", "Finance Officer"

    role = models.CharField(max_length=30, choices=Role.choices, default=Role.STUDENT)
    phone_number = models.CharField(max_length=30, blank=True)
    is_verified = models.BooleanField(default=False)
    # Explicit department link for staff whose department is not implied by a
    # profile (e.g. department heads). Students and instructors resolve their
    # department through their profile instead.
    department = models.ForeignKey(
        "academics.Department",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="members",
    )

    def __str__(self):
        return f"{self.get_full_name() or self.username} ({self.get_role_display()})"


class AuthToken(models.Model):
    """Revocable bearer token stored as a SHA-256 digest."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="auth_tokens",
    )
    token_hash = models.CharField(max_length=64, unique=True)
    label = models.CharField(max_length=80, blank=True)
    expires_at = models.DateTimeField()
    is_revoked = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)

    @staticmethod
    def hash_token(raw_token: str) -> str:
        return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    @classmethod
    def issue_for_user(
        cls, user: User, days: int | None = None, label: str = "web"
    ) -> tuple["AuthToken", str]:
        days = days if days is not None else getattr(settings, "AUTH_TOKEN_TTL_DAYS", 7)
        # Prune expired tokens and cap the number of active tokens per user so
        # repeated logins cannot silently accumulate valid credentials (A07).
        cls.objects.filter(user=user, expires_at__lt=timezone.now()).delete()
        max_tokens = max(1, getattr(settings, "AUTH_TOKEN_MAX_PER_USER", 5))
        active_ids = list(
            cls.objects.filter(user=user, is_revoked=False)
            .order_by("created_at")
            .values_list("pk", flat=True)
        )
        excess = len(active_ids) - (max_tokens - 1)
        if excess > 0:
            cls.objects.filter(pk__in=active_ids[:excess]).update(is_revoked=True)

        raw_token = secrets.token_urlsafe(36)
        instance = cls.objects.create(
            user=user,
            token_hash=cls.hash_token(raw_token),
            label=label,
            expires_at=timezone.now() + timedelta(days=days),
        )
        return instance, raw_token

    def is_valid(self) -> bool:
        return not self.is_revoked and self.expires_at > timezone.now() and self.user.is_active

