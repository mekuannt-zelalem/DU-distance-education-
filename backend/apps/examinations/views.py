from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.core.permissions import (
    ACADEMIC_STAFF_ROLES,
    IsAcademicStaffOrReadOnly,
    scope_by_department,
    user_has_role,
)

from .models import Exam, ExamAttempt
from .serializers import ExamAttemptSerializer, ExamSerializer, ExamWriteSerializer


class ExamViewSet(ModelViewSet):
    permission_classes = [IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = Exam.objects.select_related("course")
        if not user_has_role(self.request.user, ACADEMIC_STAFF_ROLES):
            qs = qs.exclude(status=Exam.Status.DRAFT)
        qs = scope_by_department(self.request.user, qs, "course__department")
        course_id = self.request.query_params.get("course")
        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return ExamWriteSerializer
        return ExamSerializer

    def create(self, request, *args, **kwargs):
        serializer = ExamWriteSerializer(data=request.data, context={"user": request.user})
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(ExamSerializer(instance).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = ExamWriteSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(ExamSerializer(instance).data)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = ExamWriteSerializer(instance, data=request.data, partial=False)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(ExamSerializer(instance).data)


class ExamAttemptViewSet(ModelViewSet):
    serializer_class = ExamAttemptSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = ExamAttempt.objects.select_related("exam", "student")
        if user_has_role(self.request.user, {"STUDENT"}):
            return qs.filter(student__user=self.request.user)
        exam_id = self.request.query_params.get("exam")
        if exam_id:
            qs = qs.filter(exam_id=exam_id)
        return scope_by_department(self.request.user, qs, "exam__course__department")

    def perform_create(self, serializer):
        exam = serializer.validated_data["exam"]
        student = serializer.validated_data["student"]
        if exam.status != Exam.Status.SCHEDULED:
            raise ValidationError({"exam": "Attempts can only be started for scheduled exams."})
        if not user_has_role(self.request.user, ACADEMIC_STAFF_ROLES):
            own_student = getattr(self.request.user, "student_profile", None)
            if not own_student or student.pk != own_student.pk:
                raise PermissionDenied("Students may only create exam attempts for themselves.")
        serializer.save()

    def perform_update(self, serializer):
        if user_has_role(self.request.user, ACADEMIC_STAFF_ROLES):
            extra = {"graded_by": self.request.user} if serializer.validated_data.get("score") is not None else {}
            serializer.save(**extra)
            return
        if serializer.instance.student.user_id != self.request.user.pk:
            raise PermissionDenied("Cannot modify another student's exam attempt.")
        serializer.save(status=ExamAttempt.Status.SUBMITTED, submitted_at=timezone.now())
