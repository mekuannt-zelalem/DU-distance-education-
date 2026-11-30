from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    isRead = serializers.BooleanField(source="is_read", read_only=True)
    readAt = serializers.DateTimeField(source="read_at", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "recipient",
            "title",
            "message",
            "category",
            "link",
            "isRead",
            "readAt",
            "createdAt",
        ]
        read_only_fields = ["recipient", "readAt", "createdAt"]
