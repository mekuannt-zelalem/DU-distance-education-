from django.contrib import admin

from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "action", "target_model", "target_id", "actor", "ip_address")
    list_filter = ("action", "target_model")
    search_fields = ("target_id", "actor__username", "actor__email")
    readonly_fields = ("actor", "action", "target_model", "target_id", "details", "ip_address", "created_at")
