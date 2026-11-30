from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.core.permissions import (
    CROSS_DEPARTMENT_ROLES,
    IsAcademicStaffOrReadOnly,
    scope_by_department,
    user_has_role,
)

from .models import AttendanceRecord, AttendanceSession
from .serializers import (
    AttendanceRecordSerializer,
    AttendanceRecordWriteSerializer,
    AttendanceSessionSerializer,
    AttendanceSessionWriteSerializer,
)


class AttendanceRecordViewSet(ModelViewSet):
    permission_classes = [IsAuthenticated, IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = AttendanceRecord.objects.select_related("student", "course", "live_class")
        user = self.request.user
        if user_has_role(user, CROSS_DEPARTMENT_ROLES):
            return qs
        if user_has_role(user, {"STUDENT"}):
            return qs.filter(student__user=user)
        return scope_by_department(user, qs, "course__department")

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return AttendanceRecordWriteSerializer
        return AttendanceRecordSerializer

    def create(self, request, *args, **kwargs):
        serializer = AttendanceRecordWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = serializer.save()
        return Response(AttendanceRecordSerializer(record).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = AttendanceRecordWriteSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        record = serializer.save()
        return Response(AttendanceRecordSerializer(record).data)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = AttendanceRecordWriteSerializer(instance, data=request.data, partial=False)
        serializer.is_valid(raise_exception=True)
        record = serializer.save()
        return Response(AttendanceRecordSerializer(record).data)


class AttendanceSessionViewSet(ModelViewSet):
    """Recorded class sessions with per-student marks.

    Writes are restricted to academic staff by IsAcademicStaffOrReadOnly, and
    only list/retrieve/create are exposed — marks cannot be edited or deleted
    through this endpoint (re-marking a session replaces its marks atomically).
    """

    permission_classes = [IsAuthenticated, IsAcademicStaffOrReadOnly]
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        qs = (
            AttendanceSession.objects
            .select_related("course", "marked_by")
            .prefetch_related("marks__student")
        )
        user = self.request.user
        if user_has_role(user, CROSS_DEPARTMENT_ROLES):
            return qs
        # Students only see sessions for courses they are enrolled in.
        if user_has_role(user, {"STUDENT"}):
            return qs.filter(course__enrollments__student__user=user).distinct()
        return scope_by_department(user, qs, "course__department")

    def get_serializer_class(self):
        if self.action == "create":
            return AttendanceSessionWriteSerializer
        return AttendanceSessionSerializer

    def create(self, request, *args, **kwargs):
        serializer = AttendanceSessionWriteSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        session = serializer.save()
        return Response(
            AttendanceSessionSerializer(session).data,
            status=status.HTTP_201_CREATED,
        )
