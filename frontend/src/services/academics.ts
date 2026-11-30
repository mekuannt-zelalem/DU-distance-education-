import type {
  Announcement, Assignment, AttendanceRecord, Department, Enrollment, Exam, GradeRecord,
  Instructor, Invoice, LearningCourse, LiveClass, Program
} from "../types";

/**
 * Fictional seed data for the academic modules. Everything here is a
 * prototype dataset used to demonstrate the interface; no real records.
 */

export const enrollments: Enrollment[] = [
  { id: "ENR-1042", student: "Samuel Girma", studentId: "DU-2026-003", course: "Database Management Systems", courseCode: "CS301", program: "Computer Science", date: "Nov 24, 2026", status: "Pending" },
  { id: "ENR-1041", student: "Hana Bekele", studentId: "DU-2026-002", course: "Principles of Management", courseCode: "MGT202", program: "Management", date: "Nov 23, 2026", status: "Approved" },
  { id: "ENR-1040", student: "Abel Tadesse", studentId: "DU-2026-001", course: "Web Application Development", courseCode: "CS305", program: "Computer Science", date: "Nov 22, 2026", status: "Approved" },
  { id: "ENR-1039", student: "Mimi Kebede", studentId: "DU-2026-004", course: "Financial Accounting", courseCode: "ACC210", program: "Accounting", date: "Nov 21, 2026", status: "Pending" },
  { id: "ENR-1038", student: "Dawit Alemu", studentId: "DU-2026-005", course: "Principles of Management", courseCode: "MGT202", program: "Economics", date: "Nov 20, 2026", status: "Rejected" },
  { id: "ENR-1037", student: "Selamawit Bekele", studentId: "DU-2026-006", course: "Database Management Systems", courseCode: "CS301", program: "Computer Science", date: "Nov 19, 2026", status: "Approved" },
  { id: "ENR-1036", student: "Yonas Tesfaye", studentId: "DU-2026-007", course: "Web Application Development", courseCode: "CS305", program: "Computer Science", date: "Nov 18, 2026", status: "Waitlisted" },
  { id: "ENR-1035", student: "Liya Mekonnen", studentId: "DU-2026-008", course: "Financial Accounting", courseCode: "ACC210", program: "Accounting", date: "Nov 17, 2026", status: "Pending" }
];

export const assignments: Assignment[] = [
  { id: "ASG-301", title: "Database normalization exercise", course: "Database Management Systems", courseCode: "CS301", due: "Nov 27, 2026", submissions: 54, total: 86, status: "Open" },
  { id: "ASG-302", title: "React component build", course: "Web Application Development", courseCode: "CS305", due: "Nov 29, 2026", submissions: 41, total: 64, status: "Open" },
  { id: "ASG-303", title: "Management case study", course: "Principles of Management", courseCode: "MGT202", due: "Dec 02, 2026", submissions: 96, total: 112, status: "Grading" },
  { id: "ASG-304", title: "Financial statement analysis", course: "Financial Accounting", courseCode: "ACC210", due: "Dec 05, 2026", submissions: 22, total: 75, status: "Open" },
  { id: "ASG-305", title: "SQL query practice set", course: "Database Management Systems", courseCode: "CS301", due: "Nov 20, 2026", submissions: 86, total: 86, status: "Closed" },
  { id: "ASG-306", title: "State management reflection", course: "Web Application Development", courseCode: "CS305", due: "Nov 24, 2026", submissions: 64, total: 64, status: "Grading" }
];

export const grades: GradeRecord[] = [
  { id: "GRD-501", student: "Abel Tadesse", course: "Database Management Systems", courseCode: "CS301", assessment: "Continuous assessment", score: 88, outOf: 100, grade: "A", status: "Published" },
  { id: "GRD-502", student: "Hana Bekele", course: "Principles of Management", courseCode: "MGT202", assessment: "Final examination", score: 76, outOf: 100, grade: "B+", status: "Published" },
  { id: "GRD-503", student: "Mimi Kebede", course: "Financial Accounting", courseCode: "ACC210", assessment: "Continuous assessment", score: 69, outOf: 100, grade: "B", status: "Pending" },
  { id: "GRD-504", student: "Samuel Girma", course: "Database Management Systems", courseCode: "CS301", assessment: "Final examination", score: 58, outOf: 100, grade: "C+", status: "Pending" },
  { id: "GRD-505", student: "Dawit Alemu", course: "Principles of Management", courseCode: "MGT202", assessment: "Continuous assessment", score: 91, outOf: 100, grade: "A", status: "Published" },
  { id: "GRD-506", student: "Yonas Tesfaye", course: "Web Application Development", courseCode: "CS305", assessment: "Project work", score: 82, outOf: 100, grade: "A-", status: "Pending" },
  { id: "GRD-507", student: "Liya Mekonnen", course: "Financial Accounting", courseCode: "ACC210", assessment: "Final examination", score: 64, outOf: 100, grade: "B-", status: "Published" },
  { id: "GRD-508", student: "Selamawit Bekele", course: "Database Management Systems", courseCode: "CS301", assessment: "Project work", score: 79, outOf: 100, grade: "B+", status: "Published" }
];

