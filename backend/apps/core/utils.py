from apps.courses.models import Course
from apps.instructors.models import Instructor
from apps.students.models import Student


def resolve_course(*, course_id=None, course=None, course_code=None) -> Course | None:
    if course_id is not None:
        return Course.objects.filter(pk=course_id).first()
    if course_code:
        match = Course.objects.filter(code__iexact=str(course_code).strip()).first()
        if match:
            return match
    if course is not None:
        raw = str(course).strip()
        if raw.isdigit():
            match = Course.objects.filter(pk=int(raw)).first()
            if match:
                return match
        return Course.objects.filter(code__iexact=raw).first() or Course.objects.filter(title__iexact=raw).first()
    return None


def resolve_student(*, student_id=None, student=None, student_code=None) -> Student | None:
    if student_id is not None and str(student_id).isdigit():
        match = Student.objects.filter(pk=int(student_id)).first()
        if match:
            return match
    for candidate in (student_code, student_id, student):
        if not candidate:
            continue
        raw = str(candidate).strip()
        if raw.isdigit():
            match = Student.objects.filter(pk=int(raw)).first()
            if match:
                return match
        match = Student.objects.filter(student_id__iexact=raw).first() or Student.objects.filter(full_name__iexact=raw).first()
        if match:
            return match
    return None


def resolve_instructor(*, instructor_id=None, instructor=None) -> Instructor | None:
    if instructor_id is not None:
        return Instructor.objects.filter(pk=instructor_id).first()
    if instructor is not None:
        raw = str(instructor).strip()
        if raw.isdigit():
            match = Instructor.objects.filter(pk=int(raw)).first()
            if match:
                return match
        return Instructor.objects.filter(full_name__iexact=raw).first()
    return None
