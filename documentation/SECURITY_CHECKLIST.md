# Security checklist before real users

- Replace development secret keys; set DEBUG=False.
- Enforce HTTPS and secure cookies.
- Configure trusted origins, hosts, CSRF and CORS narrowly.
- Implement server-side role and object-level authorization for every endpoint.
- Use secure password reset and session lifecycle controls.
- Do not store browser authentication tokens in localStorage.
- Validate uploaded files, size, content type and storage permissions.
- Add audit logs for grade changes, finance actions and sensitive record access.
- Rate-limit login and sensitive endpoints.
- Encrypt backups and test restoration.
- Keep secrets out of Git and logs.
- Perform dependency, application and infrastructure security reviews.
- Obtain institutional approval before processing real student or payment data.
