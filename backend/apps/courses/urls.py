from rest_framework.routers import DefaultRouter

from .views import CourseOfferingViewSet, CourseViewSet

router = DefaultRouter()
router.register("courses", CourseViewSet, basename="courses")
router.register("course-offerings", CourseOfferingViewSet, basename="course-offerings")

urlpatterns = router.urls
