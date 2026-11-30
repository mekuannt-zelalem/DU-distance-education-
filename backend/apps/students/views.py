from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ModelViewSet

from apps.core.models import log_audit
from apps.core.permissions import (
    CROSS_DEPARTMENT_ROLES,
    IsRegistrarOrAdminOrReadOnly,
    scope_by_department,
    user_has_role,
)

from .models import Student
from .serializers import StudentSerializer


class StudentViewSet(ModelViewSet):
    serializer_class = StudentSerializer
    permission_classes = [IsAuthenticated, IsRegistrarOrAdminOrReadOnly]

    def get_queryset(self):
        qs = Student.objects.select_related("program", "user").all()
        user = self.request.user
        if user_has_role(user, CROSS_DEPARTMENT_ROLES):
            return qs
        # Learners only ever see their own record; other staff see their
        # department's students.
        if user_has_role(user, {"STUDENT"}):
            return qs.filter(user=user)
        return scope_by_department(user, qs, "program__department")

    def perform_create(self, serializer):
        student = serializer.save()
        log_audit(
            actor=self.request.user,
            action="CREATE_STUDENT",
            target_model="Student",
            target_id=student.pk,
            details={"student_id": student.student_id},
            request=self.request,
        )

    def perform_update(self, serializer):
        student = serializer.save()
        log_audit(
            actor=self.request.user,
            action="UPDATE_STUDENT",
            target_model="Student",
            target_id=student.pk,
            details={"status": student.status},
            request=self.request,
        )