export const liveClasses: LiveClass[] = [
  { id: "LIV-01", title: "Web Application Development", course: "Web Application Development", courseCode: "CS305", instructor: "Martha Tesfaye", day: "24", month: "NOV", time: "2:00 PM", duration: "90 min", durationMinutes: 90, platform: "Jitsi Meet", jitsiDomain: "meet.jit.si", jitsiRoomName: "du-dems-cs305-web-dev-live", joinUrl: "https://meet.jit.si/du-dems-cs305-web-dev-live", status: "Live" },
  { id: "LIV-02", title: "Database Management Systems", course: "Database Management Systems", courseCode: "CS301", instructor: "Getachew Alemu", day: "25", month: "NOV", time: "10:00 AM", duration: "120 min", durationMinutes: 120, platform: "Jitsi Meet", jitsiDomain: "meet.jit.si", jitsiRoomName: "du-dems-cs301-dbms-session", joinUrl: "https://meet.jit.si/du-dems-cs301-dbms-session", status: "Upcoming" },
  { id: "LIV-03", title: "Principles of Management", course: "Principles of Management", courseCode: "MGT202", instructor: "Martha Tesfaye", day: "27", month: "NOV", time: "9:00 AM", duration: "60 min", durationMinutes: 60, platform: "Jitsi Meet", jitsiDomain: "meet.jit.si", jitsiRoomName: "du-dems-mgt202-principles", joinUrl: "https://meet.jit.si/du-dems-mgt202-principles", status: "Upcoming" },
  { id: "LIV-04", title: "Financial Accounting clinic", course: "Financial Accounting", courseCode: "ACC210", instructor: "Tsion Haile", day: "28", month: "NOV", time: "11:30 AM", duration: "75 min", durationMinutes: 75, platform: "Jitsi Meet", jitsiDomain: "meet.jit.si", jitsiRoomName: "du-dems-acc210-clinic", joinUrl: "https://meet.jit.si/du-dems-acc210-clinic", status: "Upcoming" },
  { id: "LIV-05", title: "Exam preparation workshop", course: "Database Management Systems", courseCode: "CS301", instructor: "Getachew Alemu", day: "21", month: "NOV", time: "3:00 PM", duration: "90 min", durationMinutes: 90, platform: "Jitsi Meet", jitsiDomain: "meet.jit.si", jitsiRoomName: "du-dems-cs301-exam-prep", joinUrl: "https://meet.jit.si/du-dems-cs301-exam-prep", status: "Ended" },
  { id: "LIV-06", title: "Web development Q&A", course: "Web Application Development", courseCode: "CS305", instructor: "Martha Tesfaye", day: "19", month: "NOV", time: "1:00 PM", duration: "60 min", durationMinutes: 60, platform: "Jitsi Meet", jitsiDomain: "meet.jit.si", jitsiRoomName: "du-dems-cs305-web-qa", joinUrl: "https://meet.jit.si/du-dems-cs305-web-qa", status: "Ended" }
];

