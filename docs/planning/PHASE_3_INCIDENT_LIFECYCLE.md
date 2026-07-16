# Phase 3: incident-session lifecycle

Status: Implemented
Owner: Product and engineering
Last verified: July 17, 2026

## Objective

Make incident sessions authoritative, resumable, idempotent, and auditable
before runtime provisioning begins.

## Active and terminal states

Active states are `briefing`, `provisioning`, `investigating`, `mitigating`,
`verifying`, `reporting`, and `evaluating`.

Terminal states are `evaluated`, `abandoned`, `expired`, and
`provision_failed`.

## Learner transition contract

| From | Allowed destination |
|---|---|
| `briefing` | `provisioning`, `abandoned` |
| `provisioning` | `investigating`, `provision_failed`, `abandoned` |
| `investigating` | `mitigating`, `abandoned` |
| `mitigating` | `investigating`, `verifying`, `abandoned` |
| `verifying` | `investigating`, `reporting`, `abandoned` |
| `reporting` | `evaluating`, `abandoned` |
| `evaluating` | `evaluated` |

Expired sessions are marked by the backend when accessed after `expires_at`.

## API

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/scenarios/sessions/active` | List the learner’s resumable sessions |
| `GET` | `/api/scenarios/sessions/:publicId` | Read owned session and timeline |
| `POST` | `/api/scenarios/:slug/sessions` | Create or reuse active session |
| `POST` | `/api/scenarios/sessions/:publicId/transitions` | Request legal idempotent transition |
| `POST` | `/api/scenarios/sessions/:publicId/abandon` | Abandon an active session |

## Exit criteria

- [x] Concurrent active attempts are prevented by the database
- [x] Repeated starts reuse the active session
- [x] Invalid transitions fail closed
- [x] State updates use optimistic version checks
- [x] Accepted changes and session creation are recorded in a timeline
- [x] Transition retries are idempotent
- [x] Users can only read and mutate their own sessions
- [x] Active sessions can be listed and resumed
- [x] Expired sessions become terminal

