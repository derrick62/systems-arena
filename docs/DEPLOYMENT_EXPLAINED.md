# LiveCode Arena Deployment Explained

**Last updated:** June 2026

This document explains how LiveCode Arena is deployed as a system, why each service exists, and how this project currently hosts the isolated C++ runner.

Use this guide when you need the deployment model explained from first principles. Use [DEPLOYMENT.md](./DEPLOYMENT.md) for the checklist-style deployment procedure, and [EXECUTION.md](./EXECUTION.md) for deeper execution-provider details.

---

## 1. Deployment Mental Model

LiveCode Arena is not one server. It is a set of cooperating services:

```txt
Browser
  -> Frontend static site
  -> Backend API and Socket.io service
      -> MySQL database
      -> Redis
      -> BullMQ submission queue
      -> Submission worker
      -> Isolated C++ runner
```

Each service has one main job:

| Service | Main job |
|---------|----------|
| Frontend | Serves the React/Vite SPA and connects to backend HTTP and Socket.io. |
| Backend API | Owns auth, users, practice, matches, admin, health, and Socket.io. |
| MySQL | Stores durable application data: users, problems, sessions, rounds, submissions, progress, rewards, audit logs, notifications. |
| Redis | Stores BullMQ queue state and can support the Socket.io Redis adapter for multi-instance realtime later. |
| Submission worker | Processes queued competitive submissions outside the request/response path. |
| Isolated C++ runner | Compiles and runs untrusted C++ away from backend secrets. |
| Optional Piston provider | Alternative/secondary execution provider when authorized or self-hosted. |

The most important boundary is code execution. User-submitted code is untrusted, so the frontend must not execute it and the backend should not compile/run it directly in production. The backend owns policy and identity. The runner owns compile/run work under limits.

---

## 2. General Production Shape

A production-style deployment should separate the services by responsibility:

```txt
Public internet
  -> CDN/static hosting for frontend
  -> Backend web service
       -> managed MySQL
       -> managed Redis
       -> worker process/service
       -> private or protected execution service
```

The backend should be the only public application surface that asks the runner to execute code. The browser should only talk to:

- the frontend static site,
- backend HTTP routes,
- backend Socket.io.

The browser should never call:

- the C++ runner directly,
- Redis,
- MySQL,
- BullMQ,
- Piston or any execution provider directly.

---

## 3. Current Project Deployment Shape

This project currently targets:

```txt
Vercel frontend
  -> Render backend web service
      -> MySQL
      -> Redis
      -> Render submission worker
      -> Render Docker C++ runner
```

`render.yaml` defines three Render services:

| Render service | Type | Runtime | Purpose |
|----------------|------|---------|---------|
| `livecode-backend` | web | Node | Express API, Socket.io, health endpoints. |
| `livecode-submission-worker` | worker | Node | BullMQ competitive submission processor. |
| `livecode-cpp-runner` | web | Docker | Isolated C++ compile/run service. |

The current hosted/default execution path is:

```txt
backend / worker
  -> executionEngineService
  -> isolatedCppProvider
  -> livecode-cpp-runner POST /execute
```

Piston remains supported as an optional provider, but it is not the current default Render deployment path. Use Piston only when you self-host it or have authorized public API access.

---

## 4. Frontend Hosting

The frontend is a React 18 SPA built by Vite.

Recommended hosting:

- Vercel, Netlify, Cloudflare Pages, or any static host that supports SPA fallback.

Current Vercel settings:

```txt
Root directory: frontend
Build command: npm run build
Output directory: build
Framework preset: Vite
```

Frontend environment:

```env
VITE_API_URL=https://livecode-backend.onrender.com
VITE_SOCKET_URL=https://livecode-backend.onrender.com
VITE_IDLE_LOGOUT_MINUTES=180
VITE_IDLE_WARNING_SECONDS=120
```

The frontend build writes to `frontend/build`. Monaco assets are copied into `frontend/public/monaco/vs` before build and emitted into `frontend/build/monaco/vs`.

