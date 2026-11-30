from rest_framework.viewsets import ModelViewSet

from apps.core.permissions import IsAdminOrCoordinatorOrReadOnly, scope_by_department

from .models import Department, Program
from .serializers import DepartmentSerializer, ProgramSerializer


class DepartmentViewSet(ModelViewSet):
    serializer_class = DepartmentSerializer
    permission_classes = [IsAdminOrCoordinatorOrReadOnly]

    def get_queryset(self):
        return scope_by_department(self.request.user, Department.objects.all(), "pk")


class ProgramViewSet(ModelViewSet):
    serializer_class = ProgramSerializer
    permission_classes = [IsAdminOrCoordinatorOrReadOnly]

    def get_queryset(self):
        qs = Program.objects.select_related("department").all()
        return scope_by_department(self.request.user, qs, "department")
