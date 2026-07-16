# Debugging Guide

**Last updated:** June 2026  
**Current execution path:** `executionEngineService` -> selected provider -> external execution service

Use this guide to diagnose current LiveCode Arena issues. Historical Python-runner debugging steps are no longer part of the active execution path.

## Quick System Check

Run these first:

```bash
node --version
npm --version
docker --version
mysql --version
```

Expected:

- Node.js 18+
- npm 9+
- MySQL 8+
- Docker available for Piston and the isolated C++ runner

Then check services:

```bash
curl http://localhost:5000/health/live
curl http://localhost:5000/health/ready
curl http://localhost:2000/api/v2/runtimes
```

`/health/ready` should confirm database, queue/Redis, configured execution providers, and worker readiness.

## Backend Startup

Common causes:

- `.env` is missing or points to the wrong database.
- MySQL is not running.
- Redis is not running or unreachable.
- The configured execution provider is not running.
- Port `5000` is already in use.
- `JWT_SECRET` is invalid in production.

Useful checks:

```bash
cd backend
npm install
npm run dev
```

```bash
mysql -h localhost -P 3307 -u root -proot -e "SELECT 1"
curl http://localhost:2000/api/v2/runtimes
```

## Database Debugging

Use the v6 schema and v7 seed as the reset baseline:

```bash
mysql -h localhost -P 3307 -u root -proot -e "CREATE DATABASE IF NOT EXISTS live_code;"
mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/livecode v6.sql"
mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/seed v7.sql"
```

For Docker MySQL, the backend should include:

```env
DB_TIMEZONE=Z
```

This prevents Docker MySQL timestamps from being interpreted as expired round timers in Node.

For an existing database, inspect migration state from `backend/`:

```bash
npm run db:migrate -- status
```

If you hit a MySQL 8.4 strict-mode error, run the compatibility checks:

```bash
npm run lint
npm test -- --runInBand --coverage=false
npm run smoke:production
npm run e2e:arena
```

Useful queries:

```sql
SELECT COUNT(*) FROM users;
SELECT COUNT(*) FROM concepts WHERE is_published = TRUE;
SELECT COUNT(*) FROM problems;
SELECT COUNT(*) FROM test_cases;
SELECT session_id, status, player1_lives, player2_lives FROM sessions ORDER BY session_id DESC LIMIT 10;
SELECT round_id, session_id, round_number, status, winner_id FROM rounds ORDER BY round_id DESC LIMIT 10;
```

Check for problem readiness:

```sql
SELECT
  p.problem_id,
  p.title,
  p.problem_type,
  SUM(CASE WHEN tc.is_secret = 0 THEN 1 ELSE 0 END) AS visible_tests,
  SUM(CASE WHEN tc.is_secret = 1 THEN 1 ELSE 0 END) AS secret_tests
FROM problems p
LEFT JOIN test_cases tc ON tc.problem_id = p.problem_id
GROUP BY p.problem_id
ORDER BY p.problem_id DESC;
```

## C++ Execution Providers

If submissions fail before judging:

1. Confirm configured providers are running:

   ```bash
   curl http://localhost:2000/api/v2/runtimes
   ```

2. Confirm `gcc=10.2.0` is installed:

   ```bash
   node piston/cli/index.js -u http://localhost:2000 ppman install gcc=10.2.0
   ```

3. Confirm backend config:

   ```env
   EXECUTION_ENGINE=isolated_cpp
   EXECUTION_PROVIDER_ORDER=isolated_cpp
   SUPPORTED_LANGUAGES=cpp
   ```

4. Check backend logs for the provider/correlation ID emitted by the selected provider.

Status interpretation:

| Status | Likely Cause |
|--------|--------------|
| `SYSTEM_ERROR` | Provider unavailable, missing runtime, DB/test-case problem, or queue failure |
| `SYNTAX_ERROR` | C++ compilation failed |
| `RUNTIME_ERROR` | Program crashed or exited non-zero |
| `TIME_LIMIT_EXCEEDED` | Code exceeded run timeout |
| `WRONG_ANSWER` | Output mismatch after normalization |

## Competitive Submission Queue

Competitive submissions are queued first and executed by the submission worker path.

Check:

- Redis is reachable.
- `RUN_SUBMISSION_WORKER_IN_API=true` if the API process is expected to run the worker.
- Worker logs show jobs being processed.
- Failed jobs are not accumulating.

Relevant files:

- `backend/queues/submissionQueue.js`
- `backend/workers/submissionWorker.js`
- `backend/services/submissionService.js`

## Round and Match Debugging

A healthy active match should have:

- one active session row
- ordered rounds for that session
- one current round in `waiting`, `reading`, or `coding`
- player lives above zero until the match ends

Useful queries:

```sql
SELECT * FROM sessions WHERE session_id = ?;
SELECT * FROM rounds WHERE session_id = ? ORDER BY round_number;
SELECT * FROM submissions WHERE round_id = ? ORDER BY created_at DESC;
```

Common symptoms:

| Symptom | Check |
|---------|-------|
| Round never starts | `GET /api/match/:sessionId/state`, round status, backend logs |
| Submissions blocked | Reading phase, ended round, duplicate attempt, unsupported language |
| Lives look wrong | `roundService.endRound()` logs and session row after transaction |
| Match stuck active | Active round status, timers, reconnect/forfeit events |

## Socket.io Debugging

Socket events drive lobby, challenges, match rooms, disconnect grace, and opponent-submitted notices.

Browser checks:

- Network tab shows `/socket.io` connection.
- Console has no CORS error.
- Client emits `lobby:join` and `match:join_room` with the expected session.

Backend checks:

```bash
curl -i "http://localhost:5000/socket.io/?EIO=4&transport=polling"
```

Deployment proxy must support WebSocket upgrade headers:

```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_http_version 1.1;
```

Security baseline: Socket.io now validates JWTs during the handshake and derives the connected user from `socket.data.userId`. If realtime events fail after login, check that the frontend is sending the current JWT in the Socket.io handshake auth payload and that the token has not expired.

## Frontend Debugging

Frontend API base:

- Development default: `http://localhost:5000`
- Override: `VITE_API_URL`
- Legacy transition fallback: `REACT_APP_API_URL`

Check:

```bash
cd frontend
npm install
npm start
```

`npm start` runs the Vite development server on `http://localhost:3000`. `npm run build` runs `vite build` and writes the production bundle to `frontend/build`.

If the page is blank:

- check browser console
- check failed API calls in Network tab
- confirm backend is reachable
- confirm the rotating refresh cookie is present and `/api/auth/refresh` restores the session; access tokens intentionally exist only in memory and must not be expected in `localStorage`

## Admin Debugging

Seed data creates no default accounts, and normal registration never grants admin access. Deliberate initial-owner creation requires `OWNER_BOOTSTRAP_TOKEN`; see the canonical deployment guide.

If admin pages return 403:

- confirm the JWT belongs to a user with `is_admin = TRUE`
- log out and back in after changing admin status
- check `backend/middleware/adminMiddleware.js`

Useful query:

```sql
SELECT user_id, username, email, is_admin, disabled_at FROM users;
```

## When Opening a New Issue

Capture:

- exact route or UI workflow
- timestamp
- request ID from response headers if present
- backend log excerpt
- Piston correlation ID for execution failures
- session ID, round ID, problem ID, and user ID when relevant
- environment values excluding secrets

Then reproduce with the smallest path: direct API call first, UI second, full realtime flow last.
