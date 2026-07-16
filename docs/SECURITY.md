# Security Guide

**Last updated:** 13 July 2026
**Status:** Pre-production security baseline. Review and harden before public production.

LiveCode Arena handles user accounts, code submissions, match history, curriculum data, and administrative controls. Submitted code runs through configured execution providers, not directly inside the Node API process in production.

## Current Security Model

| Area | Current Implementation |
|------|------------------------|
| Passwords | bcrypt hashing with 12 salt rounds |
| HTTP auth | Short-lived memory-only JWT access tokens plus rotating HttpOnly refresh cookies |
| Admin access | Authentication, consistent admin identity, endpoint permission matrix, and step-up guards |
| API headers | Helmet |
| CORS | Restricted by `FRONTEND_URL` |
| Rate limiting | General API, auth, and code execution/submission traffic lanes |
| Request size | JSON body limited to 1 MB |
| Code execution | Provider-based C++ execution through Piston and/or isolated C++ runner |
| Database | Parameterized MySQL queries through `mysql2` |
| Logging | Structured request logs with request IDs |

## Primary Assets

- user accounts and email addresses
- password hashes
- JWTs
- submitted source code
- match/session/submission history
- admin content controls
- database availability
- execution-provider capacity

## Main Attack Surface

- public auth endpoints
- protected REST API endpoints
- Socket.io lobby and match events
- admin routes
- Piston and isolated C++ runner services
- MySQL
- Redis/BullMQ queue
- frontend token storage

## Authentication and Authorization

Implemented:

- bcrypt password hashing
- JWT verification on protected HTTP routes
- admin middleware on `/api/admin/*`
- normal registration always creates a non-admin user; initial owner bootstrap requires a configured secret and database lock
- disabled accounts are rejected at login, on protected API requests, and during Socket.io handshake
- admin disable actions record accountability metadata and disconnect active sockets
- role/status changes increment `users.auth_version`, making stale HTTP and Socket.io sessions re-authenticate
- admin roles are scoped and enforced per endpoint for owner, admin, content manager, support, and viewer
- failed-login lockout records login security events and temporarily blocks repeated failed attempts
- refresh-token rotation stores only token hashes, rotates on refresh, and revokes the token family on reuse
- inactivity logout is enforced in the browser and during refresh-token rotation

Access tokens are held only in frontend memory. Page reload restoration uses the
rotating HttpOnly refresh cookie, and legacy `localStorage` tokens are removed.
Sensitive admin routes require short-lived password-confirmed step-up tokens.
Continue extending classified audit coverage as new admin mutations are added.

Failed-login lockout defaults:

| Setting | Default |
|---------|---------|
| Failed attempt window | 10 minutes |
| Failed attempt threshold | 5 attempts |
| Lockout duration | 15 minutes |

The lockout key is the normalized login identifier plus IP address. This avoids revealing whether an account exists while still slowing targeted password guessing.

Password reset and change-password behavior:

- Forgot-password responses are generic and do not disclose whether an account exists.
- Reset tokens are stored hashed, expire, and are marked used after a successful reset.
- Changing a password requires the current password, rejects weak/reused replacements, increments `auth_version`, revokes refresh sessions, and forces the user to log in again.
- The profile security page at `/profile/security` is the user-facing place for authenticated password changes.

Session inactivity behavior:

- The frontend tracks real browser activity and warns the user before idle logout.
- `VITE_IDLE_LOGOUT_MINUTES` controls the browser idle timeout and defaults to `180`.
- `VITE_IDLE_WARNING_SECONDS` controls the idle-warning countdown and defaults to `120`.
- `REFRESH_IDLE_TIMEOUT_MINUTES` controls refresh-token idle expiry and defaults to `240`.
- Sensitive admin actions use step-up authentication; `ADMIN_STEP_UP_EXPIRES_IN` defaults to `10m`.
- Legacy `REACT_APP_*` idle settings are still read during the Vite transition, but new deployments should use `VITE_*`.
- The backend checks refresh-token activity during `/api/auth/refresh`.
- If the refresh session is idle-expired, the token family is revoked and the API returns `SESSION_IDLE_EXPIRED`.

## Code Execution Security

Current active path:

```text
executionEngineService -> provider -> external execution service
```

Current protections:

- user code is sent to an execution provider, not executed by Node in production
- compile timeout is sent with each request
- run timeout is sent with each request
- compile/run memory limits are sent with each request
- visible and secret tests are separated in response handling
- compiler/runtime errors are sanitized before display
- the isolated runner keeps a narrow responsibility: compile/run C++ and return structured results
- runner execution requests require `x-runner-api-key`
- compile/run wall-time and execution output are bounded by the runner supervisor
- Docker Compose applies a read-only filesystem, dropped capabilities, `no-new-privileges`, and container-level PID, memory, and CPU limits
- compiled programs currently run as the same non-root OS user as the runner service

Production requirements:

- Run execution services outside the backend app container.
- Restrict execution-service network access where possible.
- Use private networking or host-enforced egress denial before accepting unrestricted hostile public submissions.
- Use disposable per-submission isolation or an equivalent host-enforced sandbox before treating the runner as a public hostile-code boundary.
- Do not expose unauthenticated execution endpoints publicly.
- Keep `RUNNER_API_KEY` out of frontend code, logs, screenshots, and committed files.
- Monitor execution error rate, timeout rate, runtime availability, and runner authorization failures.
- Keep runtime packages pinned and documented.
- Verify configured providers during deployment readiness checks.

## API Security

Implemented:

- Helmet
- CORS origin restriction
- rate limiting
- request ID logging
- 1 MB JSON body limit
- central error handling

