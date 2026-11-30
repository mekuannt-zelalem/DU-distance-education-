# DU-DEMS scope and roles

## Roles
- Super Admin
- Distance Education Coordinator
- Registrar
- Department Head
- Instructor
- Student
- Finance Officer

## Functional modules
Identity and access; academic structure; admissions and student records; courses and offerings; enrollment; learning units and materials; recorded lectures; live sessions; assignments; examinations; grading and approval; attendance; invoices and payment verification; announcements and discussion; notifications; reporting; audit logs.

## Data modeling principles
- Course is the catalog definition; CourseOffering is the course taught in a particular term/section; Enrollment connects a student to an offering.
- Keep Invoice separate from Payment.
- Keep video progress separate from attendance.
- Protect grade changes, finance verification and access to student records with permissions and audit trails.
- Use institution-approved academic policies. Do not infer program lists, fees, grades or admission requirements.