export const attendance: AttendanceRecord[] = [
  { id: "ATT-01", student: "Abel Tadesse", studentId: "DU-2026-001", course: "Database Management Systems", courseCode: "CS301", attended: 11, sessions: 12, status: "Good" },
  { id: "ATT-02", student: "Hana Bekele", studentId: "DU-2026-002", course: "Principles of Management", courseCode: "MGT202", attended: 10, sessions: 12, status: "Good" },
  { id: "ATT-03", student: "Samuel Girma", studentId: "DU-2026-003", course: "Database Management Systems", courseCode: "CS301", attended: 7, sessions: 12, status: "At risk" },
  { id: "ATT-04", student: "Mimi Kebede", studentId: "DU-2026-004", course: "Financial Accounting", courseCode: "ACC210", attended: 5, sessions: 12, status: "Low" },
  { id: "ATT-05", student: "Dawit Alemu", studentId: "DU-2026-005", course: "Principles of Management", courseCode: "MGT202", attended: 9, sessions: 12, status: "Good" },
  { id: "ATT-06", student: "Yonas Tesfaye", studentId: "DU-2026-007", course: "Web Application Development", courseCode: "CS305", attended: 8, sessions: 12, status: "At risk" }
];

export const invoices: Invoice[] = [
  { id: "DU-INV-1042", student: "Samuel Girma", studentId: "DU-2026-003", description: "Semester registration fee", amount: 4500, issued: "Nov 12, 2026", due: "Nov 26, 2026", status: "Pending" },
  { id: "DU-INV-1038", student: "Hana Bekele", studentId: "DU-2026-002", description: "Tuition installment 2", amount: 8200, issued: "Nov 05, 2026", due: "Nov 19, 2026", status: "Verified" },
  { id: "DU-INV-1037", student: "Abel Tadesse", studentId: "DU-2026-001", description: "Tuition installment 2", amount: 8200, issued: "Nov 05, 2026", due: "Nov 19, 2026", status: "Verified" },
  { id: "DU-INV-1033", student: "Mimi Kebede", studentId: "DU-2026-004", description: "Semester registration fee", amount: 4500, issued: "Oct 28, 2026", due: "Nov 11, 2026", status: "Overdue" },
  { id: "DU-INV-1030", student: "Dawit Alemu", studentId: "DU-2026-005", description: "Library and materials fee", amount: 1200, issued: "Oct 22, 2026", due: "Nov 05, 2026", status: "Verified" },
  { id: "DU-INV-1027", student: "Yonas Tesfaye", studentId: "DU-2026-007", description: "Semester registration fee", amount: 4500, issued: "Oct 15, 2026", due: "Oct 29, 2026", status: "Pending" },
  { id: "DU-INV-1024", student: "Liya Mekonnen", studentId: "DU-2026-008", description: "Tuition installment 1", amount: 8200, issued: "Oct 08, 2026", due: "Oct 22, 2026", status: "Verified" }
];

export const announcements: Announcement[] = [
  { id: "ANN-01", title: "Welcome to the distance learning portal", body: "Your learning community is now open. Sign in to review your courses, materials and upcoming live classes for the new semester.", audience: "All users", author: "Dilla University", date: "Nov 20, 2026", pinned: true },
  { id: "ANN-02", title: "Live class schedule published", body: "The live class timetable for December is available. Please check your course pages for session times and joining links.", audience: "Students & instructors", author: "Distance Education Office", date: "Nov 18, 2026", pinned: true },
  { id: "ANN-03", title: "Semester learning resources", body: "Course materials for all first-year modules are being organized and will appear in your learning center shortly.", audience: "Students", author: "Academic Office", date: "Nov 15, 2026", pinned: false },
  { id: "ANN-04", title: "Grade approval deadlines", body: "Instructors are reminded to submit continuous assessment results before the approval window closes.", audience: "Instructors", author: "Registrar", date: "Nov 12, 2026", pinned: false },
  { id: "ANN-05", title: "Payment verification update", body: "Verified payments are reflected in student accounts within one working day of confirmation.", audience: "Students", author: "Finance Office", date: "Nov 08, 2026", pinned: false }
];

export const gradeDistribution = [
  { grade: "A", count: 26 },
  { grade: "A-", count: 18 },
  { grade: "B+", count: 31 },
  { grade: "B", count: 24 },
  { grade: "B-", count: 14 },
  { grade: "C+", count: 9 }
];

export const departmentEnrollment = [
  { name: "Computer Science", value: 42, total: 86 },
  { name: "Management", value: 68, total: 112 },
  { name: "Accounting", value: 45, total: 75 },
  { name: "Economics", value: 29, total: 60 }
];

