import { useMemo, useState } from "react";
import { BadgeCheck, Plus, Search, Send } from "lucide-react";
import { gradeDistribution } from "../services/academics";
import { useGrades, useEnrollments } from "../hooks/useData";
import { useAuth } from "../hooks/useAuth";
import { DataError, TableSkeleton } from "./ui/DataState";
import Modal from "./ui/Modal";
import { createGradeRecord } from "../services/academicOps";
import { USE_REMOTE_API } from "../services/resource";

const tabs = ["All", "Published", "Pending"];
const maxCount = Math.max(...gradeDistribution.map(g => g.count));

export default function Grades({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, update } = useGrades();
  const { items: enrollments } = useEnrollments();
  const { role } = useAuth();
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [enrollmentId, setEnrollmentId] = useState("");
  const [assessment, setAssessment] = useState("");
  const [score, setScore] = useState("");
  const [outOf, setOutOf] = useState("100");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const canEnter = USE_REMOTE_API && role !== "Student";

  // Approved enrollments give us valid student+course pairs for grade entry.
  const gradeable = useMemo(
    () => enrollments.filter(e => e.status === "Approved"),
    [enrollments]
  );

  const shown = useMemo(() => rows.filter(r =>
    (tab === "All" || r.status === tab) &&
    `${r.student} ${r.course} ${r.courseCode} ${r.assessment}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  const average = rows.length ? Math.round(rows.reduce((s, r) => s + (r.score / r.outOf) * 100, 0) / rows.length) : 0;
  const pendingCount = rows.filter(r => r.status === "Pending").length;

  const publish = (id: string) => {
    void update(id, { status: "Published" }).catch(() => onNotify("Couldn't publish the result. Please try again."));
    onNotify(`Result ${id} published.`);
  };
  const publishAll = async () => {
    const pending = rows.filter(r => r.status === "Pending");
    for (const record of pending) {
      try { await update(record.id, { status: "Published" }); } catch { /* keep publishing the rest */ }
    }
    onNotify(`Published ${pending.length} pending result${pending.length === 1 ? "" : "s"}.`);
  };

  const enter = async () => {
    const enrollment = gradeable.find(e => e.id === enrollmentId);
    const scoreNum = Number(score);
    const outNum = Number(outOf) || 100;
    if (!enrollment) { setFormError("Select a student and course."); return; }
    if (assessment.trim().length < 2) { setFormError("Enter an assessment name (e.g. Midterm)."); return; }
    if (!Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > outNum) { setFormError(`Score must be between 0 and ${outNum}.`); return; }
    setFormError("");
    setBusy(true);
    try {
      await createGradeRecord({
        studentCode: enrollment.studentId,
        courseCode: enrollment.courseCode,
        assessment: assessment.trim(),
        score: scoreNum,
        outOf: outNum
      });
      setAssessment(""); setScore(""); setOutOf("100"); setEnrollmentId(""); setShowNew(false);
      void refetch();
      onNotify("Grade recorded as pending — publish it when ready.");
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Couldn't save the grade. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Average score</span><strong>{average}%</strong><small>Across all assessments</small></div>
      <div className="mini-stat accent-green"><span>Published</span><strong>{rows.filter(r => r.status === "Published").length}</strong><small>Visible to students</small></div>
      <div className="mini-stat accent-amber"><span>Pending approval</span><strong>{pendingCount}</strong><small>Awaiting publication</small></div>
      <div className="mini-stat accent-blue"><span>Top grade</span><strong>A</strong><small>Highest this semester</small></div>
    </div>

    <div className="split-layout">
      <div className="panel table-panel">
        <div className="table-toolbar">
          <div><h3>Grades &amp; results</h3><p>Review assessment scores and publish results</p></div>
          <div className="heading-actions">
            {canEnter && <button className="secondary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Enter grade</button>}
            {pendingCount > 0 && <button className="primary-btn" onClick={() => void publishAll()}><Send size={16} /> Publish all</button>}
          </div>
        </div>
        <div className="table-filters">
          <div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
          <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search results..." /></label>
        </div>
        {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={6} /> : <div className="table-scroll"><table>
          <thead><tr><th>STUDENT</th><th>COURSE</th><th>ASSESSMENT</th><th>SCORE</th><th>GRADE</th><th>STATUS</th></tr></thead>
          <tbody>
            {shown.map(r => <tr key={r.id}>
              <td><strong>{r.student}</strong></td>
              <td><div><strong>{r.courseCode}</strong><span className="sub-text">{r.course}</span></div></td>
              <td>{r.assessment}</td>
              <td><b className="score-cell">{r.score}</b><span className="sub-text"> / {r.outOf}</span></td>
              <td><span className="grade-pill">{r.grade}</span></td>
              <td>{r.status === "Published"
                ? <span className="status-pill active-pill">Published</span>
                : <button className="text-btn publish-btn" onClick={() => publish(r.id)}>Publish</button>}</td>
            </tr>)}
            {shown.length === 0 && <tr><td colSpan={6} className="empty-cell">No results match this filter.</td></tr>}
          </tbody>
        </table></div>}
        <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><BadgeCheck size={14} /> Enter scores, then publish to students</span></div>
      </div>

      <aside className="panel">
        <div className="panel-heading"><div><h3>Grade distribution</h3><p>Current semester results</p></div></div>
        <div className="bar-chart compact" aria-label="Grade distribution chart">
          {gradeDistribution.map(g => <div className="bar-pair" key={g.grade}><div className="bar primary-bar" style={{ height: `${(g.count / maxCount) * 100}%` }} title={`${g.count} students`} /></div>)}
        </div>
        <div className="chart-months">{gradeDistribution.map(g => <span key={g.grade}>{g.grade}</span>)}</div>
        <div className="distribution-legend">{gradeDistribution.map(g => <div key={g.grade}><span className="grade-pill">{g.grade}</span><b>{g.count}</b><small>students</small></div>)}</div>
      </aside>
    </div>

    {showNew && <Modal eyebrow="GRADES" title="Enter grade" description="Record an assessment score. It starts as pending until published."
      onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={() => void enter()} disabled={busy}>{busy ? "Saving…" : "Save grade"}</button></>}>
      <label className="field-label">Student &amp; course
        <select value={enrollmentId} onChange={e => { setEnrollmentId(e.target.value); setFormError(""); }}>
          <option value="">Select an enrolled student…</option>
          {gradeable.map(e => <option key={e.id} value={e.id}>{e.student} · {e.courseCode} — {e.course}</option>)}
        </select>
      </label>
      <label className="field-label">Assessment
        <input value={assessment} onChange={e => setAssessment(e.target.value)} placeholder="e.g. Midterm exam, Assignment 3" />
      </label>
      <div className="form-row-2">
        <label className="field-label">Score<input type="number" min={0} value={score} onChange={e => setScore(e.target.value)} placeholder="0" /></label>
        <label className="field-label">Out of<input type="number" min={1} value={outOf} onChange={e => setOutOf(e.target.value)} /></label>
      </div>
      {formError && <p className="form-error" role="alert">{formError}</p>}
    </Modal>}
  </>;
}
