import { BookMarked, Building2, ChartNoAxesCombined, ChevronRight, UserCog } from "lucide-react";
import type { RoleDashboardProps } from "../../types";
import Overview from "../../components/Overview";

const departmentActions = [
  { label: "Manage instructors", detail: "Teaching staff & assignments", page: "instructors", icon: UserCog, tone: "q-blue" },
  { label: "Departments", detail: "Academic structure", page: "departments", icon: Building2, tone: "q-green" },
  { label: "Programs", detail: "Degree programmes offered", page: "programs", icon: BookMarked, tone: "q-purple" },
  { label: "Review grades", detail: "Assessment & results", page: "grades", icon: ChartNoAxesCombined, tone: "q-amber" }
];

export default function DepartmentHeadDashboard({ role, studentsCount, onNavigate }: RoleDashboardProps) {
  return <>
    <Overview role={role} studentsCount={studentsCount} onNavigate={onNavigate} />
    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading"><div><h3>Department workspace</h3><p>Oversee teaching staff, programmes and academic outcomes</p></div><Building2 size={19} className="muted-icon" /></div>
      <div className="quick-actions">
        {departmentActions.map(action => <button key={action.label} onClick={() => onNavigate(action.page)}>
          <span className={`quick-icon ${action.tone}`}><action.icon size={18} /></span>
          <span><strong>{action.label}</strong><small>{action.detail}</small></span>
          <ChevronRight size={16} />
        </button>)}
      </div>
    </section>
  </>;
}
