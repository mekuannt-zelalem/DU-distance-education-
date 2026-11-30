from rest_framework.viewsets import ModelViewSet

from apps.core.permissions import IsAcademicStaffOrReadOnly, scope_by_department

from .models import Course, CourseOffering
from .serializers import CourseOfferingSerializer, CourseSerializer


class CourseViewSet(ModelViewSet):
    serializer_class = CourseSerializer
    permission_classes = [IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = Course.objects.select_related("department", "instructor").all()
        return scope_by_department(self.request.user, qs, "department")


class CourseOfferingViewSet(ModelViewSet):
    serializer_class = CourseOfferingSerializer
    permission_classes = [IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = CourseOffering.objects.select_related("course", "course__instructor", "instructor").all()
        return scope_by_department(self.request.user, qs, "course__department")
