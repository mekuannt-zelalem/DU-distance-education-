import { ChevronLeft, ChevronRight, MoreHorizontal, Plus, Search } from "lucide-react";
import type { Student } from "../types";

type StudentsProps = {
  students: Student[];
  query: string;
  setQuery: (value: string) => void;
  onAdd: () => void;
  activeTab: string;
  setActiveTab: (value: string) => void;
};

export default function Students({ students, query, setQuery, onAdd, activeTab, setActiveTab }: StudentsProps) {
  const shown = students.filter(s => activeTab === "All" || s.status === activeTab);
  return <div className="panel table-panel"><div className="table-toolbar"><div><h3>Student directory</h3><p>Manage student profiles and academic status</p></div><button className="primary-btn" onClick={onAdd}><Plus size={16} /> Add student</button></div>
    <div className="table-filters"><div className="tabs">{["All", "Active", "Pending", "Inactive"].map(t => <button className={activeTab === t ? "tab-active" : ""} key={t} onClick={() => setActiveTab(t)}>{t}</button>)}</div><label className="table-search"><Search size={16} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search students..." /></label></div>
    <div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>PROGRAM</th><th>YEAR</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>
      {shown.map(s => <tr key={s.id}><td><div className="person-cell"><div className="person-avatar">{s.name.split(" ").map(n => n[0]).join("").slice(0, 2)}</div><div><strong>{s.name}</strong><span>{s.email}</span></div></div></td><td className="id-cell">{s.id}</td><td>{s.program}</td><td>{s.year}</td><td><span className={`status-pill ${s.status.toLowerCase()}-pill`}>{s.status}</span></td><td><button className="icon-btn row-action" aria-label={`More actions for ${s.name}`}><MoreHorizontal size={18} /></button></td></tr>)}
      {shown.length === 0 && <tr><td colSpan={6} className="empty-cell">No matching students found.</td></tr>}
    </tbody></table></div>
    <div className="table-bottom"><span>Showing {shown.length} of {students.length} records</span><div><button className="pagination-btn" disabled><ChevronLeft size={16} /></button><button className="pagination-current">1</button><button className="pagination-btn" disabled><ChevronRight size={16} /></button></div></div>
  </div>;
}
