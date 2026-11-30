import {
  Activity, BookMarked, BookOpen, Building2, CalendarDays, ChartNoAxesCombined,
  ClipboardList, FileText, GraduationCap, LayoutDashboard, MessageSquare, Users,
  Video, Wallet
} from "lucide-react";
import type { ActivityItem, Role, Student } from "../types";

export const roles: Role[] = [
  "Super Admin", "Student", "Instructor", "Registrar", "Department Head",
  "Finance Officer", "Distance Education Coordinator"
];

export const navGroups = [
  {
    label: "WORKSPACE", items: [
      ["Overview", "overview", LayoutDashboard], ["Students", "students", Users], ["Instructors", "instructors", GraduationCap],
      ["Departments", "departments", Building2], ["Programs", "programs", BookMarked], ["Courses", "courses", BookOpen],
      ["Enrollments", "enrollments", ClipboardList]
    ]
  },
  {
    label: "LEARNING", items: [
      ["Learning center", "learning", BookOpen], ["Live classes", "live", Video], ["Assignments", "assignments", FileText],
      ["Examinations", "exams", ClipboardList], ["Grades & results", "grades", ChartNoAxesCombined], ["Attendance", "attendance", CalendarDays]
    ]
  },
  {
    label: "MANAGEMENT", items: [
      ["Finance", "finance", Wallet], ["Announcements", "announcements", MessageSquare], ["Reports", "reports", Activity]
    ]
  }
] as const;

export const initialStudents: Student[] = [
  { id: "DU-2026-001", name: "Abel Tadesse", email: "abel.tadesse@example.edu", program: "Computer Science", status: "Active", year: "Year 3" },
  { id: "DU-2026-002", name: "Hana Bekele", email: "hana.bekele@example.edu", program: "Management", status: "Active", year: "Year 2" },
  { id: "DU-2026-003", name: "Samuel Girma", email: "samuel.girma@example.edu", program: "Accounting", status: "Pending", year: "Year 1" },
  { id: "DU-2026-004", name: "Mimi Kebede", email: "mimi.kebede@example.edu", program: "Computer Science", status: "Active", year: "Year 4" },
  { id: "DU-2026-005", name: "Dawit Alemu", email: "dawit.alemu@example.edu", program: "Economics", status: "Inactive", year: "Year 2" }
];

export const courses = [
  { code: "CS301", name: "Database Management Systems", dept: "Computer Science", students: 86, progress: 72, status: "Published" },
  { code: "CS305", name: "Web Application Development", dept: "Computer Science", students: 64, progress: 48, status: "Published" },
  { code: "MGT202", name: "Principles of Management", dept: "Management", students: 112, progress: 83, status: "Published" },
  { code: "ACC210", name: "Financial Accounting", dept: "Accounting", students: 75, progress: 35, status: "Draft" }
];

export const activities: ActivityItem[] = [
  { title: "New student registration submitted", detail: "Samuel Girma · Computer Science", time: "12 minutes ago", kind: "user" },
  { title: "New course material uploaded", detail: "Database Management Systems", time: "48 minutes ago", kind: "file" },
  { title: "Live class scheduled", detail: "Web Application Development · 2:00 PM", time: "1 hour ago", kind: "video" },
  { title: "Payment verification pending", detail: "Invoice DU-INV-1042", time: "2 hours ago", kind: "payment" }
];

export const IMG = {
  hero: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=Ethiopian%20university%20students%20learning%20online%20together%20with%20laptops%20in%20a%20bright%20modern%20campus%20study%20space%2C%20warm%20natural%20light%2C%20distance%20education%2C%20professional%20editorial%20photography&image_size=landscape_16_9",
  learn: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=student%20studying%20course%20materials%20with%20a%20laptop%20and%20open%20textbooks%20at%20a%20bright%20modern%20desk%2C%20online%20learning&image_size=landscape_4_3",
  connect: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=student%20attending%20a%20live%20online%20video%20class%20on%20a%20laptop%20with%20a%20friendly%20instructor%20on%20screen%2C%20modern%20home%20study&image_size=landscape_4_3",
  grow: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=happy%20university%20graduate%20holding%20a%20diploma%20celebrating%20achievement%20on%20campus%2C%20golden%20hour&image_size=landscape_4_3",
  learning: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=diverse%20students%20collaborating%20and%20learning%20together%20online%2C%20modern%20distance%20education%2C%20warm%20bright&image_size=landscape_4_3",
  login: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=university%20campus%20library%20with%20warm%20light%20and%20students%20reading%2C%20modern%20architecture%2C%20welcoming&image_size=portrait_4_3",
  campus: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=aerial%20view%20of%20a%20modern%20African%20university%20campus%20with%20green%20courtyards%20and%20students%20walking%2C%20golden%20hour%2C%20editorial%20photography&image_size=landscape_16_9",
  library: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=students%20studying%20in%20a%20bright%20modern%20university%20library%20with%20tall%20windows%20and%20bookshelves%2C%20warm%20light&image_size=portrait_4_3",
  onlineClass: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=young%20woman%20attending%20an%20online%20university%20class%20on%20a%20laptop%20at%20a%20cozy%20modern%20desk%20with%20headphones%20and%20notes&image_size=landscape_4_3",
  collaboration: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=two%20students%20collaborating%20over%20a%20laptop%20and%20notebooks%20in%20a%20bright%20study%20lounge%2C%20smiling&image_size=landscape_4_3",
  graduation: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=wide%20shot%20of%20a%20university%20graduation%20ceremony%20with%20graduates%20in%20gowns%20throwing%20caps%2C%20celebratory&image_size=landscape_16_9",
  banner: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=modern%20university%20lecture%20hall%20with%20students%20and%20a%20large%20screen%2C%20cinematic%20wide%20view&image_size=landscape_16_9",
  enroll: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=student%20filling%20an%20online%20enrollment%20form%20on%20a%20laptop%20at%20a%20bright%20desk%20with%20a%20notebook%20and%20coffee&image_size=landscape_4_3",
  portrait1: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=portrait%20of%20a%20smiling%20young%20Ethiopian%20female%20university%20student%2C%20natural%20light%2C%20friendly&image_size=square",
  portrait2: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=portrait%20of%20a%20smiling%20young%20Ethiopian%20male%20university%20student%2C%20natural%20light%2C%20confident&image_size=square",
  portrait3: "https://coresg-normal.trae.ai/api/ide/v1/text_to_image?prompt=portrait%20of%20a%20warm%20smiling%20Ethiopian%20woman%20instructor%20in%20a%20classroom%2C%20professional&image_size=square"
};
