from rest_framework.routers import DefaultRouter

from .views import AssignmentSubmissionViewSet, AssignmentViewSet

router = DefaultRouter()
router.register("assignments", AssignmentViewSet, basename="assignments")
router.register("assignment-submissions", AssignmentSubmissionViewSet, basename="assignment-submissions")

urlpatterns = router.urls
