# Performance testing

Performance work is measured separately from hosting cold starts. The API now logs route time, database query count, total database time, and duplicate query groups for Dashboard, Admin, notifications, practice, execution, and submission routes.

## What to inspect

- `databaseQueryCount`: total SQL statements used by the request.
- `databaseDurationMs`: summed time spent waiting for SQL.
- `duplicateDatabaseQueryGroups`: repeated normalized SQL shapes. Literal values are removed before logging.
- Submission results include `performance.queueMs`, `problemLoadMs`, `compileAndRunMs`, `adjudicationMs`, `persistenceMs`, and `resultDeliveryMs`.

Admin session detail has a fixed query contract: two queries when there are no rounds and three queries when rounds exist. It must not grow with the number of rounds.

## Shared-network authentication limits

Authentication uses two limits:

- `AUTH_RATE_LIMIT_MAX` is the failed-request ceiling for one normalized credential on one network.
- `AUTH_NETWORK_RATE_LIMIT_MAX` is the broader failed-request ceiling for the whole network. It prevents credential spraying without making a few learners block everyone behind the same IP.

Successful requests do not consume these failure-oriented limits. Durable failed-password tracking and temporary lockout remain enforced by the database.

## Controlled load run

Start the API, then run from `backend`:

```powershell
$env:LOAD_USERS="10"
$env:LOAD_DURATION_SEC="60"
$env:LOAD_REPORT_PATH="load-report.json"
npm run load:baseline
```

The runner now exercises the real Dashboard journey, checks HTTP and Socket success, enforces minimum traffic and latency/error thresholds, writes an optional JSON regression report, and closes the queue before Redis and MySQL to avoid shutdown races.

Useful gates are `LOAD_MAX_ERROR_RATE_PCT`, `LOAD_MAX_429_RATE_PCT`, `LOAD_MAX_P95_MS`, and `LOAD_MIN_REQUESTS`. Run repeatable levels such as 5, 10, 25, and 50 users with the same duration. Compare endpoint p95 values and the JSON reports; only tune a component after its measured stage becomes the bottleneck.

## Worker scaling

`SUBMISSION_WORKER_CONCURRENCY` controls jobs processed per worker process. Increase it gradually while watching queue wait and `compileAndRunMs`. Multiple Redis-backed workers distribute jobs safely through BullMQ. Do not use the inline driver for production or multi-instance tests.
