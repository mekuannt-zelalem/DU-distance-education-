from rest_framework.viewsets import ModelViewSet

from apps.core.permissions import IsAdminOrCoordinatorOrReadOnly, scope_by_department

from .models import Instructor
from .serializers import InstructorSerializer


class InstructorViewSet(ModelViewSet):
    serializer_class = InstructorSerializer
    permission_classes = [IsAdminOrCoordinatorOrReadOnly]

    def get_queryset(self):
        qs = Instructor.objects.select_related("department", "user").all()
        return scope_by_department(self.request.user, qs, "department")
