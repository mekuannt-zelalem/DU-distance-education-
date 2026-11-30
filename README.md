# DU-DEMS — Dilla University Distance Education Management System

A runnable development prototype and full-stack project foundation for a university distance-education platform.

## Included
- Responsive React + TypeScript frontend with interactive demo dashboards for all seven roles.
- Demo navigation for overview, students, instructors, departments, programs, courses, enrollments, learning, live classes, assignments, exams, grades, attendance, finance, announcements, notifications and reports.
- Search, role switching, demo login, add-student interaction, notification panel, mobile navigation and sample charts.
- Django REST Framework backend foundation with a custom user model, role choices, health endpoint and API documentation.
- PostgreSQL Docker Compose service and environment example.
- Setup instructions and institutional implementation notes.

> **Important:** This is a development prototype, not an approved production university system. It uses fictional sample data and local browser state. Payment processing, real video hosting, Jitsi provisioning, full exam security, production RBAC, university integrations, data protection review, backups and deployment hardening require further implementation and institutional approval.

## Requirements
- Node.js 20+ and npm
- Python 3.12 or 3.13
- `uv` (recommended) or Python venv/pip
- Docker Desktop (optional, for PostgreSQL)

## 1. Run the frontend
If your terminal is in the folder containing the extracted `DU-DEMS` project folder, enter it first:
```powershell
cd .\DU-DEMS
```
Then run the frontend from the project root:
```powershell
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite, normally http://localhost:5173.

## 2. Run the backend
Open another PowerShell terminal:
```powershell
cd backend
uv venv --python 3.13
.venv\Scripts\Activate.ps1
uv pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py makemigrations accounts
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```
Backend health: http://127.0.0.1:8000/api/v1/health/  
Swagger docs: http://127.0.0.1:8000/api/docs/

The backend defaults to SQLite for the first local run. Configure PostgreSQL using the instructions below before using it for shared development.

## 3. Run PostgreSQL with Docker
From the project root:
```powershell
docker compose -f deployment/docker/docker-compose.yml up -d db
```
Then edit `backend/.env`:
```env
DB_ENGINE=postgres
DB_NAME=dudem
DB_USER=dudem_user
DB_PASSWORD=change-this-local-password
DB_HOST=127.0.0.1
DB_PORT=5432
```
Install the PostgreSQL driver (already included in requirements), then run:
```powershell
cd backend
python manage.py migrate
```

## Demo UI
The public landing page includes a demo sign-in form. Choose a role and enter any valid email and a password of at least four characters to open that role's dashboard. This is a frontend-only preview: credentials are not sent to or checked by the backend. The sidebar role selector can also switch between Student, Instructor, Super Admin, Registrar, Department Head, Finance Officer and Distance Education Coordinator views.

## Project structure
```text
DU-DEMS/
├── backend/
│   ├── config/
│   │   ├── settings/          # settings package (base.py)
│   │   ├── urls.py
│   │   ├── asgi.py
│   │   └── wsgi.py
│   ├── apps/
│   │   ├── accounts/          # custom user model and roles
│   │   ├── students/
│   │   ├── instructors/
│   │   ├── academics/
│   │   ├── courses/
│   │   ├── enrollments/
│   │   ├── learning/
│   │   ├── assignments/
│   │   ├── examinations/
│   │   ├── grading/
│   │   ├── finance/
│   │   ├── attendance/
│   │   ├── communication/
│   │   ├── notifications/
│   │   ├── reports/
│   │   └── core/              # shared utilities and health endpoint
│   ├── media/
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── public/
│   └── src/
│       ├── components/        # shared UI modules
│       ├── layouts/           # page shells
│       ├── pages/
│       │   ├── auth/
│       │   ├── admin/
│       │   ├── student/
│       │   ├── instructor/
│       │   ├── registrar/
│       │   └── finance/
│       ├── services/          # API clients and sample data
│       ├── hooks/
│       ├── context/
│       ├── routes/            # app entry and routing
│       └── assets/            # styles and images
├── documentation/
│   ├── requirements/
│   ├── diagrams/
│   ├── database/
│   └── api/
├── deployment/
│   ├── docker/
│   └── nginx/
└── README.md
```

## Team workflow
- `main`: stable work
- `develop`: integration branch
- `feature/<module>`: individual module branches
- Use pull requests and code review.
- Never commit `.env`, passwords, tokens or real student records.

## Before institutional pilot
1. Confirm requirements and approval with Dilla University ICT and Distance Education offices.
2. Confirm existing LMS/student portal capabilities and integration needs.
3. Approve official branding, academic structure, grading rules and finance policies.
4. Complete privacy, security, accessibility and network reviews.
5. Test backups, restore procedures and role permissions.
6. Pilot with authorized fictional/test accounts before real data.
