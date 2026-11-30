from django.db import models


class Course(models.Model):
    code = models.CharField(max_length=20, unique=True)
    title = models.CharField(max_length=180)
    department = models.ForeignKey(
        "academics.Department",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="courses",
    )
    instructor = models.ForeignKey(
        "instructors.Instructor",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="courses",
    )
    credits = models.PositiveSmallIntegerField(default=3)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.code} · {self.title}"


class CourseOffering(models.Model):
    """Specific term/semester section for a catalog Course."""

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="offerings")
    academic_year = models.CharField(max_length=20, default="2026")
    term = models.CharField(max_length=40, default="Semester 1")
    section = models.CharField(max_length=20, default="A")
    instructor = models.ForeignKey(
        "instructors.Instructor",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="course_offerings",
    )
    capacity = models.PositiveIntegerField(default=120)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-academic_year", "term", "course__code", "section"]
        constraints = [
            models.UniqueConstraint(
                fields=["course", "academic_year", "term", "section"],
                name="unique_course_offering_section",
            )
        ]

    def __str__(self):
        return f"{self.course.code} ({self.academic_year} · {self.term} · Sec {self.section})"
