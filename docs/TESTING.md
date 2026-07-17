# Testing

## Learner MVP smoke test

From `backend/`, run `npm run smoke:learner`. It exercises Worker Queue Outage from runtime provisioning through mitigation, verification, report evaluation, and competency progression using a disposable database fixture that is removed on completion.

> Competitive timing, race, recovery, and Redis coverage is maintained in [Arena E2E](./testing/ARENA_E2E.md).

Use this guide to decide which checks to run after a change.

## Fast Local Checks

Backend:

```bash
cd backend
npm run lint
npm test -- --runInBand --coverage=false
```

Frontend:

```bash
cd frontend
npm test -- --watchAll=false
npm run build
```

Frontend production smoke:

```bash
cd frontend
npm run smoke:production
```

The frontend smoke uses Playwright and defaults to `http://localhost:3000`. Set `FRONTEND_SMOKE_URL` for staging or production. Public auth pages are always checked on desktop and mobile viewports. Add `FRONTEND_SMOKE_EMAIL` and `FRONTEND_SMOKE_PASSWORD` to also verify login, Dashboard, Practice, Lobby, and Profile. Add `FRONTEND_SMOKE_EXPECT_ADMIN=true` to include Admin and Admin Operations. Use `FRONTEND_SMOKE_PRACTICE_PATH=/practice/<conceptId>` when a seeded concept route should prove the Monaco editor path.

Playwright is lockfile-pinned in the frontend dependencies. Run `npm ci` and `npx playwright install chromium` before a local browser smoke test. Deployment CI installs the same locked package version and only downloads its matching Chromium binary.

Runner:

```bash
cd cpp-runner-service
npm run check
```

Realtime scale smoke:

```bash
cd backend
npm run smoke:socket:redis
```

This starts two local Socket.io servers, attaches both to Redis with the Socket.io Redis adapter, and proves lobby, user, and session room events cross instance boundaries. It uses `REDIS_HOST`, `REDIS_PORT`, and optional `REDIS_PASSWORD`. Install frontend dependencies first because the script reuses the frontend `socket.io-client` package.
It also starts two BullMQ workers on the same temporary queue, submits the same
official job identity twice, and proves only one worker processes it. This is the
multi-instance submission smoke and requires real Redis; the local inline queue
cannot prove cross-process behavior.

## Database And Curriculum Checks

The upgrade-fixture command is destructive and must target an isolated database whose name contains `test`. CI is allowed automatically. For a deliberate local run, set `DB_NAME=live_code_test` and `MIGRATION_TEST_ALLOW_LOCAL=true` before running `npm run ci:migrations`; the safety check runs before base-schema initialization. The command verifies a clean install, a full pre-v28 upgrade, a no-op rerun, recovery from a deliberately partial v28 application, and v29 normalization of deliberately inconsistent admin state.

Migration plan:

```bash
cd backend
npm run db:migrate -- plan
npm run db:migrate -- status
```

Curriculum audit:

```bash
cd backend
npm run curriculum:audit:v7
```

The curriculum audit loads the v6 schema and v7 seed into a disposable audit database, checks content integrity, and verifies seeded C++ reference solutions.

## Execution Smoke Checks

Before execution testing, verify providers:

```bash
# Required for the current isolated-runner path:
curl http://localhost:4010/health/ready
curl http://localhost:5000/health/ready

# Only when testing the Piston provider:
curl http://localhost:2000/api/v2/runtimes
```

Manual execution matrix:

| Area | Check |
|------|-------|
| Practice | Submit a correct C++ solution |
| Practice | Submit a syntax error |
| Practice | Submit a wrong answer |
| Arena | Submit a correct C++ solution |
| Arena | Submit while reading phase is active |
| Runner | Confirm `/execute` rejects requests without `x-runner-api-key` |
| Auto fallback | Stop the first provider and confirm the next configured provider handles availability failure |

## Arena Lifecycle E2E

```bash
cd backend
npm run e2e:arena
```

