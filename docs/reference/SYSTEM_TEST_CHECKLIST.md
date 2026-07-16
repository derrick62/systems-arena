# System Test Checklist

Use this checklist after database, execution, arena, practice, or admin changes.

## Fresh Reset Test

```bash
cd backend
npm run db:init
npm run db:migrate
npm run db:migrate -- verify
npm run db:verify
```

The seed file intentionally does not create default accounts. Create accounts through the UI.

For existing databases, `db:init` preserves the complete schema and data. Run `npm run db:migrate -- dry-run` before applying pending migrations.

## Curriculum Integrity Test

```bash
cd backend
npm run curriculum:audit:v7
```

This loads the v6 schema and v7 seed into a disposable audit database, checks prompt/test-case integrity, and verifies reference C++ solutions against every seeded problem.

## Execution Test

1. Start configured execution providers.
   - Piston: `curl http://localhost:2000/api/v2/runtimes`
   - isolated runner: `curl http://localhost:4010/health/ready`
2. Confirm `gcc=10.2.0` is installed.
3. Start backend and frontend.
4. Submit a simple C++ solution in Practice.
5. Submit a simple C++ solution in Arena.
6. If `EXECUTION_ENGINE=auto`, temporarily stop the first configured provider in staging and confirm availability fallback uses the next provider.

## Admin Test

1. Log in as an admin account.
2. Open Admin Dashboard.
3. Confirm admin stats load.
4. Open Operations.
5. Confirm readiness, dependency cards, queue counts, worker visibility, uptime, and manual refresh render.
6. Open Audit Logs.
7. Make a harmless admin mutation in staging, then confirm the audit row appears.
8. Open Problems.
9. Confirm filters, health chips, tests, status, and actions align correctly.
10. Check a problem readiness endpoint from the browser or API client.
11. Open Admin Profile.
12. Switch to Player View and back to Admin Console.

## Player Test

1. Register a normal account.
2. Open Dashboard and follow Current Mission.
3. Complete a practice problem.
4. Skip or unsuccessfully attempt a different practice problem.
5. Open Dashboard and confirm recovery practice can appear as the current mission.
6. Open Practice Learning Path and confirm the affected concept can show a recovery signal.
7. Follow the recovery route and confirm it opens the intended practice problem when a `problemId` is present.
8. Open Profile and confirm practice progress appears.
9. Enter Compete, challenge or wait for a match, and submit a solution.

## Learning Loop Review Test

Use this after changes to practice, mastery, recommendations, match review, or dashboard/profile UX.

1. Create or use two normal learner accounts.
2. With one learner, create at least one skipped or attempted-unsolved practice problem.
3. Confirm `GET /api/practice/recovery` returns a recovery item with `conceptId`, `problemId`, `reason`, `route`, and `priority`.
4. Confirm Dashboard prioritizes the recovery action before general practice.
5. Complete or play a match that reaches Match Result.
6. Refresh Match Result or directly open the result route with its `sessionId`.
7. Confirm `GET /api/match/:sessionId/review` returns result, player/opponent summaries, round outcomes, totals, `recommendedPractice`, and `nextAction`.
8. Confirm a non-participant cannot read the match review unless the account has admin privileges.
9. Confirm the recommended practice route opens Practice without losing the target concept/problem.
10. Confirm Profile still reads as a growth record rather than duplicating every Dashboard signal.

## Frontend Build

```bash
cd frontend
npm.cmd run build
```

Expected current behavior:

- The Vite build should complete cleanly.
- `frontend/build/index.html` and `frontend/build/assets/` should exist.
- `frontend/build/monaco/vs/` should exist because Monaco is still loaded from local static assets.
- Browser smoke testing should confirm the Practice and Arena editors load without missing asset errors.

## Automated Test Baseline

Backend:

```bash
cd backend
npm.cmd test -- --runInBand
```

Current baseline: 9 suites / 66 tests passing.

Frontend:

```bash
cd frontend
npm.cmd test -- --watchAll=false
```

Current baseline: 2 suites / 9 tests passing.

## Scale-Readiness Smoke

Only run this when testing multi-instance API deployment:

1. Set `SOCKET_REDIS_ADAPTER_ENABLED=true`.
2. Start Redis.
3. Start two backend API instances on separate ports.
4. Connect two browser clients through the load balancer.
5. Verify lobby presence, challenge flow, match room events, submissions, reconnect, and forfeit events cross instances.
