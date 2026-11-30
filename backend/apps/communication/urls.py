from rest_framework.routers import DefaultRouter

from .views import AnnouncementViewSet, DiscussionThreadViewSet

router = DefaultRouter()
router.register("announcements", AnnouncementViewSet, basename="announcements")
router.register("discussions", DiscussionThreadViewSet, basename="discussions")

urlpatterns = router.urls