Do not put backend secrets, database credentials, Redis credentials, JWT secrets, or `RUNNER_API_KEY` in frontend environment variables.

---

## 5. Backend Hosting

The backend is a Node/Express service with Socket.io.

It owns:

- authentication and refresh-token rotation,
- admin authorization and step-up checks,
- practice and dashboard APIs,
- match/session/round APIs,
- Socket.io lobby and match events,
- submission queue creation,
- health/readiness checks,
- communication with configured execution providers.

Current Render backend command:

```bash
cd backend
npm ci
npm run start
```

Minimum backend production environment:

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

REDIS_HOST=<redis-host>
REDIS_PORT=6379
REDIS_PASSWORD=<redis-password-if-required>

EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
ISOLATED_CPP_RUNNER_TIMEOUT_MS=30000
RUNNER_API_KEY=<same-secret-as-runner>

ALLOW_NATIVE_CPP_RUNNER=false
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false
RUN_SUBMISSION_WORKER_IN_API=false
```

`RUN_SUBMISSION_WORKER_IN_API=false` matters in this deployment because `livecode-submission-worker` is a separate Render worker. If there is no separate worker, the API can run the worker in-process for simpler local/small deployments, but that is less clean operationally.

---

## 6. Submission Worker Hosting

Competitive submissions are queued so the Arena HTTP request can return quickly.

Flow:

```txt
POST /api/submissions/submit
  -> create submission row
  -> enqueue BullMQ job in Redis
  -> worker pulls job
  -> worker calls configured execution provider
  -> backend/Socket.io emits final result
```

Current Render worker command:

```bash
cd backend
npm ci
npm run worker:submissions
```

The worker needs many of the same backend settings:

```env
NODE_ENV=production
DB_HOST=<mysql-host>
DB_USER=<mysql-user>
DB_PASSWORD=<mysql-password>
DB_NAME=live_code
REDIS_HOST=<redis-host>
REDIS_PASSWORD=<redis-password-if-required>
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
RUNNER_API_KEY=<same-secret-as-runner>
SUBMISSION_WORKER_CONCURRENCY=2
```

The worker does not serve public traffic. It must still have access to MySQL, Redis, and the runner because it processes official competitive submissions.

---

## 7. Database Hosting

LiveCode Arena uses MySQL.

Fresh database reset:

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS live_code;"
mysql -u root -p live_code < "backend/config/db_versions/working_version/livecode v6.sql"
mysql -u root -p live_code < "backend/config/db_versions/working_version/seed v7.sql"
```

Existing database:

```bash
cd backend
npm run db:migrate -- plan
npm run db:migrate -- dry-run
npm run db:migrate -- migrate
npm run db:migrate -- status
```

Operational rules:

- Keep `DB_TIMEZONE=Z` for consistent round timing.
- Do not bypass `schema_migrations`.
- Resolve checksum mismatches before applying new migrations.
- Schedule backups and prove restore into a fresh database before public production.

---

## 8. Redis Hosting

Redis is used for:

- BullMQ competitive submission queue,
- optional Socket.io Redis adapter for multi-instance realtime later.

Backend and worker both need Redis access.

Current default:

```env
SOCKET_REDIS_ADAPTER_ENABLED=false
```

Keep it false for single backend instance deployments.

Only enable it when:

1. every backend instance can reach Redis,
2. `npm run smoke:socket:redis` passes against the target Redis,
3. staging proves lobby, challenge, match room, reconnect, forfeit, and submission-result behavior across multiple backend instances.

---

## 9. Isolated C++ Runner: What It Is

The isolated C++ runner is a small service in `cpp-runner-service/`.

It exposes:

```txt
GET  /health/live
GET  /health/ready
POST /execute
```

Its job:

- receive C++ source, problem metadata, and test cases from the backend,
- compile once,
- run the compiled binary against test cases,
- enforce time, output, request-size, code-size, test-count, and concurrency limits,
- return normalized judge results.

