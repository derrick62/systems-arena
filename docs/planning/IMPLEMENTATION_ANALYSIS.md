# Implementation Analysis

**Last updated:** May 2026  
**Scope:** Current implementation state for architecture, execution, match flow, practice, admin, and production readiness.

This document summarizes the system as implemented now. It should be read with [ARCHITECTURE.md](./ARCHITECTURE.md), [API.md](./API.md), [SECURITY.md](./SECURITY.md), and [PRODUCTION_READINESS_REPORT.md](./PRODUCTION_READINESS_REPORT.md).

## Executive Summary

LiveCode Arena is a C++-first coding platform with three connected workflows:

- Practice mode builds curriculum progress and arena readiness.
- Competitive mode runs timed, lives-based matches through lobby and arena flows.
- Admin mode manages curriculum, problems, test cases, users, sessions, analytics, import, and settings.

The platform is suitable for local development, staging, controlled beta, and internal events after environment validation. It is not yet ready for open public production without external monitoring and alerting, restore drills, load testing, account/token hardening, deployment automation, and tested multi-instance realtime behavior.

## Current Stack

| Layer | Implementation |
|-------|----------------|
| Frontend | React 18, React Router, Socket.io client, route-level lazy loading, C++-scoped Monaco editor |
| Backend | Node.js, Express 5, Socket.io |
| Database | MySQL 8 through `mysql2` pool |
| Queue | BullMQ / Redis for competitive submission processing |
| Execution | Provider-based C++ execution through Piston and/or isolated C++ runner |
| Auth | JWT bearer tokens, bcrypt password hashing |
| Admin | Protected `/api/admin/*` routes with admin middleware |

## Execution Flow

Current execution path:

```text
Practice:
  POST /api/practice/submit
    -> practiceController
    -> executionEngineService
    -> selected provider
    -> external execution service

Competition:
  POST /api/submissions/submit
    -> submissionController
    -> submissionService.queueSubmission
    -> BullMQ worker
    -> submissionService.processSubmissionJob
    -> executionEngineService
    -> selected provider
    -> external execution service
```

`executionEngineService` centralizes language support and provider selection. Common hosted production values are:

```env
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=http://localhost:4010
```

The legacy `local_cpp` name is accepted as an alias for `native_cpp`. Native C++ is development-only unless a production break-glass override is explicitly enabled.

## Match and Round Rules

Sessions contain ordered rounds. Rounds have three states:

- `reading`: users can view the problem but submissions are blocked.
- `coding`: users can submit code.
- `ended`: the round has resolved.

Current timing constants in `roundService.js`:

| Phase | Duration |
|-------|----------|
| Reading | 10 seconds |
| Total round | 60 seconds |
| Coding window | About 50 seconds after reading |

Resolution rules:

- Correct submission wins the round.
- The losing player loses one life.
- Wrong/error submissions count as that player's round attempt.
- Once all active participants have failed, the round ends immediately.
- On no-winner outcomes, solo mode deducts one life from the solo player; competitive mode deducts one life from both players.
- A match ends when a player reaches zero lives or no unresolved rounds remain.

`roundService.endRound()` uses an in-memory guard and database transactions with row locks to reduce race conditions between timeout timers and submission results.

## Practice Progress Rules

Practice mode uses published concepts with practice problems. Learning path unlocks are calculated in `practiceController`:

- Level 1 starts unlocked.
- Later topics depend on previous topic completion.
- Later levels depend on the previous level reaching at least 50% progress.
- Concept completion requires solving all practice problems for that concept.
- Readiness uses each concept's configured readiness threshold where available.

Practice submissions update `user_practice_progress`, then recompute `user_concept_progress`.

Known product/analytics limitations:

- Unlock threshold is currently hardcoded at the controller level.
- Practice time tracking is present in selected data shapes but not fully implemented end-to-end.
- Skip analytics are coarse because `attempts` and `skipped` share one progress row.

## Admin Operations

Admin routes require authentication, a consistent admin identity, and endpoint-level permissions. Seed data intentionally creates no accounts; the first owner must be provisioned explicitly through the protected owner-bootstrap flow.

Admin surfaces support:

- platform stats
- concepts and levels
- problems and test cases
- tags
- users
- sessions
- analytics
- settings
- bulk problem import
- audit logs

The admin console also includes a dedicated Operations page backed by protected `/api/admin/health` data. It shows database, Redis, execution-provider, queue, worker, API uptime, and queue-count signals for human operators.

Sensitive admin mutations are recorded in `admin_audit_logs` through `auditService`. Admins can review recent actions in Admin > Audit Logs.

Content readiness depends on visible tests, secret tests, tags, clear prompts, correct concept assignment, and suitable practice/competitive type. Problem readiness is exposed through `/api/admin/problems/:id/readiness`, and concept publishing validates that linked problems have core execution readiness.

## Security State

Implemented:

- bcrypt password hashing
- JWT bearer authentication for protected HTTP routes
- admin middleware for admin routes
- Helmet
- CORS restricted by `FRONTEND_URL`
- route-specific traffic lanes for auth and code execution/submission plus a general API limit
- external execution-provider boundary for submitted code
- request size limit of 1 MB

Important gaps before public production:

- Tokens are stored client-side in localStorage.
- Refresh token rotation is implemented with hashed rotating token families.
- Failed-login lockout is implemented through durable login security events.
- Monitoring and alerting are not yet complete.
- Backup restore has not been proven as a documented drill.
- Admin audit coverage should be extended when new mutation endpoints are added.

## Current High-Value Risks

| Area | Risk | Mitigation |
|------|------|------------|
| Queue operations | Competitive submissions rely on Redis/BullMQ availability | Monitor queue depth, worker errors, and failed jobs |
| Execution provider dependency | Missing runtime, unhealthy runner, or provider auth mismatch blocks judging | Keep `/health/ready` and provider-specific checks in deployment and event-day runbooks |
| Single-node realtime | Socket rooms are process-local | Add Redis Socket.io adapter before multi-node deployment |
| Production observability | Failures require manual log inspection | Add external dashboards and alerts |
| Restore confidence | Backups exist but restore drills are not documented as complete | Restore to a fresh database before public launch |
| Admin auditability | Current admin mutation surfaces are audited | Extend coverage as new mutation endpoints are added |
| Account abuse controls | Production access-token storage and sensitive-action step-up remain | Failed-login tracking, auth-version invalidation, and refresh-token rotation are already in place |

## Recommended Next Work

1. Add monitoring for API latency, error rate, execution-provider readiness, queue depth, and failed submissions.
2. Run and document a backup restore drill.
3. Add end-to-end tests for practice submit, competitive submit, round timeout, and reconnect/forfeit flows.
4. Add deployment automation, smoke checks, and repeatable migrations.
5. Validate multi-instance behavior with `SOCKET_REDIS_ADAPTER_ENABLED=true`.
6. Decide production access-token storage and add sensitive-action step-up authentication.
