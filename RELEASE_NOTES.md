# Release Notes

## Current Documentation State - June 2026

The documentation now treats C++ execution as provider-based. The current execution router supports `piston`, `isolated_cpp`, `native_cpp`, and `auto`, with hosted deployment guidance centered on a Render backend plus a separate `livecode-cpp-runner` service protected by `RUNNER_API_KEY`.

## Learning Loop Hardening - June 2026

**Status:** First-version product-loop hardening

This pass makes the learning loop more durable and explainable: practice can produce recovery work, mastery labels carry reasons and risk signals, recommendations use a shared deterministic shape, and completed matches can be reviewed after refresh or direct navigation.

### What Changed

- Added durable match review through `GET /api/match/:sessionId/review`.
- Match review reconstructs result, concept, player/opponent summaries, round outcomes, submissions where available, timing fields, totals, recommended practice, and `nextAction` from persisted backend data.
- Match review access is limited to match participants and admins.
- Added practice recovery through `GET /api/practice/recovery`.
- Recovery is derived from skipped, attempted-unsolved, and high-attempt practice progress.
- Recovery items include concept/problem identifiers, reason, priority, and a direct practice route when possible.
- Strengthened concept mastery with score, reason, next action, risk signals, readiness target, remaining solves, and penalties for skips/repeated failures.
- Added a shared deterministic recommendation contract that prioritizes recovery, then concept continuation, then general practice.
- Updated Dashboard, Learning Path, Match Result, and related product docs to treat recovery and next action as part of the core loop.

### Current Limits

- Match review is a summary, not a full replay or code-diff review.
- Recovery is deterministic and small; it is not spaced repetition or adaptive remediation.
- Mastery is based on current aggregate evidence, not a longitudinal retention model.
- Recommendations are explainable rules, not machine-learning ranking.

### Documentation Updates

- API docs now include match review and practice recovery behavior.
- System overview and baseline analysis now distinguish shipped first-version behavior from remaining production gaps.
- User guide now explains recovery practice, match review, and the current learning flow.
- System test checklist now includes recovery and durable match-review verification.

## Codebase Cleanup - June 2026

**Status:** Cleanup and integrity-preservation pass

This pass removed inactive or superseded backend code without changing the current user-facing product flow.

### What Was Removed

- Removed the inactive direct Python execution stack under `backend/execution_engine/python_engine/`.
- Removed the old Python test runner template at `backend/execution_engine/templates/test_runner.py`.
- Removed the broken legacy `/api/problems` route/controller. Current problem access goes through Practice and Admin APIs.
- Removed the deprecated `/api/matchmaking/join` route/controller. Current match creation uses Lobby challenges and `/api/match/create`.
- Removed orphaned backend modules that had no active imports: `authService.js`, `testCaseModel.js`, `matchmakingModel.js`, `userStatsModel.js`, and `sessionCleanup.js`.
- Removed now-unused `joinQueue` and abandoned-session cleanup helpers that only supported deleted legacy paths.

### What Was Not Changed

- Current C++ execution remains provider-based through `piston`, `isolated_cpp`, `native_cpp`, or `auto`.
- Practice problem loading, Practice submissions, Arena submissions, Lobby challenge flow, Match Result review, Admin problem management, notifications, rewards, and dashboard/recovery behavior remain on their active code paths.
- Piston language scaffolding remains present but is gated by `SUPPORTED_LANGUAGES`; production remains C++-first.

### Verification

- Backend syntax check passed.
- Backend Jest suite passed: 34 suites / 167 tests.
- Frontend Jest suite passed: 2 suites / 10 tests.
- Frontend production build passed.
- Removed-symbol reference sweep found no remaining code references to the deleted files, deleted routes, or deleted helper exports.

## LiveCode Arena 2.1.0

**Date:** 31 May 2026

**Status:** Content improvement and production-readiness release
**Production position:** Ready to merge into `main` for controlled beta and supervised internal events after final review approval. Public production still requires external monitoring, restore-drill evidence, staged load-test results at expected event size, realtime socket rate limiting, and production access-token storage review.

LiveCode Arena 2.1.0 builds on the 2.0.0 hardening release by refining the curriculum, strengthening admin role management, improving realtime regression coverage, adding refresh-token rotation, adding a baseline load-test runner, and polishing arena/practice display consistency. The release is focused on making the system more coherent as a learning platform and more predictable as a live competitive environment.

### What Changed

