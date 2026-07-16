---
status: canonical
owner: backend-realtime
last_verified: 2026-07-14
verified_against:
  - backend/services/submissionService.js
  - backend/services/roundService.js
  - backend/socket/socketHandler.js
  - frontend/src/pages/Arena
---

# Arena lifecycle

This is the canonical technical contract for competitive matches. Product rules remain in [Game Rules](../product/GAME_RULES.md); tests remain in [Arena E2E](../testing/ARENA_E2E.md).

## Authority

MySQL is authoritative for sessions, rounds, lives, winners, official submissions, and final results. Browser state and Socket events are projections of that durable state. Redis/BullMQ is authoritative for pending production jobs, while the inline development driver keeps pending jobs only in the API process.

## Match flow

```mermaid
sequenceDiagram
    participant P1 as Player 1
    participant API
    participant DB as MySQL
    participant Q as BullMQ
    participant W as Worker
    participant R as C++ runner
    participant S as Socket.io

    P1->>API: Submit code with idempotency key
    API->>DB: Validate round and create official attempt
    API->>Q: Add idempotent execution job
    API-->>P1: Queued acknowledgement
    Q->>W: Deliver job
    W->>R: Compile and execute test bundle
    R-->>W: Judge result
    W->>DB: Resolve round and persist result
    W->>S: submission:result
    W->>S: match:round_ended when resolved
    S-->>P1: Update Arena
```

## Round phases and timers

Round timestamps in MySQL determine whether the round is reading, coding, or ended. Browser countdowns are display aids, not the authority. Backend timers advance normal live play; startup recovery finds active persisted rounds and resolves or reschedules them after restart.

Submissions are accepted only during the coding phase. A submission accepted before expiry may finish judging during `ARENA_SUBMISSION_RESULT_GRACE_MS`. Round finalisation uses database locks so simultaneous workers cannot both select a winner.

## Official attempts and races

Each user has at most one official submission per round. The database unique constraint is the cross-instance authority. A stable idempotency key recovers the same attempt after a retry. In-memory locks reduce duplicate work on one API instance but are not relied on for correctness.

When simultaneous correct submissions finish, the transaction that validly finalises the open round wins. A later correct result is recorded but cannot replace the winner. When every participant has submitted and nobody is correct, the round resolves as failed for all participants.

## Socket delivery and recovery

Progress and results are delivered to the submitting user's room. Round outcomes are delivered to the session room. Payloads include submission and round identity so the browser can reject stale results.

The browser uses Socket delivery as the normal path and submission-status HTTP polling as recovery. Reconnect recovery reloads authoritative match state. Duplicate `match:round_ended` events are ignored by processed round identity.

## Disconnects and forfeits

A participant disconnect starts a backend grace timer. Rejoining the session within `RECONNECT_GRACE_MS` cancels it. If the timer expires, the backend verifies that the session remains active before forfeiting. Repeated disconnect notifications share one timer per session and user.

## Restart and scaling behavior

With Redis, pending BullMQ jobs survive API restarts and can be processed by another worker. With the inline driver, pending process-memory jobs are lost on process exit; it is development-only. Multiple API instances require both Redis-backed submissions and the Socket.io Redis adapter so user and session-room events cross instances.

## Performance contract

Submission results expose `queueMs`, `problemLoadMs`, `compileAndRunMs`, `adjudicationMs`, `persistenceMs`, and `resultDeliveryMs`. See [Execution Pipeline](./EXECUTION_PIPELINE.md) for interpretation and tuning.

