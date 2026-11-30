import { api } from "./api";
import { USE_REMOTE_API } from "./resource";
import type { AssignmentSubmission, ExamAttempt } from "../types";

const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};

const mapSubmission = (raw: unknown): AssignmentSubmission => {
  const r = rec(raw);
  return {
    id: String(r.id ?? ""),
    assignment: Number(r.assignment) || 0,
    student: Number(r.student) || 0,
    studentName: String(r.student_name ?? ""),
    studentCode: String(r.student_code ?? ""),
    submissionText: String(r.submission_text ?? ""),
    attachmentUrl: String(r.attachmentUrl ?? ""),
    score: r.score === null || r.score === undefined ? null : Number(r.score),
    feedback: String(r.feedback ?? ""),
    status: String(r.status ?? ""),
    submittedAt: String(r.submitted_at ?? ""),
    gradedAt: r.graded_at ? String(r.graded_at) : null
  };
};

const mapAttempt = (raw: unknown): ExamAttempt => {
  const r = rec(raw);
  return {
    id: String(r.id ?? ""),
    exam: Number(r.exam) || 0,
    student: Number(r.student) || 0,
    studentName: String(r.student_name ?? ""),
    answers: r.answers ?? null,
    score: r.score === null || r.score === undefined ? null : Number(r.score),
    status: String(r.status ?? ""),
    startedAt: String(r.started_at ?? ""),
    submittedAt: r.submitted_at ? String(r.submitted_at) : null
  };
};

export async function fetchAssignmentSubmissions(assignmentId: string | number): Promise<AssignmentSubmission[]> {
  if (!USE_REMOTE_API) return [];
  const { data } = await api.get("/assignment-submissions/", { params: { assignment: assignmentId } });
  const rows: unknown[] = Array.isArray(data) ? data : (data?.results ?? []);
  return rows.map(mapSubmission);
}

/** The signed-in student's own submissions, keyed by assignment id. */
export async function fetchMySubmissions(): Promise<AssignmentSubmission[]> {
  if (!USE_REMOTE_API) return [];
  const { data } = await api.get("/assignment-submissions/");
  const rows: unknown[] = Array.isArray(data) ? data : (data?.results ?? []);
  return rows.map(mapSubmission);
}

export type SubmitAssignmentInput = {
  assignmentId: number | string;
  submissionId?: string;
  text?: string;
  file?: File | null;
};

export async function submitAssignment(input: SubmitAssignmentInput): Promise<AssignmentSubmission> {
  const form = new FormData();
  form.append("assignment", String(input.assignmentId));
  if (input.text?.trim()) form.append("submission_text", input.text.trim());
  if (input.file) form.append("attachment", input.file);
  const config = { headers: { "Content-Type": undefined } };
  const { data } = input.submissionId
    ? await api.patch(`/assignment-submissions/${input.submissionId}/`, form, config)
    : await api.post("/assignment-submissions/", form, config);
  return mapSubmission(data);
}

export async function gradeSubmission(id: string, score: number, feedback: string): Promise<void> {
  await api.patch(`/assignment-submissions/${id}/`, { score, feedback });
}

export async function fetchExamAttempts(examId: string | number): Promise<ExamAttempt[]> {
  if (!USE_REMOTE_API) return [];
  const { data } = await api.get("/exam-attempts/", { params: { exam: examId } });
  const rows: unknown[] = Array.isArray(data) ? data : (data?.results ?? []);
  return rows.map(mapAttempt);
}

export async function gradeExamAttempt(id: string, score: number): Promise<void> {
  await api.patch(`/exam-attempts/${id}/`, { score });
}

export type GradeEntryInput = {
  studentCode: string;
  courseCode: string;
  assessment: string;
  score: number;
  outOf?: number;
  remarks?: string;
};

export async function createGradeRecord(input: GradeEntryInput): Promise<void> {
  await api.post("/grades/", {
    studentCode: input.studentCode,
    courseCode: input.courseCode,
    assessment: input.assessment,
    score: input.score,
    outOf: input.outOf ?? 100,
    remarks: input.remarks ?? ""
  });
}
