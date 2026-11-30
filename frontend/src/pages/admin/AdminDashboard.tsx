import { Building2, ChartNoAxesCombined, ChevronRight, Cog, ShieldCheck, UserCog } from "lucide-react";
import type { RoleDashboardProps } from "../../types";
import Overview from "../../components/Overview";

const adminActions = [
  { label: "User management", detail: "Accounts, roles & access", page: "instructors", icon: UserCog, tone: "q-blue" },
  { label: "Departments", detail: "Academic structure", page: "departments", icon: Building2, tone: "q-green" },
  { label: "Reports & analytics", detail: "Institution insights", page: "reports", icon: ChartNoAxesCombined, tone: "q-purple" },
  { label: "System settings", detail: "Platform configuration", page: "overview", icon: Cog, tone: "q-amber" }
];

export default function AdminDashboard({ role, studentsCount, onNavigate }: RoleDashboardProps) {
  return <>
    <Overview role={role} studentsCount={studentsCount} onNavigate={onNavigate} />
    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading"><div><h3>Administration console</h3><p>Institution-wide controls and shortcuts</p></div><ShieldCheck size={19} className="muted-icon" /></div>
      <div className="quick-actions">
        {adminActions.map(action => <button key={action.label} onClick={() => onNavigate(action.page)}>
          <span className={`quick-icon ${action.tone}`}><action.icon size={18} /></span>
          <span><strong>{action.label}</strong><small>{action.detail}</small></span>
          <ChevronRight size={16} />
        </button>)}
      </div>
    </section>
  </>;
}
