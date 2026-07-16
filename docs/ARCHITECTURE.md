# System Architecture

**Last updated:** June 2026
**Execution model:** Provider-based C++ execution
**Primary language:** C++
**Current database baseline:** `backend/config/db_versions/working_version/livecode v6.sql` + `seed v7.sql`

## Overview

LiveCode Arena is a C++-first coding platform with three connected experiences:

1. **Practice** teaches concepts and builds readiness.
2. **Competition** tests those concepts in live arena rounds.
3. **Admin operations** maintains curriculum quality, problem health, users, sessions, and analytics.

The product is intentionally organized so practice feeds competition readiness. Player dashboards point users toward the next best action, while profiles own history. Admin dashboards point operators toward the next workflow, while sidebar pages own deep work.

## Main Components

| Layer | Responsibility |
|-------|----------------|
| React frontend | Player dashboard, practice, lobby, arena, profile, admin console. |
| Express API | Auth, practice, matchmaking, submissions, admin, analytics. |
| Socket.io | Lobby presence, challenges, match countdowns, arena events. |
| MySQL | Users, sessions, rounds, submissions, curriculum, problems, test cases, progress. |
| Execution providers | Route C++ submissions to Piston, the isolated C++ runner, or development-only native C++. |

## Frontend Structure

Important routes:

| Route | Purpose |
|-------|---------|
| `/dashboard` | Player mission control. |
| `/practice` | Learning path and practice entry. |
| `/practice/:conceptId` | Practice arena for a concept. |
| `/lobby` | Competitive matchmaking and challenges. |
| `/arena` | Live coding round UI. |
| `/profile` | Player identity, practice archive, match archive. |
| `/admin` | Admin operations cockpit. |
| `/admin/profile` | Admin/operator identity and workflow shortcuts. |
| `/admin/problems` | Content quality workspace. |
| `/admin/audit-logs` | Sensitive admin mutation history. |
| `/admin/*` | Concepts, levels, users, sessions, analytics, import, settings. |

Route components are lazy-loaded so normal players do not download admin workspaces during first load. The shared Monaco editor wrapper is also loaded on demand and is scoped to the current C++ production language path.

Route preloading is role-aware and happens after first paint. Normal players warm Practice, Lobby, and Notifications. Admins warm AdminLayout plus Users, Problems, Sessions, and Notifications. Arena is intentionally preloaded only after match intent, currently when the user enters Lobby, so editor-heavy code stays out of the normal first-load path.

Navigation is role-aware:

- Normal users see player navigation: Dashboard, Practice, Compete, Profile.
- Admins can access both player mode and admin mode.
- Admin Profile is separate from Player Profile to avoid mixing operator identity with competitor history.

## Backend Flow

```text
React UI
  |
  | HTTP REST / Socket.io
  v
Express controllers
  |
  v
Domain services
  |
  +--> MySQL models/queries
  |
  +--> executionEngineService
          |
          v
        provider: piston / isolated_cpp / native_cpp
          |
          v
        external execution service
```

Controllers translate HTTP requests into service calls. Services own business rules. Models and SQL queries own data access. Execution providers own compilation and execution boundaries.

## Code Execution

Both practice and competition use the same execution abstraction:

```text
submissionService / practiceController
        |
        v
executionEngineService.run(...)
        |
        v
pistonProvider / isolatedCppProvider / nativeCppProvider
        |
        v
external compile/run boundary
```

Default configuration:

| Variable | Default |
|----------|---------|
| `EXECUTION_ENGINE` | `isolated_cpp` |
| `EXECUTION_PROVIDER_ORDER` | `isolated_cpp` |
| `SUPPORTED_LANGUAGES` | `cpp` |
| `ISOLATED_CPP_RUNNER_URL` | `http://localhost:4010` |

Hosted deployment currently uses `EXECUTION_ENGINE=isolated_cpp`. Set `EXECUTION_ENGINE=auto` and add `piston` to `EXECUTION_PROVIDER_ORDER` only when an authorized or self-hosted Piston API is configured. `local_cpp` remains accepted as a legacy alias for `native_cpp`. Native C++ is development-only unless a production break-glass override is explicitly enabled.

Inactive execution experiments have been removed from the active backend code. The backend no longer carries the old direct Python subprocess execution path; C++ execution now enters through `executionEngineService` and one of the configured providers.

Competitive submissions are queued through BullMQ. The worker emits Socket.io progress events to the submitting user as the job moves through queued, compiling, running, judging, complete, or failed states. The Arena UI still polls `/api/submissions/:id/status` as a recovery path if socket events are missed. Practice Run/Submit is synchronous, so the Practice Arena shows local staged progress for the same perceived states.

## Performance Model

The backend measures high-value routes with lightweight timing logs and warns when route-specific budgets are exceeded. Current budgets are documented in [Performance Budgets](./planning/PHASE_2_PERFORMANCE_BUDGETS.md).

Stable reference data uses a short in-memory TTL cache for concepts, levels, tags, settings, lobby concepts, and the published practice curriculum structure. Admin mutations invalidate affected cache keys immediately, including concept/level edits, settings updates, problem metadata changes, archives/restores/imports, and test case edits.

Frontend GET request de-duping shares in-flight requests for repeated reference/dashboard reads, so two components asking for the same concepts or settings request reuse one promise instead of racing duplicate HTTP calls.

## Arena Rules

Arena rounds are timed and lives-based.

- A correct submission wins the round.
- A wrong submission locks that player out of the round.
- If both players submit wrong while time remains, the round ends immediately and both lose a life.
- Results expose visible-test details for credibility and hide secret-test details for assessment quality.

