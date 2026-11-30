"""Seed realistic demo data for local development.

Run from the backend directory:
    python manage.py shell < seed_demo.py
"""
from datetime import timedelta

from django.utils import timezone

from apps.academics.models import Department, Program
from apps.assignments.models import Assignment, AssignmentSubmission
from apps.attendance.models import AttendanceRecord
from apps.communication.models import Announcement
from apps.communication.models import DiscussionThread
from apps.courses.models import Course, CourseOffering
from apps.enrollments.models import Enrollment
from apps.examinations.models import Exam, ExamAttempt
from apps.finance.models import Invoice, Payment
from apps.grading.models import GradeRecord
from apps.instructors.models import Instructor
from apps.learning.models import CourseUnit, LearningMaterial, LessonProgress, LiveClass
from apps.students.models import Student
from django.contrib.auth import get_user_model

User = get_user_model()
now = timezone.now()

# --- Departments -------------------------------------------------------------
departments = {}
for name, code, head in [
    ("Computer Science", "CS", "Dr. Yared Bekele"),
    ("Management", "MGMT", "Dr. Selamawit Girma"),
    ("Accounting", "ACC", "Dr. Henok Tadesse"),
    ("Economics", "ECO", "Dr. Bethlehem Alemu"),
]:
    departments[name], _ = Department.objects.update_or_create(
        code=code, defaults={"name": name, "head_name": head, "is_active": True}
    )

# --- Programs -----------------------------------------------------------------
programs = {}
for name, dept_name, level, years in [
    ("BSc Computer Science", "Computer Science", "UNDERGRADUATE", 4),
    ("BSc Software Engineering", "Computer Science", "UNDERGRADUATE", 4),
    ("BA Management", "Management", "UNDERGRADUATE", 4),
    ("MBA", "Management", "POSTGRADUATE", 2),
    ("BCom Accounting", "Accounting", "UNDERGRADUATE", 4),
    ("MSc Economics", "Economics", "POSTGRADUATE", 2),
]:
    programs[name], _ = Program.objects.update_or_create(
        name=name,
        defaults={
            "department": departments[dept_name],
            "level": level,
            "duration_years": years,
            "is_active": True,
        },
    )

# --- Instructors --------------------------------------------------------------
# Every instructor needs a linked login account, otherwise they appear in the
# directory but cannot sign in to their own dashboard. They sign in with their
# email and this temporary password, then change it from the portal.
DEFAULT_INSTRUCTOR_PASSWORD = "Instructor@2026"


def ensure_instructor_user(full_name: str, email: str):
    """Return the instructor's login account, creating one when missing."""
    email = email.strip().lower()
    user = User.objects.filter(email__iexact=email).first()
    if user:
        return user
    parts = full_name.strip().split(None, 1)
    base_username = email.split("@")[0][:120]
    username = base_username
    suffix = 1
    while User.objects.filter(username=username).exists():
        username = f"{base_username}_{suffix}"
        suffix += 1
    return User.objects.create_user(
        username=username,
        email=email,
        password=DEFAULT_INSTRUCTOR_PASSWORD,
        first_name=parts[0],
        last_name=parts[1] if len(parts) > 1 else "",
        role=User.Role.INSTRUCTOR,
    )


instructors = {}
for full_name, email, title, dept_name, status in [
    ("Dr. Yared Bekele", "yared.bekele@du.edu.et", "Professor", "Computer Science", "ACTIVE"),
    ("Martha Tesfaye", "martha.tesfaye@du.edu.et", "Senior Lecturer", "Computer Science", "ACTIVE"),
    ("Kassa Girma", "kassa.girma@du.edu.et", "Lecturer", "Computer Science", "ACTIVE"),
    ("Selamawit Girma", "selamawit.girma@du.edu.et", "Associate Professor", "Management", "ACTIVE"),
    ("Dawit Haile", "dawit.haile@du.edu.et", "Lecturer", "Management", "ON_LEAVE"),
    ("Henok Tadesse", "henok.tadesse@du.edu.et", "Assistant Professor", "Accounting", "ACTIVE"),
    (" Bethlehem Alemu", "bethlehem.alemu@du.edu.et", "Senior Lecturer", "Economics", "ACTIVE"),
    ("Fitsum Bekele", "fitsum.bekele@du.edu.et", "Lecturer", "Economics", "ACTIVE"),
]:
    instructors[full_name], _ = Instructor.objects.update_or_create(
        email=email,
        defaults={
            "user": ensure_instructor_user(full_name, email),
            "full_name": full_name.strip(),
            "academic_title": title,
            "department": departments[dept_name],
            "status": status,
        },
    )

# Repair instructors that were created without a login account (legacy rows,
# e.g. records added before the account-linking fix).
linked_instructors = 0
for instructor in Instructor.objects.filter(user__isnull=True):
    instructor.user = ensure_instructor_user(instructor.full_name, instructor.email)
    instructor.save(update_fields=["user"])
    linked_instructors += 1
