# UX, Auth, And Compliance State

**Last updated:** July 10, 2026

This document records the current product and engineering posture for user-facing polish, account lifecycle controls, legal/compliance surfaces, and operational feedback rules.

## User Feedback Rules

LiveCode Arena now treats feedback by consequence:

- **Inline validation** is used for form fields, password rules, missing code, unsupported actions, and other issues the user can fix immediately.
- **Toast-style transient feedback** is delivered through the application-wide toast queue for low-risk confirmations, action failures, realtime challenge arrival, match readiness, saved preferences, and one-off action completion. The queue is fixed in the viewport, exposes at most three messages, and does not require scrolling.
- **Persistent in-page messages** are used when the user may need to read, retry, or reference the outcome, such as failed login, failed save, failed export, match review recovery, and account security actions.
- **Modal confirmation** is used for actions that are destructive, hard to undo, or can erase work, including account lifecycle actions, admin force actions, arena forfeit, language switching after custom code, and submitting unchanged starter code.
- **Admin notifications** are reserved for operationally meaningful events: deletion requests, self-deactivation, suspicious auth events, content reports, and high-risk account/security actions.

The frontend should route visible API failures through `getErrorMessage` in `frontend/src/utils/errorHandling.js`. Visible application errors should not expose stack traces, framework internals, raw SQL, file paths, or implementation details. When the backend provides a request ID, details panels may show it for support/debugging.

## Error Contract

Backend API errors use a consistent JSON shape:

```json
{
  "success": false,
  "message": "User-safe message",
  "error": "MACHINE_READABLE_CODE",
  "requestId": "optional-request-id",
  "details": "optional operational details"
}
```

The global Express error handler hides stack traces from API responses in all environments. Unexpected 500 errors return generic product copy. Operational 4xx errors may include safe details when needed for validation or user correction.

Frontend API handling adds:

- network copy for unreachable backend errors;
- request deduplication copy for repeated clicks;
- automatic session-refresh retry for authenticated routes;
- clean redirect-to-login copy for expired, disabled, or stale sessions;
- sanitized server-error copy with request ID when available.

## Session And Inactivity Posture

The inactivity policy is deliberately less aggressive than before:

- frontend idle logout default: **180 minutes**;
- frontend idle warning default: **120 seconds**;
- refresh-token idle timeout default: **240 minutes**;
- admin step-up default: **10 minutes**.

Rationale: LiveCode Arena has long-running learning, coding, and admin review workflows. Short inactivity windows can feel hostile and can cause avoidable data loss. Admin step-up remains short because sensitive admin actions need fresher proof than ordinary app usage.

Operational note: deployments can still tune these values through environment variables. Any shorter value should be tested against arena matches, practice writing, and admin review sessions.

## Account Deletion Workflow

User-facing request path:

1. The user requests deletion from Profile Security.
2. The account is marked with `deletion_requested_at`.
3. The active user is signed out immediately and refresh sessions are revoked.
4. Admins receive a persistent admin notification.
5. An audit/activity trail records the action.

Admin review path:

1. Admin opens the dedicated deletion-request queue.
2. Admin chooses approve deletion, reject/resolve, or anonymize.
3. Review notes are captured through an in-app modal rather than a browser prompt.
4. Approved deletion anonymizes identity fields, revokes sessions, preserves non-identifying match/platform integrity, and records completion metadata.
5. Rejected/resolved requests retain the account with review metadata.

Deletion is intentionally review-based rather than immediate hard-delete because the platform needs to preserve non-identifying match integrity, abuse/security records, legal evidence, and operational auditability.

## Legal And Compliance Surfaces

Public/user-facing documents:

- Privacy Policy
- Terms of Use
- Acceptable Use Policy
- Intellectual Property Policy
- Data Retention Policy

Internal-only compliance evidence:

- Internal Data Inventory

Signup acceptance copy should remain concise:

> I agree to the Terms of Use and acknowledge the Privacy Policy, Acceptable Use Policy, Intellectual Property Policy, and Data Retention Policy.

The system records the effective versions behind the scenes. The internal data inventory should not be exposed to normal users as a public legal page.

## Clean Install Database Expectations

Fresh database installs should include:

- legal policy/version acceptance tables;
- account lifecycle and deletion-review fields/tables;
- admin notifications and audit/activity tables used for deletion, self-deactivation, suspicious auth events, content reports, and high-risk account/security actions;
- refresh-session/token metadata needed for single-device and all-device sign-out;
- normalized user account/security/preferences/lifecycle tables.

The clean baseline SQL is `backend/config/db_versions/working_version/livecode v6.sql`. Existing databases should use checksum-tracked migrations through `backend/config/db_versions/working_version/production_v*.sql` and `npm run db:migrate`.

## Admin Notification Policy

Use persistent admin notifications for:

- account deletion requests;
- user self-deactivation;
- suspicious authentication events such as lockout/rate-limit patterns;
- content reports;
- high-risk account/security actions.

Avoid persistent admin notifications for routine successes, simple profile edits, standard login/logout, ordinary practice progress, and expected match lifecycle events. Those belong in inline UI feedback, transient toast copy, activity logs, or audit logs depending on importance.

Player challenge-received and match-ready events are socket-driven, toast-only events. They are not inserted into `notifications`, do not affect unread counts, and are removed from the notification-center filters. The incoming challenge action card and match countdown remain transient workflow state.

## Current Verification Standard

For this area, a safe release should include:

- backend error-handler tests;
- auth/session tests around refresh, logout-all, disabled/stale auth, and deletion requests;
- frontend tests for error-message sanitization and key auth flows;
- frontend production build;
- backend lint/test pass;
- migration plan check for clean migration ordering;
- CI application of the current upgrade migration against a controlled pre-migration fixture;
- strict zero-pending/checksum verification after migration.

If one of these cannot run in the local environment, record that explicitly in the handoff or release notes.