It is intentionally narrow:

- C++ only,
- no user sessions,
- no database,
- no Redis,
- no Socket.io,
- no admin logic,
- no frontend serving.

---

## 10. Why The Runner Is Separate

Submitted code is untrusted.

If the backend compiled and ran user code directly, a bad submission would be closer to:

- database credentials,
- JWT secrets,
- Redis credentials,
- admin logic,
- source code,
- user data.

Separating the runner reduces blast radius. The backend sends only what the runner needs:

- code,
- problem metadata,
- test cases,
- options,
- correlation ID.

The runner returns a result. It should not know about users, sessions, rewards, admins, or database rows.

---

## 11. Hosting The Isolated C++ Runner

### Preferred Production Hosting

The best production shape is a private service or private network endpoint:

```txt
backend/worker private network
  -> private runner service
```

In that shape, the runner is not internet-addressable. It still should require `RUNNER_API_KEY`, but private networking adds another protection layer.

### Current Project Hosting

Render private services require paid infrastructure, so the current cost-conscious setup hosts the runner as a public Render Docker web service protected at the application layer.

Current service:

```txt
livecode-cpp-runner
```

Current Docker file:

```txt
cpp-runner-service/Dockerfile
```

Current important Docker behavior:

- uses `node:18-bookworm-slim`,
- installs `g++` and `dumb-init`,
- runs as non-root `runner` user,
- exposes port `4010`,
- has Docker healthcheck against `/health/live`.

Current Render runner environment:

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

`POST /execute` requires header:

```http
x-runner-api-key: <RUNNER_API_KEY>
```

when `NODE_ENV=production` or `REQUIRE_RUNNER_API_KEY=true`.

Unauthenticated public calls to `/execute` should return `401`.

---

## 12. Runner Secret Rules

`RUNNER_API_KEY` is a shared secret between:

- backend API,
- submission worker,
- isolated C++ runner.

It must be:

- long and random,
- identical across backend, worker, and runner,
- stored only in hosting provider secret/env settings,
- never committed,
- never sent to the frontend,
- rotated if exposed.

Generate one locally:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The runner should not receive:

- `JWT_SECRET`,
- `DB_HOST`,
- `DB_PASSWORD`,
- `REDIS_HOST`,
- email provider secrets,
- frontend variables,
- admin credentials.

---

## 13. Backend-To-Runner Configuration

Backend and worker must point to the runner base URL, not `/execute`:

```env
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
RUNNER_API_KEY=<same-secret-as-runner>
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
```

Do not set:

```env
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com/execute
```

The provider appends the execution path internally.

Backend production validation fails if `isolated_cpp` is configured without a runner URL or sufficiently strong `RUNNER_API_KEY`.

---

## 14. Verification Steps

After deploying the runner:

```bash
curl https://livecode-cpp-runner.onrender.com/health/live
curl https://livecode-cpp-runner.onrender.com/health/ready
```

Expected:

```json
{
  "status": "ready",
  "service": "livecode-cpp-runner",
  "authRequired": true
}
```

Verify unauthenticated execution is rejected:

```bash
curl -i -X POST https://livecode-cpp-runner.onrender.com/execute
```

Expected:

```txt
HTTP/1.1 401 Unauthorized
```

After deploying backend and worker:

```bash
curl https://livecode-backend.onrender.com/health/live
curl https://livecode-backend.onrender.com/health/ready
```

Then test through the real product path:

- log in,
- open Practice,
- submit a correct C++ solution,
- submit a syntax error,
- create/enter an Arena match,
- submit a competitive solution,
- confirm final result arrives.

The product path matters more than direct runner calls because the backend owns identity, problem loading, test selection, queueing, result storage, and Socket.io events.

---

## 15. Piston Relationship

Piston is not removed or deprecated.

It is optional for this project because the public Piston API is not freely available and the current free-tier deployment does not self-host Piston.

