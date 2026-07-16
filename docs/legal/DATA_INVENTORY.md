# LiveCode Arena Internal Data Inventory

**Effective date:** July 5, 2026
**Version:** 2026-07-05
**Internal use only**

| Data Domain | Examples | Purpose | Primary Storage | Access |
| --- | --- | --- | --- | --- |
| Identity | username, email, user ID | account creation, login, display identity | MySQL `users`, user domain tables | user, support/admin by role |
| Credentials | password hashes, reset-token hashes, refresh-token hashes | authentication and session security | MySQL auth/security tables, HTTP-only refresh cookie | system only; limited admin metadata |
| Learning activity | practice attempts, progress, XP, streaks, recommendations | learning path, dashboard, rewards | MySQL progress/reward/submission tables | user, support/admin by role |
| Competition activity | sessions, rounds, match outcomes, lives, ELO, forfeits | arena recovery, scoring, leaderboard integrity | MySQL sessions/rounds/stats | participants, support/admin |
| Submitted code | C++ source, compile/run status, test outcome summaries | grading, recovery, support, anti-abuse | MySQL submissions and execution queues | submitting user, system, limited support/admin |
| Execution telemetry | timeouts, memory limits, runner status, errors | operations and abuse detection | logs, queue metadata, monitoring | operations/admin |
| Security events | login failures, lockouts, request IDs, IP, user agent | account protection and incident review | MySQL security tables, logs | operations/admin |
| Admin actions | role changes, content edits, settings updates, disable events | accountability and audit review | MySQL `admin_audit_logs` | admins by role |
| Preferences | notification settings, profile privacy, onboarding, legal acceptance | user controls and compliance evidence | MySQL user preference/legal tables | user, support/admin by role |
| Communications | password reset, verification, support/admin notices | account recovery and service messages | email provider, MySQL notifications | recipient, support/admin |
| Backups | database dumps, restore artifacts | disaster recovery | encrypted backup storage | operations only |

## Sensitive Handling Rules

- Do not log passwords, JWTs, refresh tokens, reset tokens, runner API keys, or secrets.
- Do not store full submitted code in admin audit metadata.
- Keep execution services private or protected by runner API keys.
- Use least-privilege database credentials in production.
- Review processors before sending production user data to any new service.
