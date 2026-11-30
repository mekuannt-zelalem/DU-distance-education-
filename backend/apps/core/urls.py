from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .audit import AuditLogViewSet
from .views import health_check

router = DefaultRouter()
router.register("audit-logs", AuditLogViewSet, basename="audit-logs")

urlpatterns = [
    path("health/", health_check, name="health-check"),
    path("", include(router.urls)),
]
