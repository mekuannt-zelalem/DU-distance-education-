import { useEffect, useMemo, useState } from "react";
import { BookMarked, Layers, Plus, Search } from "lucide-react";
import type { Program } from "../types";
import { useDepartments, usePrograms } from "../hooks/useData";
import { DataError, TableSkeleton } from "./ui/DataState";
import Modal from "./ui/Modal";

const tabs = ["All", "Undergraduate", "Postgraduate"] as const;
const FALLBACK_DEPARTMENTS = ["Computer Science", "Management", "Accounting", "Economics"];

export default function Programs({ onNotify }: { onNotify: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch, create: createProgram } = usePrograms();
  const departments = useDepartments();
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [department, setDepartment] = useState(FALLBACK_DEPARTMENTS[0]);
  const [level, setLevel] = useState<Program["level"]>("Undergraduate");

  // Live department names, falling back to the catalogue defaults while loading.
  const departmentOptions = useMemo(() => {
    const names = Array.from(new Set(departments.items.map(d => d.name).filter(Boolean)));
    return names.length ? names : FALLBACK_DEPARTMENTS;
  }, [departments.items]);

  useEffect(() => {
    if (departmentOptions.length && !departmentOptions.includes(department)) setDepartment(departmentOptions[0]);
  }, [departmentOptions, department]);

  const shown = useMemo(() => rows.filter(r =>
    (tab === "All" || r.level === tab) &&
    `${r.name} ${r.department} ${r.level}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, tab, query]);

  const count = (level: Program["level"]) => rows.filter(r => r.level === level).length;

  const create = () => {
    if (name.trim().length < 3) { onNotify("Enter the program name."); return; }
    const record: Program = { id: `PRG-${String(rows.length + 7).padStart(2, "0")}`, name: name.trim(), department, level, duration: level === "Postgraduate" ? "2 years" : "4 years", students: 0, status: "Under review" };
    void createProgram(record)
      .then(() => onNotify("Program created and set to review."))
      .catch(() => onNotify("Couldn't create the program. Please try again."));
    setName(""); setShowNew(false); setTab("All");
  };

  return <>
    <div className="mini-stats">
      <div className="mini-stat"><span>Total programs</span><strong>{rows.length}</strong><small>Across all departments</small></div>
      <div className="mini-stat accent-blue"><span>Undergraduate</span><strong>{count("Undergraduate")}</strong><small>Bachelor programs</small></div>
      <div className="mini-stat accent-purple"><span>Postgraduate</span><strong>{count("Postgraduate")}</strong><small>Master programs</small></div>
      <div className="mini-stat accent-amber"><span>Under review</span><strong>{rows.filter(r => r.status === "Under review").length}</strong><small>Awaiting approval</small></div>
    </div>

    <div className="panel table-panel">
      <div className="table-toolbar">
        <div><h3>Academic programs</h3><p>Manage degree programs and their academic structure</p></div>
        <button className="primary-btn" onClick={() => setShowNew(true)}><Plus size={16} /> Add program</button>
      </div>
      <div className="table-filters">
        <div className="tabs">{tabs.map(t => <button className={tab === t ? "tab-active" : ""} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
        <label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search programs..." /></label>
      </div>
      {isError ? <DataError onRetry={refetch} /> : isLoading ? <TableSkeleton rows={6} /> : <div className="table-scroll"><table>
        <thead><tr><th>PROGRAM</th><th>DEPARTMENT</th><th>LEVEL</th><th>DURATION</th><th>STUDENTS</th><th>STATUS</th></tr></thead>
        <tbody>
          {shown.map(r => <tr key={r.id}>
            <td><div className="person-cell"><div className="person-avatar doc"><BookMarked size={17} /></div><div><strong>{r.name}</strong><span>{r.id}</span></div></div></td>
            <td>{r.department || "Unassigned"}</td>
            <td><span className="meta-chip"><Layers size={13} /> {r.level}</span></td>
            <td>{r.duration}</td>
            <td>{r.students.toLocaleString()}</td>
            <td><span className={`status-pill ${r.status === "Active" ? "active-pill" : "pending-pill"}`}>{r.status}</span></td>
          </tr>)}
          {shown.length === 0 && <tr><td colSpan={6} className="empty-cell">No programs match this filter.</td></tr>}
        </tbody>
      </table></div>}
      <div className="table-bottom"><span>Showing {shown.length} of {rows.length} records</span><span className="table-hint"><BookMarked size={14} /> Programs link departments to enrolled students</span></div>
    </div>

    {showNew && <Modal eyebrow="ACADEMIC STRUCTURE" title="Add program" description="Create a degree program and assign it to a department. It starts under review." onClose={() => setShowNew(false)}
      footer={<><button className="secondary-btn" onClick={() => setShowNew(false)}>Cancel</button><button className="primary-btn" onClick={create}><Plus size={16} /> Create program</button></>}>
      <label className="field-label">Program name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. BSc Information Technology" /></label>
      <label className="field-label">Department<select value={department} onChange={e => setDepartment(e.target.value)}>{departmentOptions.map(d => <option key={d}>{d}</option>)}</select></label>
      <label className="field-label">Level<select value={level} onChange={e => setLevel(e.target.value as Program["level"])}><option>Undergraduate</option><option>Postgraduate</option></select></label>
    </Modal>}
  </>;
}