print(f"Instructor login accounts linked: {linked_instructors} (password: {DEFAULT_INSTRUCTOR_PASSWORD})")

# --- Courses + offerings ------------------------------------------------------
courses = {}
for code, title, dept_name, instructor_name, credits in [
    ("CS101", "Introduction to Programming", "Computer Science", "Martha Tesfaye", 3),
    ("CS201", "Data Structures and Algorithms", "Computer Science", "Kassa Girma", 4),
    ("CS305", "Database Systems", "Computer Science", "Dr. Yared Bekele", 3),
    ("MGMT101", "Principles of Management", "Management", "Selamawit Girma", 3),
    ("MGMT220", "Strategic Management", "Management", "Selamawit Girma", 3),
    ("ACC101", "Financial Accounting", "Accounting", "Henok Tadesse", 3),
    ("ACC230", "Auditing and Assurance", "Accounting", "Henok Tadesse", 4),
    ("ECO101", "Microeconomics", "Economics", "Bethlehem Alemu", 3),
    ("ECO210", "Development Economics", "Economics", "Fitsum Bekele", 3),
]:
    course, _ = Course.objects.update_or_create(
        code=code,
        defaults={
            "title": title,
            "department": departments[dept_name],
            "instructor": instructors.get(instructor_name),
            "credits": credits,
            "is_active": True,
        },
    )
    courses[code] = course
    CourseOffering.objects.update_or_create(
        course=course,
        academic_year="2026",
        term="Semester 1",
        section="A",
        defaults={"instructor": instructors.get(instructor_name), "capacity": 120, "is_active": True},
    )

# --- Students -----------------------------------------------------------------
students = []
student_specs = [
    ("Abel Tadesse", "abel.tadesse@du.edu.et", "BSc Computer Science", 2, "ACTIVE"),
    ("Hana Bekele", "hana.bekele@du.edu.et", "BSc Computer Science", 1, "ACTIVE"),
    ("Yonas Alemu", "yonas.alemu@du.edu.et", "BSc Software Engineering", 3, "ACTIVE"),
    ("Meron Girma", "meron.girma@du.edu.et", "BA Management", 2, "ACTIVE"),
    ("Samuel Haile", "samuel.haile@du.edu.et", "MBA", 1, "ACTIVE"),
    ("Rahel Tesfaye", "rahel.tesfaye@du.edu.et", "BCom Accounting", 2, "ACTIVE"),
    ("Dagmawi Kassa", "dagmawi.kassa@du.edu.et", "BCom Accounting", 1, "PENDING"),
    ("Sara Mengistu", "sara.mengistu@du.edu.et", "MSc Economics", 1, "ACTIVE"),
    ("Ephrem Wolde", "ephrem.wolde@du.edu.et", "BSc Computer Science", 4, "ACTIVE"),
    ("Liya Solomon", "liya.solomon@du.edu.et", "BA Management", 3, "INACTIVE"),
]
for index, (name, email, program_name, year, status) in enumerate(student_specs, start=1):
    student_id = f"DU-2026-{index:03d}"
    student, _ = Student.objects.update_or_create(
        student_id=student_id,
        defaults={
            "full_name": name,
            "email": email,
            "program": programs.get(program_name),
            "year_of_study": year,
            "status": status,
        },
    )
    students.append(student)

# --- Enrollments ---------------------------------------------------------------
enrollment_pairs = [
    ("DU-2026-001", "CS101"), ("DU-2026-001", "CS201"), ("DU-2026-001", "MGMT101"),
    ("DU-2026-002", "CS101"), ("DU-2026-002", "CS305"), ("DU-2026-002", "ECO101"),
    ("DU-2026-003", "CS201"), ("DU-2026-003", "CS305"),
    ("DU-2026-004", "MGMT101"), ("DU-2026-004", "MGMT220"), ("DU-2026-004", "ACC101"),
    ("DU-2026-005", "MGMT220"), ("DU-2026-005", "ACC230"),
    ("DU-2026-006", "ACC101"), ("DU-2026-006", "ACC230"), ("DU-2026-006", "ECO101"),
    ("DU-2026-007", "ACC101"),
    ("DU-2026-008", "ECO101"), ("DU-2026-008", "ECO210"),
    ("DU-2026-009", "CS101"), ("DU-2026-009", "CS201"), ("DU-2026-009", "ECO101"),
    ("DU-2026-010", "MGMT101"), ("DU-2026-010", "ECO210"),
]
student_by_code = {s.student_id: s for s in students}
status_cycle = [Enrollment.Status.APPROVED, Enrollment.Status.APPROVED, Enrollment.Status.PENDING, Enrollment.Status.WAITLISTED]
for index, (student_code, course_code) in enumerate(enrollment_pairs):
    Enrollment.objects.update_or_create(
        student=student_by_code[student_code],
        course=courses[course_code],
        defaults={"status": status_cycle[index % len(status_cycle)]},
    )

