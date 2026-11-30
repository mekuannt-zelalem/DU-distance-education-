# Architecture

Initial approach: modular monolith with a React/TypeScript SPA, Django REST API and PostgreSQL database.

```text
Browser / Mobile browser
        |
React + TypeScript UI
        |
HTTPS / JSON REST API
        |
Django + Django REST Framework
        |
PostgreSQL
        |
Object storage for uploaded course media (future integration)
        |
Jitsi Meet for live classes (future approved integration)
```

Celery + Redis can be added for email, notifications, scheduled tasks and media processing. Nginx terminates HTTPS and serves static assets in a production deployment. Avoid microservices until scale and operational capacity justify them.
