# Changelog

## Systems Arena - Learner MVP phases 5–10

- Added retained, filtered, replayable, and live runtime evidence.
- Added audited allowlisted configuration, command, query, and restart actions.
- Added persistent investigation hypotheses, notes, evidence references, and hints.
- Added idempotent recovery verification and partial-recovery feedback.
- Added structured resolution reports and explainable evaluation.
- Added competency evidence, incident history, and learner recommendations.
- Added stability-window verification with post-recovery probe traffic.
- Added deterministic investigation replay, retry-safe evaluation, and proficiency confidence safeguards.

## Systems Arena - Phase 4 first scenario runtime

- Added deterministic per-session Worker Queue Outage runtime provisioning.
- Added persisted runtime identity, services, synthetic queue jobs, health, and generations.
- Added inspection, reset, teardown, timeout cleanup, and provisioning-failure handling.
- Connected the incident workspace to its owned runtime snapshot.
- Documented the embedded and future container-provider isolation boundary.

## Systems Arena - Phase 3 incident lifecycle

- Added database-enforced active-session uniqueness and optimistic state versions.
- Added create-or-reuse session behavior and resumable active-session listing.
- Added legal, idempotent lifecycle transitions, abandonment, and expiration.
- Added the durable incident-session event timeline.
- Added dashboard resume behavior for active sessions.

## Systems Arena - Phase 2 scenario domain

- Added persisted scenarios, immutable scenario versions, competencies,
  services, artifacts, hints, and incident sessions.
- Added authenticated scenario catalogue, briefing, and session-start APIs.
- Installed Worker Queue Outage v1 as the first published scenario.
- Connected the frontend catalogue and briefing to backend scenario data.
- Starting the scenario now creates a durable briefing-state session.

## Systems Arena - Phase 1 product shell

- Replaced primary player navigation with Dashboard, Scenarios, and Activity.
- Added the engineer dashboard, scenario catalogue, incident briefing, preview
  workspace, and activity history shell.
- Added the worker queue outage preview scenario.
- Redirected inherited practice, lobby, arena, and match-result routes.
- Updated primary frontend and browser branding to Systems Arena.
- Added product identity, user journeys, competency, lifecycle, frontend
  boundary, phase-plan, and route-transition documentation.

All notable changes to the current LiveCode Arena codebase are summarized here.

## Unreleased - June 2026

### Changed

- Updated documentation to describe the current provider-based C++ execution model: `piston`, `isolated_cpp`, `native_cpp`, and `auto`.
- Added canonical docs for getting started, execution, testing, and documentation ownership.
- Aligned deployment documentation with the current Render backend plus `livecode-cpp-runner` service shape.
- Added in-app notifications, admin announcements, notification center/preferences, retention cleanup, and a scoped admin inbox.
- Scoped notification/admin CSS so the admin inbox, admin notifications page, and admin users page no longer collide through shared selectors.
- Updated the frontend refactoring/performance guide and language-support planning to reflect the current Vite, lazy-route, static Monaco, and `isolated_cpp` default execution state.

## 2.1.0 - May 2026

### Added

- Added the v7 professional CS curriculum seed while keeping `livecode v6.sql` as the schema reset baseline.
- Added broader Socket.io regression tests for challenge, stale response, unauthorized room, forfeit, and disconnect-grace behavior.
- Added refresh-token rotation with hashed refresh-token storage, token-family reuse detection, and logout revocation.
- Added baseline load testing through `npm run load:baseline`.
- Added role-aware admin navigation and page access for owner, admin, content manager, support, viewer, and user workflows.

### Changed

- Updated reset, deployment, operations, architecture, debugging, troubleshooting, and system-test documentation to use `seed v7.sql`.
- Expanded GitHub Actions CI to cover backend syntax checks, migration-plan validation, curriculum audit with MySQL, frontend tests, and frontend production build.
- Improved Arena header layout stability and aligned Practice Arena header actions with the same compact button pattern.
- Updated production-readiness documentation to distinguish implemented baseline load tooling from remaining full staging load-test evidence.

