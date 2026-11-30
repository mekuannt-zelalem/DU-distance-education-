import type {
  Announcement, Assignment, AttendanceRecord, CourseRecord, Department, Enrollment, Exam, GradeRecord,
  Instructor, Invoice, LearningCourse, LiveClass, Program
} from "../types";
import {
  announcements, assignments, attendance, departments, enrollments, exams, grades,
  instructors, invoices, learningCourses, liveClasses, programs
} from "./academics";
import { createResource } from "./resource";
import {
  assignmentToApi, departmentToApi, enrollmentToApi, examToApi, instructorToApi,
  mapDepartmentApi, mapEnrollmentApi, mapInstructorApi, mapProgramApi, programToApi
} from "./mappers";

/** Keep the numeric primary key usable while the UI treats ids as strings. */
const asApi = <T extends { id: string }>(raw: unknown): T => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return { ...r, id: String(r.id ?? "") } as unknown as T;
};

const examFromApi = (raw: unknown): Exam => {
  const exam = asApi<Exam>(raw);
  if ((exam.status as string) === "Pending Results") exam.status = "Pending results";
  return exam;
};

const attendanceFromApi = (raw: unknown): AttendanceRecord => {
  const record = asApi<AttendanceRecord>(raw);
  if ((record.status as string) === "At Risk") record.status = "At risk";
  return record;
};

/**
 * One resource per academic module. Endpoints match the Django REST API where
 * it already exists; the rest are the forward-looking paths for later phases.
 */
export const enrollmentResource = createResource<Enrollment>("enrollments", "/enrollments/", enrollments, {
  fromApi: mapEnrollmentApi,
  toApi: enrollmentToApi
});
export const assignmentResource = createResource<Assignment>("assignments", "/assignments/", assignments, {
  fromApi: asApi,
  toApi: assignmentToApi
});
export const gradeResource = createResource<GradeRecord>("grades", "/grades/", grades, { fromApi: asApi });
export const liveResource = createResource<LiveClass>("live-classes", "/live-classes/", liveClasses, { fromApi: asApi });
export const attendanceResource = createResource<AttendanceRecord>("attendance", "/attendance/", attendance, {
  fromApi: attendanceFromApi
});
export const invoiceResource = createResource<Invoice>("invoices", "/invoices/", invoices, { fromApi: asApi });
export const announcementResource = createResource<Announcement>("announcements", "/announcements/", announcements, { fromApi: asApi });
export const instructorResource = createResource<Instructor>("instructors", "/instructors/", instructors, {
  fromApi: mapInstructorApi,
  toApi: instructorToApi
});
export const departmentResource = createResource<Department>("departments", "/departments/", departments, {
  fromApi: mapDepartmentApi,
  toApi: departmentToApi
});
export const programResource = createResource<Program>("programs", "/programs/", programs, {
  fromApi: mapProgramApi,
  toApi: programToApi
});
export const learningResource = createResource<LearningCourse>("learning", "/learning/", learningCourses, { fromApi: asApi });
export const examResource = createResource<Exam>("exams", "/exams/", exams, {
  fromApi: examFromApi,
  toApi: examToApi
});

const courseFromApi = (raw: unknown): CourseRecord => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    id: String(r.id ?? ""),
    code: String(r.code ?? ""),
    title: String(r.title ?? ""),
    department: Number(r.department) || 0,
    departmentName: String(r.department_name ?? ""),
    instructor: Number(r.instructor) || 0,
    instructorName: String(r.instructor_name ?? ""),
    credits: Number(r.credits) || 0,
    students: Number(r.students) || 0,
    isActive: Boolean(r.is_active)
  };
};

export const courseResource = createResource<CourseRecord>("courses", "/courses/", [], {
  fromApi: courseFromApi
});
