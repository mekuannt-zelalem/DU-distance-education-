import { useEffect, useMemo, useState } from "react";
import { GraduationCap, Mail, Plus, Search, Users } from "lucide-react";
import type { Instructor } from "../types";
import { useDepartments, useInstructors } from "../hooks/useData";
import { CardSkeleton, DataError } from "./ui/DataState";
import Modal from "./ui/Modal";

const FALLBACK_DEPARTMENTS = ["Computer Science", "Management", "Accounting", "Economics"];

export default function Instructors({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create: createInstructor, update: updateInstructor } = useInstructors();
  const departments = useDepartments();
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("Lecturer");
  const [department, setDepartment] = useState(FALLBACK_DEPARTMENTS[0]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<Instructor | null>(null);

  // Live department names, falling back to the catalogue defaults while loading.
  const departmentOptions = useMemo(() => {
    const names = Array.from(new Set(departments.items.map(d => d.name).filter(Boolean)));
    return names.length ? names : FALLBACK_DEPARTMENTS;
  }, [departments.items]);

  useEffect(() => {
    if (departmentOptions.length && !departmentOptions.includes(department)) setDepartment(departmentOptions[0]);
  }, [departmentOptions, department]);

  const shown = useMemo(() => rows.filter(r =>
    (tab === "All" || r.department === tab) &&
    `${r.name} ${r.title} ${r.department} ${r.email}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  const totalLearners = rows.reduce((sum, r) => sum + r.learners, 0);
  const active = rows.filter(r => r.status === "Active").length;

  const create = () => {
    if (name.trim().length < 2) { onNotify("Enter the instructor's full name."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { onNotify("Enter a valid email address the instructor will use to sign in."); return; }
    if (password.length < 8) { onNotify("The temporary password must be at least 8 characters."); return; }
    const record: Instructor = { id: `INS-${String(rows.length + 8).padStart(2, "0")}`, name: name.trim(), title, department, email: email.trim().toLowerCase(), password, courses: 0, learners: 0, status: "Active" };
    void createInstructor(record)
      .then(() => onNotify("Instructor added — they can sign in with the email and temporary password provided."))
      .catch(() => onNotify("Couldn't add the instructor. Check the email is unique and try again."));
    setName(""); setEmail(""); setPassword(""); setShowNew(false); setTab(department);
  };

  const toggleStatus = (target: Instructor) => {
    const next: Instructor["status"] = target.status === "Active" ? "On leave" : "Active";
    void updateInstructor(target.id, { status: next })
      .then(() => onNotify(`${target.name} is now ${next.toLowerCase()}.`))
      .catch(() => onNotify("Couldn't update the instructor status. Please try again."));
    setProfile(null);
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Total instructors</span><strong>{rows.length}</strong><small>Across all departments</small></div>
      <div className="mini-stat accent-green"><span>Active</span><strong>{active}</strong><small>Currently teaching</small></div>
      <div className="mini-stat accent-blue"><span>Departments</span><strong>{departmentOptions.length}</strong><small>Academic units</small></div>
      <div className="mini-stat accent-purple"><span>Total learners</span><strong>{totalLearners.toLocaleString()}</strong><small>Reached this semester</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Instructor directory</h3><p>Teaching staff, departments and course assignments</p></div>
        <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Add instructor</button>
      </div>
      <div className="table-filters">
        <div className="tabs">{["All", ...departmentOptions].map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search instructors..." /></label>
      </div>

      {isError ? <DataError onRetry={refetch} /> : isLoading ? <CardSkeleton count={6} /> : <div className="card-pad">
        <div className="person-grid">
          {shown.map(r => <article className="person-card" key={r.id}>
            <div className="person-card-head">
              <div className="person-avatar lg">{r.name.split(" ").map(n => n[0]).join("").slice(0, 2)}</div>
              <div>
                <h4>{r.name}</h4>
                <span className="person-role">{r.title}</span>
              </div>
              <span className={`status-pill ${r.status === "Active" ? "active-pill" : "pending-pill"}`}>{r.status}</span>
            </div>
            <div className="person-card-meta">
              <span className="meta-chip"><GraduationCap size={14} /> {r.department}</span>
              <span className="meta-chip"><Users size={14} /> {r.courses} courses · {r.learners} learners</span>
            </div>
            <div className="person-card-foot">
              <span className="muted-inline"><Mail size={14} /> {r.email}</span>
              <button className="text-btn" onClick={() => setProfile(r)}>View profile</button>
            </div>
          </article>)}
        </div>
        {shown.length === 0 && <p className="empty-cell">No instructors match this filter.</p>}
      </div>}

      <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><GraduationCap size={14} /> Filter the directory by department</span></div>
    </div>

    {showNew && <Modal eyebrow="STAFF MANAGEMENT" title="Add instructor" description="Creates a teaching account. The instructor signs in with the email and temporary password you set." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={create}><Plus size={16} /> Add instructor</button></>}>
      <label className="field-label">Full name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Martha Tesfaye" /></label>
      <label className="field-label">Email (used to sign in)<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="e.g. martha.tesfaye@du.edu.et" autoComplete="off" /></label>
      <label className="field-label">Temporary password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" /></label>
      <label className="field-label">Academic title<select value={title} onChange={e => setTitle(e.target.value)}><option>Lecturer</option><option>Senior Lecturer</option><option>Assistant Professor</option><option>Associate Professor</option></select></label>
      <label className="field-label">Department<select value={department} onChange={e => setDepartment(e.target.value)}>{departmentOptions.map(d => <option key={d}>{d}</option>)}</select></label>
    </Modal>}

    {profile && <Modal eyebrow="INSTRUCTOR PROFILE" title={profile.name} description={`${profile.title} · ${profile.department || "Unassigned"}`} onClose={() => setProfile(null)}
      footer={<><button className="secondary-btn" onClick={() => setProfile(null)}>Close</button><button className="primary-btn" onClick={() => toggleStatus(profile)}>{profile.status === "Active" ? "Set on leave" : "Set active"}</button></>}>
      <div className="detail-grid">
        <div className="course-detail-item"><span>Email</span><strong>{profile.email || "—"}</strong></div>
        <div className="course-detail-item"><span>Department</span><strong>{profile.department || "Unassigned"}</strong></div>
        <div className="course-detail-item"><span>Courses assigned</span><strong>{profile.courses}</strong></div>
        <div className="course-detail-item"><span>Learners reached</span><strong>{profile.learners}</strong></div>
        <div className="course-detail-item"><span>Status</span><strong>{profile.status}</strong></div>
      </div>
    </Modal>}
  </>;
}