- Added the v7 professional CS curriculum seed on top of the v6 schema baseline.
- Expanded curriculum content to 10 concepts, 180 problems, 80 practice problems, 100 competitive problems, 30 guided problems, and 900 test cases.
- Separated practice and competitive problem pools so learners practice concepts without memorizing the exact arena prompts.
- Made decision-making explicitly include switch-style reasoning in the curriculum structure.
- Strengthened content audit coverage through `npm run curriculum:audit:v7`.
- Added full admin role-management support for owner, admin, content manager, support, viewer, and user roles.
- Made admin navigation and page access role-aware so users only see admin areas their role can access.
- Kept backend permission checks authoritative for sensitive admin actions such as role changes, user management, content mutation, settings, audit logs, and delete actions.
- Added refresh-token rotation with hashed token storage, token-family reuse detection, and logout revocation.
- Added socket/session awareness for role changes so stale clients are forced to refresh after permission changes.
- Added broader Socket.io regression coverage for lobby challenges, stale responses, unauthorized responders, unauthorized room joins, submission broadcasts, forfeits, and disconnect-grace behavior.
- Added a baseline load-test runner through `npm run load:baseline`.
- Added operational documentation for load rehearsals, 429 interpretation, staging thresholds, and execution-preview load testing.
- Improved arena header stability so responsive wrapping no longer clips or overlaps the workspace.
- Polished Arena and Practice Arena header controls with consistent icon-and-label buttons.
- Preserved Monaco build-health improvements through local static Monaco assets and the permanent React build wrapper.

### Verification

- Database migration status: 5 applied, 0 pending.
- Curriculum audit passed with 0 findings.
- Production smoke check passed for environment, database, Piston C++ runtime, Redis, queue, and competition-ready content.
- Backend syntax check passed for 101 backend JavaScript files.
- Backend test suite passed: 9 suites, 66 tests.
- Frontend test suite passed: 2 suites, 9 tests.
- Frontend production build passed.
- Short local baseline load rehearsal passed: 2 users, 5 seconds, 16 requests, 0 failures, 0 `429` responses, p95 339 ms, 2/2 socket connections.
- GitHub Actions CI now covers backend syntax checks, migration-plan validation, backend tests, curriculum audit with MySQL, frontend tests, and frontend production build.

### Database Notes

Fresh resets should use:

```bash
mysql -u root -p live_code < "backend/config/db_versions/working_version/livecode v6.sql"
mysql -u root -p live_code < "backend/config/db_versions/working_version/seed v7.sql"
```

Existing databases should use:

```bash
cd backend
npm run db:migrate -- status
npm run db:migrate -- migrate
```

The current migration set includes audit/practice scale fields, edge hardening, auth/audit awareness, failed-login lockout, and refresh-token rotation.

### Remaining Work After Merge

- Run larger staging load tests at the expected event size and record the results.
- Add realtime socket event rate limiting for noisy or abusive socket events.
- Complete browser-level multi-client smoke tests for challenge, reconnect, forfeit, and disconnect behavior.
- Complete production access-token storage review and sensitive-action step-up authentication.
- Complete external monitoring/alerting and backup restore-drill proof.
- Validate the Socket.io Redis adapter in a multi-instance deployment before horizontal scaling.

## LiveCode Arena 2.0.0

**Date:** May 2026  
**Status:** Production-hardening release  
**Production position:** Suitable for controlled production-style trials while the remaining UI polish and regression coverage are completed.

LiveCode Arena 2.0.0 focuses on edge-case hardening across content operations, account enforcement, rate limiting, lobby challenges, arena navigation, and execution feedback. This release moves the system closer to real production behavior by reducing duplicate content, making user/account state authoritative, and improving how live matches behave when users disconnect, go stale, or attempt unsupported flows.

## Production-Hardening Pass

Implemented a first production-hardening pass across the edge cases discussed during review.

### What Changed

- Bulk import now skips duplicate problems and reports duplicate counts.
- Problem identity is now protected at the schema level by concept, type, and normalized title.
- Admin problem list now shows newest problems first.
- After successful import, admin is redirected back to Problems with a top confirmation banner.
- Manual create/update now rejects duplicate problem titles within the same concept/type.
- Disabled accounts are now enforced on every authenticated API request, not just login.
- Disabled users are rejected from socket connections and disconnected when an admin disables them.
- Role/status changes now invalidate stale sessions through `users.auth_version`.
- Failed-login lockout now records login security events and temporarily blocks repeated failed attempts.
- Refresh-token rotation now stores hashed refresh tokens, rotates on refresh, and revokes token families on reuse.
- Baseline load-test runner now exercises authenticated API flows, optional Socket.io lobby presence, and optional execution preview.
- Admin audit logs now include category, severity, and status for better investigation.
- Admin access is now role-scoped across owner, content manager, support, and viewer workflows.
- Admin user list/detail now includes disabled-account metadata, so the UI can reflect status.
- Rate limits are split into traffic lanes: general API default is `1000 / 15 min`, auth is `10 / min`, and run/submit routes use the submission limiter.
- Lobby challenges now handle self-challenge, busy users, expired challenges, duplicate pending challenges, disconnects, and stale challenge responses.
- Arena now rejects completed/stale sessions from the backend and uses `replace` navigation when leaving match/practice flows.
- Arena back button now opens the forfeit confirmation while an active match is running.
- Run console is now more realistic: compact judge summary plus `stdout`/`stderr`, without turning the console into a full test-case table.

### Verification

- Backend syntax checks passed for touched backend files.
- Backend test suite passed.
- Frontend production build passed.
- `CI=false` has been removed from the frontend build path and GitHub workflow.
- Monaco now loads from local static assets rather than broad ESM CSS bundling.
- Database migration runner added with planning, dry-run/status, checksum tracking, and baseline support.
- Added a v6 schema and professional CS curriculum seed covering fundamentals, control flow, iteration, functions, collections, OOP, recursion, data structures, algorithms, and applied problem solving.

