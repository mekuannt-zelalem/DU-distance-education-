import { useEffect, useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, FileText, Paperclip, Plus, Search, Send } from "lucide-react";
import type { Assignment, AssignmentStatus, AssignmentSubmission } from "../types";
import { useAssignments, useLearningCourses } from "../hooks/useData";
import { useAuth } from "../hooks/useAuth";
import { DataError, TableSkeleton } from "./ui/DataState";
import Modal from "./ui/Modal";
import { fetchAssignmentSubmissions, fetchMySubmissions, gradeSubmission, submitAssignment } from "../services/academicOps";
import { USE_REMOTE_API } from "../services/resource";

const tabs: (AssignmentStatus | "All")[] = ["All", "Open", "Grading", "Closed"];
const pillFor: Record<AssignmentStatus, string> = { Open: "active-pill", Grading: "pending-pill", Closed: "neutral-pill", Submitted: "active-pill" };
const subPill: Record<string, string> = { GRADED: "active-pill", SUBMITTED: "pending-pill", LATE: "inactive-pill" };

function SubmissionModal({
  assignment, mine, canGrade, onClose, onNotify, onSubmitted
}: {
  assignment: Assignment;
  mine: AssignmentSubmission | null;
  canGrade: boolean;
  onClose: () => void;
  onNotify: (m: string) => void;
  onSubmitted: (sub: AssignmentSubmission) => void;
}) {
  const [subs, setSubs] = useState<AssignmentSubmission[] | null>(canGrade ? null : []);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");

  const [text, setText] = useState(mine?.submissionText ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!canGrade) return;
    if (!USE_REMOTE_API) { setSubs([]); return; }
    fetchAssignmentSubmissions(assignment.id).then(setSubs).catch(() => setSubs([]));
  }, [assignment.id, canGrade]);

  const saveGrade = async (sub: AssignmentSubmission) => {
    const score = Number(scores[sub.id]);
    if (!Number.isFinite(score) || score < 0) { onNotify("Enter a valid score."); return; }
    setBusyId(sub.id);
    try {
      await gradeSubmission(sub.id, score, feedback[sub.id] ?? "");
      setSubs(prev => prev?.map(s => s.id === sub.id ? { ...s, score, feedback: feedback[sub.id] ?? s.feedback, status: "GRADED", gradedAt: new Date().toISOString() } : s) ?? prev);
      onNotify(`Grade saved for ${sub.studentName}.`);
    } catch {
      onNotify("Couldn't save the grade. Please try again.");
    } finally {
      setBusyId("");
    }
  };

  const saveSubmission = async () => {
    if (!USE_REMOTE_API) { onNotify("Assignment submissions require the connected server."); return; }
    if (!text.trim() && !file) { onNotify("Add a note or attach a file before submitting."); return; }
    setSaving(true);
    try {
      const saved = await submitAssignment({ assignmentId: assignment.id, submissionId: mine?.id, text, file });
      onSubmitted(saved);
      setFile(null);
      onNotify(mine ? "Submission updated." : "Assignment submitted.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Couldn't submit your work. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const graded = mine?.status === "GRADED";

  return <Modal
    eyebrow={`ASSIGNMENT · ${assignment.courseCode}`}
    title={assignment.title}
    description={`${assignment.course} · Due ${assignment.due}${canGrade ? ` · ${assignment.submissions}/${assignment.total} submissions` : ""}`}
    onClose={onClose}
    footer={canGrade
      ? <button className="secondary-btn" onClick={onClose}>Close</button>
      : <button className="secondary-btn" onClick={onClose}>Close</button>}
  >
    {canGrade ? (
      subs === null ? <p className="sub-text">Loading submissions…</p> : subs.length === 0 ?
        <p className="sub-text">No submissions yet.</p> :
        <div className="sub-list">
          {subs.map(s => <div className="sub-card" key={s.id}>
            <div className="sub-head">
              <div><strong>{s.studentName}</strong><span className="sub-text">{s.studentCode} · {new Date(s.submittedAt).toLocaleDateString()}</span></div>
              <span className={`status-pill ${subPill[s.status] ?? "neutral-pill"}`}>{s.status}</span>
            </div>
            {s.submissionText && <p className="sub-text sub-body">{s.submissionText}</p>}
            {s.attachmentUrl && (
              <a className="text-btn" href={s.attachmentUrl} target="_blank" rel="noreferrer">
                <Paperclip size={13} /> Open attachment
              </a>
            )}
            {s.status !== "GRADED"
              ? <div className="sub-grade">
                <input type="number" min={0} placeholder="Score" value={scores[s.id] ?? ""} onChange={e => setScores(prev => ({ ...prev, [s.id]: e.target.value }))} />
                <input type="text" placeholder="Feedback (optional)" value={feedback[s.id] ?? ""} onChange={e => setFeedback(prev => ({ ...prev, [s.id]: e.target.value }))} />
                <button className="text-btn" disabled={busyId === s.id} onClick={() => void saveGrade(s)}>Grade</button>
              </div>
              : <p className="sub-text">Score: <b>{s.score}</b>{s.feedback ? ` · ${s.feedback}` : ""}</p>}
          </div>)}
        </div>
    ) : (
      <>
        {mine && (
          <div className="sub-card">
            <div className="sub-head">
              <div><strong>Your submission</strong><span className="sub-text">Submitted {new Date(mine.submittedAt).toLocaleString()}</span></div>
              <span className={`status-pill ${subPill[mine.status] ?? "neutral-pill"}`}>{mine.status}</span>
            </div>
            {mine.submissionText && <p className="sub-text sub-body">{mine.submissionText}</p>}
            {mine.attachmentUrl && (
              <a className="text-btn" href={mine.attachmentUrl} target="_blank" rel="noreferrer">
                <Paperclip size={13} /> Open attachment
              </a>
            )}
            {graded && <p className="sub-text">Score: <b>{mine.score}</b>{mine.feedback ? ` · ${mine.feedback}` : ""}</p>}
          </div>
        )}

        {graded ? (
          <p className="form-hint"><CheckCircle2 size={14} /> This submission has been graded and can no longer be changed.</p>
        ) : (
          <div className="sub-card">
            <label className="field-label">{mine ? "Update your submission" : "Submit your work"}
              <textarea
                rows={4}
                value={text}
                onChange={e => setText(e.target.value)}
                placeholder="Write your answer or notes for the instructor…"
              />
            </label>
            <label className="field-label">
              Attachment (optional — PDF, DOCX, ZIP, images up to 25 MB)
              <input type="file" accept=".pdf,.doc,.docx,.txt,.md,.zip,.ppt,.pptx,.png,.jpg,.jpeg,.webp" onChange={e => setFile(e.target.files?.[0] ?? null)} />
            </label>
            {file && <p className="form-hint"><Paperclip size={14} /> {file.name}</p>}
            <button className="primary-btn" disabled={saving} onClick={() => void saveSubmission()}>
              <Send size={15} /> {saving ? "Submitting…" : mine ? "Update submission" : "Submit assignment"}
            </button>
          </div>
        )}
      </>
    )}
  </Modal>;
}

export default function Assignments({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create } = useAssignments();
  const { items: courseOptions } = useLearningCourses();
  const { role } = useAuth();
  const isStudent = role === "Student";
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [reviewing, setReviewing] = useState<Assignment | null>(null);
  const [mineByAssignment, setMineByAssignment] = useState<Record<string, AssignmentSubmission>>({});
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const shown = useMemo(() => rows.filter(a =>
    (tab === "All" || a.status === tab) &&
    `${a.title} ${a.course} ${a.courseCode}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  useEffect(() => {
    if (!isStudent || !USE_REMOTE_API) return;
    fetchMySubmissions()
      .then(list => {
        const map: Record<string, AssignmentSubmission> = {};
        list.forEach(s => { map[String(s.assignment)] = s; });
        setMineByAssignment(map);
      })
      .catch(() => setMineByAssignment({}));
  }, [isStudent]);

  const openCount = rows.filter(a => a.status === "Open").length;
  const toGrade = rows.filter(a => a.status === "Grading").reduce((sum, a) => sum + a.submissions, 0);
  const averageSubmission = rows.length ? Math.round(rows.reduce((s, a) => s + a.submissions / a.total, 0) / rows.length * 100) : 0;

  const submit = async () => {
    const course = courseOptions.find(c => String(c.courseId ?? c.id) === courseId);
    if (title.trim().length < 3 || !course) { setFormError("Enter a title and pick a course."); return; }
    setFormError("");
    setBusy(true);
    try {
      const record = {
        id: `ASG-${1000 + rows.length + 1}`,
        title: title.trim(),
        course: course.name,
        courseCode: course.code,
        courseId: Number(course.courseId ?? course.id),
        due: due || new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10),
        submissions: 0,
        total: 0,
        status: "Open"
      } as Assignment & { courseId: number };
      await create(record);
      setTitle(""); setDue(""); setCourseId(""); setShowNew(false); setTab("Open");
      onNotify("Assignment published.");
    } catch {
      onNotify("Couldn't publish the assignment. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Total assignments</span><strong>{rows.length}</strong><small>Across your courses</small></div>
      <div className="mini-stat accent-green"><span>Open</span><strong>{openCount}</strong><small>Accepting submissions</small></div>
      <div className="mini-stat accent-amber"><span>To grade</span><strong>{toGrade}</strong><small>Submissions waiting</small></div>
      <div className="mini-stat accent-blue"><span>Average submission</span><strong>{averageSubmission}%</strong><small>Engagement rate</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Assignments</h3><p>{isStudent ? "Submit your work and track grades" : "Create assignments and track student submissions"}</p></div>
        {!isStudent && <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Create assignment</button>}
      </div>
      <div className="table-filters">
        <div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search assignments..." /></label>
      </div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={6} /> : <div className="table-scroll"><table>
        <thead><tr><th>ASSIGNMENT</th><th>COURSE</th><th>DUE DATE</th><th>SUBMISSIONS</th><th>STATUS</th><th>ACTION</th></tr></thead>
        <tbody>
          {shown.map(a => <tr key={a.id}>
            <td><div className="person-cell"><div className="person-avatar doc"><FileText size={16} /></div><div><strong>{a.title}</strong><span>{a.id}</span></div></div></td>
            <td><div><strong>{a.courseCode}</strong><span className="sub-text">{a.course}</span></div></td>
            <td>{a.due}</td>
            <td><div className="meter"><div className="progress-track"><div style={{ width: `${a.total ? (a.submissions / a.total) * 100 : 0}%` }} /></div><b>{a.submissions}/{a.total || "—"}</b></div></td>
            <td><span className={`status-pill ${pillFor[a.status]}`}>{a.status}</span></td>
            <td>{isStudent
              ? <button className="text-btn" onClick={() => setReviewing(a)}>
                {mineByAssignment[a.id] ? (mineByAssignment[a.id].status === "GRADED" ? "View grade" : "Edit submission") : "Submit"}
              </button>
              : <button className="text-btn" onClick={() => setReviewing(a)}>Review</button>}</td>
          </tr>)}
          {shown.length === 0 && <tr><td colSpan={6} className="empty-cell">No assignments match this filter.</td></tr>}
        </tbody>
      </table></div>}
      <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><CheckCircle2 size={14} /> Submissions update the grading queue</span></div>
    </div>

    {showNew && <Modal eyebrow="ASSIGNMENT MANAGEMENT" title="Create assignment" description="Publish a new assignment to a course." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={() => void submit()} disabled={busy}><Plus size={16} /> {busy ? "Publishing…" : "Publish"}</button></>}>
      <label className="field-label">Assignment title<input value={title} onChange={e => { setTitle(e.target.value); setFormError(""); }} placeholder="e.g. Database design exercise" /></label>
      <label className="field-label">Course<select value={courseId} onChange={e => setCourseId(e.target.value)}>
        <option value="">Select a course…</option>
        {courseOptions.map(c => <option key={String(c.courseId ?? c.id)} value={String(c.courseId ?? c.id)}>{c.code} · {c.name}</option>)}
      </select></label>
      <label className="field-label">Due date<input type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
      {formError && <p className="form-error" role="alert">{formError}</p>}
      <p className="form-hint"><CalendarClock size={14} /> Students see the due date on their dashboard.</p>
    </Modal>}

    {reviewing && <SubmissionModal
      assignment={reviewing}
      mine={mineByAssignment[reviewing.id] ?? null}
      canGrade={!isStudent}
      onClose={() => setReviewing(null)}
      onNotify={onNotify}
      onSubmitted={sub => setMineByAssignment(prev => ({ ...prev, [String(sub.assignment)]: sub }))}
    />}
  </>;
}
