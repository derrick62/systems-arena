# Deployment

**Last updated:** 13 July 2026
**Status:** Controlled beta ready after CI/environment validation; public production still requires monitoring, restore drills, load evidence, and host-level runner network isolation.

This is the canonical deployment guide. For local setup, use [Getting Started](./GETTING_STARTED.md). For execution-provider details, use [Execution](./EXECUTION.md).

## Current Deployment Shape

The current hosted shape is:

```text
Vercel frontend
  -> Render backend web service
     -> MySQL
     -> Redis / BullMQ
     -> isolated C++ runner web service
     -> optional self-hosted or authorized Piston provider
```

`render.yaml` currently defines:

| Service | Runtime | Purpose |
|---------|---------|---------|
| `livecode-backend` | Node | Express API, Socket.io, queue worker, health checks |
| `livecode-cpp-runner` | Docker | Isolated C++ compile/run service protected by `RUNNER_API_KEY` |

Local Docker Compose additionally provides MySQL, Redis, phpMyAdmin, Piston, and the isolated runner for development. The default local and current hosted paths use the isolated runner; Piston is opt-in.

## Piston Availability Policy

Piston is not deprecated. It remains a valid provider for teams that can self-host it or have authorized access to the public Piston API.

For this deployment, Piston is optional because the public Piston API is not freely available and the current free-tier Render setup is not self-hosting Piston. The active production path is the isolated C++ runner protected by `RUNNER_API_KEY`. If a future deployment can self-host Piston, set `PISTON_API_URL` and add `piston` to `EXECUTION_PROVIDER_ORDER`.

## Database Baseline

Canonical fresh/existing database lifecycle:

```bash
cd backend
npm run db:init
npm run db:migrate
npm run db:migrate -- verify
npm run db:verify
```

The initializer creates `DB_NAME` and loads the schema and required seed only when the target is missing or empty. A complete existing schema is preserved. A partial existing schema fails closed so deployment cannot overwrite ambiguous data. Existing databases can be inspected first with:

```bash
cd backend
npm run db:migrate -- plan
npm run db:migrate -- dry-run
npm run db:migrate -- migrate
npm run db:migrate -- verify
```

Migration execution uses a database advisory lock, checkpoints every completed SQL statement in `schema_migration_statements`, and records success or failure in `schema_migration_runs`. A retry resumes after the last checkpoint and rejects changed checkpoint checksums. Because Render pre-deploy commands require a paid service, the current free-plan web service runs `npm run deploy:init` before `npm run start`; a failed migration prevents the new instance from starting. If the service moves to a paid plan, move initialization to `preDeployCommand` for a dedicated release phase. The post-deploy workflow also runs strict migration verification and treats smoke failures as blocking.

Set `DB_TIMEZONE=Z` in every backend environment.

## Backend Environment

Minimum production values:

```env
NODE_ENV=production
PORT=5000
LOG_LEVEL=info
FRONTEND_URL=https://live-code-arena.vercel.app
CORS_ORIGIN=https://live-code-arena.vercel.app

JWT_SECRET=<strong-random-secret-at-least-32-chars>

DB_HOST=<mysql-host>
DB_PORT=3306
DB_USER=<mysql-user>
DB_PASSWORD=<mysql-password>
DB_NAME=live_code
DB_TIMEZONE=Z
DB_SSL_ENABLED=true
DB_SSL_REJECT_UNAUTHORIZED=true
DB_SSL_CA=<provider-ca-pem-when-required>

# Optional only while deliberately creating the first owner.
OWNER_BOOTSTRAP_TOKEN=<random-secret-at-least-32-characters>

REDIS_HOST=<redis-host>
REDIS_PORT=6379
REDIS_PASSWORD=<redis-password-if-required>
SOCKET_REDIS_ADAPTER_ENABLED=false

EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
ISOLATED_CPP_RUNNER_TIMEOUT_MS=30000
RUNNER_API_KEY=<same-secret-as-runner>
ALLOW_NATIVE_CPP_RUNNER=false
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false

BACKUP_DIR=backups
BACKUP_RETENTION_DAYS=14
MYSQLDUMP_PATH=mysqldump
```

Production startup validates critical environment values and fails fast for unsafe settings such as a weak/default `JWT_SECRET` or blocked native C++ production execution.

Normal registration never grants administrative access. Provision the first
owner with the dedicated local CLI calling the target backend API, then remove
the temporary backend environment token. Render Free instructions and the full
locking, HTTPS, retry, and cleanup procedure are in
[Initial Owner Bootstrap](./OWNER_BOOTSTRAP.md).

## Runner Environment

The runner should receive only runner-specific values:

```env
NODE_ENV=production
PORT=4010
RUNNER_API_KEY=<same-secret-as-backend>
COMPILE_TIMEOUT_MS=10000
RUN_TIMEOUT_MS=3000
MAX_OUTPUT_BYTES=10240
MAX_PARALLEL_TESTS=5
MAX_REQUEST_BYTES=1048576
MAX_CODE_BYTES=262144
MAX_TEST_CASES=50
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=120
```

Do not give the runner database credentials, JWT secrets, Redis credentials, email provider keys, or frontend secrets. The Docker image and submitted binaries currently use the same non-root `runner` identity. Keep this service controlled/private; host-level outbound-network denial and stronger per-submission isolation remain deployment responsibilities.

## Frontend Environment

Vercel project settings:

```env
VITE_API_URL=https://livecode-backend.onrender.com
VITE_SOCKET_URL=https://livecode-backend.onrender.com
VITE_IDLE_LOGOUT_MINUTES=180
VITE_IDLE_WARNING_SECONDS=120
```

