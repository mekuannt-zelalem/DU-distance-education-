import { api } from "./api";
import { USE_REMOTE_API } from "./resource";
import type { AttendanceMarkStatus, AttendanceSession } from "../types";

export type AttendanceMarkInput = {
  studentCode: string;
  status: AttendanceMarkStatus;
};

export type RecordSessionInput = {
  courseId: number;
  sessionDate: string;
  notes?: string;
  marks: AttendanceMarkInput[];
};

export async function fetchAttendanceSessions(): Promise<AttendanceSession[]> {
  if (!USE_REMOTE_API) return [];
  const { data } = await api.get<AttendanceSession[]>("/attendance-sessions/");
  return data;
}

export async function recordAttendanceSession(input: RecordSessionInput): Promise<AttendanceSession> {
  const { data } = await api.post<AttendanceSession>("/attendance-sessions/", input);
  return data;
}
