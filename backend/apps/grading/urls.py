from rest_framework.routers import DefaultRouter

from .views import GradeRecordViewSet

router = DefaultRouter()
router.register("grades", GradeRecordViewSet, basename="grades")

urlpatterns = router.urls
