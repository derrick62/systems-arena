---
status: canonical
owner: operations
last_verified: 2026-07-14
verified_against:
  - backend/services/healthService.js
  - backend/queues/submissionQueue.js
  - backend/services/roundService.js
---

# Incident runbooks

Start with `/health/live`, then `/health/ready` for database, Redis, queue worker, and configured provider status. Preserve request IDs, submission IDs, round IDs, job IDs, and correlation IDs before restarting anything.

## Submissions remain queued

1. Inspect readiness queue counts and visible workers.
2. Confirm Redis mode outside local inline development.
3. Confirm a submission worker runs when the API does not own one.
4. Check Redis and failed or stalled BullMQ jobs.
5. Compare `queueMs` with the event baseline.

Restore worker capacity before retrying. Idempotency recovers the same attempt. Never delete MySQL submission rows to clear the queue; they are the durable authority.

## Execution provider unhealthy

1. Identify the provider and correlation ID.
2. Check isolated runner readiness or Piston runtimes.
3. Verify URL, timeout, API key, compiler, language, and network reachability.
4. Compare `compileAndRunMs` and runner resource use with baseline.
5. In `auto` mode, verify only availability failures trigger fallback.

Do not enable production `native_cpp` as a convenience recovery.

## Judged result was not displayed

1. Load `/api/submissions/:id/status` as the affected user.
2. Confirm the Socket joined the correct user and session rooms.
3. With multiple API instances, verify the Socket.io Redis adapter.
4. Inspect `resultDeliveryMs` and emit logs.
5. Reconnect to trigger authoritative match-state recovery.

Do not rejudge a completed submission merely because delivery failed.

## Round failed to expire

1. Inspect persisted phase timestamps and status.
2. Confirm server and database clocks agree.
3. Check startup recovery and timer logs.
4. Run the timer-expiry E2E test.
5. Force-end only after preserving evidence and confirming the session is stuck.

## Redis unavailable

Production loses durable queue processing and possibly cross-instance events. Restore Redis or fail readiness; never switch production to `inline`. Inline is acceptable only for documented single-process development.

## Shared-network authentication limiting

1. Identify the credential bucket or broad network ceiling.
2. Review failed-login events for mistakes or spraying.
3. Confirm successful requests are not consuming failure buckets.
4. Adjust the network ceiling only using measured legitimate traffic while retaining durable lockouts.

## Database saturation

1. Inspect `databaseQueryCount`, `databaseDurationMs`, and duplicate groups.
2. Identify the endpoint and query shape.
3. Run `EXPLAIN ANALYZE` against representative data.
4. Check pool use and slow queries.
5. Change indexes only after measuring read benefit and write cost.

## Migration failure

Do not edit an applied migration. Inspect `schema_migrations` and `schema_migration_runs`, fix forward or environment problems, and use the runner's resume and verification behavior. Back up before intervention.

