# Production Readiness Report

**Last updated:** 13 July 2026<br>
**Status:** Controlled Beta Ready after CI/environment validation<br>
**Recommendation:** Application-level authorization, migration, privacy, token-storage, and realtime findings from the July system audit are remediated. Runner process isolation remains open after reverting the host-incompatible privilege launcher. Public hostile-code production still requires external monitoring/alerting, a proven backup restore, staged load evidence, and host-enforced runner network isolation or disposable execution environments.

---

## What Is Ready

- C++ execution through provider-based routing with Piston and isolated-runner support
- Practice and competitive arena flows
- v6 schema and v7 professional CS curriculum seed baseline
- Admin content tooling and import quality warnings
- Structured request logs with request IDs
- Liveness and readiness endpoints for database, Redis, execution providers, queue, and worker visibility
- Admin Operations page backed by protected system health data
- Admin Audit Logs page backed by durable `admin_audit_logs`
- CI workflow for backend syntax checks, migration-plan validation, backend tests, curriculum audit, frontend tests, and frontend build
- Practice time-spent, skip-count, and struggle-signal analytics
- Environment validation for production-critical settings
- Manual/schedulable MySQL backups through `npm run backup`
- Security middleware: Helmet, CORS, rate limiting, JWT auth
- Route-specific traffic lanes for auth and code execution/submission endpoints
- Durable problem identity protection for content integrity
- Disabled-account enforcement across login, protected API requests, and Socket.io connections
- Auth-version session invalidation for role/status changes
- Sensitive admin actions require short-lived password-confirmed step-up tokens
- Competitive submissions derive identity from JWT
- Socket.io connections authenticate during handshake for core lobby and match flows
- Socket.io regression coverage for lobby challenge, stale response, unauthorized room, submission broadcast, forfeit, and disconnect-grace flows
- Optional Socket.io Redis adapter with automated cross-instance room smoke
- Baseline load-test runner for HTTP traffic, authenticated user flows, optional Socket.io lobby presence, and optional execution preview
- Route-level frontend lazy loading
- C++-scoped Monaco editor loading
- Browser-level frontend production smoke for public auth pages on desktop and mobile, with optional credentialed player/admin checks
- Classified admin audit logs with category, severity, and status
- Isolated C++ runner service with authenticated `/execute` access
- Endpoint-level admin permission matrix with database role-consistency enforcement
- Memory-only browser access tokens with rotating HttpOnly refresh-cookie restoration
- Database-authoritative legal versions and re-acceptance gates for protected HTTP/Socket.io features
- Correlated, rate-limited Socket.io telemetry and server-owned realtime identity
- Retry-safe v28/v29 upgrade fixtures in the clean-install CI job

---

## Remaining Production Work

| Area | Status | Next Step |
|------|--------|-----------|
| Monitoring | Missing | Add uptime/error/latency dashboards and alerts |
| Backup restore | Needs proof | Restore a backup into a fresh database and document the result |
| CI/CD | Improved | Backend deploy smoke and frontend post-deploy browser smoke exist; keep tightening gates as staging evidence grows |
| Load testing | Baseline runner implemented | Run staged load tests at expected event size and record results |
| Horizontal scale | Adapter smoke implemented | Run staging rehearsal with `SOCKET_REDIS_ADAPTER_ENABLED=true` and at least two backend instances before scale-out |
| Test coverage | Needs improvement | Expand service, controller, and end-to-end tests |
| API versioning | Missing | Introduce version strategy before public external API use |
| Submission auth | Baseline implemented | Keep regression tests and monitor for bypasses |
| Socket auth | Rate limits and correlated ACKs implemented | Add browser-level multi-client staging smoke tests |
| Admin audit logs | Improved | Problem archive/restore, role/status, settings, sessions, levels, imports, and content mutations are audited; keep expanding coverage as new admin mutation endpoints are added |
| Account security | Implemented baseline | Access tokens are memory-only; continue XSS prevention, refresh-cookie review, and credentialed browser testing |
| Frontend performance | Improved | Add repeatable bundle analysis and run credentialed browser smoke against seeded Monaco editor routes |
| Migration tooling | Clean/upgrade/retry gates implemented | Add rollback policy and restore-drill proof; keep deploy-time strict verification blocking |

---

## Health Checks

| Endpoint | Purpose |
|----------|---------|
| `GET /health/live` | Confirms the Node process is alive |
| `GET /health/ready` | Confirms database, Redis, configured execution providers, submission queue, and worker readiness |
| `GET /ready` | Backward-compatible readiness alias |
| `GET /api/admin/health` | Admin-authenticated readiness and liveness data for the Operations page |

Use `/health/ready` for load balancers, deployment smoke checks, and event-day readiness.

---

## Backups

Run:

```bash
cd backend
npm run backup
```

The backup job uses `mysqldump`, writes to `BACKUP_DIR`, and prunes `.sql` files older than `BACKUP_RETENTION_DAYS`.

Production is not complete until backups are scheduled, copied offsite, and restored successfully during a drill.

---

## Logging

The backend emits structured Pino logs. Every request receives an `X-Request-Id` header and logs method, path, status, duration, IP, and user ID when available.

Next step: ship logs to a central store such as CloudWatch, Datadog, Grafana Loki, or ELK.

---

## Current Recommendation

Proceed with staged beta testing using the v6 schema and curriculum baseline. Before public production, complete:

- backup restore drill
- external monitoring and alerting
- deployment automation hardening and post-deploy smoke evidence
- staged event-load results using the baseline runner
- production reverse proxy/TLS review
