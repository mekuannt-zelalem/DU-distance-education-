import {
  ArrowRight, BookMarked, BookOpen, Building2, CalendarDays, ChartNoAxesCombined,
  CheckCircle2, ChevronRight, ClipboardList, CreditCard, FileText, GraduationCap,
  MessageSquare, Plus, Sparkles, Video, Wallet
} from "lucide-react";
import type { Role } from "../types";

type ModulePageProps = {
  page: string;
  role: Role;
  onNotify: (message: string) => void;
};

export default function ModulePage({ page, onNotify }: ModulePageProps) {
  const config: Record<string, { title: string; description: string; icon: any; items: string[]; action: string }> = {
    instructors: { title: "Instructor directory", description: "Manage teaching staff and course assignments.", icon: GraduationCap, items: ["Instructor profiles", "Teaching assignments", "Availability and status"], action: "Add instructor" },
    departments: { title: "Departments", description: "Organize academic departments and their administration.", icon: Building2, items: ["Computer Science", "Management", "Accounting", "Economics"], action: "Add department" },
    programs: { title: "Academic programs", description: "Manage degree programs and their academic structure.", icon: BookMarked, items: ["Undergraduate programs", "Program curriculum", "Program requirements"], action: "Add program" },
    enrollments: { title: "Course enrollments", description: "Review student registrations and course enrollment.", icon: ClipboardList, items: ["Pending enrollment requests", "Approved enrollments", "Enrollment history"], action: "Review enrollments" },
    learning: { title: "Learning center", description: "Course lessons, learning resources and recorded lectures.", icon: BookOpen, items: ["Database Management Systems · Week 1", "Web Application Development · Week 2", "Principles of Management · Week 3"], action: "Browse learning materials" },
    live: { title: "Live classrooms", description: "Scheduled online learning sessions and virtual classrooms.", icon: Video, items: ["Web Application Development · Today, 2:00 PM", "Database Management Systems · Tomorrow, 10:00 AM", "Principles of Management · Friday, 9:00 AM"], action: "Schedule live class" },
    assignments: { title: "Assignments", description: "Create assignments, receive submissions and review work.", icon: FileText, items: ["Database normalization · Due Nov 27", "React component exercise · Due Nov 29", "Management case study · Due Dec 02"], action: "Create assignment" },
    exams: { title: "Examinations", description: "Manage examination schedules, questions and attempts.", icon: ClipboardList, items: ["Database Systems · Draft", "Web Development · Scheduled", "Management Principles · Results pending"], action: "Create examination" },
    grades: { title: "Grades and results", description: "Review academic performance and grade approvals.", icon: ChartNoAxesCombined, items: ["Continuous assessment", "Final examination results", "Pending grade approvals"], action: "Review grades" },
    attendance: { title: "Attendance", description: "Monitor class participation and academic attendance.", icon: CalendarDays, items: ["Live class attendance", "Course participation", "Attendance reports"], action: "View attendance" },
    finance: { title: "Finance management", description: "Manage invoices, payment records and verification.", icon: Wallet, items: ["Invoice DU-INV-1042 · Pending verification", "Invoice DU-INV-1038 · Verified", "Invoice DU-INV-1027 · Pending verification"], action: "Create invoice" },
    announcements: { title: "Announcements", description: "Share important updates with students and staff.", icon: MessageSquare, items: ["Welcome to the distance learning portal", "Semester learning resources are being organized", "Upcoming live class schedule"], action: "Create announcement" },
    reports: { title: "Reports and analytics", description: "Review academic, operational and financial indicators.", icon: ChartNoAxesCombined, items: ["Student enrollment report", "Course engagement report", "Academic performance report", "Finance summary report"], action: "Generate report" }
  };
  const item = config[page] || config.learning; const Icon = item.icon;
  return <div className="module-layout"><section className="panel module-panel"><div className="module-intro"><div className="module-icon"><Icon size={25} /></div><div><h2>{item.title}</h2><p>{item.description}</p></div></div><div className="module-list">{item.items.map((v, i) => <div className="module-list-row" key={v}><div className="module-row-icon">{page === "live" ? <Video size={17} /> : page === "finance" ? <CreditCard size={17} /> : <FileText size={17} />}</div><div><strong>{v}</strong><span>{page === "live" ? "Session information and access details" : page === "finance" ? "Finance record" : "Workspace item"}</span></div><span className={`status-pill ${i === 0 ? "pending-pill" : "neutral-pill"}`}>{i === 0 ? "Needs review" : "Available"}</span><button className="icon-btn" onClick={() => onNotify(`${v} — open the related module to view its details.`)}><ChevronRight size={17} /></button></div>)}</div><button className="primary-btn module-action" onClick={() => onNotify(`${item.action} — use the module toolbar to continue.`)}><Plus size={16} />{item.action}</button></section><aside className="panel module-side"><div className="side-info-icon"><Sparkles size={21} /></div><h3>Workspace guidance</h3><p>This is a general overview. Open a specific module from the sidebar to work with its live records.</p><div className="side-info-row"><CheckCircle2 size={16} /> Responsive layout</div><div className="side-info-row"><CheckCircle2 size={16} /> Role-aware navigation</div><div className="side-info-row"><CheckCircle2 size={16} /> Role-aware permissions</div><button className="secondary-btn full-btn" onClick={() => onNotify("Module guidance is available from the Help centre.")}>View module documentation <ArrowRight size={15} /></button></aside></div>;
}