The frontend uses Vite for development and production builds, but the output directory is intentionally `frontend/build` through `vite.config.js`.

Legacy `REACT_APP_*` names are still read during the transition because Jest still runs through `react-scripts`; new deployment values should use `VITE_*`.

## Deployment Order

1. Run local checks.
2. Generate or rotate `RUNNER_API_KEY` if needed.
3. Apply or sync `render.yaml`.
4. Fill all `sync: false` backend environment variables in Render.
5. Fill runner `RUNNER_API_KEY` in Render.
6. Deploy the runner.
7. Confirm runner readiness.
8. Deploy the backend.
9. Confirm backend liveness and readiness.
10. Deploy the frontend.
11. Run smoke tests.

Runner checks:

```bash
curl https://livecode-cpp-runner.onrender.com/health/live
curl https://livecode-cpp-runner.onrender.com/health/ready
```

Backend checks:

```bash
curl https://livecode-backend.onrender.com/health/live
curl https://livecode-backend.onrender.com/health/ready
```

## CI/CD

The repository includes:

| Workflow | Purpose |
|----------|---------|
| `.github/workflows/ci.yml` | Backend tests, migration plan, clean/upgrade/retry DB ledger/EXPLAIN/curriculum checks, frontend tests/build, Redis smoke, and runner source checks |
| `.github/workflows/deploy-backend.yml` | Backend validation, DB consistency gate, image build, Render deploy trigger, smoke checks |
| `.github/workflows/deploy-frontend.yml` | Frontend validation, Vite build, Vercel deploy, browser smoke, E2E checks |

Deployment workflows currently trigger on `test-deploy`, `main`, and `production` for relevant path changes. If the hosting branch changes, update both workflows and `render.yaml` together.

CI includes a Redis-backed Socket.io adapter smoke job that starts two local Socket.io instances and proves lobby, user, and session room events cross the adapter boundary.

Backend CI and backend deployment both validate migration consistency before deploy. The database gate creates a disposable database from nothing, imports and verifies the baseline schema and required seed, exercises complete and partial pre-current-migration fixtures, proves a second migration run is a no-op, requires zero pending migrations with matching checksums, runs Phase 2 EXPLAIN review queries, and runs the curriculum audit. If a migration checksum mismatch appears, resolve it before deploying instead of bypassing the ledger.

## Health Checks

| Endpoint | Purpose |
|----------|---------|
| `/health/live` | Process liveness and the running release SHA (`release`) |
| `/health/ready` | Database, Redis, execution providers, queue, and worker readiness |
| `/ready` | Backward-compatible readiness alias |
| `/api/admin/health` | Admin-authenticated operations view |

Use `/health/live` for basic service uptime and release identity, and `/health/ready` for deploy/event readiness. The backend deployment workflow requests the exact GitHub commit from Render and does not begin smoke tests until the endpoint reports that same SHA.

## Smoke Checks

After deploy:

```bash
cd backend
npm run smoke:production
npm run e2e:arena
```

Frontend browser smoke:

```bash
cd frontend
FRONTEND_SMOKE_URL=https://live-code-arena.vercel.app npm run smoke:production
```

Public auth pages are checked by default on desktop and mobile. Set `FRONTEND_SMOKE_EMAIL` and `FRONTEND_SMOKE_PASSWORD` to add login, Dashboard, Practice, Lobby, and Profile. Set `FRONTEND_SMOKE_EXPECT_ADMIN=true` for Admin and Admin Operations. Set `FRONTEND_SMOKE_PRACTICE_PATH=/practice/<conceptId>` to prove a seeded Practice/Monaco route.

Manual checks:

- register/login works
- normal registration remains non-admin and the explicit owner-bootstrap flow provisions the intended first owner
- dashboard loads
- practice C++ submission runs
- lobby and arena Socket.io flows connect
- admin operations and audit logs load
- runner `/execute` rejects unauthenticated public calls

Before horizontal backend scaling:

```bash
cd backend
REDIS_HOST=<redis-host> REDIS_PORT=6379 npm run smoke:socket:redis
```

Only set `SOCKET_REDIS_ADAPTER_ENABLED=true` for multi-instance staging or production after this smoke passes against the target Redis service and live lobby/match behavior has been rehearsed with at least two backend instances.

## Load Rehearsal

```bash
cd backend
LOAD_BASE_URL=https://livecode-backend.onrender.com LOAD_USERS=25 LOAD_DURATION_SEC=120 npm run load:baseline
```

Run once without execution preview, then repeat with `LOAD_INCLUDE_EXECUTION=true` after readiness is healthy.

Watch:

- API p95 latency
- 5xx rate
- 429 rate
- Redis queue depth
- submission worker visibility
- execution provider latency/failures
- database connections

## Backups

Manual backup:

```bash
cd backend
npm run backup
```

Production is not considered complete until backups are scheduled, copied offsite, encrypted as appropriate, and restored successfully into a fresh database.

## Pre-Production Checklist

- [x] v6 schema and v7 seed apply cleanly
- [x] Backend environment validation exists
- [x] Liveness/readiness endpoints exist
- [x] Admin operations panel exists
- [x] Admin audit logs exist
- [x] Isolated C++ runner service exists
- [x] Runner `/execute` protected by shared key
- [x] Vite production build exists
- [x] Post-deploy frontend browser smoke exists
- [x] Socket.io Redis adapter smoke exists
- [x] Sensitive admin step-up authentication exists
- [ ] Backup restore drill completed
- [ ] External monitoring and alerting configured
- [ ] Production token-storage decision completed
- [ ] Staged load-test results recorded
- [ ] Socket.io event rate limiting added
- [ ] Multi-instance Socket.io Redis adapter rehearsed against staging traffic before horizontal scaling
