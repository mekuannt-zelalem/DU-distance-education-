from django.db.models import Avg, Count, Sum
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.academics.models import Department, Program
from apps.attendance.models import AttendanceRecord
from apps.core.permissions import (
    ADMIN_ROLES,
    FINANCE_ROLES,
    REGISTRAR_ROLES,
    department_for_user,
    is_department_scoped,
    user_has_role,
)
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from apps.finance.models import Invoice
from apps.grading.models import GradeRecord
from apps.instructors.models import Instructor
from apps.learning.models import LiveClass
from apps.students.models import Student

from .models import ReportSnapshot
from .serializers import ReportSnapshotSerializer


def build_institutional_summary(department=None, scoped: bool = False) -> dict:
    """Aggregate institution metrics.

    When ``scoped`` is set the numbers are limited to ``department`` (or to
    nothing when the user has no department), so department heads and other
    department-scoped roles never see institution-wide figures.
    """
    students = Student.objects.all()
    instructors = Instructor.objects.all()
    courses = Course.objects.all()
    enrollments = Enrollment.objects.all()
    grades = GradeRecord.objects.all()
    attendance = AttendanceRecord.objects.all()
    invoices = Invoice.objects.all()
    live_classes = LiveClass.objects.all()
    programs = Program.objects.all()
    departments = Department.objects.all()

    if scoped:
        if department is None:
            students = students.none()
            instructors = instructors.none()
            courses = courses.none()
            enrollments = enrollments.none()
            grades = grades.none()
            attendance = attendance.none()
            invoices = invoices.none()
            live_classes = live_classes.none()
            programs = programs.none()
            departments = departments.none()
        else:
            departments = departments.filter(pk=department.pk)
            programs = programs.filter(department=department)
            students = students.filter(program__department=department)
            instructors = instructors.filter(department=department)
            courses = courses.filter(department=department)
            enrollments = enrollments.filter(course__department=department)
            grades = grades.filter(course__department=department)
            attendance = attendance.filter(course__department=department)
            invoices = invoices.filter(student__program__department=department)
            live_classes = live_classes.filter(course__department=department)

    verified_revenue = (
        invoices.filter(status=Invoice.Status.VERIFIED).aggregate(total=Sum("amount"))["total"] or 0
    )
    pending_revenue = (
        invoices.filter(status=Invoice.Status.PENDING).aggregate(total=Sum("amount"))["total"] or 0
    )
    avg_score = grades.aggregate(avg=Avg("score"))["avg"] or 0

    return {
        "counts": {
            "departments": departments.count(),
            "programs": programs.count(),
            "students": students.count(),
            "instructors": instructors.count(),
            "courses": courses.count(),
            "enrollments": enrollments.count(),
            "liveClasses": live_classes.count(),
        },
        "enrollmentsByStatus": list(
            enrollments.values("status").annotate(count=Count("id")).order_by("status")
        ),
        "gradeDistribution": list(
            grades.values("letter_grade").annotate(count=Count("id")).order_by("letter_grade")
        ),
        "averageScore": round(float(avg_score), 2),
        "attendanceByStatus": list(
            attendance.values("status").annotate(count=Count("id")).order_by("status")
        ),
        "finance": {
            "verifiedTotal": float(verified_revenue),
            "pendingTotal": float(pending_revenue),
        },
    }


class ReportViewSet(ModelViewSet):
    serializer_class = ReportSnapshotSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if not user_has_role(
            self.request.user,
            ADMIN_ROLES | REGISTRAR_ROLES | FINANCE_ROLES | {"DEPARTMENT_HEAD"},
        ):
            return ReportSnapshot.objects.none()
        return ReportSnapshot.objects.select_related("generated_by")

    def _scoped_summary(self) -> dict:
        if is_department_scoped(self.request.user):
            return build_institutional_summary(
                department=department_for_user(self.request.user), scoped=True
            )
        return build_institutional_summary()

    def perform_create(self, serializer):
        summary = serializer.validated_data.get("summary") or self._scoped_summary()
        serializer.save(generated_by=self.request.user, summary=summary)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        if not user_has_role(
            request.user,
            ADMIN_ROLES | REGISTRAR_ROLES | FINANCE_ROLES | {"DEPARTMENT_HEAD", "INSTRUCTOR"},
        ):
            return Response({"detail": "Insufficient permissions for institutional reports."}, status=403)
        return Response(self._scoped_summary())
