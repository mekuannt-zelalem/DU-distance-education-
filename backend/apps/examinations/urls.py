from rest_framework.routers import DefaultRouter

from .views import ExamAttemptViewSet, ExamViewSet

router = DefaultRouter()
router.register("exams", ExamViewSet, basename="exams")
router.register("exam-attempts", ExamAttemptViewSet, basename="exam-attempts")

urlpatterns = router.urls
