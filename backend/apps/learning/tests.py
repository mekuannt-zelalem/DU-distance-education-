import shutil
import tempfile
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.academics.models import Department, Program
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from apps.instructors.models import Instructor
from apps.students.models import Student

from .models import CourseUnit, LearningMaterial, LessonProgress, LiveClass

User = get_user_model()


class LearningAndLiveClassesTests(APITestCase):
    def setUp(self):
        self.temp_media = tempfile.mkdtemp(prefix="dudems_media_")
        self.media_override = override_settings(MEDIA_ROOT=self.temp_media)
        self.media_override.enable()

        self.dept = Department.objects.create(name="Computer Science", code="CS")
        self.program = Program.objects.create(name="BSc Computer Science", department=self.dept)
        self.instructor_user = User.objects.create_user(
            username="martha",
            email="martha@du.edu.et",
            password="pass1234",
            first_name="Martha",
            last_name="Tesfaye",
            role=User.Role.INSTRUCTOR,
        )
        self.instructor = Instructor.objects.create(
            user=self.instructor_user,
            full_name="Martha Tesfaye",
            email="martha@du.edu.et",
            department=self.dept,
        )
        self.student_user = User.objects.create_user(
            username="abel",
            email="abel@du.edu.et",
            password="pass1234",
            first_name="Abel",
            last_name="Tadesse",
            role=User.Role.STUDENT,
        )
        self.student = Student.objects.create(
            user=self.student_user,
            student_id="DU-2026-001",
            full_name="Abel Tadesse",
            email="abel@du.edu.et",
            program=self.program,
        )
        self.course = Course.objects.create(
            code="CS305",
            title="Web Application Development",
            department=self.dept,
            instructor=self.instructor,
            credits=3,
        )
        self.unit1 = CourseUnit.objects.create(
            course=self.course,
            title="Modern JavaScript Refresher",
            description="ES modules and async patterns",
            order=1,
            duration_minutes=40,
        )
        self.unit2 = CourseUnit.objects.create(
            course=self.course,
            title="React Components and State",
            order=2,
            duration_minutes=55,
        )

    def tearDown(self):
        self.media_override.disable()
        shutil.rmtree(self.temp_media, ignore_errors=True)

    def test_instructor_can_create_unit_and_upload_validated_materials(self):
        self.client.force_authenticate(user=self.instructor_user)

        unit_resp = self.client.post(
            "/api/v1/learning-units/",
            {
                "course": self.course.id,
                "title": "REST API Integration",
                "description": "Connecting React Query to Django REST",
                "order": 3,
                "durationMinutes": 60,
            },
            format="json",
        )
        self.assertEqual(unit_resp.status_code, status.HTTP_201_CREATED)
        unit_id = unit_resp.data["id"]

        pdf = SimpleUploadedFile(
            "lecture-notes.pdf",
            b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n",
            content_type="application/pdf",
        )
        pdf_resp = self.client.post(
            "/api/v1/learning-materials/",
            {"unit": unit_id, "title": "API Notes PDF", "materialType": "DOCUMENT", "file": pdf},
            format="multipart",
        )
        self.assertEqual(pdf_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(pdf_resp.data["originalFilename"], "lecture-notes.pdf")
        self.assertIn("learning/materials/cs305/", pdf_resp.data["fileUrl"])

        mp4 = SimpleUploadedFile(
            "lesson-video.mp4",
            b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom",
            content_type="video/mp4",
        )
        vid_resp = self.client.post(
            "/api/v1/learning-materials/",
            {
                "unit": unit_id,
                "title": "Walkthrough Video",
                "materialType": "VIDEO",
                "file": mp4,
                "durationSeconds": 900,
            },
            format="multipart",
        )
        self.assertEqual(vid_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(vid_resp.data["materialType"], "VIDEO")
        self.assertEqual(LearningMaterial.objects.filter(unit_id=unit_id).count(), 2)

    def test_upload_validation_rejects_bad_extension_spoofed_magic_mismatch_and_oversize(self):
        self.client.force_authenticate(user=self.instructor_user)

        exe = SimpleUploadedFile("malware.exe", b"MZ\x90\x00", content_type="application/octet-stream")
        resp_ext = self.client.post(
            "/api/v1/learning-materials/",
            {"unit": self.unit1.id, "title": "Bad", "materialType": "DOCUMENT", "file": exe},
            format="multipart",
        )
        self.assertEqual(resp_ext.status_code, status.HTTP_400_BAD_REQUEST)

        spoofed_pdf = SimpleUploadedFile("fake.pdf", b"NOT_A_PDF_HEADER", content_type="application/pdf")
        resp_magic = self.client.post(
            "/api/v1/learning-materials/",
            {"unit": self.unit1.id, "title": "Spoofed", "materialType": "DOCUMENT", "file": spoofed_pdf},
            format="multipart",
        )
        self.assertEqual(resp_magic.status_code, status.HTTP_400_BAD_REQUEST)

        valid_pdf = SimpleUploadedFile("slides.pdf", b"%PDF-1.7\n...", content_type="application/pdf")
        resp_mismatch = self.client.post(
            "/api/v1/learning-materials/",
            {"unit": self.unit1.id, "title": "Wrong Category", "materialType": "VIDEO", "file": valid_pdf},
            format="multipart",
        )
        self.assertEqual(resp_mismatch.status_code, status.HTTP_400_BAD_REQUEST)

        with override_settings(LEARNING_MAX_DOCUMENT_MB=0):
            resp_size = self.client.post(
                "/api/v1/learning-materials/",
                {
                    "unit": self.unit1.id,
                    "title": "Too Big",
                    "materialType": "DOCUMENT",
                    "file": SimpleUploadedFile("big.pdf", b"%PDF-1.7\n...", content_type="application/pdf"),
                },
                format="multipart",
            )
            self.assertEqual(resp_size.status_code, status.HTTP_400_BAD_REQUEST)

    def test_student_progress_tracking_and_learning_endpoint(self):
        self.client.force_authenticate(user=self.student_user)

        # Student cannot create units
        denied = self.client.post(
            "/api/v1/learning-units/",
            {"course": self.course.id, "title": "Unauthorized", "order": 9},
            format="json",
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        # Track partial video progress on unit 1, then complete it
        track_partial = self.client.post(
            "/api/v1/learning-progress/track/",
            {"unit": self.unit1.id, "completionPercent": 50, "lastPositionSeconds": 320},
            format="json",
        )
        self.assertEqual(track_partial.status_code, status.HTTP_200_OK)
        self.assertEqual(track_partial.data["courseProgress"], 25)

        track_done = self.client.post(
            "/api/v1/learning-progress/track/",
            {"unit": self.unit1.id, "status": LessonProgress.Status.COMPLETED, "lastPositionSeconds": 640},
            format="json",
        )
        self.assertEqual(track_done.status_code, status.HTTP_200_OK)
        self.assertEqual(track_done.data["progress"]["completionPercent"], 100)
        self.assertEqual(track_done.data["courseProgress"], 50)

        Enrollment.objects.create(
            student=self.student,
            course=self.course,
            status=Enrollment.Status.APPROVED,
        )
        learning_resp = self.client.get("/api/v1/learning/")
        self.assertEqual(learning_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(learning_resp.data), 1)
        course_payload = learning_resp.data[0]
        self.assertEqual(course_payload["code"], "CS305")
        self.assertEqual(course_payload["progress"], 50)
        self.assertEqual(course_payload["lessons"][0]["status"], "Completed")
        self.assertEqual(course_payload["lessons"][1]["status"], "In progress")

    def test_instructor_learning_center_is_scoped_to_department(self):
        other_department = Department.objects.create(name="Management", code="MGMT")
        other_course = Course.objects.create(
            code="MGMT101",
            title="Principles of Management",
            department=other_department,
        )
        other_unit = CourseUnit.objects.create(
            course=other_course,
            title="Management fundamentals",
            order=1,
        )
        self.client.force_authenticate(user=self.instructor_user)

        learning_resp = self.client.get("/api/v1/learning/")
        self.assertEqual(learning_resp.status_code, status.HTTP_200_OK)
        self.assertEqual({course["code"] for course in learning_resp.data}, {"CS305"})

        unit_resp = self.client.post(
            "/api/v1/learning-units/",
            {"course": other_course.id, "title": "Unauthorized unit", "order": 2},
            format="json",
        )
        self.assertEqual(unit_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("course", unit_resp.data)

        material_resp = self.client.post(
            "/api/v1/learning-materials/",
            {
                "unit": other_unit.id,
                "title": "Unauthorized material",
                "materialType": "LINK",
                "externalUrl": "https://example.edu/resource",
            },
            format="json",
        )
        self.assertEqual(material_resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("unit", material_resp.data)

    def test_jitsi_live_class_scheduling_and_lifecycle(self):
        self.client.force_authenticate(user=self.instructor_user)

        start_at = timezone.now() + timedelta(hours=3)
        create_resp = self.client.post(
            "/api/v1/live-classes/",
            {
                "title": "React State & Hooks Workshop",
                "course": "CS305",
                "scheduledStart": start_at.isoformat(),
                "durationMinutes": 90,
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        session = create_resp.data
        self.assertEqual(session["courseCode"], "CS305")
        self.assertEqual(session["platform"], "Jitsi Meet")
        self.assertEqual(session["status"], "Upcoming")
        self.assertTrue(session["jitsiRoomName"].startswith("du-dems-cs305-"))
        self.assertTrue(session["joinUrl"].startswith("https://meet.jit.si/"))

        start_resp = self.client.post(f"/api/v1/live-classes/{session['id']}/start/")
        self.assertEqual(start_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(start_resp.data["status"], "Live")

        end_resp = self.client.post(
            f"/api/v1/live-classes/{session['id']}/end/",
            {"recordingUrl": "https://cdn.du.edu.et/recordings/cs305-hooks.mp4"},
            format="json",
        )
        self.assertEqual(end_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(end_resp.data["status"], "Ended")
        self.assertEqual(end_resp.data["recordingUrl"], "https://cdn.du.edu.et/recordings/cs305-hooks.mp4")

        # Students can list live classes, but cannot schedule or mutate them
        self.client.force_authenticate(user=self.student_user)
        list_resp = self.client.get("/api/v1/live-classes/")
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_resp.data), 1)
        self.assertEqual(LiveClass.objects.count(), 1)

        student_post = self.client.post(
            "/api/v1/live-classes/",
            {"title": "Unauthorized", "course": "CS305"},
            format="json",
        )
        self.assertEqual(student_post.status_code, status.HTTP_403_FORBIDDEN)
