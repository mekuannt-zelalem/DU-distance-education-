import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Clock3, Plus, Search, Send } from "lucide-react";
import type { Exam, ExamAttempt } from "../types";
import { useExams, useLearningCourses } from "../hooks/useData";
import { useAuth } from "../hooks/useAuth";
import { DataError, TableSkeleton } from "./ui/DataState";
import Modal from "./ui/Modal";
import { fetchExamAttempts, gradeExamAttempt } from "../services/academicOps";
import { USE_REMOTE_API } from "../services/resource";

const tabs: (Exam["status"] | "All")[] = ["All", "Draft", "Scheduled", "Pending results", "Published"];
const pillFor: Record<Exam["status"], string> = { Draft: "neutral-pill", Scheduled: "pending-pill", "Pending results": "pending-pill", Published: "active-pill" };
const attemptPill: Record<string, string> = { SUBMITTED: "pending-pill", GRADED: "active-pill", IN_PROGRESS: "neutral-pill" };

function ExamDetail({ exam, onClose, onNotify }: { exam: Exam; onClose: () => void; onNotify: (m: string) => void }) {
  const { role } = useAuth();
  const canGrade = USE_REMOTE_API && role !== "Student";
  const [attempts, setAttempts] = useState<ExamAttempt[] | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!USE_REMOTE_API) { setAttempts([]); return; }
    fetchExamAttempts(exam.id).then(setAttempts).catch(() => setAttempts([]));
  }, [exam.id]);

  const saveScore = async (attempt: ExamAttempt) => {
    const value = Number(scores[attempt.id]);
    if (!Number.isFinite(value) || value < 0) { onNotify("Enter a valid score."); return; }
    setBusyId(attempt.id);
    try {
      await gradeExamAttempt(attempt.id, value);
      setAttempts(prev => prev?.map(a => a.id === attempt.id ? { ...a, score: value, status: "GRADED" } : a) ?? prev);
      onNotify(`Score saved for ${attempt.studentName}.`);
    } catch {
      onNotify("Couldn't save the score. Please try again.");
    } finally {
      setBusyId("");
    }
  };

  return <Modal
    eyebrow={`EXAMINATION · ${exam.courseCode}`}
    title={exam.title}
    description={`${exam.course} · ${exam.type} · ${exam.date} · ${exam.duration} · ${exam.status}`}
    onClose={onClose}
    footer={<button className="secondary-btn" onClick={onClose}>Close</button>}
  >
    <h4 className="sub-heading">Student attempts</h4>
    {attempts === null ? <p className="sub-text">Loading attempts…</p> : attempts.length === 0 ?
      <p className="sub-text">No attempts recorded yet.</p> :
      <div className="table-scroll"><table>
        <thead><tr><th>STUDENT</th><th>STATUS</th><th>SCORE</th>{canGrade && <th>GRADE</th>}</tr></thead>
        <tbody>
          {attempts.map(a => <tr key={a.id}>
            <td><strong>{a.studentName}</strong></td>
            <td><span className={`status-pill ${attemptPill[a.status] ?? "neutral-pill"}`}>{a.status}</span></td>
            <td>{a.score === null ? "—" : `${a.score} / 100`}</td>
            {canGrade && <td>
              {a.status === "SUBMITTED" || a.score === null
                ? <span className="inline-edit"><input type="number" min={0} max={100} placeholder="Score" value={scores[a.id] ?? ""} onChange={e => setScores(prev => ({ ...prev, [a.id]: e.target.value }))} /><button className="text-btn" disabled={busyId === a.id} onClick={() => void saveScore(a)}>Save</button></span>
                : <span className="sub-text">Graded</span>}
            </td>}
          </tr>)}
        </tbody>
      </table></div>}
  </Modal>;
}

