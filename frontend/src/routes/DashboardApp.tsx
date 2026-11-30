import { useMemo, useState } from "react";
import { CheckCircle2, Plus, X } from "lucide-react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import type { Role } from "../types";
import { activities, navGroups } from "../services/mockData";
import { studentSchema } from "../services/schemas";
import { useAuth } from "../hooks/useAuth";
import { useStudents } from "../hooks/useStudents";
import DashboardLayout from "../layouts/DashboardLayout";
import Courses from "../components/Courses";
import ModulePage from "../components/ModulePage";
import StudentsPage from "../components/Students";
import Enrollments from "../components/Enrollments";
import Assignments from "../components/Assignments";
import Grades from "../components/Grades";
import LiveClasses from "../components/LiveClasses";
import Attendance from "../components/Attendance";
import FinanceModule from "../components/FinanceModule";
import Announcements from "../components/Announcements";
import Reports from "../components/Reports";
import Instructors from "../components/Instructors";
import Departments from "../components/Departments";
import Programs from "../components/Programs";
import LearningCenter from "../components/LearningCenter";
import Examinations from "../components/Examinations";
import AdminDashboard from "../pages/admin/AdminDashboard";
import StudentDashboard from "../pages/student/StudentDashboard";
import InstructorDashboard from "../pages/instructor/InstructorDashboard";
import RegistrarDashboard from "../pages/registrar/RegistrarDashboard";
import FinanceDashboard from "../pages/finance/FinanceDashboard";
import DepartmentHeadDashboard from "../pages/departmentHead/DepartmentHeadDashboard";
import CoordinatorDashboard from "../pages/coordinator/CoordinatorDashboard";
import SettingsPage from "../pages/SettingsPage";
import HelpPage from "../pages/HelpPage";
import ProfilePage from "../pages/ProfilePage";

const menuForRole: Record<Role, string[]> = {
  "Super Admin": ["overview", "students", "instructors", "departments", "programs", "courses", "enrollments", "learning", "live", "assignments", "exams", "grades", "attendance", "finance", "announcements", "reports"],
  "Student": ["overview", "learning", "live", "assignments", "exams", "grades", "attendance", "announcements"],
  "Instructor": ["overview", "courses", "learning", "live", "assignments", "exams", "grades", "attendance", "announcements"],
  "Registrar": ["overview", "students", "programs", "enrollments", "grades", "reports"],
  "Department Head": ["overview", "instructors", "departments", "programs", "courses", "grades", "reports"],
  "Finance Officer": ["overview", "students", "finance", "reports"],
  "Distance Education Coordinator": ["overview", "students", "courses", "enrollments", "learning", "live", "reports"]
};

const roleSubtitle: Record<Role, string> = {
  "Super Admin": "Manage your university learning ecosystem.",
  "Student": "Your learning journey, all in one place.",
  "Instructor": "Manage teaching, learning and assessment.",
  "Registrar": "Student records and academic registration.",
  "Department Head": "Department performance and academic oversight.",
  "Finance Officer": "Manage invoices and payment verification.",
  "Distance Education Coordinator": "Coordinate distance education operations."
};

const extraTitles: Record<string, string> = { overview: "Overview", settings: "Settings", help: "Help & support", profile: "My profile" };