# --- Announcements --------------------------------------------------------------
admin = User.objects.filter(is_superuser=True).first()
for title, body, audience, pinned in [
    ("Welcome to the distance learning portal", "Your learning community is now open. Sign in to review your courses, materials and upcoming live classes for the new semester.", "All users", True),
    ("Live class schedule published", "The live class timetable for this semester is available. Please check your course pages for session times and joining links.", "Students & instructors", True),
    ("Semester learning resources", "Course materials for all first-year modules are being organized and will appear in your learning center shortly.", "Students", False),
    ("Grade approval deadlines", "Instructors are reminded to submit continuous assessment results before the approval window closes.", "Instructors", False),
    ("Payment verification update", "Verified payments are reflected in student accounts within one working day of confirmation.", "Students", False),
]:
    Announcement.objects.update_or_create(
        title=title,
        defaults={
            "body": body,
            "audience": audience,
            "author": admin,
            "author_name": "Dilla University",
            "pinned": pinned,
        },
    )

# --- Assignments ------------------------------------------------------------------
for course_code, title, days_ahead, max_score, status in [
    ("CS101", "Lab 1: Variables and loops", 5, 20, Assignment.Status.OPEN),
    ("CS101", "Mini project: CLI tool", 14, 50, Assignment.Status.OPEN),
    ("CS201", "Assignment 2: Trees and graphs", 9, 40, Assignment.Status.GRADING),
    ("MGMT101", "Case study: Apple Inc.", 7, 30, Assignment.Status.OPEN),
    ("ACC101", "Journal entries exercise", 4, 25, Assignment.Status.CLOSED),
]:
    assignment, _ = Assignment.objects.update_or_create(
        course=courses[course_code],
        title=title,
        defaults={
            "description": f"Complete {title} and submit before the deadline.",
            "due_date": now + timedelta(days=days_ahead),
            "max_score": max_score,
            "total_students": 10,
            "status": status,
            "created_by": admin,
        },
    )
    # A few submissions for grading queues.
    for student in students[:3]:
        AssignmentSubmission.objects.update_or_create(
            assignment=assignment,
            student=student,
            defaults={
                "submission_text": "Submitted work in progress.",
                "status": AssignmentSubmission.Status.GRADED if status == Assignment.Status.CLOSED else AssignmentSubmission.Status.SUBMITTED,
                "score": 85 if status == Assignment.Status.CLOSED else None,
                "graded_by": admin if status == Assignment.Status.CLOSED else None,
            },
        )

# --- Exams -------------------------------------------------------------------------
for course_code, title, exam_type, days_ahead, status in [
    ("CS101", "Midterm Examination", "MIDTERM", 10, Exam.Status.SCHEDULED),
    ("CS201", "Final Examination", "FINAL", 30, Exam.Status.DRAFT),
    ("MGMT101", "Quiz 3: Motivation theories", "QUIZ", 3, Exam.Status.SCHEDULED),
    ("ACC101", "Midterm Examination", "MIDTERM", -2, Exam.Status.PENDING_RESULTS),
]:
    Exam.objects.update_or_create(
        course=courses[course_code],
        title=title,
        defaults={
            "exam_type": exam_type,
            "scheduled_at": now + timedelta(days=days_ahead, hours=9),
            "duration_minutes": 90 if exam_type != "QUIZ" else 30,
            "total_marks": 50 if exam_type == "QUIZ" else 100,
            "instructions": "Answer all questions. Calculators are not allowed.",
            "status": status,
            "created_by": admin,
        },
    )

# --- Grades --------------------------------------------------------------------------
for student, course_code, assessment, score, status in [
    (students[0], "CS101", "Assignment 1", 18, GradeRecord.Status.PUBLISHED),
    (students[0], "CS101", "Quiz 1", 42, GradeRecord.Status.PUBLISHED),
    (students[1], "CS101", "Assignment 1", 15, GradeRecord.Status.PENDING),
    (students[3], "MGMT101", "Case study", 27, GradeRecord.Status.APPROVED),
    (students[5], "ACC101", "Journal entries", 22, GradeRecord.Status.PUBLISHED),
]:
    GradeRecord.objects.update_or_create(
        student=student,
        course=courses[course_code],
        assessment=assessment,
        defaults={
            "score": score,
            "out_of": 50 if assessment == "Quiz 1" else (25 if "Journal" in assessment else 20),
            "status": status,
            "submitted_by": admin,
        },
    )