export default function Examinations({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create: createExam, update } = useExams();
  const { items: courseOptions } = useLearningCourses();
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [active, setActive] = useState<Exam | null>(null);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [type, setType] = useState<Exam["type"]>("Midterm");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const shown = useMemo(() => rows.filter(r =>
    (tab === "All" || r.status === tab) &&
    `${r.title} ${r.course} ${r.courseCode} ${r.type}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  const count = (status: Exam["status"]) => rows.filter(r => r.status === status).length;

  const publish = (id: string) => {
    void update(id, { status: "Published" }).catch(() => onNotify("Couldn't publish the results. Please try again."));
    onNotify(`Results for ${id} published.`);
  };

  const create = async () => {
    const course = courseOptions.find(c => String(c.courseId ?? c.id) === courseId);
    if (title.trim().length < 3 || !date || !course) { setFormError("Enter the exam title, pick a course and a date."); return; }
    setFormError("");
    setBusy(true);
    try {
      const record = {
        id: `EXM-${String(rows.length + 7).padStart(2, "0")}`,
        title: title.trim(),
        course: course.name,
        courseCode: course.code,
        courseId: Number(course.courseId ?? course.id),
        type,
        date: date.trim(),
        duration: type === "Final" ? "120 min" : type === "Midterm" ? "90 min" : "30 min",
        status: "Draft"
      } as Exam & { courseId: number };
      await createExam(record);
      setTitle(""); setDate(""); setCourseId(""); setShowNew(false); setTab("Draft");
      onNotify("Examination created as a draft.");
    } catch {
      onNotify("Couldn't create the examination. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Total examinations</span><strong>{rows.length}</strong><small>Current semester</small></div>
      <div className="mini-stat accent-blue"><span>Scheduled</span><strong>{count("Scheduled")}</strong><small>Confirmed sittings</small></div>
      <div className="mini-stat accent-amber"><span>Pending results</span><strong>{count("Pending results")}</strong><small>Awaiting publication</small></div>
      <div className="mini-stat accent-purple"><span>Drafts</span><strong>{count("Draft")}</strong><small>Not yet published</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Examinations</h3><p>Manage examination schedules, attempts and result publication</p></div>
        <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Create examination</button>
      </div>
      <div className="table-filters">
        <div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search examinations..." /></label>
      </div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={6} /> : <div className="table-scroll"><table>
        <thead><tr><th>EXAMINATION</th><th>COURSE</th><th>TYPE</th><th>DATE</th><th>DURATION</th><th>STATUS</th><th>ACTION</th></tr></thead>
        <tbody>
          {shown.map(r => <tr key={r.id}>
            <td><div><strong>{r.title}</strong><span className="sub-text">{r.id}</span></div></td>
            <td><div><strong>{r.course}</strong><span className="sub-text">{r.courseCode}</span></div></td>
            <td><span className="meta-chip">{r.type}</span></td>
            <td>{r.date}</td>
            <td><span className="muted-inline"><Clock3 size={13} /> {r.duration}</span></td>
            <td><span className={`status-pill ${pillFor[r.status]}`}>{r.status}</span></td>
            <td>
              {r.status === "Pending results"
                ? <button className="text-btn publish-btn" onClick={() => publish(r.id)}><Send size={15} /> Publish</button>
                : <button className="text-btn" onClick={() => setActive(r)}>View</button>}
            </td>
          </tr>)}
          {shown.length === 0 && <tr><td colSpan={7} className="empty-cell">No examinations match this filter.</td></tr>}
        </tbody>
      </table></div>}
      <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><ClipboardList size={14} /> Publish results once grading is complete</span></div>
    </div>

    {showNew && <Modal eyebrow="ASSESSMENT MANAGEMENT" title="Create examination" description="Schedule a new examination for a course." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={() => void create()} disabled={busy}><Plus size={16} /> {busy ? "Creating…" : "Create examination"}</button></>}>
      <label className="field-label">Examination title<input value={title} onChange={e => { setTitle(e.target.value); setFormError(""); }} placeholder="e.g. Database Systems midterm" /></label>
      <label className="field-label">Course<select value={courseId} onChange={e => setCourseId(e.target.value)}>
        <option value="">Select a course…</option>
        {courseOptions.map(c => <option key={String(c.courseId ?? c.id)} value={String(c.courseId ?? c.id)}>{c.code} · {c.name}</option>)}
      </select></label>
      <div className="form-row-2">
        <label className="field-label">Type<select value={type} onChange={e => setType(e.target.value as Exam["type"])}><option>Midterm</option><option>Final</option><option>Quiz</option></select></label>
        <label className="field-label">Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      </div>
      {formError && <p className="form-error" role="alert">{formError}</p>}
    </Modal>}

    {active && <ExamDetail exam={active} onClose={() => setActive(null)} onNotify={onNotify} />}
  </>;
}
