from django.utils import timezone
from rest_framework import serializers

from .models import Announcement, DiscussionReply, DiscussionThread


class AnnouncementSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    author = serializers.SerializerMethodField()
    date = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = ["id", "title", "body", "audience", "department", "author", "date", "pinned"]

    def get_id(self, obj: Announcement) -> str:
        return str(obj.pk)

    def get_author(self, obj: Announcement) -> str:
        if obj.author_name:
            return obj.author_name
        if obj.author:
            return obj.author.get_full_name() or obj.author.username
        return "Distance Education Office"

    def get_date(self, obj: Announcement) -> str:
        return timezone.localtime(obj.published_at).strftime("%b %d, %Y")


class AnnouncementWriteSerializer(serializers.ModelSerializer):
    author = serializers.CharField(source="author_name", required=False, allow_blank=True)

    class Meta:
        model = Announcement
        fields = ["title", "body", "audience", "department", "author", "pinned"]
        extra_kwargs = {"department": {"required": False, "allow_null": True}}


class DiscussionReplySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = DiscussionReply
        fields = ["id", "thread", "author", "author_name", "body", "created_at"]
        read_only_fields = ["author", "created_at"]

    def get_author_name(self, obj: DiscussionReply) -> str:
        return obj.author.get_full_name() or obj.author.username


class DiscussionThreadSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    course_code = serializers.CharField(source="course.code", read_only=True)
    replies = DiscussionReplySerializer(many=True, read_only=True)

    class Meta:
        model = DiscussionThread
        fields = [
            "id",
            "course",
            "course_code",
            "author",
            "author_name",
            "title",
            "body",
            "is_pinned",
            "replies",
            "created_at",
        ]
        read_only_fields = ["author", "created_at"]

    def get_author_name(self, obj: DiscussionThread) -> str:
        return obj.author.get_full_name() or obj.author.username