export default function DashboardApp() {
  const { role, isAuthenticated, signOut, setRole } = useAuth();
  const { students, addStudent } = useStudents();
  const navigate = useNavigate();
  const { page: pageParam } = useParams();
  const page = pageParam ?? "overview";

  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState("All");
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState("");
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newProgram, setNewProgram] = useState("Computer Science");

  const pageTitle = useMemo(
    () => ([...navGroups.flatMap(group => group.items.map(item => [item[1], item[0]])), ["overview", "Overview"]].find(item => item[0] === page)?.[1] ?? extraTitles[page] ?? "Overview"),
    [page]
  );

  const filteredStudents = useMemo(
    () => students.filter(student => `${student.id} ${student.name} ${student.email} ${student.program} ${student.status}`.toLowerCase().includes(query.toLowerCase())),
    [students, query]
  );

  const visibleGroups = useMemo(
    () => navGroups
      .map(group => ({ label: group.label, items: group.items.filter(item => menuForRole[role ?? "Super Admin"].includes(item[1])) }))
      .filter(group => group.items.length > 0),
    [role]
  );

  if (!isAuthenticated || !role) return <Navigate to="/" replace />;

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2800); };
  const changePage = (key: string) => { navigate(`/app/${key}`); setQuery(""); };
  const changeRole = (next: Role) => { setRole(next); navigate("/app/overview"); };
  const exitToPublic = () => { signOut(); navigate("/"); };

  const submitStudent = async () => {
    const result = studentSchema.safeParse({ name: newName, email: newEmail, password: newPassword, program: newProgram });
    if (!result.success) { notify(result.error.issues[0]?.message ?? "Please complete the required fields."); return; }
    try {
      await addStudent(result.data);
    } catch {
      notify("Couldn't add the student. Check the email is unique and try again.");
      return;
    }
    setNewName(""); setNewEmail(""); setNewPassword(""); setShowAdd(false); changePage("students");
    notify("Student added — they can sign in with the email and temporary password provided.");
  };

  const renderOverview = () => {
    const dashboardProps = { role, studentsCount: students.length, students, activities, onNavigate: changePage, onNotify: notify };
    switch (role) {
      case "Student": return <StudentDashboard {...dashboardProps} />;
      case "Instructor": return <InstructorDashboard {...dashboardProps} />;
      case "Registrar": return <RegistrarDashboard {...dashboardProps} />;
      case "Finance Officer": return <FinanceDashboard {...dashboardProps} />;
      case "Department Head": return <DepartmentHeadDashboard {...dashboardProps} />;
      case "Distance Education Coordinator": return <CoordinatorDashboard {...dashboardProps} />;
      default: return <AdminDashboard {...dashboardProps} />;
    }
  };

  const renderPage = () => {
    switch (page) {
      case "overview": return renderOverview();
      case "students": return <StudentsPage students={filteredStudents} query={query} setQuery={setQuery} onAdd={() => setShowAdd(true)} activeTab={activeTab} setActiveTab={setActiveTab} />;
      case "courses": return <Courses onNotify={notify} />;
      case "enrollments": return <Enrollments onNotify={notify} />;
      case "assignments": return <Assignments onNotify={notify} />;
      case "grades": return <Grades onNotify={notify} />;
      case "live": return <LiveClasses onNotify={notify} />;
      case "attendance": return <Attendance onNotify={notify} />;
      case "finance": return <FinanceModule onNotify={notify} />;
      case "announcements": return <Announcements onNotify={notify} />;
      case "reports": return <Reports onNotify={notify} />;
      case "instructors": return <Instructors onNotify={notify} />;
      case "departments": return <Departments onNotify={notify} />;
      case "programs": return <Programs onNotify={notify} />;
      case "learning": return <LearningCenter onNotify={notify} />;
      case "exams": return <Examinations onNotify={notify} />;
      case "settings": return <SettingsPage onNotify={notify} />;
      case "help": return <HelpPage />;
      case "profile": return <ProfilePage onNotify={notify} />;
      default: return <ModulePage page={page} role={role} onNotify={notify} />;
    }
  };

  return <>
    <DashboardLayout
      role={role}
      groups={visibleGroups}
      page={page}
      pageTitle={pageTitle}
      subtitle={page === "learning" ? "Your courses, lessons and progress in one place." : roleSubtitle[role]}
      query={query}
      onNavigate={changePage}
      onChangeRole={changeRole}
      onSignOut={exitToPublic}
      onQueryChange={setQuery}
      onAddStudent={() => setShowAdd(true)}
      onNotify={notify}
    >
      {renderPage()}
    </DashboardLayout>

    {showAdd && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setShowAdd(false); }}>
      <div className="modal">
        <div className="modal-head"><div><span className="eyebrow">STUDENT MANAGEMENT</span><h2>Add student</h2></div><button className="icon-btn" onClick={() => setShowAdd(false)} aria-label="Close dialog"><X size={19} /></button></div>
        <div className="modal-body">
          <p className="modal-description">Creates a student account. The student signs in with the email and temporary password you set.</p>
          <label className="field-label">Full name<input value={newName} onChange={event => setNewName(event.target.value)} placeholder="e.g. Selamawit Bekele" /></label>
          <label className="field-label">Email address<input type="email" value={newEmail} onChange={event => setNewEmail(event.target.value)} placeholder="student@example.edu" /></label>
          <label className="field-label">Temporary password<input type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" /></label>
          <label className="field-label">Program<select value={newProgram} onChange={event => setNewProgram(event.target.value)}><option>Computer Science</option><option>Management</option><option>Accounting</option><option>Economics</option></select></label>
        </div>
        <div className="modal-actions"><button className="secondary-btn" onClick={() => setShowAdd(false)}>Cancel</button><button className="primary-btn" onClick={submitStudent}><Plus size={16} /> Add student</button></div>
      </div>
    </div>}

    {toast && <div className="toast" role="status" aria-live="polite"><CheckCircle2 size={18} aria-hidden="true" />{toast}</div>}
  </>;
}
