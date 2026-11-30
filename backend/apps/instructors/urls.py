from rest_framework.routers import DefaultRouter

from .views import InstructorViewSet

router = DefaultRouter()
router.register("instructors", InstructorViewSet, basename="instructors")

urlpatterns = router.urls
