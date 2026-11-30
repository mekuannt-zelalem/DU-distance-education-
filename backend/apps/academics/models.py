from django.db import models
from django.db.models.functions import Lower


class Department(models.Model):
    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=12, unique=True)
    head_name = models.CharField(max_length=120, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(Lower("name"), name="uniq_department_name_ci"),
            models.UniqueConstraint(Lower("code"), name="uniq_department_code_ci"),
        ]

    def __str__(self):
        return self.name


class Program(models.Model):
    class Level(models.TextChoices):
        UNDERGRADUATE = "UNDERGRADUATE", "Undergraduate"
        POSTGRADUATE = "POSTGRADUATE", "Postgraduate"

    name = models.CharField(max_length=160)
    department = models.ForeignKey(
        Department, on_delete=models.CASCADE, related_name="programs"
    )
    level = models.CharField(
        max_length=20, choices=Level.choices, default=Level.UNDERGRADUATE
    )
    duration_years = models.PositiveSmallIntegerField(default=4)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
