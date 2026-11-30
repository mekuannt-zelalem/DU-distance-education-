from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.test import TestCase
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.academics.models import Department, Program
from apps.core.models import AuditLog
from apps.courses.models import Course, CourseOffering
from apps.instructors.models import Instructor
from apps.students.models import Student

User = get_user_model()


class HealthCheckTests(TestCase):
    def test_health_check_returns_success(self):
        response = self.client.get("/api/v1/health/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["success"])


class FullBackendWorkflowTests(APITestCase):
    def setUp(self):
        self.dept = Department.objects.create(name="Computer Science", code="CS")
        self.program = Program.objects.create(name="BSc Computer Science", department=self.dept)

        self.admin_user = User.objects.create_user(
            username="admin", email="admin@du.edu.et", password="StrongPass!123", role=User.Role.SUPER_ADMIN
        )
        self.dept_head_user = User.objects.create_user(
            username="head", email="head@du.edu.et", password="StrongPass!123", role=User.Role.DEPARTMENT_HEAD
        )
        self.registrar_user = User.objects.create_user(
            username="registrar", email="registrar@du.edu.et", password="StrongPass!123", role=User.Role.REGISTRAR
        )
        self.finance_user = User.objects.create_user(
            username="finance", email="finance@du.edu.et", password="StrongPass!123", role=User.Role.FINANCE
        )
        self.instructor_user = User.objects.create_user(
            username="inst", email="inst@du.edu.et", password="StrongPass!123",
            first_name="Martha", last_name="Tesfaye", role=User.Role.INSTRUCTOR,
        )
        self.instructor = Instructor.objects.create(
            user=self.instructor_user, full_name="Martha Tesfaye", email="inst@du.edu.et", department=self.dept
        )
        self.student_user = User.objects.create_user(
            username="stud1", email="stud1@du.edu.et", password="StrongPass!123",
            first_name="Abel", last_name="Tadesse", role=User.Role.STUDENT,
        )
        self.student = Student.objects.create(
            user=self.student_user, student_id="DU-2026-001", full_name="Abel Tadesse",
            email="stud1@du.edu.et", program=self.program,
        )
        self.other_student_user = User.objects.create_user(
            username="stud2", email="stud2@du.edu.et", password="StrongPass!123", role=User.Role.STUDENT
        )
        self.other_student = Student.objects.create(
            user=self.other_student_user, student_id="DU-2026-002", full_name="Hana Bekele",
            email="stud2@du.edu.et", program=self.program,
        )
        self.course = Course.objects.create(
            code="CS301", title="Database Management Systems", department=self.dept, instructor=self.instructor
        )
        self.offering = CourseOffering.objects.create(
            course=self.course, academic_year="2026", term="Semester 1", section="A", instructor=self.instructor
        )

    def test_instructor_course_catalog_is_limited_to_their_department(self):
        other_department = Department.objects.create(name="Management", code="MGMT")
        Course.objects.create(
            code="MGMT101",
            title="Principles of Management",
            department=other_department,
        )

        self.client.force_authenticate(user=self.instructor_user)
        instructor_courses = self.client.get("/api/v1/courses/")
        self.assertEqual(instructor_courses.status_code, status.HTTP_200_OK)
        self.assertEqual(
            {course["code"] for course in instructor_courses.data},
            {"CS301"},
        )

        self.client.force_authenticate(user=self.admin_user)
        admin_courses = self.client.get("/api/v1/courses/")
        self.assertEqual(admin_courses.status_code, status.HTTP_200_OK)
        self.assertEqual(
            {course["code"] for course in admin_courses.data},
            {"CS301", "MGMT101"},
        )

    def test_auth_token_login_me_and_logout_revocation(self):
        reg_resp = self.client.post(
            "/api/v1/auth/register/",
            {"name": "New Learner", "email": "new@du.edu.et", "password": "VerySafePassword!9"},
            format="json",
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reg_resp.data["role"], "Student")

        login_resp = self.client.post(
            "/api/v1/auth/token/",
            {"email": "stud1@du.edu.et", "password": "StrongPass!123"},
            format="json",
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        token = login_resp.data["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        me_resp = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data["email"], "stud1@du.edu.et")

        logout_resp = self.client.post("/api/v1/auth/logout/")
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        revoked_resp = self.client.get("/api/v1/auth/me/")
        self.assertEqual(revoked_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_enrollments_assignments_exams_grading_attendance_and_audit(self):
        # Student requests enrollment
        self.client.force_authenticate(user=self.student_user)
        enr_resp = self.client.post(
            "/api/v1/enrollments/",
            {"student": self.student.id, "course": self.course.id, "offering": self.offering.id},
            format="json",
        )
        self.assertEqual(enr_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(enr_resp.data["status"], "PENDING")

        # Registrar approves enrollment
        self.client.force_authenticate(user=self.registrar_user)
        approve_enr = self.client.patch(
            f"/api/v1/enrollments/{enr_resp.data['id']}/",
            {"status": "APPROVED"},
            format="json",
        )
        self.assertEqual(approve_enr.status_code, status.HTTP_200_OK)
        self.assertEqual(approve_enr.data["status"], "APPROVED")

        # Instructor creates assignment & exam, grades submission, submits pending grade, records attendance
        self.client.force_authenticate(user=self.instructor_user)
        asg_resp = self.client.post(
            "/api/v1/assignments/",
            {"course": "CS301", "title": "ER Diagram Exercise", "dueDate": (timezone.now() + timedelta(days=3)).isoformat()},
            format="json",
        )
        self.assertEqual(asg_resp.status_code, status.HTTP_201_CREATED)

        exam_resp = self.client.post(
            "/api/v1/exams/",
            {"course": "CS301", "title": "Midterm Exam", "type": "Midterm", "durationMinutes": 90},
            format="json",
        )
        self.assertEqual(exam_resp.status_code, status.HTTP_201_CREATED)

        grade_resp = self.client.post(
            "/api/v1/grades/",
            {"student": "DU-2026-001", "course": "CS301", "assessment": "Midterm", "score": 87, "outOf": 100},
            format="json",
        )
        self.assertEqual(grade_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(grade_resp.data["grade"], "A")
        self.assertEqual(grade_resp.data["status"], "Pending")

        # Instructor cannot publish directly; Department Head approves & publishes
        denied_pub = self.client.post(f"/api/v1/grades/{grade_resp.data['id']}/publish/")
        self.assertEqual(denied_pub.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.dept_head_user)
        pub_resp = self.client.post(f"/api/v1/grades/{grade_resp.data['id']}/publish/")
        self.assertEqual(pub_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(pub_resp.data["status"], "Published")

        # Attendance
        self.client.force_authenticate(user=self.instructor_user)
        att_resp = self.client.post(
            "/api/v1/attendance/",
            {"student": "DU-2026-001", "course": "CS301", "attended": 9, "sessions": 10},
            format="json",
        )
        self.assertEqual(att_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(att_resp.data["status"], "Good")

        # Student submits assignment and exam attempt, and views published grade
        self.client.force_authenticate(user=self.student_user)
        sub_resp = self.client.post(
            "/api/v1/assignment-submissions/",
            {"assignment": asg_resp.data["id"], "student": self.student.id, "submission_text": "Attached ERD"},
            format="json",
        )
        self.assertEqual(sub_resp.status_code, status.HTTP_201_CREATED)

        att_exam = self.client.post(
            "/api/v1/exam-attempts/",
            {"exam": exam_resp.data["id"], "student": self.student.id, "answers": {"q1": "B"}},
            format="json",
        )
        self.assertEqual(att_exam.status_code, status.HTTP_201_CREATED)

        grades_list = self.client.get("/api/v1/grades/")
        self.assertEqual(len(grades_list.data), 1)
        self.assertTrue(AuditLog.objects.filter(action="PUBLISH_GRADE").exists())

    def test_finance_communication_notifications_and_reports(self):
        # Finance creates invoice
        self.client.force_authenticate(user=self.finance_user)
        inv_resp = self.client.post(
            "/api/v1/invoices/",
            {"student": "DU-2026-001", "description": "Tuition Fee", "amount": "4500.00"},
            format="json",
        )
        self.assertEqual(inv_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(inv_resp.data["status"], "Pending")

        # Student submits payment (only sees own invoice)
        self.client.force_authenticate(user=self.student_user)
        pay_resp = self.client.post(
            "/api/v1/payments/",
            {
                "invoice": inv_resp.data["id"],
                "student": self.student.id,
                "amount": "4500.00",
                "payment_method": "BANK_TRANSFER",
                "reference_number": "CBE-998877",
            },
            format="json",
        )
        self.assertEqual(pay_resp.status_code, status.HTTP_201_CREATED)

        # Other student cannot see Abel's invoice
        self.client.force_authenticate(user=self.other_student_user)
        other_inv = self.client.get("/api/v1/invoices/")
        self.assertEqual(len(other_inv.data), 0)

        # Finance verifies payment -> invoice automatically verified
        self.client.force_authenticate(user=self.finance_user)
        verify_pay = self.client.post(f"/api/v1/payments/{pay_resp.data['id']}/verify/")
        self.assertEqual(verify_pay.status_code, status.HTTP_200_OK)
        self.assertEqual(verify_pay.data["status"], "VERIFIED")
        inv_check = self.client.get(f"/api/v1/invoices/{inv_resp.data['id']}/")
        self.assertEqual(inv_check.data["status"], "Verified")

        # Communication: announcement + discussion + reply
        self.client.force_authenticate(user=self.admin_user)
        ann_resp = self.client.post(
            "/api/v1/announcements/",
            {"title": "Semester Open", "body": "Welcome!", "audience": "All users", "pinned": True},
            format="json",
        )
        self.assertEqual(ann_resp.status_code, status.HTTP_201_CREATED)

        notif_resp = self.client.post(
            "/api/v1/notifications/",
            {"recipient": self.student_user.id, "title": "Payment Confirmed", "message": "Verified!", "category": "FINANCE"},
            format="json",
        )
        self.assertEqual(notif_resp.status_code, status.HTTP_201_CREATED)

        self.client.force_authenticate(user=self.student_user)
        thread_resp = self.client.post(
            "/api/v1/discussions/",
            {"course": self.course.id, "title": "Question on Normalization", "body": "BCNF vs 3NF?"},
            format="json",
        )
        self.assertEqual(thread_resp.status_code, status.HTTP_201_CREATED)
        reply_resp = self.client.post(
            f"/api/v1/discussions/{thread_resp.data['id']}/reply/",
            {"body": "BCNF requires every determinant to be a superkey."},
            format="json",
        )
        self.assertEqual(reply_resp.status_code, status.HTTP_201_CREATED)

        mark_read = self.client.post(f"/api/v1/notifications/{notif_resp.data['id']}/mark-read/")
        self.assertEqual(mark_read.status_code, status.HTTP_200_OK)
        self.assertTrue(mark_read.data["isRead"])

        # Reports summary & snapshot
        self.client.force_authenticate(user=self.admin_user)
        summary_resp = self.client.get("/api/v1/reports/summary/")
        self.assertEqual(summary_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(summary_resp.data["finance"]["verifiedTotal"], 4500.0)

        snap_resp = self.client.post(
            "/api/v1/reports/",
            {"title": "Q4 Summary", "reportType": "FINANCE"},
            format="json",
        )
        self.assertEqual(snap_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(snap_resp.data["summary"]["finance"]["verifiedTotal"], 4500.0)