Use Piston when:

- you self-host Piston,
- or you have authorized public API access.

Then configure:

```env
PISTON_API_URL=https://your-piston.example/api/v2
EXECUTION_ENGINE=auto
EXECUTION_PROVIDER_ORDER=isolated_cpp,piston
```

or:

```env
EXECUTION_ENGINE=piston
EXECUTION_PROVIDER_ORDER=piston
```

Do not configure Piston in production unless `/health/ready` can prove it is reachable and has the required C++ runtime.

---

## 16. The Overlooked Parts That Make Deployment Work

Most deployment failures are not caused by the main application code. They come from the supporting pieces that developers often treat as boring: config files, environment variables, health checks, migrations, logs, scripts, and runbooks.

These pieces are not paperwork. They are part of the system.

### Configuration Files

Configuration files describe how the application becomes a real running system.

In this project, important config files include:

| File | Why it matters |
|------|----------------|
| `render.yaml` | Defines hosted backend, worker, and runner services. |
| `docker-compose.yml` | Defines local MySQL, Redis, phpMyAdmin, Piston, and isolated runner. |
| `frontend/vite.config.js` | Defines frontend dev server, proxy, build output, and env compatibility. |
| `backend/config/env.js` | Centralizes backend environment parsing and production validation. |
| `backend/config/database.js` | Owns MySQL connection behavior. |
| `cpp-runner-service/Dockerfile` | Defines the runner runtime, compiler, user, healthcheck, and startup. |
| `.github/workflows/*.yml` | Defines repeatable CI and deployment proof. |

Code tells the app what to do. Config tells the environment how to run it safely.

### Environment Validation

Environment variables are easy to mistype. A production system should fail early when critical settings are missing or unsafe.

This project validates important backend settings in `backend/config/env.js`, including:

- strong `JWT_SECRET`,
- valid `FRONTEND_URL`,
- known `EXECUTION_ENGINE`,
- valid `EXECUTION_PROVIDER_ORDER`,
- blocked native C++ execution in production,
- required `ISOLATED_CPP_RUNNER_URL` and strong `RUNNER_API_KEY` when `isolated_cpp` is configured.

That validation matters because silent misconfiguration is worse than a startup failure. A failed deploy is visible. A misconfigured live system can corrupt trust.

### Secrets

Secrets should be treated as deploy-time inputs, not source-code values.

Important secrets include:

- `JWT_SECRET`,
- `DB_PASSWORD`,
- `REDIS_PASSWORD`,
- `RUNNER_API_KEY`,
- email/provider secrets if configured later.

Rules:

- never commit secrets,
- never expose backend/runner secrets to the frontend,
- rotate secrets if they leak,
- keep runner secrets separate from backend/database secrets,
- use hosting-provider secret stores where possible.

### Health Checks

Health checks turn deployment from guessing into proof.

This project has:

```txt
GET /health/live
GET /health/ready
GET /ready
GET /api/admin/health
GET runner /health/live
GET runner /health/ready
```

Use them differently:

- `/health/live` means the process is alive.
- `/health/ready` means the process and its dependencies are ready.
- Admin Operations is the human-readable view.

A service can be live but not ready. For example, the backend may start while Redis, MySQL, the worker, or the runner is unavailable.

### Database Migrations

The database is part of the application, not an external afterthought.

This project uses:

- `livecode v6.sql` for fresh schema baseline,
- `seed v7.sql` for current curriculum seed,
- checksum-tracked migrations for existing databases,
- `npm run db:migrate` for migration planning and application.

Deployment rule:

```txt
Plan first.
Dry-run when possible.
Apply deliberately.
Check status.
Do not bypass the migration ledger.
```

### Logs And Request IDs

Logs are how you understand what happened after the fact.

The backend uses structured logging and request IDs. That matters because production issues often cross multiple layers:

```txt
frontend click
  -> API request
  -> database query
  -> Redis queue
  -> worker
  -> runner
  -> Socket.io result
```

