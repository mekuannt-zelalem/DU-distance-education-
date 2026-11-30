import { api } from "./api";
import type { Department, Enrollment, Instructor, Program, Student } from "../types";

/**
 * Adapters between the Django REST API (snake_case models) and the camelCase
 * shapes the React components render. Read mappers normalize list payloads;
 * write mappers translate UI records back into API payloads, resolving
 * foreign keys by name/code where the UI only carries display strings.
 */

const rec = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

const str = (value: unknown): string => (value === null || value === undefined ? "" : String(value));
const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const defined = (obj: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ""));

const INSTRUCTOR_STATUS: Record<string, string> = { ACTIVE: "Active", ON_LEAVE: "On leave" };
const ENROLLMENT_STATUS: Record<string, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WAITLISTED: "Waitlisted"
};
const ENROLLMENT_STATUS_CODE: Record<string, string> = {
  Pending: "PENDING",
  Approved: "APPROVED",
  Rejected: "REJECTED",
  Waitlisted: "WAITLISTED"
};
const PROGRAM_LEVEL: Record<string, string> = { UNDERGRADUATE: "Undergraduate", POSTGRADUATE: "Postgraduate" };
const PROGRAM_LEVEL_CODE: Record<string, string> = { Undergraduate: "UNDERGRADUATE", Postgraduate: "POSTGRADUATE" };
const INSTRUCTOR_STATUS_CODE: Record<string, string> = { Active: "ACTIVE", "On leave": "ON_LEAVE", "On Leave": "ON_LEAVE" };

function formatDate(value: unknown): string {
  if (!value) return "";
  const date = new Date(str(value));
  if (Number.isNaN(date.getTime())) return str(value);
  return date.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
}

async function getList(path: string): Promise<Record<string, unknown>[]> {
  const { data } = await api.get(path);
  const rows = Array.isArray(data) ? data : (data?.results ?? []);
  return rows.map(rec);
}

async function findDepartmentId(name?: unknown): Promise<number | undefined> {
  const query = str(name).trim().toLowerCase();
  if (!query) return undefined;
  const rows = await getList("/departments/");
  const hit =
    rows.find(r => str(r.name).toLowerCase() === query || str(r.code).toLowerCase() === query) ??
    rows.find(r => str(r.name).toLowerCase().includes(query) || query.includes(str(r.name).toLowerCase()));
  return hit ? num(hit.id) : undefined;
}

export async function findProgramId(name?: unknown): Promise<number | undefined> {
  const query = str(name).trim().toLowerCase();
  if (!query) return undefined;
  const rows = await getList("/programs/");
  const hit =
    rows.find(r => str(r.name).toLowerCase() === query) ??
    rows.find(r => str(r.department_name).toLowerCase() === query) ??
    rows.find(r => str(r.name).toLowerCase().includes(query) || str(r.department_name).toLowerCase().includes(query));
  return hit ? num(hit.id) : undefined;
}

async function findCoursePk(code?: unknown, title?: unknown): Promise<number | undefined> {
  const codeQuery = str(code).trim().toLowerCase();
  const titleQuery = str(title).trim().toLowerCase();
  if (!codeQuery && !titleQuery) return undefined;
  const rows = await getList("/courses/");
  const hit =
    (codeQuery ? rows.find(r => str(r.code).toLowerCase() === codeQuery) : undefined) ??
    (titleQuery ? rows.find(r => str(r.title).toLowerCase() === titleQuery) : undefined) ??
    (codeQuery ? rows.find(r => str(r.code).toLowerCase().includes(codeQuery) || str(r.title).toLowerCase().includes(codeQuery)) : undefined) ??
    (titleQuery ? rows.find(r => str(r.title).toLowerCase().includes(titleQuery)) : undefined);
  return hit ? num(hit.id) : undefined;
}

async function findStudentPk(name?: unknown, code?: unknown): Promise<number | undefined> {
  const nameQuery = str(name).trim().toLowerCase();
  const codeQuery = str(code).trim().toLowerCase();
  if (!nameQuery && !codeQuery) return undefined;
  const rows = await getList("/students/");
  const hit =
    (codeQuery ? rows.find(r => str(r.student_id).toLowerCase() === codeQuery) : undefined) ??
    (nameQuery ? rows.find(r => str(r.full_name).toLowerCase() === nameQuery) : undefined) ??
    (nameQuery ? rows.find(r => str(r.full_name).toLowerCase().includes(nameQuery)) : undefined);
  return hit ? num(hit.id) : undefined;
}

/* ---------------------------------- reads --------------------------------- */

export function mapStudentApi(raw: unknown): Student {
  const r = rec(raw);
  return {
    id: str(r.student_id) || str(r.id),
    name: str(r.full_name),
    email: str(r.email),
    program: str(r.program_name),
    status: str(r.status) || "Pending",
    year: str(r.year) || `Year ${num(r.year_of_study) || 1}`
  };
}

