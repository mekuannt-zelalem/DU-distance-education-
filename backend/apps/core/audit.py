from rest_framework import serializers
from rest_framework.permissions import IsAuthenticated
from rest_framework.viewsets import ReadOnlyModelViewSet

from .models import AuditLog
from .permissions import ADMIN_ROLES, FINANCE_ROLES, REGISTRAR_ROLES, user_has_role


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ["id", "actor", "actor_name", "action", "target_model", "target_id", "details", "ip_address", "created_at"]

    def get_actor_name(self, obj: AuditLog) -> str:
        if not obj.actor:
            return "System"
        return obj.actor.get_full_name() or obj.actor.username


class AuditLogViewSet(ReadOnlyModelViewSet):
    serializer_class = AuditLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if not user_has_role(self.request.user, ADMIN_ROLES | REGISTRAR_ROLES | FINANCE_ROLES | {"DEPARTMENT_HEAD"}):
            return AuditLog.objects.none()
        qs = AuditLog.objects.select_related("actor")
        target = self.request.query_params.get("target_model")
        if target:
            qs = qs.filter(target_model__iexact=target)
        return qs[:200]
