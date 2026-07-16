# API Reference

> Stable error meanings are catalogued in [Error Codes](./reference/ERROR_CODES.md). Runtime configuration belongs in [Environment Reference](./reference/ENVIRONMENT.md).

**Version:** 2.1.0  
**Last updated:** June 2026  
**Base URL:** `http://localhost:5000/api`

This reference describes the current backend implementation. Health endpoints are outside the `/api` prefix.

## Health

| Endpoint | Purpose |
|----------|---------|
| `GET /health/live` | Confirms the Node process is running |
| `GET /health/ready` | Confirms database, Redis, configured execution providers, submission queue, and worker readiness |
| `GET /ready` | Backward-compatible readiness alias |
| `GET /api/admin/health` | Admin-only liveness/readiness payload for the Operations page |
| `GET /api/admin/audit-logs` | Admin-only recent sensitive admin mutations; supports category, severity, and status filters |
| `POST /api/admin/step-up` | Confirm admin password and issue a short-lived step-up token for sensitive actions |

## Authentication

Protected HTTP routes require:

```http
Authorization: Bearer <jwt_token>
```

The active access-token lifetime is controlled by `ACCESS_TOKEN_EXPIRES_IN` and defaults to `15m`. `JWT_EXPIRES_IN` remains the lower-level JWT config fallback.

Most player, practice, match, admin, and competitive submission routes are JWT-authenticated.
Tokens also carry an `auth_version`. If an administrator changes a user's role or account status, stale tokens are rejected with `AUTH_VERSION_STALE` so the client can refresh the session state.

Access tokens are short lived in the active auth flow. Login and registration also set an HttpOnly refresh-token cookie. The frontend uses `POST /auth/refresh` to rotate the refresh token and receive a new access token when the current access token expires.

Refresh sessions also enforce inactivity expiry. `REFRESH_IDLE_TIMEOUT_MINUTES` defaults to `30`; if the refresh token has not been used within that window, the token family is revoked and refresh returns `SESSION_IDLE_EXPIRED`. The frontend pairs this with an inactivity warning controlled by `VITE_IDLE_LOGOUT_MINUTES` and `VITE_IDLE_WARNING_SECONDS`. Legacy `REACT_APP_*` names are still accepted by the frontend compatibility helper during transition.

### Register

```http
POST /auth/register
Content-Type: application/json
```

```json
{
  "username": "newuser",
  "email": "user@example.com",
  "password": "SecurePass123!",
  "legalAccepted": true
}
```

Response:

```json
{
  "success": true,
  "message": "Account created successfully!",
  "token": "eyJ...",
  "user": {
    "user_id": 42,
    "username": "newuser",
    "email": "user@example.com",
    "is_admin": false,
    "admin_role": "user",
    "auth_version": 0,
    "elo": 1200
  }
}
```

Registration always creates a normal learner and rejects owner-bootstrap fields. The first owner is created only through `POST /api/auth/bootstrap-owner`, normally invoked by `npm run owner:bootstrap`; see [Initial Owner Bootstrap](./OWNER_BOOTSTRAP.md).

The returned access token is short-lived and should be held in memory only. The
server also issues a rotating HttpOnly refresh cookie used by `/auth/refresh`.

### Legal documents and re-acceptance

```http
GET /legal/documents/current
POST /auth/legal/accept
Authorization: Bearer <token>
```

Current versions come from the database. Protected feature APIs return HTTP
`428` with `LEGAL_REACCEPTANCE_REQUIRED` and `missingDocuments` when the user
has not accepted every current required version.

### Public profile privacy

```http
GET /auth/public-profile/:id
Authorization: Bearer <token>
```

Returns only the fields allowed by the target user's profile, activity, and
statistics visibility settings. Disabled or anonymized accounts are not
returned.

### Login

```http
POST /auth/login
Content-Type: application/json
```

