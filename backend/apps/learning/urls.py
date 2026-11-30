from django.urls import path
from rest_framework.routers import DefaultRouter

from .ai_tutor import AskTutorView, GenerateQuizView, SummarizeUnitView
from .views import (
    CourseUnitViewSet,
    LearningCourseViewSet,
    LearningMaterialViewSet,
    LessonProgressViewSet,
    LiveClassViewSet,
)

router = DefaultRouter()
router.register("learning", LearningCourseViewSet, basename="learning")
router.register("learning-units", CourseUnitViewSet, basename="learning-units")
router.register("learning-materials", LearningMaterialViewSet, basename="learning-materials")
router.register("learning-progress", LessonProgressViewSet, basename="learning-progress")
router.register("live-classes", LiveClassViewSet, basename="live-classes")

urlpatterns = router.urls + [
    path("ai-tutor/summarize/", SummarizeUnitView.as_view(), name="ai-tutor-summarize"),
    path("ai-tutor/ask/", AskTutorView.as_view(), name="ai-tutor-ask"),
    path("ai-tutor/quiz/", GenerateQuizView.as_view(), name="ai-tutor-quiz"),
]
