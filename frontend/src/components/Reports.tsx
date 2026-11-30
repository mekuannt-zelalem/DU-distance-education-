import { useState } from "react";
import { Activity, BarChart3, CalendarCheck, Download, FileText, GraduationCap, Users, Wallet } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAttendance, useDepartments, useInvoices, useLearningCourses } from "../hooks/useData";
import { fetchSummary } from "../services/dashboard";
import { USE_REMOTE_API } from "../services/resource";
import { downloadCsv, datedFilename, type CsvCell } from "../services/export";
import { DataError, DataLoading } from "./ui/DataState";

const reportCards = [
  { title: "Student enrollment report", detail: "Registrations and program distribution", icon: Users, tone: "q-blue" },
  { title: "Course engagement report", detail: "Lesson and material interactions", icon: BarChart3, tone: "q-green" },
  { title: "Academic performance report", detail: "Grades, assessments and outcomes", icon: GraduationCap, tone: "q-purple" },
  { title: "Attendance summary report", detail: "Participation across live sessions", icon: CalendarCheck, tone: "q-amber" },
  { title: "Finance summary report", detail: "Invoices, payments and balances", icon: Wallet, tone: "q-blue" },
  { title: "Operational activity report", detail: "Platform usage and workflows", icon: Activity, tone: "q-green" }
];

/** Turn an API status code like "ON_LEAVE" into "On leave". */
const humanize = (value: string) => {
  const cleaned = value.replace(/[._]/g, " ").trim().toLowerCase();
  return cleaned ? cleaned[0].toUpperCase() + cleaned.slice(1) : "Unknown";
};