export const instructors: Instructor[] = [
  { id: "INS-01", name: "Martha Tesfaye", title: "Senior Lecturer", department: "Computer Science", email: "martha.tesfaye@du.edu.et", courses: 3, learners: 214, status: "Active" },
  { id: "INS-02", name: "Getachew Alemu", title: "Lecturer", department: "Computer Science", email: "getachew.alemu@du.edu.et", courses: 2, learners: 156, status: "Active" },
  { id: "INS-03", name: "Tsion Haile", title: "Assistant Professor", department: "Accounting", email: "tsion.haile@du.edu.et", courses: 3, learners: 128, status: "Active" },
  { id: "INS-04", name: "Berhanu Kassa", title: "Lecturer", department: "Management", email: "berhanu.kassa@du.edu.et", courses: 2, learners: 112, status: "On leave" },
  { id: "INS-05", name: "Rahel Desta", title: "Senior Lecturer", department: "Economics", email: "rahel.desta@du.edu.et", courses: 3, learners: 98, status: "Active" },
  { id: "INS-06", name: "Solomon Abebe", title: "Assistant Professor", department: "Computer Science", email: "solomon.abebe@du.edu.et", courses: 2, learners: 142, status: "Active" },
  { id: "INS-07", name: "Meron Girma", title: "Lecturer", department: "Accounting", email: "meron.girma@du.edu.et", courses: 2, learners: 76, status: "Active" }
];

export const departments: Department[] = [
  { id: "DEP-01", name: "Computer Science", code: "CS", head: "Dr. Yared Bekele", instructors: 6, courses: 24, students: 540, progress: 82 },
  { id: "DEP-02", name: "Management", code: "MGT", head: "Dr. Almaz Haile", instructors: 5, courses: 18, students: 420, progress: 74 },
  { id: "DEP-03", name: "Accounting", code: "ACC", head: "Dr. Kifle Terefe", instructors: 4, courses: 16, students: 360, progress: 68 },
  { id: "DEP-04", name: "Economics", code: "ECON", head: "Dr. Selam Tesfaye", instructors: 4, courses: 14, students: 300, progress: 71 }
];

export const programs: Program[] = [
  { id: "PRG-01", name: "BSc Computer Science", department: "Computer Science", level: "Undergraduate", duration: "4 years", students: 540, status: "Active" },
  { id: "PRG-02", name: "BSc Software Engineering", department: "Computer Science", level: "Undergraduate", duration: "4 years", students: 320, status: "Active" },
  { id: "PRG-03", name: "MSc Information Systems", department: "Computer Science", level: "Postgraduate", duration: "2 years", students: 86, status: "Active" },
  { id: "PRG-04", name: "BA Management", department: "Management", level: "Undergraduate", duration: "4 years", students: 420, status: "Active" },
  { id: "PRG-05", name: "BA Accounting & Finance", department: "Accounting", level: "Undergraduate", duration: "3 years", students: 360, status: "Under review" },
  { id: "PRG-06", name: "MA Economics", department: "Economics", level: "Postgraduate", duration: "2 years", students: 64, status: "Active" }
];

