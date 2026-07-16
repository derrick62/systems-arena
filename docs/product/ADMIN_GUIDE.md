# LiveCode Arena Admin Guide

This guide is for administrators who manage content, users, sessions, analytics, and platform readiness.

## Admin Mental Model

The admin console is organized by workflow:

| Area | Purpose |
|------|---------|
| Dashboard | Lightweight operations cockpit and next action. |
| Admin Profile | Operator identity, admin shortcuts, player/admin mode switching. |
| Problems | Main content quality workspace. |
| Concepts | Curriculum topic management. |
| Levels | Curriculum progression structure. |
| Users | User lookup, account status, and role management when permitted. |
| Deletion Requests | Review queue for requested account deletion/anonymization. |
| Sessions | Arena and match activity review. |
| Analytics | Platform, problem, practice, and competition evidence. |
| Operations | System readiness, dependency health, queue status, worker visibility, and uptime. |
| Audit Logs | Sensitive admin mutation history with category, severity, and status filters. |
| Import | Bulk content creation. |
| Settings | Platform configuration surface. |

The admin dashboard should not hold every detail. Use sidebar pages for deep work. The sidebar and dashboard are role-aware: admins only see areas their current role is allowed to access.

## Admin Roles

LiveCode Arena uses scoped admin roles instead of treating every admin as an unrestricted operator.

| Role | Intended use |
|------|--------------|
| Owner | Full platform stewardship, including role assignment and sensitive account actions. |
| Content Manager | Curriculum, concepts, levels, problems, test cases, imports, and content analytics. |
| Support | User support, session review, account status actions, and operational investigation. |
| Viewer | Read-only operational visibility where access is granted. |

Role changes are security-sensitive. When an admin changes another user's role, the backend increments that user's `auth_version`, emits a role-update event to active sockets, and forces stale HTTP/Socket.io sessions to refresh.

## Access Admin Console

1. Log in as an admin.
2. From the player header, choose **Admin Console**.
3. The admin layout opens with a topbar and sidebar.
4. Use **Player View** when you need to test the learner journey.
5. Use **Admin Profile** for operator identity and admin shortcuts.

## Admin Dashboard

The dashboard is a small command center.

It shows:

- **Next admin move**: the most urgent workflow.
- **Catalog Readiness**: overall content quality score.
- **Competition Depth**: competitive, practice, and assessment coverage.
- **Critical Blockers**: missing visible tests, missing secret tests, invalid function problems.
- **Platform Pulse**: active sessions, users, problems, and concepts.

Use the dashboard to decide where to go next, not to do all admin work.

## Operations

Operations is the admin-facing system health page.

Use it to:

- Check whether the API is ready for traffic.
- Inspect database, Redis, execution-provider, queue, and worker health.
- Review submission queue counts for waiting, active, delayed, completed, and failed jobs.
- Confirm API uptime and visible submission workers.
- Refresh status during incidents or event operations.

External monitoring tools should still poll `/health/ready`; Operations is the human view for admins.

## Audit Logs

Audit Logs shows sensitive admin actions such as content changes, test case changes, user role/status changes, settings updates, bulk imports, session force-ends, and level changes.

Each audit entry is classified by:

- `category`: security, content, import, session, settings, or system
- `severity`: info, warning, or critical
- `status`: success or failed

Use it to answer:

- who made an admin change
- what entity was changed
- when the change happened
- which operational action caused it

Audit metadata is intentionally compact and must not contain secrets, passwords, JWTs, or full submitted code.

## Admin Profile

Admin Profile is separate from Player Profile.

Use it for:

- Confirming your admin identity.
- Switching to Player View.
- Opening Player Profile.
- Jumping to Problems, Analytics, Sessions, and Users.
- Logging out.

This separation keeps player progress/history out of the admin operating surface.

## Problems Workspace

Problems is the primary content operations page.

Use it to:

- Search problems.
- Filter by concept, difficulty, type, or health.
- Open review chips for common content issues.
- Open the dedicated problem editor.
- Archive problems that should leave active use.
- Open Archived Problems to review and restore soft-deleted content.
- Check whether a problem has visible tests, secret tests, tags, hints, and explanations.

The table columns are:

| Column | Meaning |
|--------|---------|
| Title | Problem title and editor entry point. |
| Concept | Curriculum concept attached to the problem. |
| Type | Practice or competitive. |
| Difficulty | Easy, Medium, or Hard. |
| Tags | Skill/pattern labels. |
| Tests | Visible and secret test counts. |
| Status | Content health flags or Ready. |
| Actions | Edit and Archive controls. |

On smaller screens, lower-priority columns are hidden so the core workflow remains usable without horizontal scrolling.

### Archive and Restore Problems

Problem deletion in the admin console is a soft archive, not a hard database delete.

When an admin archives a problem:

- The `problems` row stays in the database.
- `archived_at` is set if it was empty.
- `archived_by` records the admin user ID if it was empty.
- `archive_reason` records the reason if it was empty.
- Active problem lists filter it out with `archived_at IS NULL`.
- Practice and arena selection no longer use it.
- Historical submissions, sessions, progress, tags, test cases, and audit context remain intact.
- An admin audit event is recorded.

