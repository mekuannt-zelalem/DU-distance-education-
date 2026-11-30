import { useMemo, useState } from "react";
import { BookOpen, Building2, GraduationCap, Plus, Search, Users } from "lucide-react";
import type { Department } from "../types";
import { useDepartments } from "../hooks/useData";
import { CardSkeleton, DataError } from "./ui/DataState";
import Modal from "./ui/Modal";

export default function Departments({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create: createDepartment, update: updateDepartment } = useDepartments();
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [head, setHead] = useState("");

  // Detail / edit modal state.
  const [selected, setSelected] = useState<Department | null>(null);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");
  const [editHead, setEditHead] = useState("");

  const shown = useMemo(() => rows.filter(r =>
    `${r.name} ${r.code} ${r.head}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, query]);

  const totals = rows.reduce((acc, r) => ({
    instructors: acc.instructors + r.instructors,
    courses: acc.courses + r.courses,
    students: acc.students + r.students
  }), { instructors: 0, courses: 0, students: 0 });

  const create = () => {
    if (name.trim().length < 2 || code.trim().length < 2) { onNotify("Enter the department name and code."); return; }
    const record: Department = { id: `DEP-${String(rows.length + 5).padStart(2, "0")}`, name: name.trim(), code: code.trim().toUpperCase(), head: head.trim() || "To be assigned", instructors: 0, courses: 0, students: 0, progress: 0 };
    void createDepartment(record)
      .then(() => onNotify("Department created."))
      .catch(() => onNotify("Couldn't create the department. Please try again."));
    setName(""); setCode(""); setHead(""); setShowNew(false);
  };

  const openManage = (department: Department) => {
    setSelected(department);
    setEditName(department.name);
    setEditCode(department.code);
    setEditHead(department.head);
  };

  const saveManage = () => {
    if (!selected) return;
    if (editName.trim().length < 2 || editCode.trim().length < 2) { onNotify("Enter the department name and code."); return; }
    const patch = { name: editName.trim(), code: editCode.trim().toUpperCase(), head: editHead.trim() || "To be assigned" };
    void updateDepartment(selected.id, patch)
      .then(() => onNotify("Department updated."))
      .catch(() => onNotify("Couldn't save the department. Please try again."));
    setSelected(null);
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Departments</span><strong>{rows.length}</strong><small>Academic units</small></div>
      <div className="mini-stat accent-blue"><span>Instructors</span><strong>{totals.instructors}</strong><small>Across departments</small></div>
      <div className="mini-stat accent-purple"><span>Courses</span><strong>{totals.courses}</strong><small>Active offerings</small></div>
      <div className="mini-stat accent-green"><span>Students</span><strong>{totals.students.toLocaleString()}</strong><small>Enrolled across programs</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Departments</h3><p>Organize academic departments and their administration</p></div>
        <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Add department</button>
      </div>
      <div className="table-filters">
        <div className="tabs"><button className="tab-active">All departments</button></div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search departments..." /></label>
      </div>

      {isError ? <DataError onRetry={refetch} /> : isLoading ? <CardSkeleton count={4} /> : <div className="card-pad">
        <div className="dept-grid">
          {shown.map(r => <article className="dept-card" key={r.id}>
            <div className="dept-head">
              <span className="dept-icon"><Building2 size={20} /></span>
              <div>
                <h4>{r.name}</h4>
                <span className="person-role">{r.code} · Head: {r.head}</span>
              </div>
            </div>
            <div className="dept-stats">
              <div><GraduationCap size={15} /><strong>{r.instructors}</strong><span>Instructors</span></div>
              <div><BookOpen size={15} /><strong>{r.courses}</strong><span>Courses</span></div>
              <div><Users size={15} /><strong>{r.students}</strong><span>Students</span></div>
            </div>
            <div className="dept-progress">
              <div className="dept-progress-head"><span>Setup complete</span><b>{r.progress}%</b></div>
              <div className="progress-track"><div style={{ width: `${r.progress}%` }} /></div>
            </div>
            <button className="text-btn" onClick={() => openManage(r)}>Manage department</button>
          </article>)}
        </div>
        {shown.length === 0 && <p className="empty-cell">No departments match your search.</p>}
      </div>}
    </div>

    {showNew && <Modal eyebrow="ACADEMIC STRUCTURE" title="Add department" description="Create a new academic department. It becomes available across the workspace immediately." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={create}><Plus size={16} /> Add department</button></>}>
      <label className="field-label">Department name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Information Technology" /></label>
      <label className="field-label">Short code<input value={code} onChange={e => setCode(e.target.value)} placeholder="e.g. IT" maxLength={6} /></label>
      <label className="field-label">Department head<input value={head} onChange={e => setHead(e.target.value)} placeholder="e.g. Dr. Yared Bekele" /></label>
    </Modal>}

    {selected && <Modal eyebrow="ACADEMIC STRUCTURE" title={selected.name} description={`${selected.code} · ${selected.instructors} instructors · ${selected.courses} courses · ${selected.students} students`} onClose={() => setSelected(null)}
      footer={<><button className="secondary-btn" onClick={() => setSelected(null)}>Cancel</button><button className="primary-btn" onClick={saveManage}>Save changes</button></>}>
      <label className="field-label">Department name<input value={editName} onChange={e => setEditName(e.target.value)} /></label>
      <label className="field-label">Short code<input value={editCode} onChange={e => setEditCode(e.target.value)} maxLength={6} /></label>
      <label className="field-label">Department head<input value={editHead} onChange={e => setEditHead(e.target.value)} placeholder="e.g. Dr. Yared Bekele" /></label>
      <div className="detail-grid">
        <div className="course-detail-item"><span>Instructors</span><strong>{selected.instructors}</strong></div>
        <div className="course-detail-item"><span>Courses</span><strong>{selected.courses}</strong></div>
        <div className="course-detail-item"><span>Students</span><strong>{selected.students}</strong></div>
        <div className="course-detail-item"><span>Setup complete</span><strong>{selected.progress}%</strong></div>
      </div>
    </Modal>}
  </>;
}
