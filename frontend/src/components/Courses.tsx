import { useState } from "react";
import { Activity, ArrowRight, BookOpen, MonitorPlay, Users, Wallet } from "lucide-react";
import type { CourseRecord } from "../types";
import { useCourses } from "../hooks/useData";
import { CardSkeleton, DataError } from "./ui/DataState";
import Modal from "./ui/Modal";

const icons = [BookOpen, MonitorPlay, Users, Wallet];

export default function Courses(_props: { onNotify?: (message: string) => void }) {
  const { items: rows, isLoading, isError, refetch } = useCourses();
  const [selected, setSelected] = useState<CourseRecord | null>(null);

  if (isError) return <DataError onRetry={refetch} />;
  if (isLoading) return <CardSkeleton count={6} />;

  return <>
    <div className="course-grid">
      {rows.map((course, index) => {
        const Icon = icons[index % icons.length];
        return <article className="course-card" key={course.id || course.code}>
          <div className={`course-cover cover-${index % 4}`}>
            <div className="cover-symbol"><Icon size={34} /></div>
            <span>{course.code}</span>
          </div>
          <div className="course-body">
            <div className="course-meta">
              <span>{course.departmentName || "Unassigned"}</span>
              <span className={`status-pill ${course.isActive ? "active-pill" : "pending-pill"}`}>{course.isActive ? "Active" : "Inactive"}</span>
            </div>
            <h3>{course.title}</h3>
            <div className="course-stats">
              <span><Users size={14} />{course.students} students</span>
              <span><Activity size={14} />{course.credits} credits</span>
            </div>
            <button className="course-open" onClick={() => setSelected(course)}>View course <ArrowRight size={15} /></button>
          </div>
        </article>;
      })}
      {rows.length === 0 && <p className="empty-cell">No courses found. Courses created in the admin will appear here.</p>}
    </div>

    {selected && <Modal
      eyebrow="COURSE DETAILS"
      title={selected.title}
      description={`${selected.code} · ${selected.departmentName || "Unassigned"}`}
      onClose={() => setSelected(null)}
      footer={<button className="secondary-btn" onClick={() => setSelected(null)}>Close</button>}
    >
      <div className="detail-grid">
        <div className="course-detail-item"><span>Course code</span><strong>{selected.code || "—"}</strong></div>
        <div className="course-detail-item"><span>Department</span><strong>{selected.departmentName || "Unassigned"}</strong></div>
        <div className="course-detail-item"><span>Instructor</span><strong>{selected.instructorName || "To be assigned"}</strong></div>
        <div className="course-detail-item"><span>Credit hours</span><strong>{selected.credits}</strong></div>
        <div className="course-detail-item"><span>Enrolled students</span><strong>{selected.students}</strong></div>
        <div className="course-detail-item"><span>Status</span><strong>{selected.isActive ? "Active" : "Inactive"}</strong></div>
      </div>
    </Modal>}
  </>;
}