export const learningCourses: LearningCourse[] = [
  {
    id: "LRN-01", name: "Database Management Systems", code: "CS301", department: "Computer Science", instructor: "Getachew Alemu", progress: 63,
    lessons: [
      {
        id: "LRN-01-1", order: 1, title: "Database fundamentals", duration: "45 min", durationMinutes: 45, status: "Completed", completionPercent: 100,
        materials: [
          { id: "MAT-101", title: "Unit 1 Lecture Slides", materialType: "SLIDES", originalFilename: "cs301-unit1-slides.pptx", fileSize: 2_450_000 },
          { id: "MAT-102", title: "Relational Model Overview", materialType: "DOCUMENT", originalFilename: "relational-model-notes.pdf", fileSize: 1_180_000 }
        ]
      },
      {
        id: "LRN-01-2", order: 2, title: "Entity relationship modelling", duration: "50 min", durationMinutes: 50, status: "Completed", completionPercent: 100,
        materials: [
          { id: "MAT-103", title: "ER Diagram Walkthrough", materialType: "VIDEO", originalFilename: "er-modelling-lecture.mp4", fileSize: 48_200_000, durationSeconds: 1800 }
        ]
      },
      {
        id: "LRN-01-3", order: 3, title: "Normalization techniques", duration: "55 min", durationMinutes: 55, status: "In progress", completionPercent: 50, lastPositionSeconds: 420,
        materials: [
          { id: "MAT-104", title: "1NF to BCNF Worksheet", materialType: "DOCUMENT", originalFilename: "normalization-guide.pdf", fileSize: 940_000 }
        ]
      },
      { id: "LRN-01-4", order: 4, title: "SQL, transactions and indexing", duration: "60 min", durationMinutes: 60, status: "Locked", completionPercent: 0, materials: [] }
    ]
  },
  {
    id: "LRN-02", name: "Web Application Development", code: "CS305", department: "Computer Science", instructor: "Martha Tesfaye", progress: 38,
    lessons: [
      {
        id: "LRN-02-1", order: 1, title: "Modern JavaScript refresher", duration: "40 min", durationMinutes: 40, status: "Completed", completionPercent: 100,
        materials: [
          { id: "MAT-201", title: "ES Modules & Async Notes", materialType: "DOCUMENT", originalFilename: "js-refresher.pdf", fileSize: 780_000 }
        ]
      },
      {
        id: "LRN-02-2", order: 2, title: "React components and props", duration: "55 min", durationMinutes: 55, status: "In progress", completionPercent: 50,
        materials: [
          { id: "MAT-202", title: "Component Composition Lab", materialType: "SLIDES", originalFilename: "react-components.pdf", fileSize: 1_620_000 }
        ]
      },
      { id: "LRN-02-3", order: 3, title: "State management patterns", duration: "50 min", durationMinutes: 50, status: "Locked", completionPercent: 0, materials: [] },
      { id: "LRN-02-4", order: 4, title: "REST API integration", duration: "60 min", durationMinutes: 60, status: "Locked", completionPercent: 0, materials: [] }
    ]
  },
  {
    id: "LRN-03", name: "Principles of Management", code: "MGT202", department: "Management", instructor: "Berhanu Kassa", progress: 78,
    lessons: [
      { id: "LRN-03-1", order: 1, title: "Foundations of management", duration: "45 min", durationMinutes: 45, status: "Completed", completionPercent: 100, materials: [] },
      { id: "LRN-03-2", order: 2, title: "Planning and organising", duration: "50 min", durationMinutes: 50, status: "Completed", completionPercent: 100, materials: [] },
      { id: "LRN-03-3", order: 3, title: "Leading and motivation", duration: "55 min", durationMinutes: 55, status: "In progress", completionPercent: 35, materials: [] }
    ]
  },
  {
    id: "LRN-04", name: "Financial Accounting", code: "ACC210", department: "Accounting", instructor: "Tsion Haile", progress: 47,
    lessons: [
      { id: "LRN-04-1", order: 1, title: "Accounting principles", duration: "45 min", durationMinutes: 45, status: "Completed", completionPercent: 100, materials: [] },
      { id: "LRN-04-2", order: 2, title: "The journal and ledger", duration: "50 min", durationMinutes: 50, status: "In progress", completionPercent: 40, materials: [] },
      { id: "LRN-04-3", order: 3, title: "Preparing financial statements", duration: "60 min", durationMinutes: 60, status: "Locked", completionPercent: 0, materials: [] }
    ]
  }
];

export const exams: Exam[] = [
  { id: "EXM-01", title: "Database Systems midterm", course: "Database Management Systems", courseCode: "CS301", type: "Midterm", date: "Nov 28, 2026", duration: "90 min", status: "Scheduled" },
  { id: "EXM-02", title: "Web development quiz", course: "Web Application Development", courseCode: "CS305", type: "Quiz", date: "Nov 26, 2026", duration: "25 min", status: "Published" },
  { id: "EXM-03", title: "Management principles quiz", course: "Principles of Management", courseCode: "MGT202", type: "Quiz", date: "Nov 30, 2026", duration: "30 min", status: "Scheduled" },
  { id: "EXM-04", title: "Accounting final examination", course: "Financial Accounting", courseCode: "ACC210", type: "Final", date: "Dec 15, 2026", duration: "120 min", status: "Draft" },
  { id: "EXM-05", title: "Database systems final", course: "Database Management Systems", courseCode: "CS301", type: "Final", date: "Dec 18, 2026", duration: "120 min", status: "Draft" },
  { id: "EXM-06", title: "React project defence", course: "Web Application Development", courseCode: "CS305", type: "Final", date: "Dec 10, 2026", duration: "45 min", status: "Pending results" }
];