export function mapInstructorApi(raw: unknown): Instructor {
  const r = rec(raw);
  const statusCode = str(r.status).toUpperCase();
  return {
    id: str(r.id),
    name: str(r.full_name),
    title: str(r.academic_title),
    department: str(r.department_name),
    email: str(r.email),
    courses: num(r.courses),
    learners: num(r.learners),
    status: (INSTRUCTOR_STATUS[statusCode] as Instructor["status"]) ?? "Active"
  };
}

export function mapDepartmentApi(raw: unknown): Department {
  const r = rec(raw);
  return {
    id: str(r.id),
    name: str(r.name),
    code: str(r.code),
    head: str(r.head_name),
    instructors: num(r.instructors),
    courses: num(r.courses),
    students: num(r.students),
    progress: r.is_active ? 100 : 0
  };
}

export function mapProgramApi(raw: unknown): Program {
  const r = rec(raw);
  const levelCode = str(r.level).toUpperCase();
  const years = num(r.duration_years) || 4;
  return {
    id: str(r.id),
    name: str(r.name),
    department: str(r.department_name),
    level: (PROGRAM_LEVEL[levelCode] as Program["level"]) ?? "Undergraduate",
    duration: str(r.duration) || `${years} years`,
    students: num(r.students),
    status: r.is_active ? "Active" : "Under review"
  };
}

export function mapEnrollmentApi(raw: unknown): Enrollment {
  const r = rec(raw);
  const statusCode = str(r.status).toUpperCase();
  const mapped = {
    id: str(r.id),
    student: str(r.student_name),
    studentId: str(r.student_code),
    course: str(r.course_title),
    courseCode: str(r.course_code),
    program: "",
    date: formatDate(r.requested_at),
    status: (ENROLLMENT_STATUS[statusCode] as Enrollment["status"]) ?? "Pending"
  } as Enrollment & { _studentPk?: number; _coursePk?: number; _offeringPk?: number | null };
  mapped._studentPk = num(r.student) || undefined;
  mapped._coursePk = num(r.course) || undefined;
  mapped._offeringPk = r.offering === null || r.offering === undefined ? null : num(r.offering) || undefined;
  return mapped;
}

/* ---------------------------------- writes -------------------------------- */

export async function departmentToApi(input: Record<string, unknown>) {
  return defined({
    name: input.name,
    code: input.code,
    head_name: input.head ?? input.head_name,
    is_active: input.is_active
  });
}

export async function programToApi(input: Record<string, unknown>) {
  const level = str(input.level);
  const durationYears =
    num(input.duration_years) ||
    Number(str(input.duration).match(/\d+/)?.[0]) ||
    (level === "Postgraduate" ? 2 : 4);
  const status = str(input.status);
  return defined({
    name: input.name,
    department: await findDepartmentId(input.department ?? input.department_name),
    level: PROGRAM_LEVEL_CODE[level] ?? level,
    duration_years: durationYears,
    is_active: status ? status !== "Under review" : input.is_active
  });
}

export async function instructorToApi(input: Record<string, unknown>) {
  const status = str(input.status);
  return defined({
    full_name: input.name ?? input.full_name,
    email: input.email,
    password: input.password,
    academic_title: input.title ?? input.academic_title,
    department: await findDepartmentId(input.department ?? input.department_name),
    status: INSTRUCTOR_STATUS_CODE[status] ?? (status ? status.toUpperCase() : undefined),
    user: input.user
  });
}

export async function enrollmentToApi(input: Record<string, unknown>, method: "create" | "update") {
  if (method === "update") {
    const status = str(input.status);
    return defined({ status: ENROLLMENT_STATUS_CODE[status] ?? (status ? status.toUpperCase() : undefined) });
  }
  const studentPk = num(input._studentPk) || (await findStudentPk(input.student, input.studentId));
  const coursePk = num(input._coursePk) || (await findCoursePk(input.courseCode, input.course));
  if (!studentPk) throw new Error("Student not found. Create the student record first.");
  if (!coursePk) throw new Error("Course not found. Check the course code/title.");
  return defined({
    student: studentPk,
    course: coursePk,
    offering: input._offeringPk ?? undefined,
    status: ENROLLMENT_STATUS_CODE[str(input.status)] ?? "PENDING"
  });
}

export function assignmentToApi(input: Record<string, unknown>) {
  const due = input.dueDate ?? toIsoDate(input.due);
  return defined({
    course: input.course,
    courseId: input.courseId,
    courseCode: input.courseCode,
    title: input.title,
    description: input.description,
    dueDate: due,
    maxScore: input.maxScore,
    total: input.total,
    status: input.status
  });
}

export function examToApi(input: Record<string, unknown>) {
  const scheduled = input.scheduledAt ?? toIsoDate(input.date);
  return defined({
    course: input.course,
    courseId: input.courseId,
    courseCode: input.courseCode,
    title: input.title,
    type: input.type,
    scheduledAt: scheduled,
    duration: input.duration,
    durationMinutes: input.durationMinutes,
    totalMarks: input.totalMarks,
    instructions: input.instructions,
    status: input.status
  });
}

function toIsoDate(value: unknown): string | undefined {
  if (!value) return undefined;
  const date = new Date(str(value));
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
