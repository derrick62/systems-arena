# API reference

Base URL: `/api`. JSON is used unless an endpoint returns an account export. Protected routes require `Authorization: Bearer <access-token>`; refresh tokens use an HTTP-only cookie.

## Main route groups

| Prefix | Purpose |
| --- | --- |
| `/auth` | Register, login, refresh, profile, account security, export |
| `/scenarios` | Published catalog, incident creation, runtime state, evidence, actions, notebook, verification, reports, progress |
| `/notifications` | Learner notification list and state |
| `/legal` | Current legal documents and acceptance |
| `/admin/scenarios` | Scenario drafts, versions, validation, review, preview, publication, analytics |
| `/admin/users` | User oversight and account controls |
| `/admin/audit-logs` | Administrative audit history |
| `/admin/notifications` | Notification operations |

## Incident workflow

The scenario routes expose operations to list scenarios, start or resume a session, fetch evidence streams with filters, collect evidence, manage hypotheses and notes, run allowlisted workspace actions, execute recovery checks, submit a resolution report, and retrieve progression. Exact payload validation is defined by the route validators and scenario service contracts.

Errors use an HTTP status plus a JSON message. Validation errors include field-level details. `401` means authentication is missing or expired; `403` means the authenticated actor lacks permission; `409` means the requested transition conflicts with current lifecycle state.