Without logs and correlation IDs, that chain becomes guesswork.

### Smoke Tests

A build passing only proves the code compiled. It does not prove the hosted system works.

Smoke tests should prove:

- frontend can load,
- backend can respond,
- auth works,
- Socket.io connects,
- practice execution works,
- queued arena execution works,
- admin operations loads,
- runner rejects unauthenticated `/execute`.

This is why the deployment docs require both endpoint checks and product-path manual checks.

### Runbooks

A runbook is a written answer to "what do we do when this breaks?"

Important runbooks for this system include:

- readiness failure,
- Redis unavailable,
- runner unavailable,
- submission queue backlog,
- database unavailable,
- failed migration,
- bad deploy rollback,
- secret rotation.

Runbooks matter most when people are tired, under pressure, or presenting the system live.

### Documentation Ownership

Documentation should have ownership rules. Otherwise, it drifts.

In this repo:

- API docs should follow `backend/routes/`.
- Execution docs should follow `backend/config/env.js`, provider files, and runner code.
- Deployment docs should follow `render.yaml`, workflows, and hosting reality.
- Frontend docs should follow `frontend/package.json`, `vite.config.js`, and `src/App.jsx`.
- Database docs should follow baseline SQL and migrations.

Good documentation is not separate from engineering. It is how the next person avoids repeating your confusion.

---

## 17. Common Deployment Mistakes

| Mistake | Result | Fix |
|---------|--------|-----|
| `RUNNER_API_KEY` differs between backend and runner | Backend execution fails with unauthorized runner responses | Set the same secret on backend, worker, and runner |
| Runner receives database/JWT/Redis secrets | Larger blast radius if runner is abused | Remove all non-runner secrets |
| Frontend receives `RUNNER_API_KEY` | Anyone can call `/execute` | Remove immediately and rotate key |
| `ISOLATED_CPP_RUNNER_URL` includes `/execute` | Backend constructs wrong URL | Use the runner base URL only |
| Worker not deployed | Competitive submissions remain queued | Deploy `livecode-submission-worker` or enable in-API worker for small deployments |
| Redis unavailable | Queue and optional realtime adapter fail | Fix Redis before arena testing |
| `/health/live` passes but `/health/ready` fails | Process is up but dependencies are not ready | Inspect readiness payload and Admin Operations |
| Piston configured without valid API/runtime | Provider unavailable | Use `isolated_cpp` or configure Piston correctly |
| Native C++ enabled in production | Unsafe production execution path | Keep native provider disabled except explicit break-glass |

---

## 18. Minimal Deployment Order For This Project

1. Prepare MySQL.
2. Prepare Redis.
3. Deploy `livecode-cpp-runner`.
4. Set runner `RUNNER_API_KEY`.
5. Verify runner health.
6. Deploy `livecode-backend`.
7. Set backend DB, Redis, JWT, runner, CORS, and execution variables.
8. Deploy `livecode-submission-worker`.
9. Give worker DB, Redis, execution, and runner variables.
10. Deploy Vercel frontend.
11. Set `VITE_API_URL` and `VITE_SOCKET_URL`.
12. Run backend readiness checks.
13. Run frontend smoke checks.
14. Manually test login, Practice, Lobby, Arena, Admin Operations, and runner rejection without key.

---

## 19. Public Production Caveats

This deployment shape is suitable for controlled beta and supervised evaluation after validation. It is not yet a complete public-production posture.

Before unrestricted public production:

- move runner to private networking if possible,
- add external monitoring and alerting,
- prove backup restore,
- record staged load-test results,
- rehearse multi-instance Socket.io if scaling backend horizontally,
- add realtime rate limits,
- review production token-storage strategy,
- rotate secrets through a documented process,
- add alerting for unauthorized runner attempts.

The current design is honest about those gaps: it separates dangerous code execution from the backend, protects public runner execution with a shared key, and keeps Piston available for teams with the infrastructure to use it.