# --- Attendance ------------------------------------------------------------------------
for index, student in enumerate(students[:8]):
    course_code = enrollment_pairs[index % len(enrollment_pairs)][1]
    attended = 7 + (index % 3)
    total = 10
    AttendanceRecord.objects.update_or_create(
        student=student,
        course=courses[course_code],
        defaults={
            "attended_sessions": attended,
            "total_sessions": total,
            "status": AttendanceRecord.derive_status(attended, total),
        },
    )

# --- Invoices + payments ------------------------------------------------------------------
for index, student in enumerate(students[:6]):
    invoice, _ = Invoice.objects.update_or_create(
        student=student,
        description="Tuition fee — Semester 1 2026",
        defaults={
            "amount": 15000 + index * 500,
            "due_date": (now + timedelta(days=20)).date(),
            "status": Invoice.Status.VERIFIED if index % 3 == 0 else (Invoice.Status.OVERDUE if index % 3 == 1 else Invoice.Status.PENDING),
            "created_by": admin,
        },
    )
    if index % 3 == 0:
        Payment.objects.update_or_create(
            invoice=invoice,
            reference_number=f"PAY-{student.student_id}-001",
            defaults={
                "student": student,
                "amount": invoice.amount,
                "payment_method": Payment.Method.BANK_TRANSFER,
                "status": Payment.Status.VERIFIED,
                "verified_by": admin,
                "verified_at": now,
            },
        )

# --- Live classes ---------------------------------------------------------------------------
for course_code, title, days_ahead, hours, status in [
    ("CS101", "Lecture: Intro to Python", -1, 10, LiveClass.Status.ENDED),
    ("CS101", "Lab session: Functions", 0, -2, LiveClass.Status.LIVE),
    ("MGMT101", "Guest lecture: Leadership", 2, 14, LiveClass.Status.UPCOMING),
    ("ACC101", "Review: Debits and credits", 4, 9, LiveClass.Status.UPCOMING),
]:
    LiveClass.objects.update_or_create(
        course=courses[course_code],
        title=title,
        defaults={
            "instructor": courses[course_code].instructor,
            "description": f"Live session for {title}.",
            "scheduled_start": now + timedelta(days=days_ahead, hours=hours),
            "duration_minutes": 60,
            "platform": "Jitsi Meet",
            "status": status,
            "created_by": admin,
        },
    )

# --- Learning units + progress ---------------------------------------------------------------
unit_specs = [
    ("CS101", "Getting started", "Install tools and write your first program.", 1, 30),
    ("CS101", "Variables and data types", "Learn how Python stores values.", 2, 45),
    ("CS101", "Control flow", "Conditionals and loops.", 3, 50),
    ("MGMT101", "Management fundamentals", "Roles and functions of management.", 1, 40),
]
units = []
for course_code, title, desc, order, minutes in unit_specs:
    unit, _ = CourseUnit.objects.update_or_create(
        course=courses[course_code],
        title=title,
        defaults={"description": desc, "order": order, "duration_minutes": minutes, "is_published": True},
    )
    units.append(unit)
    LearningMaterial.objects.update_or_create(
        unit=unit,
        title=f"{title} — slides",
        defaults={
            "material_type": "SLIDES",
            "external_url": "https://example.com/slides",
            "order": 1,
        },
    )

for index, student in enumerate(students[:4]):
    unit = units[index % len(units)]
    LessonProgress.objects.update_or_create(
        student=student,
        unit=unit,
        defaults={
            "status": LessonProgress.Status.COMPLETED if index < 2 else LessonProgress.Status.IN_PROGRESS,
            "completion_percent": 100 if index < 2 else 40 + index * 10,
        },
    )

# --- Discussion thread -------------------------------------------------------------------------
if admin:
    DiscussionThread.objects.update_or_create(
        course=courses["CS101"],
        title="Welcome to CS101 — introduce yourself",
        defaults={
            "author": admin,
            "body": "Use this thread to say hello and ask questions about the course.",
            "is_pinned": True,
        },
    )

print("Seed complete.")
print(f"  Departments: {Department.objects.count()}")
print(f"  Programs: {Program.objects.count()}")
print(f"  Instructors: {Instructor.objects.count()}")
print(f"  Courses: {Course.objects.count()}")
print(f"  Students: {Student.objects.count()}")
print(f"  Enrollments: {Enrollment.objects.count()}")
print(f"  Announcements: {Announcement.objects.count()}")
print(f"  Assignments: {Assignment.objects.count()}")
print(f"  Exams: {Exam.objects.count()}")
print(f"  GradeRecords: {GradeRecord.objects.count()}")
print(f"  AttendanceRecords: {AttendanceRecord.objects.count()}")
print(f"  Invoices: {Invoice.objects.count()}")
print(f"  LiveClasses: {LiveClass.objects.count()}")
print(f"  CourseUnits: {CourseUnit.objects.count()}")
