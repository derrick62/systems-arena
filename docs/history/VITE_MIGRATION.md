# Vite Migration Record

**Document Version:** 3.0  
**Date:** June 2026  
**Status:** Implemented  
**Scope:** Frontend build system migration from Create React App production builds to Vite

---

## Summary

LiveCode Arena's frontend now uses Vite for development and production builds.

The migration was completed as a focused infrastructure hardening task. It did not change backend APIs, database schema, Socket.io contracts, product flows, or user-facing behavior.

Current frontend command behavior:

```bash
cd frontend
npm start      # Vite dev server
npm run build  # Vite production build
npm run ci     # Jest tests, then Vite build
```

The frontend test suite still uses Jest through `react-scripts`. That is intentional. Build tooling was migrated first; test-runner migration is deferred until it can be handled as its own controlled cleanup.

---

## What Changed

Implemented changes:

- Added Vite and `@vitejs/plugin-react`.
- Added `frontend/vite.config.js`.
- Added Vite root HTML at `frontend/index.html`.
- Switched `npm start` to `vite`.
- Switched `npm run build` to `vite build`.
- Kept `frontend/build/` as the production output directory.
- Moved frontend runtime configuration behind `frontend/src/config/env.js`.
- Updated API, Socket.io, idle logout, and Monaco code to read from `appEnv`.
- Kept Monaco on the existing local static asset path.
- Removed CRA-only build wrapper script.
- Removed the `react-dev-utils` patch script and postinstall patching.
- Removed the old CRA `proxy` field from `frontend/package.json`; Vite owns the dev proxy now.

Intentionally retained:

- `react-scripts`, because Jest still runs through it.
- Jest and React Testing Library test files.
- `frontend/scripts/copyMonacoAssets.js`, because Monaco is a core editor dependency and should stay stable during this migration.
- Legacy `REACT_APP_*` fallbacks in the frontend env helper during transition.

---

## Current Architecture

Frontend development:

```text
npm start
  -> copy Monaco static assets
  -> Vite dev server on localhost:3000
  -> Vite proxy sends /api and /socket.io to localhost:5000
```

Frontend production build:

```text
npm run build
  -> copy Monaco static assets
  -> vite build
  -> frontend/build
```

Frontend CI:

```text
npm run ci
  -> react-scripts test --watchAll=false --coverage
  -> vite build
```

---

## Environment Variables

New deployments should use Vite-style browser variables:

```env
VITE_API_URL=https://your-api.example
VITE_SOCKET_URL=https://your-api.example
VITE_IDLE_LOGOUT_MINUTES=30
VITE_IDLE_WARNING_SECONDS=60
```

The compatibility helper still reads the legacy names:

```env
REACT_APP_API_URL
REACT_APP_SOCKET_URL
REACT_APP_IDLE_LOGOUT_MINUTES
REACT_APP_IDLE_WARNING_SECONDS
```

Those fallbacks are temporary compatibility support, not the preferred production standard.

Runtime configuration is centralized in:

```text
frontend/src/config/env.js
```

This keeps app code independent from direct Vite or CRA environment access.

---

## Files Changed

Primary build files:

- `frontend/package.json`
- `frontend/package-lock.json`
- `frontend/vite.config.js`
- `frontend/index.html`
- `frontend/src/index.js`

Runtime configuration:

- `frontend/src/config/env.js`
- `frontend/src/services/api.js`
- `frontend/src/context/SocketContext.jsx`
- `frontend/src/context/AuthContext.jsx`
- `frontend/src/components/CodeEditor/CodeEditor.jsx`

Build cleanup:

- removed `frontend/scripts/build.js`
- removed `frontend/scripts/patchReactDevUtils.js`
- updated `frontend/scripts/copyMonacoAssets.js`

Docs updated:

- `README.md`
- `docs/API.md`
- `docs/reference/DEBUGGING.md`
- `docs/DEPLOYMENT.md`
- `docs/planning/BASELINE_ANALYSIS.md`
- `docs/SECURITY.md`
- `docs/history/SYSTEM_EVOLUTION.md`
- `docs/reference/SYSTEM_TEST_CHECKLIST.md`

---

## Verification

Baseline before migration:

- Frontend Jest tests passed: 2 suites, 9 tests.
- CRA production build passed.

After migration:

```bash
cd frontend
npm run ci
```

Verified result:

- Jest tests passed: 2 suites, 9 tests.
- Vite production build passed.
- `frontend/build/index.html` was generated.
- `frontend/build/assets/` was generated.
- Monaco assets are copied into `frontend/public/monaco/vs` before build and emitted into `frontend/build/monaco/vs`.

Observed build impact:

- CRA baseline build took roughly 78 seconds in this environment.
- Vite build completed in roughly 2 to 5 seconds after migration.

---

## Manual Smoke Checks Required

Before merging or releasing, manually verify:

- Login works.
- Dashboard loads.
- Practice Learning Path loads.
- Practice Arena loads.
- Monaco editor loads and accepts typing.
- Ctrl + Enter submission still works.
- Practice submit button still works.
- Lobby loads.
- Challenge accept flow starts a match.
- Arena Socket.io connection works.
- Match Result loads.
- Profile and Profile Security load.
- Admin pages load for admin users.
- Browser console has no missing `/assets/*` or `/monaco/*` errors.

The automated build proves the bundle compiles. The smoke checks prove the runtime environment, static assets, API URL, Socket.io URL, and SPA fallback are correct.

---

## CI Status

No `.github/workflows/ci.yml` change was required.

The frontend job already runs:

```yaml
- name: Run frontend CI checks
  run: npm run ci
```

Because `frontend/package.json` now points `build` to Vite, CI automatically runs the Vite production build through the existing CI command.

Keep the frontend CI timeout at 15 minutes until multiple CI runs pass cleanly. Reducing the timeout can be done later as a small CI cleanup.

---

## Technical Debt Reduced

Removed or reduced:

- CRA production build dependency.
- custom CRA build wrapper.
- node_modules patching through `patchReactDevUtils.js`.
- postinstall patch side effect.
- hidden dev proxy behavior in `package.json`.
- direct frontend runtime dependency on scattered `process.env.REACT_APP_*` reads.

Still intentionally present:

- `react-scripts` for Jest.
- static Monaco copying.
- legacy `REACT_APP_*` fallbacks.

These are not accidental leftovers. They are controlled transition points.

---

## Deferred Cleanup

Do later, separately:

1. Migrate Jest to Vitest.
2. Remove `react-scripts` after tests no longer depend on it.
3. Decide whether Monaco should remain static or move to Vite-native loading.
4. Add bundle visualization if build-size tracking becomes important.
5. Reduce CI timeout after repeated clean runs.
6. Remove legacy `REACT_APP_*` fallbacks after deployment environments have moved to `VITE_*`.

---

## Production Notes

Production hosting must:

- serve `frontend/build`
- serve `/assets/*`
- serve `/monaco/*`
- fallback SPA routes to `index.html`
- proxy `/api` and `/socket.io` to the backend where applicable
- define frontend environment values with `VITE_*`

This migration should not affect MySQL 8.4 compatibility, backend routes, migrations, or Socket.io server behavior.
> **Historical migration record.** Use [Getting Started](../GETTING_STARTED.md) and the current `frontend/package.json` for active commands.
