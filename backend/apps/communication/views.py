from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from apps.core.permissions import (
    IsAcademicStaffOrReadOnly,
    department_for_user,
    is_department_scoped,
    scope_by_department,
)

from .models import Announcement, DiscussionReply, DiscussionThread
from .serializers import (
    AnnouncementSerializer,
    AnnouncementWriteSerializer,
    DiscussionReplySerializer,
    DiscussionThreadSerializer,
)


class AnnouncementViewSet(ModelViewSet):
    serializer_class = AnnouncementSerializer
    permission_classes = [IsAcademicStaffOrReadOnly]

    def get_queryset(self):
        qs = Announcement.objects.select_related("author", "department")
        if not is_department_scoped(self.request.user):
            return qs
        # Department-scoped users see their own department's announcements plus
        # institution-wide ones (no department set).
        department = department_for_user(self.request.user)
        if department is None:
            return qs.filter(department__isnull=True)
        return qs.filter(Q(department=department) | Q(department__isnull=True))

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return AnnouncementWriteSerializer
        return AnnouncementSerializer

    def create(self, request, *args, **kwargs):
        serializer = AnnouncementWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save(author=request.user)
        return Response(AnnouncementSerializer(instance).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = AnnouncementWriteSerializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(AnnouncementSerializer(instance).data)

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = AnnouncementWriteSerializer(instance, data=request.data, partial=False)
        serializer.is_valid(raise_exception=True)
        instance = serializer.save()
        return Response(AnnouncementSerializer(instance).data)


class DiscussionThreadViewSet(ModelViewSet):
    serializer_class = DiscussionThreadSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = DiscussionThread.objects.select_related("course", "author").prefetch_related("replies__author")
        qs = scope_by_department(self.request.user, qs, "course__department")
        course_id = self.request.query_params.get("course")
        if course_id:
            qs = qs.filter(course_id=course_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    @action(detail=True, methods=["post"], permission_classes=[IsAuthenticated])
    def reply(self, request, pk=None):
        thread = self.get_object()
        body = (request.data.get("body") or "").strip()
        if not body:
            return Response({"body": ["Reply body cannot be empty."]}, status=status.HTTP_400_BAD_REQUEST)
        reply = DiscussionReply.objects.create(thread=thread, author=request.user, body=body)
        return Response(DiscussionReplySerializer(reply).data, status=status.HTTP_201_CREATED)
