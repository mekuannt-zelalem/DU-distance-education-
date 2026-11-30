import type { Student } from "../types";
import { api } from "./api";
import { initialStudents } from "./mockData";
import { studentSchema, type NewStudentInput } from "./schemas";
import { findProgramId, mapStudentApi } from "./mappers";

/** Set VITE_USE_REMOTE_API=true (or flip this flag) to use the Django REST API. */
const USE_REMOTE_API = import.meta.env.VITE_USE_REMOTE_API === "true";

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

// In-memory store so demo edits persist across the session.
let store: Student[] = [...initialStudents];

export async function listStudents(): Promise<Student[]> {
  if (USE_REMOTE_API) {
    const { data } = await api.get<unknown[]>("/students/");
    const rows = Array.isArray(data) ? data : ((data as { results?: unknown[] })?.results ?? []);
    return rows.map(mapStudentApi);
  }
  await wait(150);
  return store;
}

export async function createStudent(input: NewStudentInput): Promise<Student> {
  const parsed = studentSchema.parse(input);

  if (USE_REMOTE_API) {
    const studentId = `DU-${Date.now().toString().slice(-10)}`;
    const programId = await findProgramId(parsed.program);
    const { data } = await api.post<unknown>("/students/", {
      student_id: studentId,
      full_name: parsed.name,
      email: parsed.email,
      password: parsed.password,
      program: programId,
      year_of_study: 1,
      status: "PENDING"
    });
    return mapStudentApi(data);
  }

  await wait(150);
  const sequence = store.length + 1;
  const student: Student = {
    id: `DU-2026-${String(sequence).padStart(3, "0")}`,
    name: parsed.name,
    email: parsed.email,
    program: parsed.program,
    status: "Pending",
    year: "Year 1"
  };
  store = [student, ...store];
  return student;
}
