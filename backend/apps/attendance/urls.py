from rest_framework.routers import DefaultRouter

from .views import AttendanceRecordViewSet, AttendanceSessionViewSet

router = DefaultRouter()
router.register("attendance", AttendanceRecordViewSet, basename="attendance")
router.register("attendance-sessions", AttendanceSessionViewSet, basename="attendance-sessions")

urlpatterns = router.urls
