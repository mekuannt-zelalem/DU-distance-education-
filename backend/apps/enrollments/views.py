from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ModelViewSet

from apps.core.models import log_audit
from apps.core.permissions import (
    CROSS_DEPARTMENT_ROLES,
    REGISTRAR_ROLES,
    scope_by_department,
    user_has_role,
)

from .models import Enrollment
from .serializers import EnrollmentSerializer


class EnrollmentViewSet(ModelViewSet):
    serializer_class = EnrollmentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = Enrollment.objects.select_related("student", "course", "offering").all()
        user = self.request.user
        if user_has_role(user, CROSS_DEPARTMENT_ROLES):
            return qs
        if user_has_role(user, {"STUDENT"}):
            return qs.filter(student__user=user)
        return scope_by_department(user, qs, "course__department")

    def perform_create(self, serializer):
        user = self.request.user
        student = serializer.validated_data["student"]
        if not user_has_role(user, REGISTRAR_ROLES):
            own_student = getattr(user, "student_profile", None)
            if not own_student or student.pk != own_student.pk:
                raise PermissionDenied("Students may only request enrollments for themselves.")
            enrollment = serializer.save(status=Enrollment.Status.PENDING)
        else:
            enrollment = serializer.save()
        log_audit(
            actor=user,
            action="CREATE_ENROLLMENT",
            target_model="Enrollment",
            target_id=enrollment.pk,
            details={"status": enrollment.status},
            request=self.request,
        )

    def perform_update(self, serializer):
        if not user_has_role(self.request.user, REGISTRAR_ROLES):
            raise PermissionDenied("Only registrar or coordinator staff can update enrollment status.")
        enrollment = serializer.save()
        log_audit(
            actor=self.request.user,
            action="UPDATE_ENROLLMENT",
            target_model="Enrollment",
            target_id=enrollment.pk,
            details={"status": enrollment.status},
            request=self.request,
        )