## Practice-to-Competition Loop

Practice problems build concept mastery. Concept analytics identify weak areas. The player dashboard turns those signals into a current mission and readiness score. When readiness is high enough, the dashboard guides the player toward competition.

## Admin Operations Model

Admin responsibilities are split across surfaces:

| Surface | Job |
|---------|-----|
| Admin Dashboard | Show next admin move, catalog readiness, critical blockers, platform pulse. |
| Problems | Review and repair content quality. |
| Archived Problems | Recover soft-archived problems without losing historical records. |
| Analytics | Inspect evidence and performance trends. |
| Sessions | Investigate arena activity. |
| Operations | Inspect API readiness, execution providers, Redis, queue, worker, and uptime signals. |
| Audit Logs | Review sensitive admin mutations and operator activity. |
| Users | Manage user accounts. |
| Concepts/Levels | Maintain curriculum structure. |
| Import | Bulk create content. |
| Admin Profile | Operator identity and workflow shortcuts. |

## Audit and Content Readiness

Sensitive admin mutations flow through `auditService`, which writes compact records to `admin_audit_logs`. Audit records store actor, action, target, summary, metadata, IP, user agent, and timestamp. They intentionally avoid secrets and full source payloads.

Content readiness is enforced at the admin boundary. Problem readiness checks visible tests, secret tests, tags, hints, explanations, learning goals, and function metadata. Concept publishing validates linked problem execution readiness before allowing a concept to be marked published.

Problem deletion follows a soft-archive model. Archive sets `archived_at`, `archived_by`, and `archive_reason` on the `problems` row, while active selection queries use `archived_at IS NULL`. Restore clears those fields and returns the problem to active flows without touching submissions, sessions, progress, test cases, tags, or audit history.

## Database Baseline

Use the v6 schema and v7 seed for a fresh reset. The current local target is MySQL 8.4:

```bash
mysql -h localhost -P 3307 -u root -proot -e "CREATE DATABASE IF NOT EXISTS live_code;"
mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/livecode v6.sql"
mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/seed v7.sql"
```

The seed file intentionally does not create default accounts. It installs the v7 professional CS curriculum path from programming foundations through OOP, recursion, data structures, algorithms, and applied problem solving.

Registration records database-authoritative, versioned legal-document acceptance in `user_legal_acceptances` and marks `terms_accepted_at` on the `users` row. Protected HTTP feature groups and Socket.io authentication require acceptance of every current required version; the frontend redirects stale users to review and re-accept. First-login game-rules onboarding is stored separately as `onboarding_completed_at`. These gates do not alter scoring or match mechanics.

Normal registration creates a `user`. The first owner is provisioned only when
the request supplies the configured one-time bootstrap secret; a timing-safe
comparison, transaction, MySQL advisory lock, and existing-owner check make the
operation explicit and race-safe. Administrative authorization then uses one
central role-permission matrix at each endpoint, backed by a database constraint
that keeps `is_admin` and `admin_role` consistent.

For existing databases, run `npm run db:migrate` from `backend/` to apply reviewed migration files and record them in `schema_migrations`. The app expects `DB_TIMEZONE=Z` so MySQL `DATETIME` values from Docker are parsed consistently by Node.

The migration runner acquires a MySQL advisory lock, records each execution in `schema_migration_runs`, and exits non-zero on failure. `npm run db:migrate -- verify` is the strict release check: pending files or checksum drift fail the command. The current free-plan Render web service runs `npm run deploy:init` before `npm run start` in its start command, so migration failure prevents the new service instance from starting. A paid Render service can move the same command to `preDeployCommand` for a dedicated release phase.

### User Data Ownership

The `users` table remains the core identity and auth table. It intentionally keeps high-risk account fields:

- `password`
- `auth_version`
- `is_admin`
- `admin_role`
- `disabled_at`

Lower-risk user domains are now physically split behind focused access paths:

| Table | Responsibility |
|-------|----------------|
| `user_preferences` | Notification preferences and profile privacy. |
| `user_account_security` | Email verification/change state and username-change limits. |
| `user_lifecycle` | Account lifecycle metadata while `users.disabled_at` remains the direct guard. |
| `user_activity_summary` | Last-seen and active-duration rollups. |
| `user_progress_summary` | Login streaks, last active date, and XP rollup. |

The old duplicated user-domain columns have been removed from `users`. Runtime reads and writes now go through the focused split tables for preferences, account security, lifecycle metadata, activity rollups, and progress rollups. API response shapes remain preserved through the domain models.

See [Database Normalization](./reference/DATABASE_NORMALIZATION.md) for the current migration sequence and completed ownership model.

SQL compatibility expectations:

- Runtime queries are written for MySQL 8.4 with strict SQL mode enabled.
- `DISTINCT`/`ORDER BY` and `GROUP BY` queries should be explicit instead of relying on loose-mode behavior.
- Maintained verification commands are `npm run smoke:production`, `npm run e2e:arena`, and `npm run curriculum:audit:v7`.

## Scaling Notes

Current expected deployment shape is a single API server, MySQL database, Redis/BullMQ queue, Socket.io process, worker, and external execution service. The current Render blueprint includes a separate C++ runner protected with `RUNNER_API_KEY`, with Piston available as a provider/fallback when configured. Future scale work should focus on:

- Enabling and validating the optional Socket.io Redis adapter for horizontal scaling.
- Background workers for submission processing.
- Observability around execution failures, queue latency, Piston health, and isolated-runner health.
- Database backups and schema migration discipline.
