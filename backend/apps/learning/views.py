from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet, ReadOnlyModelViewSet

from apps.core.permissions import (
    CROSS_DEPARTMENT_ROLES,
    scope_by_department,
    user_has_role,
)
from apps.courses.models import Course
from apps.enrollments.models import Enrollment

from .models import CourseUnit, LearningMaterial, LessonProgress, LiveClass
from .permissions import IsAcademicStaffOrReadOnly, is_academic_staff
from .serializers import (
    CourseUnitSerializer,
    LearningCourseSerializer,
    LearningMaterialSerializer,
    LessonProgressSerializer,
    LessonProgressTrackSerializer,
    LiveClassSerializer,
    LiveClassWriteSerializer,
)


def _load_progress_for_user(user) -> dict[int, LessonProgress]:
    if not user or not user.is_authenticated:
        return {}
    student = getattr(user, "student_profile", None)
    query = Q(user=user)
    if student:
        query |= Q(student=student)
    records = LessonProgress.objects.filter(query).select_related("unit")
    by_unit: dict[int, LessonProgress] = {}
    for record in records:
        by_unit[record.unit_id] = record
    return by_unit


class LearningCourseViewSet(ReadOnlyModelViewSet):
    """Read-only endpoint `/api/v1/learning/` matching frontend `learningResource`."""

    serializer_class = LearningCourseSerializer

    def get_queryset(self):
        qs = (
            Course.objects.filter(is_active=True)
            .select_related("instructor", "department")
            .prefetch_related("units__materials")
            .order_by("code")
        )
        user = self.request.user
        if user_has_role(user, CROSS_DEPARTMENT_ROLES):
            return qs
        # Students only see courses they are actively enrolled in.
        if user_has_role(user, {"STUDENT"}) and not is_academic_staff(user):
            student = getattr(user, "student_profile", None)
            if not student:
                return Course.objects.none()
            enrolled_course_ids = Enrollment.objects.filter(
                student=student, status=Enrollment.Status.APPROVED
            ).values_list("course_id", flat=True)
            return qs.filter(pk__in=enrolled_course_ids)
        # Instructors and department heads only see their department's courses.
        return scope_by_department(user, qs, "department")

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["progress_by_unit"] = _load_progress_for_user(self.request.user)
        ctx["include_unpublished"] = is_academic_staff(self.request.user)
        return ctx


class CourseUnitViewSet(ModelViewSet):
    serializer_class = CourseUnitSerializer
    permission_classes = [IsAcademicStaffOrReadOnly]

    def get_serializer(self, *args, **kwargs):
        serializer = super().get_serializer(*args, **kwargs)
        serializer.fields["course"].queryset = scope_by_department(
            self.request.user, Course.objects.all(), "department"
        )
        return serializer

    def get_queryset(self):
        qs = CourseUnit.objects.select_related("course").prefetch_related("materials")
        if not is_academic_staff(self.request.user):
            qs = qs.filter(is_published=True)
        qs = scope_by_department(self.request.user, qs, "course__department")
        course_id = self.request.query_params.get("course")
        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs


class LearningMaterialViewSet(ModelViewSet):
    serializer_class = LearningMaterialSerializer
    permission_classes = [IsAcademicStaffOrReadOnly]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_serializer(self, *args, **kwargs):
        serializer = super().get_serializer(*args, **kwargs)
        serializer.fields["unit"].queryset = scope_by_department(
            self.request.user, CourseUnit.objects.all(), "course__department"
        )
        return serializer

    def get_queryset(self):
        qs = LearningMaterial.objects.select_related("unit", "unit__course")
        if not is_academic_staff(self.request.user):
            qs = qs.filter(unit__is_published=True)
        qs = scope_by_department(self.request.user, qs, "unit__course__department")
        unit_id = self.request.query_params.get("unit")
        if unit_id:
            qs = qs.filter(unit_id=unit_id)
        course_id = self.request.query_params.get("course")
        if course_id:
            qs = qs.filter(unit__course_id=course_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def perform_destroy(self, instance: LearningMaterial):
        if instance.file:
            instance.file.delete(save=False)
        instance.delete()


class LessonProgressViewSet(ModelViewSet):
    serializer_class = LessonProgressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = LessonProgress.objects.select_related("unit", "unit__course", "student", "user")
        user = self.request.user
        if user_has_role(user, CROSS_DEPARTMENT_ROLES):
            pass
        elif is_academic_staff(user):
            qs = scope_by_department(user, qs, "unit__course__department")
        else:
            student = getattr(user, "student_profile", None)
            q = Q(user=user)
            if student:
                q |= Q(student=student)
            qs = qs.filter(q)
        course_id = self.request.query_params.get("course")
        if course_id:
            qs = qs.filter(unit__course_id=course_id)
        unit_id = self.request.query_params.get("unit")
        if unit_id:
            qs = qs.filter(unit_id=unit_id)
        return qs

    def perform_create(self, serializer):
        student = serializer.validated_data.get("student") or getattr(self.request.user, "student_profile", None)
        serializer.save(user=self.request.user, student=student)

    @action(detail=False, methods=["post"], url_path="track")
    def track(self, request):
        serializer = LessonProgressTrackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        unit: CourseUnit = data["unit"]

        target_student = None
        if is_academic_staff(request.user) and data.get("student"):
            target_student = data["student"]
        else:
            target_student = getattr(request.user, "student_profile", None)

        lookup = {"unit": unit, "student": target_student} if target_student else {"unit": unit, "user": request.user}
        defaults = {
            "user": request.user if not (is_academic_staff(request.user) and data.get("student")) else target_student.user,
            "student": target_student,
        }
        progress, _ = LessonProgress.objects.get_or_create(**lookup, defaults=defaults)

        if "lastPositionSeconds" in data:
            progress.last_position_seconds = data["lastPositionSeconds"]
        if "completionPercent" in data:
            progress.completion_percent = data["completionPercent"]
            if progress.completion_percent >= 100:
                progress.status = LessonProgress.Status.COMPLETED
            elif progress.completion_percent > 0 and progress.status == LessonProgress.Status.LOCKED:
                progress.status = LessonProgress.Status.IN_PROGRESS
        if "status" in data:
            progress.status = data["status"]
            if progress.status == LessonProgress.Status.COMPLETED:
                progress.completion_percent = 100
        progress.save()

        course_units = list(CourseUnit.objects.filter(course=unit.course, is_published=True))
        user_progress = _load_progress_for_user(request.user)
        course_progress = (
            round(
                sum(user_progress[u.id].completion_percent if u.id in user_progress else 0 for u in course_units)
                / len(course_units)
            )
            if course_units
            else 0
        )

        return Response(
            {
                "progress": LessonProgressSerializer(progress).data,
                "courseProgress": course_progress,
            },
            status=status.HTTP_200_OK,
        )


class LiveClassViewSet(ModelViewSet):
    """CRUD + Jitsi Meet session management at `/api/v1/live-classes/`."""

    permission_classes = [IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = LiveClass.objects.select_related("course", "course__instructor", "instructor")
        qs = scope_by_department(self.request.user, qs, "course__department")
        course_id = self.request.query_params.get("course")
        if course_id:
            qs = qs.filter(course_id=course_id)
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status__iexact=status_param.strip())
        return qs

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return LiveClassWriteSerializer
        return LiveClassSerializer

    def create(self, request, *args, **kwargs):
        serializer = LiveClassWriteSerializer(data=request.data, context={"user": request.user})
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(LiveClassSerializer(instance).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = LiveClassWriteSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(LiveClassSerializer(instance).data)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = LiveClassWriteSerializer(instance, data=request.data, partial=False)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(LiveClassSerializer(instance).data)

    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        instance = self.get_object()
        instance.status = LiveClass.Status.LIVE
        if not instance.scheduled_start:
            instance.scheduled_start = timezone.now()
        instance.save()
        return Response(LiveClassSerializer(instance).data)

    @action(detail=True, methods=["post"])
    def end(self, request, pk=None):
        instance = self.get_object()
        instance.status = LiveClass.Status.ENDED
        recording_url = request.data.get("recordingUrl") or request.data.get("recording_url")
        if recording_url is not None:
            instance.recording_url = recording_url
        instance.save()
        return Response(LiveClassSerializer(instance).data)
