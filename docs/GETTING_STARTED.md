# Getting Started

This guide gets a developer from a fresh checkout to a working local LiveCode Arena environment.

## Prerequisites

- Node.js 18 or newer
- npm 9 or newer
- MySQL 8.x, preferably MySQL 8.4 for parity with local Docker and CI
- Docker Desktop or Docker Engine for the complete dependency stack; optional for XAMPP/MySQL plus inline-queue development
- Git

Optional but useful:

- Redis CLI for queue diagnosis
- MySQL client tools
- `mysqldump` for backup testing

## Repository Layout

| Path | Purpose |
|------|---------|
| `frontend/` | React SPA built with Vite, tested through Jest/react-scripts |
| `backend/` | Express API, Socket.io server, workers, services, and MySQL access |
| `cpp-runner-service/` | Isolated C++ runner service used by the `isolated_cpp` provider |
| `shared/` | Shared execution helpers used by backend and runner |
| `docs/` | Project documentation |
| `piston/` | Piston service source/reference used for local Piston runs |

## Start Dependencies

### XAMPP development without Redis

Docker is not required for single-process application development. Start MySQL in XAMPP and configure `DB_PORT=3306`, the matching XAMPP credentials, `SUBMISSION_QUEUE_DRIVER=inline`, and `SOCKET_REDIS_ADAPTER_ENABLED=false`.

Inline mode preserves the Arena event contract but loses pending jobs when the API exits and cannot prove worker distribution, Redis restart recovery, or multi-instance behavior. See [Local Database Guide](./reference/LOCAL_DATABASE_GUIDE.md) and [Environment Reference](./reference/ENVIRONMENT.md).

### Complete Docker dependency stack

The complete local dependency stack is Docker Compose:

```bash
docker compose up -d --build mysql redis phpmyadmin isolated-cpp-runner
```

The Compose file sets the project name to `livecodearena` so Docker does not derive an invalid image name from the repository folder's trailing underscore.
MySQL is published on host port `3307` to avoid colliding with XAMPP or another local MySQL service on the default `3306` port. Inside Docker, MySQL still uses port `3306`, so phpMyAdmin and other Compose services can keep using the service name `mysql`.

This starts MySQL, Redis, phpMyAdmin, and the isolated C++ runner. Piston is optional and is not required for the default local isolated-runner setup.

If you intentionally want to test Piston as a fallback, start it separately and install the C++ runtime:

```bash
docker compose up -d piston
node piston/cli/index.js -u http://localhost:2000 ppman install gcc=10.2.0
```

Verify dependency health:

```bash
curl http://localhost:4010/health/ready
```

## Database Setup

Run the canonical database lifecycle from `backend/`:

```bash
cd backend
npm run db:init
npm run db:migrate
npm run db:migrate -- verify
npm run db:verify
```

`db:init` connects at server level. If `DB_NAME` does not exist, it creates the database and imports the complete v6 schema plus required v7 seed. If the database already contains a complete base schema, it preserves all data and skips schema/seed import. A partially initialized database fails closed rather than being overwritten. The migration command then applies only pending checksum-tracked files.

To inspect an existing database before applying changes:

```bash
cd backend
npm run db:migrate -- plan
npm run db:migrate -- migrate
npm run db:migrate -- verify
```

Every migration attempt is recorded in `schema_migration_runs`. A failed migration exits non-zero and includes the migration and statement number in backend logs. Do not start the application against a database that fails `verify`.

The seed intentionally creates no default users. Registering through the UI creates a normal learner account. Initial owner provisioning is an explicit deployment operation protected by `OWNER_BOOTSTRAP_TOKEN`; see [Deployment](./DEPLOYMENT.md).

Registration requires acceptance of the current legal package. The backend records versioned policy acceptances in `user_legal_acceptances` and marks `terms_accepted_at` on the user. On first login, the game-rules onboarding remains separate and stores `onboarding_completed_at` before the user continues into the app.

## Backend

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

Minimum local environment values:

```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:3000
JWT_SECRET=local_development_secret_change_for_shared_envs

DB_HOST=localhost
DB_PORT=3307
DB_USER=root
DB_PASSWORD=root
DB_NAME=live_code
DB_TIMEZONE=Z

REDIS_HOST=localhost
REDIS_PORT=6379

EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=http://localhost:4010
RUNNER_API_KEY=local-dev-runner-secret
ALLOW_NATIVE_CPP_RUNNER=true
```

Backend defaults to `http://localhost:5000`.

## Frontend

```bash
cd frontend
npm install
npm start
```

The Vite dev server runs at `http://localhost:3000` and proxies `/api` and `/socket.io` to `http://localhost:5000`.

Frontend environment values should use Vite names:

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
VITE_IDLE_LOGOUT_MINUTES=180
VITE_IDLE_WARNING_SECONDS=120
```

Legacy `REACT_APP_*` names are still read by a compatibility helper while Jest remains on `react-scripts`.

## Verification

Health:

```bash
curl http://localhost:5000/health/live
curl http://localhost:5000/health/ready
```

Backend checks:

```bash
cd backend
npm run lint
npm test -- --runInBand --coverage=false
npm run curriculum:audit:v7
```

Frontend checks:

```bash
cd frontend
npm test -- --watchAll=false
npm run build
```

The frontend production build is Vite-based and writes to `frontend/build`.

## Common Local Issues

| Symptom | Likely Fix |
|---------|------------|
| Backend readiness fails on Piston | Install `gcc=10.2.0` in Piston |
| Backend readiness fails on isolated runner | Start `isolated-cpp-runner` and set `ISOLATED_CPP_RUNNER_URL` to the base URL |
| Redis connection errors | Start Redis or set `REDIS_HOST` and `REDIS_PORT` correctly |
| Login works but realtime fails | Confirm `VITE_SOCKET_URL` points to the backend origin, not `/api` |
| Frontend build misses Monaco assets | Run through `npm start` or `npm run build`, which run `copy:monaco` first |
