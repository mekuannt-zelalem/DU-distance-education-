from rest_framework.routers import DefaultRouter

from .views import DepartmentViewSet, ProgramViewSet

router = DefaultRouter()
router.register("departments", DepartmentViewSet, basename="departments")
router.register("programs", ProgramViewSet, basename="programs")

urlpatterns = router.urls
