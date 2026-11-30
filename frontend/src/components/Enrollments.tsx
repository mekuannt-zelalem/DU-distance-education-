import { useEffect, useMemo, useState } from "react";
import { Check, ClipboardList, Plus, Search, X } from "lucide-react";
import type { Enrollment, EnrollmentStatus } from "../types";
import { useEnrollments, useLearningCourses } from "../hooks/useData";
import { DataError, TableSkeleton } from "./ui/DataState";
import Modal from "./ui/Modal";

const tabs: (EnrollmentStatus | "All")[] = ["All", "Pending", "Approved", "Rejected", "Waitlisted"];
const pillFor: Record<EnrollmentStatus, string> = { Pending: "pending-pill", Approved: "active-pill", Rejected: "inactive-pill", Waitlisted: "neutral-pill" };
const FALLBACK_COURSES = [
  { code: "CS301", name: "Database Management Systems" },
  { code: "CS305", name: "Web Application Development" },
  { code: "MGT202", name: "Principles of Management" },
  { code: "ACC210", name: "Financial Accounting" }
];

export default function Enrollments({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create, update } = useEnrollments();
  const { items: learning } = useLearningCourses();
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [student, setStudent] = useState("");
  const [course, setCourse] = useState("");
  const [details, setDetails] = useState<Enrollment | null>(null);
  const [detailStatus, setDetailStatus] = useState<EnrollmentStatus>("Pending");

  // Live course catalogue, falling back to the seed list while it loads.
  const courseOptions = useMemo(() => {
    const live = learning.map(c => ({ code: c.code, name: c.name })).filter(c => c.code || c.name);
    return live.length ? live : FALLBACK_COURSES;
  }, [learning]);

  useEffect(() => {
    if (courseOptions.length) setCourse(prev => prev || `${courseOptions[0].code} · ${courseOptions[0].name}`);
  }, [courseOptions]);

  const shown = useMemo(() => rows.filter(r =>
    (tab === "All" || r.status === tab) &&
    `${r.student} ${r.studentId} ${r.course} ${r.courseCode} ${r.program}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  const count = (status: EnrollmentStatus) => rows.filter(r => r.status === status).length;

  const setStatus = (id: string, status: EnrollmentStatus) => {
    void update(id, { status }).catch(() => onNotify("Couldn't update the enrollment. Please try again."));
    onNotify(`Enrollment ${id} marked as ${status.toLowerCase()}.`);
  };

  const openDetails = (record: Enrollment) => {
    setDetails(record);
    setDetailStatus(record.status);
  };

  const saveDetails = () => {
    if (!details) return;
    void update(details.id, { status: detailStatus })
      .then(() => onNotify(`Enrollment ${details.id} set to ${detailStatus.toLowerCase()}.`))
      .catch(() => onNotify("Couldn't update the enrollment. Please try again."));
    setDetails(null);
  };

  const submit = () => {
    if (student.trim().length < 2) { onNotify("Enter the student's full name."); return; }
    const [courseCode, courseName] = course.split(" · ");
    const record: Enrollment = { id: `ENR-${1043 + rows.length}`, student: student.trim(), studentId: "Pending assignment", course: courseName ?? course, courseCode: courseCode ?? course, program: "—", date: "Today", status: "Pending" };
    void create(record).catch(() => onNotify("Couldn't create the enrollment. Please try again."));
    setStudent(""); setShowNew(false); setTab("Pending");
    onNotify("Enrollment request created.");
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Total requests</span><strong>{rows.length}</strong><small>Current semester</small></div>
      <div className="mini-stat accent-amber"><span>Pending</span><strong>{count("Pending")}</strong><small>Needs review</small></div>
      <div className="mini-stat accent-green"><span>Approved</span><strong>{count("Approved")}</strong><small>Confirmed enrollments</small></div>
      <div className="mini-stat accent-blue"><span>Waitlisted</span><strong>{count("Waitlisted")}</strong><small>On hold</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Course enrollments</h3><p>Review student registrations and approve course enrollment</p></div>
        <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> New enrollment</button>
      </div>
      <div className="table-filters">
        <div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search enrollments..." /></label>
      </div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={6} /> : <div className="table-scroll"><table>
        <thead><tr><th>STUDENT</th><th>COURSE</th><th>PROGRAM</th><th>REQUESTED</th><th>STATUS</th><th>ACTION</th></tr></thead>
        <tbody>
          {shown.map(r => <tr key={r.id}>
            <td><div className="person-cell"><div className="person-avatar">{r.student.split(" ").map(n => n[0]).join("").slice(0, 2)}</div><div><strong>{r.student}</strong><span>{r.studentId}</span></div></div></td>
            <td><div><strong>{r.course}</strong><span className="sub-text">{r.courseCode}</span></div></td>
            <td>{r.program || "—"}</td>
            <td>{r.date}</td>
            <td><span className={`status-pill ${pillFor[r.status]}`}>{r.status}</span></td>
            <td>
              {r.status === "Pending"
                ? <div className="row-actions"><button className="icon-btn approve-btn" aria-label={`Approve ${r.student}`} onClick={() => setStatus(r.id, "Approved")}><Check size={16} /></button><button className="icon-btn reject-btn" aria-label={`Reject ${r.student}`} onClick={() => setStatus(r.id, "Rejected")}><X size={16} /></button></div>
                : <button className="text-btn" onClick={() => openDetails(r)}>View</button>}
            </td>
          </tr>)}
          {shown.length === 0 && <tr><td colSpan={6} className="empty-cell">No enrollments match this filter.</td></tr>}
        </tbody>
      </table></div>}
      <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><ClipboardList size={14} /> Approve or reject pending requests inline</span></div>
    </div>

    {showNew && <Modal eyebrow="ENROLLMENT MANAGEMENT" title="New enrollment" description="Create an enrollment request for a student. It is saved as Pending for review." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={submit}><Plus size={16} /> Create request</button></>}>
      <label className="field-label">Student name<input value={student} onChange={e => setStudent(e.target.value)} placeholder="e.g. Selamawit Bekele" /></label>
      <label className="field-label">Course<select value={course} onChange={e => setCourse(e.target.value)}>{courseOptions.map(c => <option key={`${c.code}-${c.name}`} value={`${c.code} · ${c.name}`}>{c.code} · {c.name}</option>)}</select></label>
    </Modal>}

    {details && <Modal eyebrow="ENROLLMENT" title={details.student} description={`${details.courseCode || "Course"} · requested ${details.date}`} onClose={() => setDetails(null)}
      footer={<><button className="secondary-btn" onClick={() => setDetails(null)}>Cancel</button><button className="primary-btn" onClick={saveDetails}>Save changes</button></>}>
      <div className="detail-grid">
        <div className="course-detail-item"><span>Student ID</span><strong>{details.studentId || "—"}</strong></div>
        <div className="course-detail-item"><span>Course</span><strong>{details.course || "—"}</strong></div>
        <div className="course-detail-item"><span>Course code</span><strong>{details.courseCode || "—"}</strong></div>
        <div className="course-detail-item"><span>Program</span><strong>{details.program || "—"}</strong></div>
        <div className="course-detail-item"><span>Requested</span><strong>{details.date}</strong></div>
        <div className="course-detail-item"><span>Reference</span><strong>{details.id}</strong></div>
      </div>
      <label className="field-label">Status<select value={detailStatus} onChange={e => setDetailStatus(e.target.value as EnrollmentStatus)}>{tabs.filter(t => t !== "All").map(t => <option key={t}>{t}</option>)}</select></label>
    </Modal>}
  </>;
}