### Touched Areas

- Backend admin, auth, socket, match, and rate-limit routes.
- Frontend admin import/problems, lobby, arena, practice navigation, API auth handling, and run console.

## Refinements Targeted In This Release Line

Several items remain before treating 2.0.0 as the long-term public-production baseline:

- Add a formal rollback policy and deploy-time migration smoke checks.
- Add realtime rate limiting, load testing, and browser-level multi-client smoke coverage for challenge, reconnect, forfeit, disabled-account, and rate-limit flows.
- Add realtime event rate limiting for noisy socket events.
- Complete browser smoke coverage for Monaco editor routes and compact problem-side test case layouts.
- Decide production access-token storage and add sensitive-action step-up authentication.

## Current Product State

LiveCode Arena now supports:

- account registration and login
- first-user admin bootstrap
- role-scoped admin access control
- player dashboard, practice, lobby, arena, result, and profile flows
- admin dashboard, profile, problems, concepts, levels, users, sessions, analytics, import, and settings
- dedicated admin Operations page for dependency readiness and queue health
- dedicated admin Audit Logs page for sensitive mutation review
- C++ practice submissions through Piston
- queued C++ competitive submissions through BullMQ/Redis and Piston
- practice time-spent, skip-count, and struggle-signal analytics
- v6 professional CS curriculum baseline
- visible and secret test case handling
- timed, lives-based arena rounds
- Socket.io lobby and match events
- JWT-authenticated Socket.io connections for core lobby and match flows
- Realtime regression tests for lobby challenge, stale response, unauthorized room, forfeit, and disconnect-grace behavior
- structured request logging
- health and readiness endpoints for database, Redis, Piston, queue, and worker visibility
- manual/schedulable MySQL backups
- checksum-tracked SQL migrations through `npm run db:migrate`
- route-level frontend lazy loading
- C++-scoped Monaco editor loading
- baseline GitHub Actions CI for backend tests, frontend tests, and frontend build
- optional Socket.io Redis adapter support for scale-out testing

## Execution Engine

The active execution engine is provider-based:

```text
submission/practice request
  -> executionEngineService
  -> configured provider
  -> external execution boundary
```

Supported providers:

| Provider | Role |
|----------|------|
| `isolated_cpp` | Current hosted C++ runner service |
| `piston` | Optional authorized/self-hosted Piston provider |
| `native_cpp` | Local development fallback only |
| `auto` | Tries configured providers in order for provider-availability failures |

Production-supported language:

| Language | Runtime |
|----------|---------|
| C++ | Configured C++ provider |

The older Python subprocess and Judge0 notes are historical only. They do not describe the active runtime path.

## Database Baseline

Fresh installs should use:

```bash
mysql -u root -p live_code < "backend/config/db_versions/working_version/livecode v6.sql"
mysql -u root -p live_code < "backend/config/db_versions/working_version/seed v6.sql"
```

The seed file intentionally does not create default accounts. The first registered user becomes admin.

## Operational Readiness

Ready:

- local development
- staging evaluation
- controlled production-style trials
- internal events with operator supervision

Still required before unrestricted public production:

- production access-token storage review and sensitive-action step-up authentication
- external monitoring and alerting
- backup restore drill on a fresh database
- deployment automation and post-deploy smoke checks
- staged load-test evidence for API, Socket.io, Redis, queue, worker, and configured execution-provider paths
- multi-instance validation with Socket.io Redis adapter enabled
- realtime rate limiting, browser-level multi-client smoke tests, and multi-instance reconnect/challenge/forfeit validation
- expanded automated test coverage

## Upgrade Notes

1. Apply the v6 schema and seed baseline to a fresh database when resetting.
2. Start Redis and the configured execution provider.
3. For the current hosted/default path, configure `EXECUTION_ENGINE=isolated_cpp`, `EXECUTION_PROVIDER_ORDER=isolated_cpp`, `ISOLATED_CPP_RUNNER_URL`, and matching `RUNNER_API_KEY` values for backend and runner.
4. If using Piston instead, self-host it or use authorized public API access, install `gcc=10.2.0`, set `PISTON_API_URL`, and include `piston` in `EXECUTION_PROVIDER_ORDER`.
5. Keep `SUPPORTED_LANGUAGES=cpp` until another language has runtime, harness, content, admin, health, and test coverage.
6. Verify `/health/ready` before running arena or practice tests.
7. Use Admin > Operations during supervised events for the human health view.
8. Confirm frontend build behavior in Windows/local and GitHub workflow environments.

## Documentation

The current source of truth is:

- [README.md](./README.md)
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/API.md](./docs/API.md)
- [docs/Execution Engine Setup.md](./docs/Execution%20Engine%20Setup.md)
- [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)
- [docs/OPERATIONS.md](./docs/OPERATIONS.md)
- [docs/PRODUCTION_READINESS_REPORT.md](./docs/PRODUCTION_READINESS_REPORT.md)
