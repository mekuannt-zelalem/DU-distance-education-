import { api } from "./api";
import { USE_REMOTE_API } from "./resource";

/** Institutional metrics returned by `GET /reports/summary/`. */
export type InstitutionalSummary = {
  counts: {
    departments: number;
    programs: number;
    students: number;
    instructors: number;
    courses: number;
    enrollments: number;
    liveClasses: number;
  };
  enrollmentsByStatus: { status: string; count: number }[];
  gradeDistribution: { letter_grade: string | null; count: number }[];
  averageScore: number;
  attendanceByStatus: { status: string; count: number }[];
  finance: { verifiedTotal: number; pendingTotal: number };
};

const rec = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" ? (value as Record<string, unknown>) : {};

const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** Fetch the (role-scoped) institutional summary used by the dashboard. */
export async function fetchSummary(): Promise<InstitutionalSummary | null> {
  if (!USE_REMOTE_API) return null;
  const { data } = await api.get<Record<string, unknown>>("/reports/summary/");
  const counts = rec(data.counts);
  const finance = rec(data.finance);
  const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.map(rec) : []);
  return {
    counts: {
      departments: num(counts.departments),
      programs: num(counts.programs),
      students: num(counts.students),
      instructors: num(counts.instructors),
      courses: num(counts.courses),
      enrollments: num(counts.enrollments),
      liveClasses: num(counts.liveClasses)
    },
    enrollmentsByStatus: list(data.enrollmentsByStatus).map(item => ({ status: String(item.status ?? ""), count: num(item.count) })),
    gradeDistribution: list(data.gradeDistribution).map(item => ({ letter_grade: item.letter_grade ? String(item.letter_grade) : null, count: num(item.count) })),
    averageScore: num(data.averageScore),
    attendanceByStatus: list(data.attendanceByStatus).map(item => ({ status: String(item.status ?? ""), count: num(item.count) })),
    finance: { verifiedTotal: num(finance.verifiedTotal), pendingTotal: num(finance.pendingTotal) }
  };
}

export type AppNotification = {
  id: string;
  title: string;
  message: string;
  category: string;
  link: string;
  isRead: boolean;
  createdAt: string;
};

function mapNotification(raw: unknown): AppNotification {
  const r = rec(raw);
  return {
    id: String(r.id ?? ""),
    title: String(r.title ?? ""),
    message: String(r.message ?? ""),
    category: String(r.category ?? "SYSTEM"),
    link: String(r.link ?? ""),
    isRead: Boolean(r.isRead),
    createdAt: String(r.createdAt ?? "")
  };
}

/** The signed-in user's notifications, newest first. */
export async function fetchNotifications(): Promise<AppNotification[]> {
  if (!USE_REMOTE_API) return [];
  const { data } = await api.get<unknown[]>("/notifications/");
  const rows = Array.isArray(data) ? data : ((data as { results?: unknown[] })?.results ?? []);
  return rows.map(mapNotification);
}

export async function markNotificationRead(id: string): Promise<void> {
  await api.post(`/notifications/${id}/mark-read/`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await api.post("/notifications/mark-all-read/");
}

export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  targetModel: string;
  targetId: string;
  createdAt: string;
};

/** The most recent audit-log entries, for roles permitted to read them. */
export async function fetchAuditLogs(): Promise<AuditEntry[]> {
  const { data } = await api.get<unknown[]>("/audit-logs/");
  const rows = Array.isArray(data) ? data : ((data as { results?: unknown[] })?.results ?? []);
  return rows.map(raw => {
    const r = rec(raw);
    return {
      id: String(r.id ?? ""),
      actor: String(r.actor_name ?? "System"),
      action: String(r.action ?? ""),
      targetModel: String(r.target_model ?? ""),
      targetId: String(r.target_id ?? ""),
      createdAt: String(r.created_at ?? "")
    };
  });
}