Run this only against an isolated, current database. The harness creates and
cleans temporary players and now covers active-match recovery, submission
idempotency, two simultaneous official requests, the database-enforced one
attempt rule, real reading/coding timer expiry, expired-round recovery after a
simulated restart, multi-round transition, forfeit, and winner finalization.
Most cases disable long production timers for speed; the dedicated timer and
restart cases temporarily enable real timers with short persisted deadlines.

## System Test Checklist

Run after database, execution, arena, practice, auth, or admin changes:

1. Reset or migrate the database.
2. Register normally and confirm the account remains a user; then repeat on a fresh database with the configured owner-bootstrap token and confirm exactly one owner is provisioned.
3. Confirm login, refresh, logout, and idle behavior.
4. Open Dashboard, Practice, Lobby, Arena, Profile, and Admin.
5. Complete one practice problem.
6. Complete or forfeit one arena match.
7. Confirm admin health, audit logs, problem list, users, sessions, settings, and analytics load.
8. Confirm reward/XP changes appear in profile/admin support views.
9. Run frontend production build and confirm `frontend/build/index.html`, `frontend/build/assets/`, and `frontend/build/monaco/vs/` exist.
10. Run frontend browser smoke against desktop and mobile viewports.

## Initial Owner Bootstrap

Run the focused security regressions after changing authentication, registration,
roles, deployment environment validation, or the bootstrap CLI:

```bash
cd backend
npm test -- --runInBand --coverage=false --runTestsByPath \
  __tests__/services/ownerBootstrapService.test.js \
  __tests__/controllers/ownerBootstrapController.test.js \
  __tests__/middleware/ownerBootstrapValidation.test.js \
  __tests__/scripts/bootstrapOwner.test.js \
  __tests__/config/ownerBootstrapProductionConfig.test.js
```

These tests cover token rejection, the database lock, existing-owner refusal,
rollback behavior, legal acceptance, audit invocation, safe response shape,
request validation, remote HTTPS enforcement, and production configuration.
For the operator procedure, see [Initial Owner Bootstrap](./OWNER_BOOTSTRAP.md).

## Load Rehearsal

Baseline load test:

```bash
cd backend
npm run load:baseline
```

Useful environment variables:

| Variable | Purpose |
|----------|---------|
| `LOAD_BASE_URL` | Backend target |
| `LOAD_USERS` | Number of virtual users |
| `LOAD_DURATION_SEC` | Test duration |
| `LOAD_INCLUDE_SOCKET` | Include Socket.io lobby presence |
| `LOAD_INCLUDE_EXECUTION` | Include execution preview requests |
| `LOAD_MAX_ERROR_RATE_PCT` | Failure threshold |
| `LOAD_MAX_429_RATE_PCT` | Rate-limit threshold |
| `LOAD_MAX_P95_MS` | Latency threshold |

For staging, run once without execution, then again with `LOAD_INCLUDE_EXECUTION=true` after readiness is healthy.

## CI

`.github/workflows/ci.yml` currently runs:

- backend install, migration-plan validation, lint, and Jest tests
- backend database consistency against MySQL 8.4: missing-database creation, baseline schema and seed verification, controlled full and partial upgrade fixtures, real migration application, idempotent rerun, strict ledger/checksum verification, Phase 2 EXPLAIN checks, and curriculum audit
- frontend Jest tests and Vite production build
- Redis-backed Socket.io adapter smoke across two local server instances
- C++ runner and shared execution syntax checks

Deployment workflows also run backend/frontend validation before triggering hosted deployments. Backend deployment repeats the migration-plan and database consistency gate before building the image. The frontend deployment workflow runs a post-deploy browser smoke job against the resolved Vercel URL before backend arena E2E runs.

## When To Broaden Testing

Broaden test coverage when a change touches:

- authentication or token refresh
- admin authorization
- Socket.io identity or room behavior
- submission/result lifecycle
- execution providers, harnesses, or normalization
- migrations or seed data
- reward/progression rules
- deployment or environment validation
