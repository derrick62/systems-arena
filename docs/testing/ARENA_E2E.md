---
status: canonical
owner: quality
last_verified: 2026-07-14
verified_against:
  - backend/scripts/arenaEdgeCaseE2E.js
  - backend/__tests__/socket/socketRealtimeRegression.test.js
---

# Arena end-to-end testing

Run `npm run e2e:arena` from `backend` against a running API and isolated test data. The harness covers real timer expiry, persisted expired-round recovery, simultaneous official submissions, idempotency, and cleanup. Socket regression tests cover challenge authorization, room membership, forfeit, disconnect grace, reconnect cancellation, and duplicate disconnect timers.

The inline queue is suitable for single-process functional development tests. Redis is required to prove durable restart behavior, two-worker distribution, multi-instance duplicate-job protection, and cross-instance Socket delivery.

Manual two-browser UI behavior remains useful for usability, but backend assertions must independently verify sessions, rounds, lives, winners, submissions, and one-attempt integrity in MySQL.

## Performance evidence

Capture click-to-queued and click-to-result time alongside the backend fields documented in [Execution Pipeline](../architecture/EXECUTION_PIPELINE.md). A passing correctness test is not a capacity result; use controlled concurrency and record configuration, test count, provider, worker count, p50, p95, failures, and queue depth.

