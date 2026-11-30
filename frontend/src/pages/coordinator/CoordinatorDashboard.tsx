import { Activity, BookOpen, ChevronRight, ClipboardList, Video } from "lucide-react";
import type { RoleDashboardProps } from "../../types";
import Overview from "../../components/Overview";

const coordinatorActions = [
  { label: "Enrollments", detail: "Review & approve requests", page: "enrollments", icon: ClipboardList, tone: "q-blue" },
  { label: "Learning center", detail: "Course content & progress", page: "learning", icon: BookOpen, tone: "q-green" },
  { label: "Live classes", detail: "Schedule & delivery", page: "live", icon: Video, tone: "q-purple" },
  { label: "Reports", detail: "Distance education insights", page: "reports", icon: Activity, tone: "q-amber" }
];

export default function CoordinatorDashboard({ role, studentsCount, onNavigate }: RoleDashboardProps) {
  return <>
    <Overview role={role} studentsCount={studentsCount} onNavigate={onNavigate} />
    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading"><div><h3>Distance education console</h3><p>Coordinate enrolments, delivery and learner engagement</p></div><Video size={19} className="muted-icon" /></div>
      <div className="quick-actions">
        {coordinatorActions.map(action => <button key={action.label} onClick={() => onNavigate(action.page)}>
          <span className={`quick-icon ${action.tone}`}><action.icon size={18} /></span>
          <span><strong>{action.label}</strong><small>{action.detail}</small></span>
          <ChevronRight size={16} />
        </button>)}
      </div>
    </section>
  </>;
}
