import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, ClipboardCheck, Search } from "lucide-react";
import type { AttendanceMarkStatus, AttendanceRecord, Enrollment } from "../types";
import { useAttendance, useEnrollments, useLearningCourses } from "../hooks/useData";
import { useAuth } from "../hooks/useAuth";
import { DataError, TableSkeleton } from "./ui/DataState";
import Modal from "./ui/Modal";
import { fetchAttendanceSessions, recordAttendanceSession } from "../services/attendance";
import { downloadCsv, datedFilename, type CsvCell } from "../services/export";
import { USE_REMOTE_API } from "../services/resource";

const tabs = ["All", "Good", "At risk", "Low"];
const pillFor: Record<AttendanceRecord["status"], string> = { Good: "active-pill", "At risk": "pending-pill", Low: "inactive-pill" };

const MARK_OPTIONS: { value: AttendanceMarkStatus; label: string }[] = [
  { value: "PRESENT", label: "Present" },
  { value: "LATE", label: "Late" },
  { value: "ABSENT", label: "Absent" }
];

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function RecordSessionModal({
  courses, enrollments, onClose, onSaved, onNotify
}: {
  courses: { id: string; code: string; name: string; courseId?: number }[];
  enrollments: Enrollment[];
  onClose: () => void;
  onSaved: () => void;
  onNotify: (message: string) => void;
}) {
  const [courseId, setCourseId] = useState("");
  const [sessionDate, setSessionDate] = useState(todayIso());
  const [notes, setNotes] = useState("");
  const [marks, setMarks] = useState<Record<string, AttendanceMarkStatus>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const course = courses.find(c => String(c.courseId ?? c.id) === courseId);

  // Approved enrollees for the selected course become the markable roster.
  const roster = useMemo(() => {
    if (!course) return [] as Enrollment[];
    return enrollments.filter(e => e.courseCode === course.code && e.status === "Approved");
  }, [course, enrollments]);

  // Default every student to Present when the roster loads.
  useEffect(() => {
    setMarks(Object.fromEntries(roster.map(e => [e.studentId, "PRESENT" as AttendanceMarkStatus])));
  }, [roster]);

  const submit = async () => {
    if (!course) { setError("Select a course first."); return; }
    if (!sessionDate) { setError("Pick a session date."); return; }
    if (roster.length === 0) { setError("No approved students are enrolled in this course."); return; }
    setError("");
    setBusy(true);
    try {
      await recordAttendanceSession({
        courseId: Number(course.courseId ?? course.id),
        sessionDate,
        notes,
        marks: roster.map(e => ({ studentCode: e.studentId, status: marks[e.studentId] ?? "PRESENT" }))
      });
      onNotify(`Attendance recorded for ${course.code} on ${sessionDate}.`);
      onSaved();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save attendance. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <Modal
    eyebrow="ATTENDANCE"
    title="Record session attendance"
    description="Mark each enrolled student for one class session. Only academic staff can record attendance."
    onClose={onClose}
    footer={<>
      <button className="secondary-btn" onClick={onClose}>Cancel</button>
      <button className="primary-btn" onClick={submit} disabled={busy || !courseId}>
        <ClipboardCheck size={16} /> {busy ? "Saving…" : "Save attendance"}
      </button>
    </>}
  >
    <div className="form-row-2">
      <label className="field-label">Course
        <select value={courseId} onChange={e => setCourseId(e.target.value)}>
          <option value="">Select a course…</option>
          {courses.map(c => <option key={String(c.courseId ?? c.id)} value={String(c.courseId ?? c.id)}>{c.code} · {c.name}</option>)}
        </select>
      </label>
      <label className="field-label">Session date
        <input type="date" value={sessionDate} max={todayIso()} onChange={e => setSessionDate(e.target.value)} />
      </label>
    </div>
    <label className="field-label">Notes (optional)
      <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="e.g. Week 3 lecture" />
    </label>

    {course && roster.length === 0 && <p className="form-hint">No approved enrollments found for {course.code}.</p>}

    {roster.length > 0 && <div className="attend-roster">
      {roster.map(e => (
        <div className="attend-roster-row" key={e.id}>
          <div className="person-cell">
            <div className="person-avatar">{e.student.split(" ").map(n => n[0]).join("").slice(0, 2)}</div>
            <div><strong>{e.student}</strong><span>{e.studentId}</span></div>
          </div>
          <div className="attend-marks" role="group" aria-label={`Attendance for ${e.student}`}>
            {MARK_OPTIONS.map(opt => (
              <button
                key={opt.value}
                type="button"
                className={`attend-mark-btn ${marks[e.studentId] === opt.value ? `is-${opt.value.toLowerCase()}` : ""}`}
                onClick={() => setMarks(prev => ({ ...prev, [e.studentId]: opt.value }))}
              >{opt.label}</button>
            ))}
          </div>
        </div>
      ))}
    </div>}

    {error && <p className="form-error" role="alert">{error}</p>}
  </Modal>;
}

export default function Attendance({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch } = useAttendance();
  const { role } = useAuth();
  const { items: courseOptions } = useLearningCourses();
  const { items: enrollments } = useEnrollments();
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [showRecord, setShowRecord] = useState(false);
  const [sessionCount, setSessionCount] = useState<number | null>(null);

  const canRecord = USE_REMOTE_API && role !== null && role !== "Student";

  useEffect(() => {
    if (!canRecord) return;
    fetchAttendanceSessions().then(list => setSessionCount(list.length)).catch(() => setSessionCount(null));
  }, [canRecord, rows]);

  const shown = useMemo(() => rows.filter(r =>
    (tab === "All" || r.status === tab) &&
    `${r.student} ${r.studentId} ${r.course} ${r.courseCode}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  const rate = (r: AttendanceRecord) => Math.round((r.attended / r.sessions) * 100);
  const classAverage = rows.length ? Math.round(rows.reduce((s, r) => s + rate(r), 0) / rows.length) : 0;
  const atRisk = rows.filter(r => r.status !== "Good").length;

  const exportReport = () => {
    const data: CsvCell[][] = [
      ["Student", "Student ID", "Course code", "Course", "Attended", "Sessions", "Attendance %", "Status"],
      ...shown.map(r => [r.student, r.studentId, r.courseCode, r.course, r.attended, r.sessions, rate(r), r.status])
    ];
    downloadCsv(datedFilename("attendance-report"), data);
    onNotify(`Attendance report exported (${shown.length} records).`);
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Class average</span><strong>{classAverage}%</strong><small>Attendance rate</small></div>
      <div className="mini-stat accent-green"><span>Good standing</span><strong>{rows.filter(r => r.status === "Good").length}</strong><small>Above 80%</small></div>
      <div className="mini-stat accent-amber"><span>Needs attention</span><strong>{atRisk}</strong><small>Below threshold</small></div>
      <div className="mini-stat accent-blue"><span>Sessions tracked</span><strong>{sessionCount ?? "—"}</strong><small>Recorded this term</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Class attendance</h3><p>Monitor participation in live classes and course sessions</p></div>
        <div className="heading-actions">
          {canRecord && <button className="primary-btn" onClick={() => setShowRecord(true)}><ClipboardCheck size={16} /> Record attendance</button>}
          <button className="secondary-btn" onClick={exportReport}><CalendarCheck size={16} /> Export report</button>
        </div>
      </div>
      <div className="table-filters">
        <div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search students..." /></label>
      </div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={6} /> : <div className="table-scroll"><table>
        <thead><tr><th>STUDENT</th><th>COURSE</th><th>SESSIONS</th><th>ATTENDANCE</th><th>STATUS</th></tr></thead>
        <tbody>
          {shown.map(r => <tr key={r.id}>
            <td><div className="person-cell"><div className="person-avatar">{r.student.split(" ").map(n => n[0]).join("").slice(0, 2)}</div><div><strong>{r.student}</strong><span>{r.studentId}</span></div></div></td>
            <td><div><strong>{r.courseCode}</strong><span className="sub-text">{r.course}</span></div></td>
            <td>{r.attended} of {r.sessions}</td>
            <td><div className="meter"><div className="progress-track"><div className={rate(r) < 60 ? "low" : rate(r) < 80 ? "mid" : ""} style={{ width: `${rate(r)}%` }} /></div><b>{rate(r)}%</b></div></td>
            <td><span className={`status-pill ${pillFor[r.status]}`}>{r.status}</span></td>
          </tr>)}
          {shown.length === 0 && <tr><td colSpan={5} className="empty-cell">No attendance records match this filter.</td></tr>}
        </tbody>
      </table></div>}
      <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><CalendarCheck size={14} /> Threshold: 80% attendance</span></div>
    </div>

    {showRecord && <RecordSessionModal
      courses={courseOptions}
      enrollments={enrollments}
      onClose={() => setShowRecord(false)}
      onSaved={() => { void refetch(); }}
      onNotify={onNotify}
    />}
  </>;
}
