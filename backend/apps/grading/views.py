from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.core.models import log_audit
from apps.core.permissions import (
    CROSS_DEPARTMENT_ROLES,
    GRADE_APPROVER_ROLES,
    IsAcademicStaffOrReadOnly,
    IsGradeApprover,
    scope_by_department,
    user_has_role,
)

from .models import GradeRecord
from .serializers import GradeRecordSerializer, GradeRecordWriteSerializer


class GradeRecordViewSet(ModelViewSet):
    permission_classes = [IsAuthenticated, IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = GradeRecord.objects.select_related("student", "course", "offering")
        user = self.request.user
        if user_has_role(user, CROSS_DEPARTMENT_ROLES):
            return qs
        if user_has_role(user, {"STUDENT"}):
            return qs.filter(student__user=user, status=GradeRecord.Status.PUBLISHED)
        return scope_by_department(user, qs, "course__department")

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return GradeRecordWriteSerializer
        return GradeRecordSerializer

    def create(self, request, *args, **kwargs):
        serializer = GradeRecordWriteSerializer(data=request.data, context={"user": request.user})
        serializer.is_valid(raise_exception=True)
        grade = serializer.save()
        log_audit(
            actor=request.user,
            action="CREATE_GRADE",
            target_model="GradeRecord",
            target_id=grade.pk,
            details={"score": str(grade.score), "grade": grade.letter_grade, "status": grade.status},
            request=request,
        )
        return Response(GradeRecordSerializer(grade).data, status=status.HTTP_201_CREATED)

    def _update_grade(self, request, partial: bool):
        instance = self.get_object()
        serializer = GradeRecordWriteSerializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        requested_status = serializer.validated_data.get("_status")
        if requested_status in {GradeRecord.Status.APPROVED, GradeRecord.Status.PUBLISHED}:
            if not user_has_role(request.user, GRADE_APPROVER_ROLES):
                raise PermissionDenied("Only Department Head, Registrar, Coordinator, or Admin can approve/publish grades.")
        grade = serializer.save()
        log_audit(
            actor=request.user,
            action="UPDATE_GRADE",
            target_model="GradeRecord",
            target_id=grade.pk,
            details={"score": str(grade.score), "grade": grade.letter_grade, "status": grade.status},
            request=request,
        )
        return Response(GradeRecordSerializer(grade).data)

    def partial_update(self, request, *args, **kwargs):
        return self._update_grade(request, partial=True)

    def update(self, request, *args, **kwargs):
        return self._update_grade(request, partial=False)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsGradeApprover])
    def approve(self, request, pk=None):
        grade = self.get_object()
        grade.status = GradeRecord.Status.APPROVED
        grade.approved_by = request.user
        grade.approved_at = timezone.now()
        grade.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
        log_audit(
            actor=request.user,
            action="APPROVE_GRADE",
            target_model="GradeRecord",
            target_id=grade.pk,
            details={"grade": grade.letter_grade},
            request=request,
        )
        return Response(GradeRecordSerializer(grade).data)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated, IsGradeApprover])
    def publish(self, request, pk=None):
        grade = self.get_object()
        grade.status = GradeRecord.Status.PUBLISHED
        if not grade.approved_by:
            grade.approved_by = request.user
            grade.approved_at = timezone.now()
        grade.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
        log_audit(
            actor=request.user,
            action="PUBLISH_GRADE",
            target_model="GradeRecord",
            target_id=grade.pk,
            details={"grade": grade.letter_grade},
            request=request,
        )
        return Response(GradeRecordSerializer(grade).data)
