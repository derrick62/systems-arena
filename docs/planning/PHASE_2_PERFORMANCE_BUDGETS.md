# Phase 2 Performance Budgets

These are the first enforceable targets for Phase 2 performance work.

## Backend

- Dashboard summary: under 200ms server time locally.
- Admin table endpoints: page size must stay at or under 100 rows.
- Admin users/problems/sessions: warn when over 350ms server time locally.
- Notifications reads: warn when over 250ms server time locally.
- Practice read endpoints: warn when over 350ms server time locally.
- Execution preview: warn when over 1200ms server time locally.

## Frontend

- Normal-player initial load must not include admin route chunks.
- Monaco/editor-heavy chunks should only load on arena or editor pages.
- Role preloading happens after first paint:
  - Player: Practice, Lobby, Notifications.
  - Admin: Admin Users, Problems, Sessions, Notifications.
  - Arena: preload only after match intent, currently when entering Lobby.

## Query Review

Run `node scripts/phase2ExplainQueries.js` from `backend` before and after index changes.
Use representative IDs through environment variables when needed:

```bash
EXPLAIN_USER_ID=1 EXPLAIN_CONCEPT_ID=1 EXPLAIN_PROBLEM_ID=1 node scripts/phase2ExplainQueries.js
```
