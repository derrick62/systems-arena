# Phase 4: First scenario runtime

Status: Current implementation  
Last verified: July 17, 2026

## Outcome

Starting Worker Queue Outage provisions a deterministic runtime tied to the incident session. Its initial state contains healthy API, Redis, and MySQL components, a critical worker configured for Redis port `6380` instead of `6379`, and 25 queued synthetic order jobs.

## Runtime contract

| Operation | Behavior |
|---|---|
| Provision | Create or reuse exactly one runtime for the incident session |
| Inspect | Return identity, provider, generation, component health, and queue counts |
| Reset | Increment generation and recreate the original fault and 25-job backlog |
| Teardown | Destroy queued data and mark component state stopped |
| Cleanup | Tear down runtimes for abandoned, expired, or failed sessions |

## API

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/scenarios/sessions/:publicId/runtime` | Read the owned runtime snapshot |
| `POST` | `/api/scenarios/sessions/:publicId/runtime/reset` | Restore deterministic initial state |
| `POST` | `/api/scenarios/sessions/:publicId/runtime/teardown` | Explicitly destroy the runtime |

Session start provisions automatically and advances `briefing → provisioning → investigating`. Abandonment automatically tears down the runtime.

## Isolation statement

The embedded provider isolates persisted state by incident-session identity and performs no learner-controlled execution. It is suitable for local product development. Hosted execution requires the future container provider and Phase 13 hardening described in ADR-0004.
