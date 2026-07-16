---
status: canonical
owner: execution
last_verified: 2026-07-14
verified_against:
  - backend/services/executionEngineService.js
  - backend/execution_engine/providers
  - backend/queues/submissionQueue.js
  - cpp-runner-service
---

# Execution pipeline

LiveCode Arena supports C++ through `isolated_cpp`, `piston`, `native_cpp`, or health-aware ordered fallback in `auto` mode. Official competitive work is queued; preview Run calls execute synchronously through the same provider router.

## Provider behavior

| Provider | Intended use | Execution shape |
|---|---|---|
| `isolated_cpp` | Default hosted and production path | One request contains the problem and selected test bundle; the runner owns compilation and test execution. |
| `piston` | Authorized or self-hosted alternative | The current implementation sends one Piston execution per test case in batches of five, so C++ compilation is repeated. |
| `native_cpp` | Explicit local development only | Runs native compiler tooling and is blocked by default, especially in production. |
| `auto` | Resilient configured environments | Tries providers in `EXECUTION_PROVIDER_ORDER` only after availability-class failures. User-code failures do not trigger fallback. |

The repeated-compilation Piston path is correct but comparatively expensive. For Arena latency and throughput, prefer an isolated runner that compiles once and executes the resulting binary against all selected cases.

## Timing fields

| Field | Boundary | High values usually mean |
|---|---|---|
| `queueMs` | Accepted to worker start | Too few workers or a backed-up queue |
| `problemLoadMs` | Worker problem lookup | Database/cache misses |
| `compileAndRunMs` | Provider call | Compiler, runner, network, or test saturation |
| `adjudicationMs` | Provider return to result persistence | Round/session transaction and reward work |
| `persistenceMs` | Submission result write | Database write contention |
| `resultDeliveryMs` | Worker completion to Socket emit | Queue-event or realtime delivery delay |

Optimise the largest measured stage. Do not increase worker concurrency when `compileAndRunMs` is already rising; that normally increases contention rather than throughput.

## Capacity controls

`SUBMISSION_WORKER_CONCURRENCY` controls jobs per worker process. Redis/BullMQ distributes jobs across worker processes and instances. Preview execution and official submissions currently share provider capacity, so event rehearsal must measure both. A future priority design should reserve capacity for official competitive submissions before preview runs.

## Cached data

The isolated provider uses the problem execution cache for problem metadata and test cases. Admin content mutations must invalidate affected problem bundles. Cache correctness is more important than hit rate because stale secret tests would judge against obsolete content.

## Failure behavior

Connection failures, timeouts, and provider unavailability are infrastructure failures. Compilation, wrong answer, runtime error, and time-limit results are user-code outcomes. Only availability failures may move to another provider in `auto` mode. Health checks should prevent repeatedly selecting a known-unavailable provider; circuit breaking remains a future optimisation.

## Performance test sequence

1. Run a warm isolated submission with a known correct solution.
2. Record all stage timings and test count.
3. Repeat incorrect, compilation-error, and timeout cases.
4. Increase concurrent official submissions at fixed worker concurrency.
5. Increase worker concurrency only while queue time falls and provider time stays stable.
6. Compare one worker with higher concurrency against multiple smaller workers.

