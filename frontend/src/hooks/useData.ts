import {
  announcements, assignments, attendance, departments, enrollments, exams, grades,
  instructors, invoices, learningCourses, liveClasses, programs
} from "../services/academics";
import {
  announcementResource, assignmentResource, attendanceResource, departmentResource,
  enrollmentResource, examResource, gradeResource, instructorResource, invoiceResource,
  learningResource, liveResource, programResource, courseResource
} from "../services/resources";
import { useResource } from "./useResource";

export const useEnrollments = () => useResource(enrollmentResource, enrollments);
export const useAssignments = () => useResource(assignmentResource, assignments);
export const useGrades = () => useResource(gradeResource, grades);
export const useLiveClasses = () => useResource(liveResource, liveClasses);
export const useAttendance = () => useResource(attendanceResource, attendance);
export const useInvoices = () => useResource(invoiceResource, invoices);
export const useAnnouncements = () => useResource(announcementResource, announcements);
export const useInstructors = () => useResource(instructorResource, instructors);
export const useDepartments = () => useResource(departmentResource, departments);
export const usePrograms = () => useResource(programResource, programs);
export const useLearningCourses = () =>
  useResource(learningResource, learningCourses, { refetchOnMount: "always" });
export const useExams = () => useResource(examResource, exams);
export const useCourses = () => useResource(courseResource, []);