export default function Reports({ onNotify }: { onNotify: (message: string) => void }) {
  const departments = useDepartments();
  const learning = useLearningCourses();
  const attendance = useAttendance();
  const invoices = useInvoices();
  const summaryQuery = useQuery({
    queryKey: ["reports-summary"],
    queryFn: fetchSummary,
    enabled: USE_REMOTE_API,
    staleTime: 60_000
  });
  const summary = summaryQuery.data;
  const [seriesKey, setSeriesKey] = useState("");

  if (departments.isError || learning.isError || attendance.isError || invoices.isError) {
    return <DataError onRetry={() => { departments.refetch(); learning.refetch(); attendance.refetch(); invoices.refetch(); }} />;
  }
  if (departments.isLoading || learning.isLoading || attendance.isLoading || invoices.isLoading) {
    return <DataLoading label="Building your reports…" />;
  }

  const totalStudents = departments.items.reduce((sum, d) => sum + d.students, 0);
  const completion = learning.items.length ? Math.round(learning.items.reduce((sum, c) => sum + c.progress, 0) / learning.items.length) : 0;
  const sessions = attendance.items.reduce((sum, a) => sum + a.sessions, 0);
  const attendanceRate = sessions ? Math.round((attendance.items.reduce((sum, a) => sum + a.attended, 0) / sessions) * 100) : 0;
  const invoiced = invoices.items.reduce((sum, i) => sum + i.amount, 0);
  const collected = invoices.items.filter(i => i.status === "Verified").reduce((sum, i) => sum + i.amount, 0);
  const collection = invoiced ? Math.round((collected / invoiced) * 100) : 0;

  /* ------------------------------ chart -------------------------------- */
  const gradeBars = (summary?.gradeDistribution ?? []).filter(g => g.letter_grade).map(g => ({ label: String(g.letter_grade), value: g.count }));
  const enrollmentBars = (summary?.enrollmentsByStatus ?? []).map(s => ({ label: humanize(s.status), value: s.count }));
  const attendanceBars = (summary?.attendanceByStatus ?? []).map(s => ({ label: humanize(s.status), value: s.count }));
  const courseBars = learning.items.map(c => ({ label: c.code || c.name.slice(0, 8), value: c.progress }));

  const seriesChoices = [
    { key: "grades", label: "Grade distribution", bars: gradeBars },
    { key: "enrollments", label: "Enrollment status", bars: enrollmentBars },
    { key: "attendance", label: "Attendance status", bars: attendanceBars },
    { key: "courses", label: "Course completion (%)", bars: courseBars }
  ].filter(series => series.bars.length > 0);

  const activeSeries = seriesChoices.find(series => series.key === seriesKey) ?? seriesChoices[0];
  const chartBars = activeSeries?.bars ?? [];
  const maxBar = Math.max(1, ...chartBars.map(bar => bar.value));

  /* -------------------------- by-department bars ----------------------- */
  const deptRows = departments.items.map(d => ({ name: d.name, value: d.students }));
  const deptMax = Math.max(1, ...deptRows.map(d => d.value));

  /* ------------------------------ exports ------------------------------ */
  const exportReport = (title: string) => {
    let rows: CsvCell[][] = [];
    switch (title) {
      case "Student enrollment report":
        rows = [
          ["Department", "Code", "Head", "Instructors", "Courses", "Students"],
          ...departments.items.map(d => [d.name, d.code, d.head, d.instructors, d.courses, d.students])
        ];
        break;
      case "Course engagement report":
        rows = [
          ["Course code", "Course", "Instructor", "Completion %"],
          ...learning.items.map(c => [c.code, c.name, c.instructor, c.progress])
        ];
        break;
      case "Academic performance report":
        rows = [
          ["Letter grade", "Records"],
          ...(summary?.gradeDistribution ?? []).map(g => [g.letter_grade ?? "Ungraded", g.count]),
          ["Average score", summary?.averageScore ?? 0]
        ];
        break;
      case "Attendance summary report":
        rows = [
          ["Student", "Student ID", "Course", "Attended", "Sessions", "Status"],
          ...attendance.items.map(a => [a.student, a.studentId, a.courseCode, a.attended, a.sessions, a.status])
        ];
        break;
      case "Finance summary report":
        rows = [
          ["Invoice", "Student", "Description", "Amount (ETB)", "Status"],
          ...invoices.items.map(i => [i.id, i.student, i.description, i.amount, i.status])
        ];
        break;
      default:
        rows = [
          ["Metric", "Value"],
          ["Departments", summary?.counts.departments ?? departments.items.length],
          ["Programs", summary?.counts.programs ?? "—"],
          ["Students", summary?.counts.students ?? totalStudents],
          ["Instructors", summary?.counts.instructors ?? "—"],
          ["Courses", summary?.counts.courses ?? "—"],
          ["Enrollments", summary?.counts.enrollments ?? "—"],
          ["Live classes", summary?.counts.liveClasses ?? "—"]
        ];
    }
    downloadCsv(datedFilename(title.toLowerCase().replace(/[^a-z0-9]+/g, "-")), rows);
    onNotify(`${title} exported as CSV.`);
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat accent-blue"><span>Total students</span><strong>{totalStudents.toLocaleString()}</strong><small>Enrolled across all programs</small></div>
      <div className="mini-stat accent-green"><span>Course completion</span><strong>{completion}%</strong><small>Across all programs</small></div>
      <div className="mini-stat accent-amber"><span>Avg. attendance</span><strong>{attendanceRate}%</strong><small>Live session rate</small></div>
      <div className="mini-stat accent-purple"><span>Fee collection</span><strong>{collection}%</strong><small>Of invoiced amount</small></div>
    </div>

    <div className="split-layout">
      <section className="panel">
        <div className="panel-heading">
          <div><h3>Institutional analytics</h3><p>Live breakdown from the DU-DEMS database</p></div>
          {seriesChoices.length > 0 && <select className="select-chip" value={activeSeries?.key ?? ""} onChange={e => setSeriesKey(e.target.value)} aria-label="Choose report series">
            {seriesChoices.map(series => <option key={series.key} value={series.key}>{series.label}</option>)}
          </select>}
        </div>
        <div className="chart-legend"><span><i className="legend-dot primary" />{activeSeries?.label ?? "Report data"}</span></div>
        {chartBars.length > 0
          ? <div className="bar-chart" aria-label={activeSeries?.label}>
            {chartBars.map((bar, i) => <div className="bar-pair" key={`${bar.label}-${i}`}><div className="bar primary-bar" style={{ height: `${Math.max(6, (bar.value / maxBar) * 100)}%` }} /></div>)}
          </div>
          : <p className="empty-cell">No report data is available yet.</p>}
        <div className="chart-months">{chartBars.map((bar, i) => <span key={`${bar.label}-label-${i}`}>{bar.label}</span>)}</div>
      </section>

      <aside className="panel">
        <div className="panel-heading"><div><h3>Enrollment by department</h3><p>Share of student registrations</p></div></div>
        <div className="hbar-list">
          {deptRows.map(d => <div className="hbar-row" key={d.name}>
            <span>{d.name}</span>
            <div className="hbar-track"><i style={{ width: `${(d.value / deptMax) * 100}%` }} /></div>
            <b>{d.value.toLocaleString()}</b>
          </div>)}
          {deptRows.length === 0 && <p className="empty-cell">No department data available.</p>}
        </div>
      </aside>
    </div>

    <div className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading"><div><h3>Available reports</h3><p>Generate and export institutional reports</p></div><FileText size={18} className="muted-icon" /></div>
      <div className="report-grid">
        {reportCards.map(r => <article className="report-card" key={r.title}>
          <span className={`quick-icon ${r.tone}`}><r.icon size={18} /></span>
          <div><h4>{r.title}</h4><p>{r.detail}</p></div>
          <button className="secondary-btn slim" onClick={() => exportReport(r.title)}><Download size={14} /> Generate</button>
        </article>)}
      </div>
    </div>
  </>;
}