Recommended before public production:

- enforce HTTPS at the reverse proxy
- preserve `X-Request-Id` through proxy layers
- keep route-specific limits for login, registration, reset, submissions, and execution routes calibrated from production traffic
- add schema validation coverage to every mutating endpoint
- add API versioning before external API usage

## Socket.io Security

Current baseline: Socket.io verifies JWTs and current legal acceptance during the handshake, rejects missing/disabled/stale users, loads the database username, rate-limits noisy events, and correlates one-time acknowledgements with short-lived server-issued events for the same user.

## Admin Step-Up Authentication

Sensitive admin actions require recent password confirmation. The admin console shows a masked password-confirmation modal, calls rate-limited `POST /api/admin/step-up`, and receives a short-lived step-up token tied to the admin user ID and current `auth_version`. Sensitive routes require that token in `x-admin-step-up-token`.

Current protected actions include role changes, admin toggles, account disable/enable, settings updates, session force-end, content delete/archive/restore, test-case delete, level delete, and bulk problem import/archive.

Step-up tokens become invalid when the admin account's `auth_version` changes, so role/status changes force a fresh confirmation.

Regression coverage now protects the main realtime integrity rules: lobby-only challenges, self-challenge rejection, pending challenge locks, stale challenge responses, unauthorized responders, match-room participant checks, session-scoped opponent-submitted events, forfeit results, and disconnect-grace forfeits.

Remaining hardening before public production is browser-level multi-client staging
evidence for reconnect, challenge, forfeit, disconnect, and rate-limit behavior,
plus alerting on repeated suspicious attempts.

## Database Security

Current strengths:

- parameterized queries
- connection pool
- foreign-key-oriented schema
- durable problem identity protection by concept, type, and normalized title
- MySQL 8.4 strict-mode compatibility pass covering runtime SQL, maintained scripts, and clean-database audit
- explicit `DB_TIMEZONE=Z` support for consistent Docker MySQL timestamp parsing
- verified TLS defaults in production (`DB_SSL_ENABLED=true`, `DB_SSL_REJECT_UNAUTHORIZED=true`)
- a schema-level consistency check between `users.is_admin` and `users.admin_role`

Production requirements:

- use a dedicated least-privilege database user
- do not grant `DROP`, `ALTER`, or global privileges to the app user
- encrypt offsite backups
- test restores regularly
- enable slow query logging for diagnosis
- protect database access behind private networking/firewall rules

Recommended app user permissions:

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON live_code.* TO 'livecode_app'@'%';
```

## Secrets

Never commit:

- `.env`
- database passwords
- JWT secrets
- Redis passwords
- production backup credentials

Production values:

- `JWT_SECRET` must be long, random, and at least 32 characters.
- `FRONTEND_URL` must be the exact production frontend origin.
- `PISTON_API_URL` should point to a controlled Piston endpoint when Piston is configured.
- `ISOLATED_CPP_RUNNER_URL` should point to the runner base URL when `isolated_cpp` is configured.
- `RUNNER_API_KEY` must match between backend and runner.
- database and Redis credentials should come from the deployment secret store.

## Monitoring and Detection

Monitor at minimum:

| Signal | Why It Matters |
|--------|----------------|
| Login failures | Credential stuffing or account attack |
| 401/403 spikes | Auth or authorization abuse |
| Submission rate | Execution abuse or event load |
| Execution timeouts | Bad code, DoS, or runtime issue |
| Queue depth | Worker or Redis problem |
| API 5xx rate | backend dependency or code issue |
| DB connections | pool exhaustion or slow queries |
| Disk usage | logs, backups, Docker, database growth |
| Admin audit log volume | unusual operator activity or account misuse |

Alert before user-visible failure where possible.

## Admin Audit Logging

Sensitive admin mutations are recorded in `admin_audit_logs` and exposed through Admin > Audit Logs. Current coverage includes content, problem archive/restore, test cases, users, sessions, settings, levels, role/status changes, and bulk imports.

Audit rows include `category`, `severity`, and `status` so operators can filter security, content, import, session, settings, and system activity without reading every metadata payload.

Audit metadata is intentionally compact. Do not store passwords, JWTs, full submitted code, or other secrets in audit metadata.

## Incident Response

If compromise is suspected:

1. Contain the affected route, account, host, or secret.
2. Revoke affected tokens and rotate secrets.
3. Preserve logs and request IDs.
4. Identify accessed data and affected users.
5. Patch the root cause.
6. Notify stakeholders and users as required.
7. Add tests, alerts, or runbook steps to prevent recurrence.

## Pre-Production Security Checklist

- [x] Socket.io JWT authentication implemented
- [x] Socket event identity is derived from the token for core lobby/match events
- [x] Sensitive admin actions require short-lived password-confirmed step-up tokens
- [x] Competitive submission routes require JWT auth
- [x] Submission user identity is derived from the token
- [x] Stale sessions invalidated after admin role/status changes
- [x] Failed-login lockout implemented
- [x] Refresh token rotation implemented
- [x] Idle session logout implemented in frontend and refresh-token backend
- [x] Realtime socket regression coverage added for core lobby/match edge cases
- [ ] Production tokens moved out of localStorage or risk explicitly accepted
- [ ] HTTPS enforced by reverse proxy
- [ ] Execution services are private or protected and network-restricted where possible
- [ ] Database user is least privilege
- [ ] Backups encrypted offsite
- [ ] Restore drill completed
- [ ] Monitoring and alerting configured
- [x] Admin mutations audited for current admin mutation surfaces
- [ ] Load and abuse testing completed
