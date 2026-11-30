import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, BookMarked, BookOpen, CalendarDays, ChartNoAxesCombined,
  CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Clock3, CreditCard, FileText,
  GraduationCap, Info, MessageSquare, MoreHorizontal, ShieldCheck, Users, Video, Wallet
} from "lucide-react";
import type { ActivityItem, Role } from "../types";
import { useAnnouncements, useAssignments, useInvoices, useLearningCourses, useLiveClasses } from "../hooks/useData";
import { USE_REMOTE_API } from "../services/resource";
import { fetchAuditLogs, fetchSummary, type InstitutionalSummary } from "../services/dashboard";

type OverviewProps = {
  role: Role;
  studentsCount: number;
  onNavigate: (page: string) => void;
};

/** Roles allowed to read the institutional summary endpoint. */
const canViewSummary = (role: Role) => role !== "Student";
/** Roles allowed to read the audit-log endpoint. */
const canViewAudit = (role: Role) => role !== "Student" && role !== "Instructor";

const currency = (value: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "ETB", maximumFractionDigits: 0 }).format(value);

const percentage = (value: number) => `${value}%`;

function timeAgo(iso: string): string {
  if (!iso) return "";
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function humanizeAction(action: string): string {
  const cleaned = action.replace(/[._]/g, " ").trim();
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : "Activity";
}

function kindForTarget(model: string): ActivityItem["kind"] {
  const m = model.toLowerCase();
  if (m.includes("student") || m.includes("user") || m.includes("instructor")) return "user";
  if (m.includes("invoice") || m.includes("payment") || m.includes("finance")) return "payment";
  if (m.includes("live") || m.includes("class")) return "video";
  return "file";
}

export default function Overview({ role, studentsCount, onNavigate }: OverviewProps) {
  const summaryQuery = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: fetchSummary,
    enabled: USE_REMOTE_API && canViewSummary(role),
    staleTime: 60_000
  });
  const auditQuery = useQuery({
    queryKey: ["dashboard-audit"],
    queryFn: fetchAuditLogs,
    enabled: USE_REMOTE_API && canViewAudit(role),
    staleTime: 60_000
  });
  const announcements = useAnnouncements();
  const live = useLiveClasses();
  const invoices = useInvoices();
  const learning = useLearningCourses();
  const assignments = useAssignments();

  const summary: InstitutionalSummary | null | undefined = summaryQuery.data;

  /* ----------------------------- stat cards ----------------------------- */
  type Stat = { label: string; value: string; change: string; icon: typeof Users };
  const notReady = "—";

  const stats: Stat[] = (() => {
    if (role === "Student") {
      const courses = learning.items;
      const avgProgress = courses.length ? Math.round(courses.reduce((s, c) => s + c.progress, 0) / courses.length) : 0;
      const upcoming = live.items.filter(c => c.status === "Live" || c.status === "Upcoming").length;
      const openAssignments = assignments.items.filter(a => a.status === "Open" || a.status === "Grading").length;
      return [
        { label: "Enrolled courses", value: courses.length ? String(courses.length) : notReady, change: "This semester", icon: BookOpen },
        { label: "Average progress", value: courses.length ? percentage(avgProgress) : notReady, change: "Across your courses", icon: ChartNoAxesCombined },
        { label: "Open assignments", value: assignments.isLoading ? notReady : String(openAssignments), change: "Awaiting submission", icon: FileText },
        { label: "Upcoming classes", value: live.isLoading ? notReady : String(upcoming), change: "Live or scheduled", icon: Video }
      ];
    }
    if (role === "Finance Officer") {
      const verified = invoices.items.filter(i => i.status === "Verified");
      const outstanding = invoices.items.filter(i => i.status !== "Verified");
      const verifiedTotal = verified.reduce((s, i) => s + i.amount, 0);
      const outstandingTotal = outstanding.reduce((s, i) => s + i.amount, 0);
      return [
        { label: "Total invoices", value: invoices.isLoading ? notReady : String(invoices.items.length), change: "Current academic year", icon: FileText },
        { label: "Verified revenue", value: invoices.isLoading ? notReady : currency(verifiedTotal), change: `${verified.length} verified payments`, icon: CheckCircle2 },
        { label: "Pending verification", value: invoices.isLoading ? notReady : String(outstanding.length), change: "Needs review", icon: Clock3 },
        { label: "Outstanding balance", value: invoices.isLoading ? notReady : currency(outstandingTotal), change: "Across student accounts", icon: Wallet }
      ];
    }
    const c = summary?.counts;
    if (role === "Registrar") {
      return [
        { label: "Student records", value: c ? c.students.toLocaleString() : studentsCount.toLocaleString(), change: "Across active programs", icon: Users },
        { label: "Academic programs", value: c ? String(c.programs) : notReady, change: "Across all departments", icon: BookMarked },
        { label: "Departments", value: c ? String(c.departments) : notReady, change: "Academic units", icon: GraduationCap },
        { label: "Enrollments", value: c ? String(c.enrollments) : notReady, change: "Recorded this year", icon: ClipboardList }
      ];
    }
    if (role === "Instructor") {
      return [
        { label: "Assigned courses", value: c ? String(c.courses) : notReady, change: "This semester", icon: BookOpen },
        { label: "Enrolled learners", value: c ? c.students.toLocaleString() : notReady, change: "In your department", icon: Users },
        { label: "Enrollments", value: c ? String(c.enrollments) : notReady, change: "Across your courses", icon: ClipboardList },
        { label: "Live classes", value: c ? String(c.liveClasses) : notReady, change: "Scheduled sessions", icon: CalendarDays }
      ];
    }
    // Super Admin, Department Head, Distance Education Coordinator
    return [
      { label: "Total students", value: c ? c.students.toLocaleString() : studentsCount.toLocaleString(), change: "Across all programs", icon: Users },
      { label: "Active instructors", value: c ? String(c.instructors) : notReady, change: "Teaching staff", icon: GraduationCap },
      { label: "Active courses", value: c ? String(c.courses) : notReady, change: "Across all departments", icon: BookOpen },
      { label: "Enrollments", value: c ? String(c.enrollments) : notReady, change: "Recorded this year", icon: ClipboardList }
    ];
  })();

  const quickActions = role === "Student"
    ? [{ label: "My courses", detail: "Continue learning", page: "learning", icon: BookOpen, tone: "q-blue" }, { label: "Join a live class", detail: "See your schedule", page: "live", icon: Video, tone: "q-purple" }, { label: "Assignments", detail: "Review what's due", page: "assignments", icon: FileText, tone: "q-green" }, { label: "Grades & results", detail: "Track your progress", page: "grades", icon: ChartNoAxesCombined, tone: "q-amber" }]
    : role === "Instructor"
      ? [{ label: "My courses", detail: "Manage course materials", page: "courses", icon: BookOpen, tone: "q-blue" }, { label: "Review submissions", detail: "See student work", page: "assignments", icon: FileText, tone: "q-green" }, { label: "Live classrooms", detail: "See upcoming sessions", page: "live", icon: Video, tone: "q-purple" }, { label: "Grades & results", detail: "Manage course results", page: "grades", icon: ChartNoAxesCombined, tone: "q-amber" }]
      : role === "Finance Officer"
        ? [{ label: "Payment verification", detail: "Review payments", page: "finance", icon: CreditCard, tone: "q-amber" }, { label: "Student accounts", detail: "View account records", page: "students", icon: Users, tone: "q-blue" }, { label: "Finance reports", detail: "Review financial activity", page: "reports", icon: ChartNoAxesCombined, tone: "q-green" }, { label: "Announcements", detail: "View workspace updates", page: "announcements", icon: MessageSquare, tone: "q-purple" }]
        : role === "Registrar"
          ? [{ label: "Student records", detail: "View academic profiles", page: "students", icon: Users, tone: "q-blue" }, { label: "Registration requests", detail: "Review pending requests", page: "enrollments", icon: ClipboardList, tone: "q-amber" }, { label: "Academic programs", detail: "Review programs", page: "programs", icon: BookMarked, tone: "q-green" }, { label: "Academic reports", detail: "View enrollment reports", page: "reports", icon: ChartNoAxesCombined, tone: "q-purple" }]
          : [{ label: "Manage students", detail: "View student records", page: "students", icon: Users, tone: "q-blue" }, { label: "Manage courses", detail: "Courses and offerings", page: "courses", icon: BookOpen, tone: "q-green" }, { label: "Live classrooms", detail: "View scheduled sessions", page: "live", icon: Video, tone: "q-purple" }, { label: "View reports", detail: "Academic analytics", page: "reports", icon: ChartNoAxesCombined, tone: "q-amber" }];

  /* ------------------------- engagement chart --------------------------- */
  const gradeBars = (summary?.gradeDistribution ?? [])
    .filter(g => g.letter_grade)
    .map(g => ({ label: String(g.letter_grade), value: g.count }));
  const courseBars = learning.items.map(c => ({ label: c.code || c.name.slice(0, 6), value: c.progress }));
  const chartBars = role === "Student" ? courseBars : gradeBars;
  const maxBar = Math.max(1, ...chartBars.map(b => b.value));
  const chartTitle = role === "Student" ? "Your course progress" : "Grade distribution";
  const chartLegend = role === "Student" ? "Completion by course" : "Records by letter grade";

  /* --------------------------- activity feed ---------------------------- */
  const activity: ActivityItem[] = (() => {
    if (canViewAudit(role) && auditQuery.data && auditQuery.data.length > 0) {
      return auditQuery.data.slice(0, 6).map(entry => ({
        title: humanizeAction(entry.action),
        detail: `${entry.actor} · ${entry.targetModel}${entry.targetId ? ` #${entry.targetId}` : ""}`,
        time: timeAgo(entry.createdAt),
        kind: kindForTarget(entry.targetModel)
      }));
    }
    if (announcements.items.length > 0) {
      return announcements.items.slice(0, 6).map(item => ({
        title: item.title,
        detail: `${item.author} · ${item.audience}`,
        time: item.date,
        kind: "file"
      }));
    }
    return [];
  })();

  /* ----------------------------- schedule ------------------------------- */
  const schedule = live.items
    .filter(c => c.status === "Live" || c.status === "Upcoming")
    .slice(0, 3);

  const activityIcon = (kind: string) => kind === "user" ? <Users size={16} /> : kind === "file" ? <FileText size={16} /> : kind === "video" ? <Video size={16} /> : <CreditCard size={16} />;

  return <div className="dashboard-grid">
    <div className="stats-grid">{stats.map(s => <div className="stat-card" key={s.label}>
      <div className="stat-top"><span>{s.label}</span><span className="stat-icon green"><s.icon size={20} /></span></div>
      <strong className="stat-value">{s.value}</strong>
      <div className="stat-foot">
        <div className="stat-change"><Info size={14} /><span>{s.change}</span></div>
      </div>
    </div>)}</div>
    <div className="dashboard-main-grid">
      <section className="panel performance-panel"><div className="panel-heading"><div><h3>{chartTitle}</h3><p>{role === "Student" ? "Progress across your enrolled courses" : "Live breakdown from the institutional summary"}</p></div><button className="select-chip" onClick={() => onNavigate("reports")}>Open reports <ChevronDown size={14} /></button></div>
        <div className="chart-legend"><span><i className="legend-dot primary" />{chartLegend}</span></div>
        {chartBars.length > 0
          ? <div className="bar-chart" aria-label={chartTitle}>{chartBars.map((b, i) => <div className="bar-pair" key={`${b.label}-${i}`}><div className="bar primary-bar" style={{ height: `${Math.max(6, (b.value / maxBar) * 100)}%` }} /></div>)}</div>
          : <p className="empty-cell">No data available yet.</p>}
        <div className="chart-months">{chartBars.map((b, i) => <span key={`${b.label}-label-${i}`}>{b.label}</span>)}</div>
      </section>
      <section className="panel quick-panel"><div className="panel-heading"><div><h3>Quick actions</h3><p>Common tasks and shortcuts</p></div><MoreHorizontal size={19} className="muted-icon" /></div>
        <div className="quick-actions">{quickActions.map(action => <button key={action.page} onClick={() => onNavigate(action.page)}><span className={`quick-icon ${action.tone}`}><action.icon size={18} /></span><span><strong>{action.label}</strong><small>{action.detail}</small></span><ChevronRight size={16} /></button>)}</div>
      </section>
    </div>
    <div className="dashboard-bottom-grid">
      <section className="panel activity-panel"><div className="panel-heading"><div><h3>Recent activity</h3><p>Latest updates from your workspace</p></div><button className="text-btn" onClick={() => onNavigate("announcements")}>View all <ArrowRight size={14} /></button></div>
        {activity.length > 0
          ? <div className="activity-list">{activity.map((a, i) => <div className="activity-row" key={i}><div className={`activity-icon activity-${a.kind}`}>{activityIcon(a.kind)}</div><div className="activity-copy"><strong>{a.title}</strong><span>{a.detail}</span></div><time>{a.time}</time></div>)}</div>
          : <p className="empty-cell">No recent activity to show.</p>}
      </section>
      <section className="panel schedule-panel"><div className="panel-heading"><div><h3>Upcoming schedule</h3><p>Your live classes and sessions</p></div><CalendarDays size={18} className="muted-icon" /></div>
        {schedule.length > 0
          ? schedule.map(session => <div className="schedule-item" key={session.id}>
            <div className="schedule-date"><b>{session.day}</b><span>{session.month}</span></div>
            <div><strong>{session.title}</strong><span>{session.platform} · {session.time}</span></div>
            <span className={`status-pill ${session.status === "Live" ? "live-pill" : "pending-pill"}`}>{session.status === "Live" ? "Live" : "Soon"}</span>
          </div>)
          : <p className="empty-cell">No sessions scheduled.</p>}
        <button className="schedule-link" onClick={() => onNavigate("live")}>View all live classes <ArrowRight size={14} /></button>
      </section>
    </div>
    <div className="prototype-note"><ShieldCheck size={17} /><span>Figures are read live from the DU-DEMS database and respect your role's access scope.</span></div>
  </div>;
}