### Verification

- Backend lint passed.
- Backend tests passed.
- Frontend tests passed.
- Frontend production build passed.
- Curriculum audit v7 passed.
- Production smoke check passed.
- Short baseline load rehearsal passed with no failures or `429` responses.

## 1.2.0 - May 2026

Historical note: this section records the May 2026 state. The execution model was later superseded by provider-based routing with `isolated_cpp` as the current hosted/default path and Piston as an optional provider.

### Current State

- Standardized the platform around C++-first practice and competition.
- Confirmed Piston as the active production execution engine at that time.
- Confirmed `gcc=10.2.0` as the required C++ runtime.
- Confirmed v6 schema and v7 seed files as the current reset baseline.
- Confirmed no seeded default accounts; the first registered user becomes admin.

### Backend

- Added centralized environment validation in `backend/config/env.js`.
- Added structured request logging with request IDs.
- Added health endpoints:
  - `GET /health/live`
  - `GET /health/ready`
  - `GET /ready`
- Added BullMQ/Redis submission queue support for competitive submissions.
- Kept practice submissions synchronous through the shared execution engine.
- Added transaction-aware round completion logic for round/session updates.
- Added reconnect grace and forfeit/disconnect handling in Socket.io flow.
- Added JWT authentication for Socket.io connections and core event identity.
- Added regression coverage for Socket.io lobby challenge, stale response, unauthorized room, submission broadcast, forfeit, and disconnect-grace flows.
- Added protected admin system health endpoint and dedicated Operations page.
- Added durable admin audit logging, backend audit helper, protected audit endpoint, and Audit Logs page.
- Added classified admin audit logs with category, severity, and status.
- Added content readiness checks for problem readiness and concept publishing.
- Added practice time-spent, skip-count, and struggle-signal analytics.
- Added auth-version invalidation for admin role/status changes.
- Added failed-login lockout backed by durable login security events.
- Added refresh-token rotation backed by hashed token families and reuse detection.
- Added a baseline load-test runner for authenticated API flows, optional Socket.io lobby presence, and optional execution preview.
- Added optional Socket.io Redis adapter configuration for multi-instance readiness.

### Frontend

- Added player-facing dashboard, practice, lobby, arena, result, and profile surfaces.
- Added admin layout and admin pages for content, users, sessions, analytics, import, settings, and profile.
- Added role-aware routing and redirects.
- Added role-aware admin navigation so inaccessible admin areas are not rendered.
- Added route-level lazy loading so player and admin pages are split into separate route chunks.
- Scoped Monaco loading to the current C++ production editor path.
- Added admin Audit Logs route and sidebar entry.
- Added practice analytics display for average time, skip events, and struggle signals.
- Centralized Axios API handling, auth token attachment, duplicate request prevention, and basic retry handling.

### Execution

- At that time, competitive and practice execution routed through:

  ```text
  executionEngineService -> pistonService -> Piston
  ```

- Function-mode problems use harnesses under `backend/execution_engine/harnesses/`.
- Visible tests are returned for user feedback.
- Secret test details remain hidden while contributing to aggregate pass/fail counts.

### Documentation

- Replaced historical Python/Judge0 notes with C++ execution documentation. This was later broadened into the current provider-based execution docs.
- Updated API reference to match current routes and response shapes.
- Clarified staging/beta readiness and public-production gaps.
- Updated operations, deployment, security, debugging, and troubleshooting guidance around Piston, Redis, MySQL, Socket.io, health checks, and frontend bundle behavior.

### Known Gaps

- Socket.io identity now authenticates at connection time; realtime rate limiting and browser-level multi-client smoke tests remain.
- Access tokens are currently client-stored; production access-token storage remains future hardening work. Refresh-token rotation and auth-version invalidation are now in place.
- Monitoring and alerting are not complete.
- Backup restore drills still need to be executed and documented.
- Deployment automation and load testing are not yet in place.
- Horizontal scaling requires multi-instance validation with the Socket.io Redis adapter enabled.
