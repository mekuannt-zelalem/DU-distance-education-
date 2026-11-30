from django.test import TestCase

from .models import Department
from .serializers import DepartmentSerializer


class DepartmentSerializerValidationTests(TestCase):
    def setUp(self):
        Department.objects.create(name="Computer Science", code="CS")

    def test_department_name_is_unique_case_insensitively(self):
        serializer = DepartmentSerializer(
            data={"name": "computer science", "code": "CS-2"}
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("name", serializer.errors)

    def test_department_code_is_unique_case_insensitively(self):
        serializer = DepartmentSerializer(
            data={"name": "Software Engineering", "code": "cs"}
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("code", serializer.errors)
