import type { LucideIcon } from "lucide-react";

export type Role =
  | "Super Admin"
  | "Student"
  | "Instructor"
  | "Registrar"
  | "Department Head"
  | "Finance Officer"
  | "Distance Education Coordinator";

export type Student = {
  id: string;
  name: string;
  email: string;
  program: string;
  status: string;
  year: string;
};

export type ActivityItem = {
  title: string;
  detail: string;
  time: string;
  kind: string;
};

export type EnrollmentStatus = "Pending" | "Approved" | "Rejected" | "Waitlisted";

export type Enrollment = {
  id: string;
  student: string;
  studentId: string;
  course: string;
  courseCode: string;
  program: string;
  date: string;
  status: EnrollmentStatus;
};

export type AssignmentStatus = "Open" | "Grading" | "Submitted" | "Closed";

export type Assignment = {
  id: string;
  title: string;
  course: string;
  courseCode: string;
  due: string;
  submissions: number;
  total: number;
  status: AssignmentStatus;
};

export type GradeRecord = {
  id: string;
  student: string;
  course: string;
  courseCode: string;
  assessment: string;
  score: number;
  outOf: number;
  grade: string;
  status: "Published" | "Pending";
};

export type LiveClass = {
  id: string;
  courseId?: number;
  title: string;
  description?: string;
  course: string;
  courseCode: string;
  instructor: string;
  scheduledStart?: string;
  day: string;
  month: string;
  time: string;
  duration: string;
  durationMinutes?: number;
  platform: string;
  jitsiDomain?: string;
  jitsiRoomName?: string;
  joinUrl?: string;
  recordingUrl?: string;
  status: "Live" | "Upcoming" | "Ended" | "Cancelled";
};

export type AttendanceRecord = {
  id: string;
  student: string;
  studentId: string;
  course: string;
  courseCode: string;
  attended: number;
  sessions: number;
  status: "Good" | "At risk" | "Low";
};

export type CourseRecord = {
  id: string;
  code: string;
  title: string;
  department: number;
  departmentName: string;
  instructor: number;
  instructorName: string;
  credits: number;
  students: number;
  isActive: boolean;
};

export type AssignmentSubmission = {
  id: string;
  assignment: number;
  student: number;
  studentName: string;
  studentCode: string;
  submissionText: string;
  attachmentUrl?: string;
  score: number | null;
  feedback: string;
  status: string;
  submittedAt: string;
  gradedAt: string | null;
};

export type ExamAttempt = {
  id: string;
  exam: number;
  student: number;
  studentName: string;
  answers: unknown;
  score: number | null;
  status: string;
  startedAt: string;
  submittedAt: string | null;
};

export type AttendanceMarkStatus = "PRESENT" | "ABSENT" | "LATE";

export type AttendanceMark = {
  id: string;
  student: number;
  studentId: string;
  studentName: string;
  status: AttendanceMarkStatus;
};

export type AttendanceSession = {
  id: string;
  courseId: number;
  courseCode: string;
  courseTitle: string;
  sessionDate: string;
  notes: string;
  markedBy: string;
  created_at: string;
  present: number;
  absent: number;
  late: number;
  marks: AttendanceMark[];
};

export type Invoice = {
  id: string;
  student: string;
  studentId: string;
  description: string;
  amount: number;
  issued: string;
  due: string;
  status: "Verified" | "Pending" | "Overdue";
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: string;
  author: string;
  date: string;
  pinned: boolean;
};

export type Instructor = {
  id: string;
  name: string;
  title: string;
  department: string;
  email: string;
  password?: string;
  courses: number;
  learners: number;
  status: "Active" | "On leave";
};

export type Department = {
  id: string;
  name: string;
  code: string;
  head: string;
  instructors: number;
  courses: number;
  students: number;
  progress: number;
};

export type Program = {
  id: string;
  name: string;
  department: string;
  level: "Undergraduate" | "Postgraduate";
  duration: string;
  students: number;
  status: "Active" | "Under review";
};

export type MaterialType = "VIDEO" | "DOCUMENT" | "SLIDES" | "AUDIO" | "LINK";

export type LearningMaterial = {
  id: string | number;
  unit?: number;
  title: string;
  materialType: MaterialType;
  fileUrl?: string;
  externalUrl?: string;
  originalFilename?: string;
  contentType?: string;
  fileSize?: number;
  durationSeconds?: number;
  order?: number;
};

export type Lesson = {
  id: string;
  unitId?: number;
  title: string;
  description?: string;
  order?: number;
  duration: string;
  durationMinutes?: number;
  isPublished?: boolean;
  status: "Completed" | "In progress" | "Locked";
  completionPercent?: number;
  lastPositionSeconds?: number;
  materials?: LearningMaterial[];
};

export type LearningCourse = {
  id: string;
  courseId?: number;
  name: string;
  code: string;
  department?: string;
  instructor: string;
  progress: number;
  lessons: Lesson[];
};

export type Exam = {
  id: string;
  title: string;
  course: string;
  courseCode: string;
  type: "Midterm" | "Final" | "Quiz";
  date: string;
  duration: string;
  status: "Draft" | "Scheduled" | "Pending results" | "Published";
};

export type NavItem = readonly [label: string, key: string, icon: LucideIcon];

export type NavGroup = {
  label: string;
  items: readonly NavItem[];
};

export type RoleDashboardProps = {
  role: Role;
  studentsCount: number;
  students: Student[];
  onNavigate: (page: string) => void;
  onNotify: (message: string) => void;
};
