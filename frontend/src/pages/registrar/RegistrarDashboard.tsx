import { ClipboardList } from "lucide-react";
import type { RoleDashboardProps } from "../../types";
import Overview from "../../components/Overview";

export default function RegistrarDashboard({ role, studentsCount, students, onNavigate }: RoleDashboardProps) {
  const pending = students.filter(student => student.status === "Pending");
  return <>
    <Overview role={role} studentsCount={studentsCount} onNavigate={onNavigate} />
    <div className="panel table-panel" style={{ marginTop: 20 }}>
      <div className="table-toolbar"><div><h3>Pending registrations</h3><p>Applications awaiting registrar review</p></div><button className="primary-btn" onClick={() => onNavigate("enrollments")}><ClipboardList size={16} /> Review all</button></div>
      <div className="table-scroll"><table>
        <thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>PROGRAM</th><th>YEAR</th><th>STATUS</th></tr></thead>
        <tbody>
          {pending.map(student => <tr key={student.id}>
            <td><div className="person-cell"><div className="person-avatar">{student.name.split(" ").map(n => n[0]).join("").slice(0, 2)}</div><div><strong>{student.name}</strong><span>{student.email}</span></div></div></td>
            <td className="id-cell">{student.id}</td><td>{student.program}</td><td>{student.year}</td>
            <td><span className={`status-pill ${student.status.toLowerCase()}-pill`}>{student.status}</span></td>
          </tr>)}
          {pending.length === 0 && <tr><td colSpan={5} className="empty-cell">No pending registrations.</td></tr>}
        </tbody>
      </table></div>
    </div>
  </>;
}
