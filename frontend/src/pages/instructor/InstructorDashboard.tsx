import { ChevronRight, FileText } from "lucide-react";
import type { RoleDashboardProps } from "../../types";
import Overview from "../../components/Overview";
import Courses from "../../components/Courses";
import { useAssignments } from "../../hooks/useData";

export default function InstructorDashboard({ role, studentsCount, onNavigate }: RoleDashboardProps) {
  const { items: assignments, isLoading } = useAssignments();
  const toReview = assignments.filter(a => a.status === "Open" || a.status === "Grading").slice(0, 5);

  return <>
    <Overview role={role} studentsCount={studentsCount} onNavigate={onNavigate} />
    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading"><div><h3>My courses</h3><p>Courses assigned to you this semester</p></div><button className="text-btn" onClick={() => onNavigate("courses")}>All courses <ChevronRight size={14} /></button></div>
      <Courses />
    </section>
    <section className="panel" style={{ marginTop: 20 }}>
      <div className="panel-heading"><div><h3>Submissions to review</h3><p>Recent student work awaiting feedback</p></div><button className="text-btn" onClick={() => onNavigate("assignments")}>Open assignments <ChevronRight size={14} /></button></div>
      {toReview.length === 0
        ? <p className="empty-cell">{isLoading ? "Loading submissions…" : "Nothing is awaiting review right now."}</p>
        : <div className="module-list">
          {toReview.map(assignment => <div className="module-list-row" key={assignment.id}>
            <div className="module-row-icon"><FileText size={17} /></div>
            <div><strong>{assignment.title}</strong><span>{assignment.courseCode} · {assignment.submissions}/{assignment.total} submitted</span></div>
            <span className="status-pill pending-pill">Needs review</span>
            <button className="icon-btn" aria-label={`Review ${assignment.title}`} onClick={() => onNavigate("assignments")}><ChevronRight size={17} /></button>
          </div>)}
        </div>}
    </section>
  </>;
}