```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

`username` may be sent instead of `email`.

### User Progress

```http
GET /auth/progress
Authorization: Bearer <token>
```

Returns match record, ELO, XP/streak fields, practice progress, achievement unlocks, and match history for the current user.

### Active Match

```http
GET /auth/active-match
Authorization: Bearer <token>
```

Returns the user's active session summary or `null`.

### Password Reset

```http
POST /auth/forgot-password
GET /auth/verify-reset-token/:token
POST /auth/reset-password
```

Forgot-password responses are intentionally generic so the API does not reveal whether an email address belongs to an account.

### Change Password

```http
POST /auth/change-password
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "currentPassword": "OldPass123!",
  "newPassword": "NewPass123!"
}
```

Changes the authenticated user's password, increments auth version, revokes refresh sessions, and clears the refresh cookie. The frontend routes users to `/profile/security` for this flow and sends them back to login afterward.

### Account Settings And Privacy

```http
GET /auth/account/settings
GET /auth/account/export
PUT /auth/account/username
POST /auth/account/email-change
POST /auth/email-change/confirm
PUT /auth/account/privacy
POST /auth/resend-verification
POST /auth/logout-all
POST /auth/deactivate
POST /auth/delete-request
```

These routes support the profile/security account-management surface. Sensitive account changes require authentication, and some operations revoke refresh sessions or increment `auth_version` so stale sessions are forced to refresh or log in again.

### Refresh Session

```http
POST /auth/refresh
Cookie: livecode_refresh=<http_only_refresh_token>
```

Returns a fresh access token and user payload, and rotates the refresh-token cookie. Reusing an old refresh token revokes the token family and requires login.

### Logout

```http
POST /auth/logout
Cookie: livecode_refresh=<http_only_refresh_token>
```

Revokes the current refresh token and clears the refresh cookie.

## Match Flow

### Create Match

```http
POST /match/create
Authorization: Bearer <token>
Content-Type: application/json
```

Solo:

```json
{ "mode": "solo" }
```

Competitive:

```json
{ "mode": "competitive", "opponentId": 11 }
```

Response includes the created session, current round, and mode.

### Get Match State

```http
GET /match/:sessionId/state
Authorization: Bearer <token>
```

Returns session lives, current round timing, scoring metadata, and arena problem details. If the current round is still `waiting`, this endpoint starts it and schedules reading/coding/end timers.

### Active Match

```http
GET /match/active
Authorization: Bearer <token>
```

Returns the authenticated user's active match summary or `null`.

### Match Review

```http
GET /match/:sessionId/review
Authorization: Bearer <token>
```

Returns the durable completed-match review used by the match result/reflection flow. The requester must be one of the match participants or an admin.

The response is wrapped as `{ "success": true, "data": ... }`. `data` includes the session status, match result, winner, selected concept, player and opponent summaries, round totals, round-by-round outcomes, timing fields, submissions where available, a `recommendedPractice` target, and a shared `nextAction` object. The review is reconstructed from persisted `sessions`, `rounds`, `problems`, `concepts`, and `submissions` data, so Match Result can be reopened after refresh or direct navigation.

### Forfeit

```http
POST /match/:sessionId/forfeit
Authorization: Bearer <token>
```

Ends the match and declares the opponent as winner.

## Lobby and Realtime Events

Socket.io is used for lobby presence, challenge flow, match rooms, opponent submitted notifications, reconnect grace, and forfeit/disconnect events.

Socket.io connections must authenticate with the current JWT during the handshake. The backend derives the connected user from the verified token and stores it on `socket.data.userId`; clients should not send user identity as the source of truth.

Multi-instance deployments can enable the optional Socket.io Redis adapter with `SOCKET_REDIS_ADAPTER_ENABLED=true` after Redis is available and multi-instance lobby/match behavior has been tested.

Client events:

| Event | Purpose |
|-------|---------|
| `lobby:join` | Join lobby presence |
| `lobby:challenge` | Challenge another user |
| `lobby:challenge_response` | Accept or reject a challenge |
| `lobby:solo` | Create a solo match |
| `match:join_room` | Join a session room |
| `match:submitted` | Notify opponent after submitting |
| `match:forfeit` | Forfeit current match |

Server events include `lobby:players`, `lobby:challenge_received`, `match:start_countdown`, `match:round_ended`, `match:opponent_submitted`, `match:opponent_disconnected`, and `match:opponent_reconnected`.

Lobby REST helpers also require authentication:

| Endpoint | Purpose |
|----------|---------|
| `GET /lobby/players` | Online lobby players |
| `GET /lobby/stats` | Lobby summary stats |
| `GET /lobby/concepts` | Concepts available for challenge selection |

## Submissions

### Competitive Submit

```http
POST /submissions/submit
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "roundId": 100,
  "language": "cpp",
  "code": "#include <iostream>\nint main(){ std::cout << 42; return 0; }",
  "idempotencyKey": "optional-client-generated-key"
}
```

Competitive submissions are queued. The HTTP response confirms queueing:

```json
{
  "status": "queued",
  "submissionId": 500,
  "jobId": "123",
  "message": "Submission queued for execution."
}
```

The worker executes the job through the configured execution provider and emits the final result over Socket.io. Possible game-facing statuses include:

- `correct`
- `wrong`
- `error`
- `blocked`
- `unsupported_language`

Common blocked cases:

- reading phase is active
- round already ended
- winner already decided
- user has already submitted this round

### Submission Status

```http
GET /submissions/:submissionId/status
Authorization: Bearer <token>
```

Returns stored submission metadata and result data when available. Arena uses this route to recover queued or completed submission results if a Socket.io event is missed.

## Execution Preview

Preview execution runs code without creating an official submission or updating player progress.

```http
POST /execution/run
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "problemId": 1,
  "language": "cpp",
  "code": "#include <iostream>\nint main(){ std::cout << 42; return 0; }"
}
```

Preview traffic uses its own execution-preview rate limit.

## Practice

All practice routes require authentication.

| Endpoint | Purpose |
|----------|---------|
| `GET /practice/learning-path` | Curriculum levels, concepts, progress, unlocks, readiness |
| `GET /practice/recovery` | Top recovery practice items for skipped or attempted-unsolved problems |
| `GET /practice/problems/:conceptId` | Practice problems for a concept |
| `GET /practice/problem/:problemId` | Full practice problem details and visible test cases |
| `POST /practice/submit` | Execute a practice submission immediately |
| `POST /practice/skip` | Mark a problem skipped |
| `POST /practice/report` | Report a problem/content issue from practice |
| `GET /practice/progress` | Overall practice progress summary |

Practice submit:

```json
{
  "problemId": 1,
  "language": "cpp",
  "code": "#include <iostream>\nint main(){ std::cout << 42; return 0; }",
  "timeSpentSeconds": 95
}
```

Practice returns detailed feedback for learning. Correct responses include aggregate execution stats; incorrect responses may include visible test feedback and hints when hint rules allow it.

Practice recovery returns a small deterministic queue, currently capped by the service limit, from `user_practice_progress`. Items include skipped problems, attempted-unsolved problems, and high-attempt unsolved work. Each item includes concept/problem identifiers, display names, status, attempts, skip count, a human-readable reason, priority, and a route such as `/practice/:conceptId?problemId=:problemId`.

Practice skip accepts optional analytics fields:

```json
{
  "problemId": 1,
  "timeSpentSeconds": 42,
  "skipReason": "after_attempt"
}
```

## Dashboard

The player dashboard route requires authentication.

| Endpoint | Purpose |
|----------|---------|
| `GET /dashboard/summary` | Current user's progress summary, active match, recovery queue, and concept analytics |
| `GET /dashboard/history` | Current user's dashboard/history details where enabled by the controller |
| `GET /dashboard/recovery` | Dashboard recovery queue |
| `GET /dashboard/concept-insights` | Dashboard concept-insight payload |

The response is wrapped as `{ "success": true, "data": ... }`. `data.progress` includes the player's match record, ELO, XP/level progression, streaks, achievements, next action, match history, and practice summary. `data.activeMatch` is `null` or the active arena session summary. `data.recovery.items` contains recently attempted/skipped practice items, and `data.conceptAnalytics` contains weak-area and recommendation signals when available.

## User Analytics

Authenticated user analytics:

| Endpoint | Purpose |
|----------|---------|
| `GET /analytics/concepts` | Concept mastery, weak-area, and recommended-practice signals for the current user |

## Notifications

Notifications are in-app only. V1/V2 intentionally avoid browser push and email delivery so the product does not take on consent, unsubscribe, provider, bounce, retry, and off-app privacy concerns before users need them.

All notification routes require authentication.

| Endpoint | Purpose |
|----------|---------|
| `GET /notifications` | List the current user's notifications. Supports `limit`, `offset`, `unread=true`, and `type` filters |
| `GET /notifications/unread-count` | Return the current user's unread notification count |
| `PATCH /notifications/:notificationId/read` | Mark one notification as read |
| `PATCH /notifications/read-all` | Mark all current-user notifications as read |
| `GET /notifications/preferences` | Return current-user notification preferences |
| `PUT /notifications/preferences` | Update current-user in-app notification preferences |

Current notification events include match results, challenge received, match ready, achievement unlocked, concept completed, admin system announcements, and account updates.

The frontend surfaces notifications in the player bell, `/notifications`, and the admin topbar inbox. Admins can open `/notifications?type=system_announcement` or `/notifications?type=account_updated` from the admin inbox filters to review system/account notices without switching to the player layout.

## Problems

There is no active general `/api/problems` route in the current product API. Problem access is intentionally routed through:

- practice routes for learners,
- admin routes for content management,
- match/round state routes for active arena problems.

The legacy general problem route was removed because no current frontend path used it and it risked confusing active API ownership.

## Rounds and Sessions

```http
GET /rounds/:roundId/state
GET /sessions/:sessionId
```

These routes are currently mounted without route-level `authMiddleware`; do not expose sensitive details through them unless route protection is added or confirmed at the controller boundary.

Round state is authoritative by timestamp:

- before `reading_end_time`: `reading`
- before `end_time`: `coding`
- after `end_time`: `ended`

## Admin

All admin routes require authentication and admin privileges.

| Endpoint Area | Routes |
|---------------|--------|
| Stats | `GET /admin/stats` |
| Concepts | `GET/POST /admin/concepts`, `PUT/DELETE /admin/concepts/:id` |
| Levels | `GET/POST /admin/levels`, `PUT/DELETE /admin/levels/:id` |
| Problems | `GET/POST /admin/problems`, `PUT/DELETE /admin/problems/:id`, `GET /admin/problems/archived`, `PUT /admin/problems/:id/restore` |
| Content Reports | `GET /admin/content-reports`, `PUT /admin/content-reports/:id/status` |
| Problem Readiness | `GET /admin/problems/:id/readiness` |
| Test Cases | `GET/POST /admin/problems/:problemId/test-cases`, `PUT/DELETE /admin/test-cases/:id` |
| Tags | `GET /admin/tags` |
| Learner Support | `GET /admin/learner-support/queue`, `GET /admin/learner-support/users/:id`, `POST /admin/learner-support/users/:id/notes` |
| Users | `GET /admin/users`, `GET /admin/users/:id`, `PUT /admin/users/:id/role`, `PUT /admin/users/:id/toggle-admin`, `PUT /admin/users/:id/toggle-disable` |
| Sessions | `GET /admin/sessions`, `GET /admin/sessions/:id`, `POST /admin/sessions/:id/end` |
| Analytics | `GET /admin/analytics/overview`, `GET /admin/analytics/problems`, `GET /admin/analytics/practice`, `GET /admin/analytics/rewards`, `GET /admin/analytics/decision`, `GET /admin/analytics/engagement` |
| Settings | `GET/PUT /admin/settings` |
| Import | `POST /admin/problems/bulk` |
| Bulk Archive | `PUT /admin/problems/bulk/archive` |
| Audit Logs | `GET /admin/audit-logs` |
| Notifications | `POST /admin/notifications/announcements`, `POST /admin/notifications/cleanup` |

`GET /admin/users/:id` includes a read-only `rewardLedger` summary with reward totals, event-type breakdowns, and the 25 most recent reward events for support review.

`GET /admin/analytics/rewards` returns platform-level reward economy visibility: total XP/points awarded, reward event count, rewarded user count, achievement unlock count, event-type breakdowns, top XP earners, achievement unlock counts, and recent reward events.

Admin problem deletion is implemented as soft archive. `DELETE /admin/problems/:id` sets `archived_at`, `archived_by`, and `archive_reason` on the existing `problems` row, hides it from active problem lists and problem selection, and keeps related submissions, sessions, tags, test cases, and audit history. `GET /admin/problems/archived` lists those archived rows for recovery. `PUT /admin/problems/:id/restore` clears the archive fields so the problem returns to active content flows. Archive, bulk archive, and restore require admin step-up authentication and write audit events.

Admin audit filters:

```http
GET /admin/audit-logs?category=security&severity=warning&status=success
```

Admin notification announcements create in-app `system_announcement` notifications for the selected audience. Cleanup deletes old read notifications according to the request's retention window while preserving unread notifications.

## Error Format

Most errors use:

```json
{
  "success": false,
  "message": "Human-readable message",
  "error": "ERROR_CODE"
}
```

Some centralized errors may include an `error` object with `message`, `code`, and `statusCode`.

Auth/session-specific errors include:

| Code | Meaning |
|------|---------|
| `ACCOUNT_DISABLED` | The account has been disabled and cannot continue |
| `AUTH_VERSION_STALE` | The user's role or account status changed; the token must be refreshed |
| `LOGIN_LOCKED` | Too many failed login attempts; wait for `retry_after_seconds` before trying again |
| `SESSION_IDLE_EXPIRED` | The refresh session was revoked because the account was inactive too long |
| `REFRESH_TOKEN_INVALID` | Refresh token is missing, expired, revoked, or invalid |
| `REFRESH_TOKEN_REUSE_DETECTED` | An old rotated refresh token was reused; the token family was revoked |

## Rate Limits

Defaults are configured in `backend/config/env.js`.

| Area | Default Limit | Default Window |
|------|---------------|----------------|
| General API | 1000 requests | 15 minutes |
| Auth | 10 requests | 1 minute |
| Submissions | 30 requests | 1 minute |
| Execution preview | 120 requests | 1 minute |

Health endpoints are outside the general user quota. Auth routes and code execution/submission routes use their own stricter traffic lanes. Hitting a limit returns HTTP `429` with a JSON body and rate-limit headers that clients should use for backoff.

Failed-login lockout is separate from route rate limiting. By default, five failed attempts for the same login identifier and IP address within ten minutes create a fifteen-minute lockout. Lockout responses use HTTP `423` and include retry metadata.

## Language Support

Current production support is C++ only:

```env
SUPPORTED_LANGUAGES=cpp
```

Execution providers may have other runtimes installed or technically available, but they are not production-supported until the UI, harnesses, content, tests, and admin workflows are complete for that language.
