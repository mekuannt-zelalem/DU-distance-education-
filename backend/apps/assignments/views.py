from django.db.models import Count
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.core.models import log_audit
from apps.core.permissions import (
    ACADEMIC_STAFF_ROLES,
    IsAcademicStaffOrReadOnly,
    scope_by_department,
    user_has_role,
)

from .models import Assignment, AssignmentSubmission
from .serializers import (
    AssignmentSerializer,
    AssignmentSubmissionSerializer,
    AssignmentWriteSerializer,
)


class AssignmentViewSet(ModelViewSet):
    permission_classes = [IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = (
            Assignment.objects.select_related("course")
            .annotate(submissions_count=Count("submissions"))
        )
        qs = scope_by_department(self.request.user, qs, "course__department")
        course_id = self.request.query_params.get("course")
        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return AssignmentWriteSerializer
        return AssignmentSerializer

    def create(self, request, *args, **kwargs):
        serializer = AssignmentWriteSerializer(data=request.data, context={"user": request.user})
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(AssignmentSerializer(instance).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = AssignmentWriteSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(AssignmentSerializer(instance).data)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = AssignmentWriteSerializer(instance, data=request.data, partial=False)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(AssignmentSerializer(instance).data)


class AssignmentSubmissionViewSet(ModelViewSet):
    serializer_class = AssignmentSubmissionSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = AssignmentSubmission.objects.select_related("assignment", "student")
        if user_has_role(self.request.user, {"STUDENT"}):
            return qs.filter(student__user=self.request.user)
        assignment_id = self.request.query_params.get("assignment")
        if assignment_id:
            qs = qs.filter(assignment_id=assignment_id)
        return scope_by_department(self.request.user, qs, "assignment__course__department")

    def perform_create(self, serializer):
        student = serializer.validated_data.get("student")
        if not user_has_role(self.request.user, ACADEMIC_STAFF_ROLES):
            own_student = getattr(self.request.user, "student_profile", None)
            if not own_student:
                raise PermissionDenied("Only students with a profile can submit assignments.")
            if student and student.pk != own_student.pk:
                raise PermissionDenied("Students may only submit assignments for themselves.")
            student = own_student
        if not student:
            raise PermissionDenied("A student must be specified for this submission.")
        assignment = serializer.validated_data["assignment"]
        if AssignmentSubmission.objects.filter(assignment=assignment, student=student).exists():
            raise ValidationError(
                {"student": "A submission already exists for this assignment; update it instead."}
            )
        late = timezone.now() > assignment.due_date
        serializer.save(student=student, status=AssignmentSubmission.Status.LATE if late else AssignmentSubmission.Status.SUBMITTED)

    def perform_update(self, serializer):
        instance = self.get_object()
        if user_has_role(self.request.user, ACADEMIC_STAFF_ROLES):
            extra = {}
            if "score" in serializer.validated_data and serializer.validated_data["score"] is not None:
                extra = {
                    "status": AssignmentSubmission.Status.GRADED,
                    "graded_by": self.request.user,
                    "graded_at": timezone.now(),
                }
            sub = serializer.save(**extra)
            log_audit(
                actor=self.request.user,
                action="GRADE_SUBMISSION",
                target_model="AssignmentSubmission",
                target_id=sub.pk,
                details={"score": str(sub.score)},
                request=self.request,
            )
            return

        own_student = getattr(self.request.user, "student_profile", None)
        if not own_student or instance.student_id != own_student.pk:
            raise PermissionDenied("Students may only update their own submissions.")
        if instance.status == AssignmentSubmission.Status.GRADED:
            raise PermissionDenied("This submission has already been graded.")
        assignment = serializer.validated_data.get("assignment", instance.assignment)
        late = timezone.now() > assignment.due_date
        serializer.save(student=own_student, status=AssignmentSubmission.Status.LATE if late else AssignmentSubmission.Status.SUBMITTED)
