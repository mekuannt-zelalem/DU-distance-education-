from django.conf import settings
from django.db import models


class Student(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        ACTIVE = "ACTIVE", "Active"
        INACTIVE = "INACTIVE", "Inactive"
        SUSPENDED = "SUSPENDED", "Suspended"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="student_profile",
    )
    student_id = models.CharField(max_length=32, unique=True)
    full_name = models.CharField(max_length=160)
    email = models.EmailField()
    program = models.ForeignKey(
        "academics.Program",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="students",
    )
    year_of_study = models.PositiveSmallIntegerField(default=1)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    enrolled_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.full_name
