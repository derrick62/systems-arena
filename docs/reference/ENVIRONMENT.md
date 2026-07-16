---
status: canonical
owner: operations
last_verified: 2026-07-14
verified_against:
  - backend/config/env.js
  - backend/.env.example
---

# Environment reference

`backend/config/env.js` is the validation authority and `backend/.env.example` is the copyable template. Secrets must be configured in the hosting provider, not committed.

## Server and database

| Variables | Purpose |
|---|---|
| `NODE_ENV`, `PORT`, `FRONTEND_URL` | Runtime mode, API port, and allowed browser origin |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | MySQL connection |
| `DB_CONNECTION_LIMIT`, `DB_TIMEZONE` | Pool size and timezone |
| `DB_SSL_ENABLED`, `DB_SSL_REJECT_UNAUTHORIZED`, `DB_SSL_CA` | Production database TLS |

XAMPP normally uses port `3306`; Compose publishes MySQL on `3307`. Use one configured database target at a time.

## Authentication and email

| Variables | Purpose |
|---|---|
| `JWT_SECRET`, `JWT_EXPIRES_IN`, `ACCESS_TOKEN_EXPIRES_IN` | Access-token signing and lifetime |
| `REFRESH_TOKEN_DAYS`, `REFRESH_IDLE_TIMEOUT_MINUTES` | Refresh-session lifetime |
| `ADMIN_STEP_UP_EXPIRES_IN` | Sensitive-admin confirmation lifetime |
| `OWNER_BOOTSTRAP_TOKEN` | Temporary first-owner credential; remove or rotate after use |
| `OWNER_BOOTSTRAP_RATE_LIMIT_WINDOW_MS`, `OWNER_BOOTSTRAP_RATE_LIMIT_MAX` | Bootstrap protection |
| `APP_NAME`, `EMAIL_PROVIDER`, `PASSWORD_RESET_FROM_EMAIL`, `PASSWORD_RESET_TOKEN_MINUTES`, `RESEND_API_KEY` | Transactional email and reset delivery |

## Execution, queue, cache, and realtime

| Variables | Purpose |
|---|---|
| `EXECUTION_ENGINE`, `EXECUTION_PROVIDER_ORDER`, `SUPPORTED_LANGUAGES` | Provider selection; supported production language remains C++ |
| `ALLOW_NATIVE_CPP_RUNNER`, `ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION` | Explicit native-runner controls |
| `PISTON_API_URL` | Authorized or self-hosted Piston base URL |
| `ISOLATED_CPP_RUNNER_URL`, `ISOLATED_CPP_RUNNER_TIMEOUT_MS`, `RUNNER_API_KEY` | Isolated runner connection and authentication |
| `SUBMISSION_QUEUE_DRIVER` | `inline` for single-process development or `redis` for durable/multi-instance work |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Redis connection |
| `SUBMISSION_WORKER_CONCURRENCY`, `RUN_SUBMISSION_WORKER_IN_API` | Worker placement and concurrency |
| `ARENA_SUBMISSION_RESULT_GRACE_MS`, `RECONNECT_GRACE_MS` | Arena fairness and reconnect windows |
| `PROBLEM_EXECUTION_CACHE_TTL_MS`, `REFERENCE_DATA_CACHE_TTL_MS`, `AUTH_STATE_CACHE_TTL_MS` | Application cache lifetimes |
| `SOCKET_REDIS_ADAPTER_ENABLED` | Cross-instance Socket room delivery |
| `HEALTH_DEPENDENCY_TIMEOUT_MS` | Readiness dependency timeout |

Production validation rejects `SUBMISSION_QUEUE_DRIVER=inline`. Multi-instance Socket delivery requires `SOCKET_REDIS_ADAPTER_ENABLED=true` and reachable Redis.

## Rate limits

| Variables | Purpose |
|---|---|
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | General API ceiling |
| `AUTH_RATE_LIMIT_WINDOW_MS`, `AUTH_RATE_LIMIT_MAX` | Failed credential-and-network authentication ceiling |
| `AUTH_NETWORK_RATE_LIMIT_MAX` | Broader shared-network abuse ceiling |
| `SUBMISSION_RATE_LIMIT_WINDOW_MS`, `SUBMISSION_RATE_LIMIT_MAX` | Official submission protection |
| `EXECUTION_PREVIEW_RATE_LIMIT_WINDOW_MS`, `EXECUTION_PREVIEW_RATE_LIMIT_MAX` | Preview Run protection |

Successful authentication requests do not consume the failure-oriented authentication buckets. Database-backed login failure tracking remains a separate durable control.

## Backups

`BACKUP_DIR`, `BACKUP_RETENTION_DAYS`, and `MYSQLDUMP_PATH` control local backup output, retention, and the dump executable.

## Load runner

The load runner additionally accepts `LOAD_BASE_URL`, `LOAD_USERS`, `LOAD_DURATION_SEC`, `LOAD_REQUEST_TIMEOUT_MS`, `LOAD_USER_PAUSE_MS`, `LOAD_LOGIN_PAUSE_MS`, `LOAD_INCLUDE_EXECUTION`, `LOAD_INCLUDE_SOCKET`, `LOAD_CLEANUP`, `LOAD_MAX_ERROR_RATE_PCT`, `LOAD_MAX_429_RATE_PCT`, `LOAD_MAX_P95_MS`, `LOAD_MIN_REQUESTS`, and `LOAD_REPORT_PATH`.