When an admin restores a problem from **Archived Problems**:

- `archived_at`, `archived_by`, and `archive_reason` are cleared.
- The problem returns to the active admin problem list.
- It can be selected again by learner and arena flows that use active problems.
- Historical records are not changed or recreated.
- A `problem.restore` audit event is recorded.

Restoring a problem is a sensitive action. The admin must confirm their password through step-up authentication before the restore request is accepted.

## Create or Edit Problems

Problem creation uses `/admin/problems/new`. Editing uses `/admin/problems/:id/edit`.

When creating/editing a problem, make sure it has:

- Clear title and description.
- Correct concept and level.
- Correct type: practice or competitive.
- Difficulty and estimated effort that match the task.
- Visible tests for learner trust.
- Secret tests for assessment quality.
- Tags for curriculum balance.
- Hint, explanation, learning goal, and pattern type where applicable.
- Valid function signature when using function format.

Competitive problems should be assessment-grade. Practice problems should teach the pattern without giving away competition answers.

Problem readiness can be checked through the admin readiness endpoint. Concept publishing is blocked when linked problems are missing core execution readiness such as visible tests, secret tests, or function metadata.

## Test Cases and Secret Tests

Visible tests help learners understand failures. Secret tests protect quality.

A production-ready problem should usually have:

- At least one visible test.
- At least one secret test.
- Expected output that exactly matches normalized stdout.
- Edge cases that validate the intended concept.

If a problem has no visible or secret tests, it is a judging blocker.

## Concepts and Levels

Use Concepts and Levels to shape the curriculum.

- **Levels** organize progression.
- **Concepts** describe teachable units.
- Problems attach to concepts.
- Practice progress feeds arena readiness.

Good concepts are clear, focused, and connected to competition skills.

Concepts and levels are edited on dedicated pages:

- New concept: `/admin/concepts/new`
- Edit concept: `/admin/concepts/:id/edit`
- New level: `/admin/levels/new`
- Edit level: `/admin/levels/:id/edit`

The list pages should stay focused on scanning, deleting when safe, and opening the right editor.

## Users

Use Users to:

- Search accounts.
- Review user status.
- Open user detail pages.
- Inspect user activity and account health.

Admin user management should be careful and auditable. Avoid disabling, enabling, or changing roles unless there is a clear operational reason. Users without role-management privilege should not see role assignment controls.

## Deletion Requests

Use Deletion Requests to review account-deletion requests created from Profile Security.

Available admin outcomes:

- **Approve deletion**: anonymizes identifying account fields, revokes sessions, preserves non-identifying match integrity, and records completion metadata.
- **Reject/resolve**: closes the request with review metadata when deletion should not proceed yet.
- **Anonymize**: applies anonymization when the operational need is to remove identity while retaining platform integrity.

Deletion requests create admin notifications and audit/activity evidence. Review notes are captured in the app, not through browser prompts. Treat this queue as sensitive account lifecycle work and avoid resolving a request without a clear note.

## Sessions

Use Sessions to review arena activity.

Typical tasks:

- Check active or completed sessions.
- Inspect match state.
- Investigate stalled or unusual matches.
- Confirm competition flow is working.

If players report arena issues, start with Sessions and backend logs.

## Analytics

Use Analytics for evidence:

- Problem success rates.
- Submission patterns.
- Practice engagement.
- Top users or activity.
- Curriculum balance.

Analytics should inform content improvement, not replace human review.

## Import

Use Import for bulk content creation.

Before importing:

- Validate JSON/CSV format.
- Confirm concepts exist or are included.
- Include visible and secret tests where possible.
- Review imported problems in Problems afterward.

Imported content should still pass the same quality bar as manually-created content.

## Settings

Settings is the place for platform-level configuration exposed by the app. Treat changes here as operational changes and test them carefully.

Current settings cover:

- progressive arena timing by curriculum level
- difficulty multipliers
- lives per player and rounds per match
- practice progression mode
- arena problem-selection mode

Settings changes are protected by admin step-up authentication and apply to new matches only. Existing matches keep the timing and rule state they were created with.

On mobile, Settings is designed as a compact operational form: summary cards stack first, timing rows become labeled cards, and secondary rule controls stack vertically so admins can safely review or adjust values without horizontal page scrolling.

## Content Quality Checklist

Before marking content as ready:

- [ ] Title is clear.
- [ ] Prompt is unambiguous.
- [ ] Concept is correct.
- [ ] Difficulty is appropriate.
- [ ] Tags describe actual skills.
- [ ] Visible tests demonstrate expected behavior.
- [ ] Secret tests cover edge cases.
- [ ] Hint supports learning without solving the problem.
- [ ] Explanation teaches the pattern after submission.
- [ ] Practice/competition type is correct.

## Recommended Admin Workflow

1. Open Admin Dashboard.
2. Follow Next Admin Move.
3. Fix critical blockers in Problems.
4. Review content quality filters.
5. Check Analytics for weak content.
6. Review Sessions if arena behavior looks suspicious.
7. Switch to Player View to test the experience.
