# Performance Follow-Up Checklist

This checklist tracks the measured frontend/backend performance work after the backend normalization project. Delete it once the listed follow-up work is complete and reflected in permanent docs.

## Completed In Current Pass

- [x] Audited high-traffic backend query paths:
  - Dashboard summary and active match.
  - Profile/export support through account and dashboard summary reads.
  - Notifications list, unread count, preference reads, and cleanup.
  - Practice learning path, problem list, problem detail, submit, skip, and recovery.
  - Lobby concepts and in-memory lobby state.
  - Admin users, sessions, problems, content reports, and audit logs.
- [x] Confirmed stable read-model caching already exists for:
  - Published practice learning path.
  - Lobby concept counts.
  - Admin concepts, levels, and tags.
  - Settings map and admin settings rows.
- [x] Added active query-path indexes in `production_v24_query_path_indexes.sql`.
- [x] Updated `livecode v6.sql` so fresh databases include the same query-path indexes.
- [x] Extended `phase2ExplainQueries.js` to cover active match, content report, and audit-log paths.
- [x] Ran a frontend production build to capture current chunk sizes.
- [x] Applied `production_v24_query_path_indexes.sql` locally.
- [x] Ran `phase2ExplainQueries.js` after migration.
- [x] Reduced routine backend test output noise through Jest `silent` mode and a silent structured logger in `NODE_ENV=test`, with `JEST_SHOW_CONSOLE=1` available for console debugging.

## Current Frontend Bundle Snapshot

From `npm run build` in `frontend`:

- Main shared JS: `index-*.js` around 222.56 kB raw / 71.76 kB gzip.
- API shared chunk: around 47.28 kB raw / 18.04 kB gzip.
- Heavier isolated route chunks:
  - `AdminAnalytics`: around 33.81 kB raw / 6.31 kB gzip.
  - `Arena`: around 32.29 kB raw / 10.58 kB gzip.
  - `AdminProblemEditor`: around 20.61 kB raw / 5.30 kB gzip.
  - `PracticeArena`: around 18.66 kB raw / 5.84 kB gzip.

The heavy workspace/admin pages are already lazy-loaded. The next goal is to reduce shared bootstrap weight and avoid preloading heavyweight routes too early.

## Query-Plan Notes From This Pass

- Dashboard practice stats use `idx_upp_user_status_problem`.
- Admin problems search uses `idx_problems_active_created` for active/recent ordering.
- Admin sessions with status filtering use `idx_sessions_status_created`.
- Notification unread count uses `idx_notifications_user_unread`.
- Practice problem detail uses the unique `(user_id, problem_id)` progress key.
- Admin user search still scans on local data because it uses leading-wildcard search across username/email. Revisit later with minimum search length, prefix search, or full-text search if user volume grows.
- Content report status/category filtering has a matching index available, but the local optimizer still chose the older status/date index on tiny sample data. Recheck on staging-sized data before adding more indexes.
- Audit-log recent listing has a matching created/date index available, but local sample size is too small for MySQL to prefer it. Recheck with realistic audit volume.
- Practice learning path scans `concepts`, but this is a small reference table and already cached.

## Remaining Work

- [ ] Run `npm run db:migrate` against staging/production during deployment and confirm `production_v24_query_path_indexes.sql` applies cleanly there.
- [ ] Run `node scripts/phase2ExplainQueries.js` against staging-sized data and record which indexes the database chooses.
- [ ] If EXPLAIN still shows table scans on large tables, adjust indexes based on observed plans rather than adding broad speculative indexes.
- [ ] Audit dashboard backend composition for duplicate reads:
  - `getDashboardSummary`.
  - `getUserProgressSummary`.
  - `getLearnerProgressOverview`.
  - `recommendationService.getUserNextAction`.
- [ ] Consider a compact dashboard read model if dashboard latency grows with user activity history.
- [ ] Audit admin sessions detail for N+1 submission loading per round.
- [ ] Add pagination to archived problems if archived volume grows.
- [ ] Add pagination or stronger server-side filtering to any admin list that can grow beyond a few hundred rows.
- [ ] Review frontend route preloading:
  - Keep Arena and Practice Arena isolated.
  - Avoid preloading admin-heavy pages until the authenticated user is confirmed admin.
  - Consider preloading only likely next learner routes after dashboard settles.
- [ ] Reduce the shared frontend `index` chunk if it grows:
  - Check shared imports from layout/context files.
  - Keep Monaco/code editor imports out of learner/admin shell code.
  - Avoid importing route-only helpers in global providers.
- [ ] Perform a React render audit with DevTools profiler:
  - Auth context.
  - Notification context.
  - Header.
  - Dashboard.
  - Lobby.
  - Practice Learning Path.
  - Profile.
- [ ] Split notification context if broad re-renders appear:
  - One context for unread/toast state.
  - One context for notification list/preferences actions.
- [ ] Replace remaining direct backend `console.*` calls in controllers/services with structured logger calls where useful.
- [ ] Keep script/CLI logging as console output; it is appropriate for operator-facing commands.

## Best Next Step

Apply the migration locally, run the EXPLAIN script, and use the resulting plans to decide whether dashboard composition or admin sessions detail is the next highest-value backend optimization.
