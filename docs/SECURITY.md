# Security

Systems Arena handles identity data, investigation content, incident actions, evaluations, and administrative controls.

- Hash passwords and rotate refresh tokens.
- Keep access short-lived and refresh cookies HTTP-only, secure in production, and appropriately same-site.
- Enforce role and permission checks server-side; sensitive admin actions require step-up authentication.
- Validate every input and lifecycle transition.
- Allowlist workspace commands, configuration keys, database queries, and restart targets. Learners never receive an arbitrary shell or unrestricted SQL console.
- Scope incident state and evidence to the authenticated learner unless an administrator has explicit oversight permission.
- Audit state-changing learner and administrator actions without recording passwords, tokens, or unnecessary secrets.
- Use least-privilege database credentials, TLS, secret management, rate limits, security headers, and strict CORS.
- Treat scenario definitions and recovery rubrics as controlled content because disclosure can undermine assessment integrity.

Security-sensitive changes require focused authorization tests and a review of data retention impact.
