import { ChevronRight } from "lucide-react";
import type { RoleDashboardProps } from "../../types";
import Overview from "../../components/Overview";
import Courses from "../../components/Courses";

export default function StudentDashboard({ role, studentsCount, onNavigate, onNotify }: RoleDashboardProps) {
  return <>
    <Overview role={role} studentsCount={studentsCount} onNavigate={onNavigate} />
    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading">
        <div><h3>Continue learning</h3><p>Your enrolled courses this semester</p></div>
        <button className="text-btn" onClick={() => onNavigate("learning")}>Learning center <ChevronRight size={14} /></button>
      </div>
      <Courses onNotify={onNotify} />
    </section>
  </>;
}
