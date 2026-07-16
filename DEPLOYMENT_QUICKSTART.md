# Deployment Quickstart

This quickstart is intentionally short. For the conceptual deployment model and isolated C++ runner hosting explanation, see [docs/DEPLOYMENT_EXPLAINED.md](./docs/DEPLOYMENT_EXPLAINED.md). The checklist-style canonical deployment guide is [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

## Current Target

| Component | Platform | Notes |
|-----------|----------|-------|
| Frontend | Vercel | React/Vite SPA, output directory `frontend/build` |
| Backend | Render web service | Express API, Socket.io, health checks |
| Submission worker | Render worker | BullMQ competitive submission processing |
| C++ runner | Render Docker web service | Public service protected by `RUNNER_API_KEY` |
| Database | MySQL | Use v6 schema and v7 seed |
| Queue/cache | Redis | BullMQ submissions and optional Socket.io adapter |
| Optional execution provider | Piston | Requires authorized public API access or self-hosting |

Piston is not part of the current default Render deployment. The public Piston API is not freely available, and this free-tier setup uses the isolated C++ runner instead. Teams that can self-host Piston may add `PISTON_API_URL` and include `piston` in `EXECUTION_PROVIDER_ORDER`.

## 1. Verify Local Readiness

```bash
cd backend
npm run lint
npm test -- --runInBand --coverage=false
npm run db:migrate -- plan
npm run curriculum:audit:v7

cd ../frontend
npm test -- --watchAll=false
npm run build

cd ../cpp-runner-service
npm run check
```

## 2. Prepare Secrets

Generate strong secrets outside Git:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create separate values for:

- `JWT_SECRET`
- `RUNNER_API_KEY`

`RUNNER_API_KEY` must be identical on the backend and runner services. It must never be exposed to the frontend.

## 3. Apply Render Blueprint

Use `render.yaml` as the current infrastructure template. It defines:

- `livecode-backend`
- `livecode-submission-worker`
- `livecode-cpp-runner`

Fill every `sync: false` value in Render before deploying.

Backend required values:

```env
JWT_SECRET=<strong-secret>
DB_HOST=<mysql-host>
DB_USER=<mysql-user>
DB_PASSWORD=<mysql-password>
REDIS_HOST=<redis-host>
REDIS_PASSWORD=<redis-password-if-required>
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
RUNNER_API_KEY=<same-secret-as-runner>
```

Runner required value:

```env
RUNNER_API_KEY=<same-secret-as-backend>
```

## 4. Initialize Database

Canonical database initialization and migration:

```bash
cd backend
npm run db:init
npm run db:migrate
npm run db:migrate -- verify
npm run db:verify
```

The initializer installs the full schema and required seed only for a missing or empty database. A complete existing database is preserved. To inspect pending migrations first:

```bash
cd backend
npm run db:migrate -- plan
npm run db:migrate -- dry-run
```

## 5. Configure Vercel

Project settings:

| Setting | Value |
|---------|-------|
| Framework preset | Vite |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Output directory | `build` |

Environment:

```env
VITE_API_URL=https://livecode-backend.onrender.com
VITE_SOCKET_URL=https://livecode-backend.onrender.com
VITE_IDLE_LOGOUT_MINUTES=30
VITE_IDLE_WARNING_SECONDS=60
```

## 6. Verify Deployment

```bash
curl https://livecode-cpp-runner.onrender.com/health/ready
curl https://livecode-backend.onrender.com/health/live
curl https://livecode-backend.onrender.com/health/ready
```

Manual smoke:

- register/login
- first-user admin bootstrap on fresh DB
- dashboard loads
- practice C++ submit works
- lobby and arena Socket.io connect
- admin operations and audit logs load
- direct runner `/execute` without the key is rejected

Automated smoke:

```bash
cd backend
npm run smoke:production
npm run e2e:arena
```
