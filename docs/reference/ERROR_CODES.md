---
status: canonical
owner: api
last_verified: 2026-07-14
---

# Error-code reference

The JSON `error` field is the stable machine-readable contract. Messages are user-facing and may improve without changing the code.

| Code | Typical status | Meaning | Client action |
|---|---:|---|---|
| `AUTH_REQUIRED` | 401 | No valid authenticated identity | Refresh once when appropriate, then log in |
| `AUTH_VERSION_STALE` | 401 | Roles or security state changed | Clear access state and log in again |
| `INVALID_CREDENTIALS` | 401 | Login credentials were rejected | Show generic error; do not reveal account existence |
| `LOGIN_LOCKED` | 423 | Durable failed-login lockout is active | Respect retry time |
| `RATE_LIMITED` | 429 | Request bucket is exhausted | Respect `Retry-After` |
| `ACCOUNT_DISABLED` | 403 | Correctly authenticated account is disabled | End session and show support path |
| `LEGAL_REACCEPTANCE_REQUIRED` | 428 | Required policy versions are not accepted | Route to legal acceptance |
| `ADMIN_STEP_UP_REQUIRED` | 401 | Sensitive admin action needs confirmation | Request password confirmation |
| `ADMIN_STEP_UP_INVALID` | 401 | Step-up proof is missing, invalid, or stale | Repeat step-up flow |
| `USER_NOT_FOUND`, `NOT_FOUND` | 404 | Requested durable resource does not exist | Return to owning list or refresh state |
| `DASHBOARD_FAILED` | 500 | Dashboard aggregation failed | Offer retry and retain request ID |
| `SESSION_DETAIL_FAILED`, `SESSIONS_FAILED` | 500 | Admin session read failed | Retry; operator inspects query logs |
| `PISTON_TIMEOUT`, `PISTON_UNAVAILABLE` | 5xx result | Piston infrastructure failure | Retry safely when permitted |
| `ISOLATED_CPP_TIMEOUT`, `ISOLATED_CPP_UNAVAILABLE` | 5xx result | Isolated runner unavailable | Retry or health-aware fallback |
| `ISOLATED_CPP_INVALID_REQUEST` | 4xx result | Runner rejected the execution contract | Operator/configuration investigation |
| `NATIVE_CPP_DISABLED` | 5xx result | Native runner is intentionally unavailable | Configure an isolated provider |
| `UNSUPPORTED_LANGUAGE` | 400 result | Language is not supported | Select C++ |

Unexpected 500 responses deliberately hide internal messages and include a request ID for log correlation. Provider result codes may be carried inside a successful HTTP response because compilation and judging outcomes are application results rather than transport failures.

