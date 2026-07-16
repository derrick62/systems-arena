# System Analysis Report

> **Remediation update — 13 July 2026:** The original audit below is preserved as
> the point-in-time evidence that drove this work. The current implementation
> status is recorded in this section; statements later in the report such as
> “not presently deployment-ready” and “no tracked files were modified” describe
> the original review, not the remediated working tree.

## Remediation outcome

The system is back on its intended academic-product track at code level. The two
release blockers and the identified application-level P1 trust failures other
than hostile-code runner containment have been corrected. The architecture remains C++-first, learning-oriented, and
appropriate for controlled beta after the required CI and environment checks
pass. Unrestricted hostile-code public production still requires a host-level
network sandbox/private runner and operational evidence that cannot be created
inside application source code.

| Original finding | Current status | Implemented outcome |
|---|---|---|
| P0 deployment bootstrap/schema mismatch | Resolved | Clean install is idempotent, complete existing databases are preserved, partial schemas fail closed, migrations run before start, and strict verification blocks startup on drift. |
| P0 migration v28 partial-failure behavior | Resolved | Statement checkpoints, advisory locking, retry/resume behavior, checksum enforcement, and pre-v28/partial-v28 CI fixtures now cover clean and interrupted upgrades. |
| P1 admin role overreach | Resolved | A central permission matrix is enforced on every admin endpoint; inconsistent `is_admin`/`admin_role` states are rejected in code and by migration v29's database check constraint. |
| P1 runner containment | Reverted; unresolved for hostile public code | The launcher-based separate execution identity was reverted because the target host denied its privilege transition. The runner remains separated from the backend, API-key protected, and bounded by wall-time, output, and container-level Compose limits, but submitted binaries again run as the runner service account. Keep it controlled/private until host-enforced egress denial and stronger per-submission isolation are proven. |
| P1 client-controlled telemetry | Resolved | Socket events are rate-limited, acknowledgements must match a short-lived server-issued event for the same user, are one-time, and use server-owned session/round/submission identifiers. |
| P1 deletion retains identifiers | Resolved at application schema level | Anonymization now scrubs legal/security/activity/telemetry/audit identifiers, removes tokens and active sessions, redacts code/reports/free text, and no longer copies the old username/email into the approval audit. Legal review of retention policy remains an organizational requirement. |
| P1 first registrant becomes owner | Resolved | Normal registration always creates a user. Initial owner creation requires a configured 32+ character secret, a timing-safe comparison, a MySQL advisory lock, and proof that no owner exists. |
| Legal versions split across code/database | Resolved | The database is authoritative for current/effective versions; protected HTTP and Socket.io features require current acceptance, and the frontend provides a re-acceptance path. |
| Verification/email-change tokens not delivered | Resolved | Both flows use the configured email provider; raw links/tokens are returned only outside production. |
| Privacy preferences not enforced | Resolved for the public profile surface | The public-profile service enforces profile visibility plus activity/stat visibility and excludes disabled/anonymized accounts. |
| Account export incomplete | Resolved | Export includes profile/settings, progress, matches, submissions, practice history, legal acceptances, security events, and non-secret refresh-session metadata. |
| Database TLS identity verification disabled | Resolved | Production defaults to TLS with `rejectUnauthorized=true`; provider CA material is configurable and unsafe override use is warned. |
| Browser access token in `localStorage` | Resolved | Access tokens are memory-only; durable session restoration uses the rotating HttpOnly refresh cookie. Legacy stored tokens are removed. |
| Lobby username spoofing | Resolved | Socket identity and username come from the authenticated database record; client-supplied display identity is ignored. |

### What changed and where

- Authorization: `backend/config/adminPermissions.js`, admin middleware/routes,
  step-up checks, migration v29, and route-matrix tests.
- Authentication and privacy: auth/account/email/legal services and controllers,
  deletion review, public-profile/export behavior, and the frontend auth/token
  and legal-acceptance flows.
- Realtime integrity: `backend/socket/socketHandler.js` plus authentication and
  multi-client regression tests.
- Database lifecycle: baseline schema/ledger, installer, migration runner,
  verification, migration fixtures, TLS configuration, and CI database jobs.
- Runner boundary: the incompatible privilege-dropping launcher and its
  readiness/image checks were reverted to restore execution on the target host.
- Delivery pipeline: pull-request CI and both deployment workflows now gate the
  relevant frontend, backend, database, realtime, and runner paths with
  read-only default repository permissions.

### Verification evidence for this remediation

- Backend: **49 suites, 258 tests passed**.
- Frontend: **10 suites, 61 tests passed**.
- Backend syntax: **191 JavaScript files passed**.
- Frontend production build: **passed**.
- Runner source syntax checks after rollback: **passed**.
- Runner rollback functional rehearsal: **passed** for script and function
  submissions, compilation errors, timeout/output limits, temporary-directory
  cleanup, readiness, request validation, API-key rejection, and authenticated
  HTTP execution.
- Migration files: **12 active files match the clean-install ledger**.
- Migration plan: **v18 through v29 is continuous and valid**.
- Live MySQL rehearsal: defined as a blocking CI job but not executable on this
  workstation because no MySQL service is listening on port 3307. The attempt
  stopped at `ECONNREFUSED` before schema mutation.
- Docker image build is not locally verified because Docker is not installed on
  this workstation; the reverted CI job no longer validates the image boundary.

### Remaining release gates

1. Require the GitHub checks to be green, especially Curriculum integrity
   (clean install, pre/partial-v28, pre-v29, EXPLAIN, curriculum audit).
2. Run and record a backup restore into a new database; a backup command alone
   is not recovery proof.
3. Configure verified production database TLS (`DB_SSL_CA` when required), the
   real email provider, owner-bootstrap secret, runner secret, and monitoring.
4. Keep the runner controlled/private until host-level outbound-network denial
   or disposable per-submission isolation is demonstrated.
5. Run staged load, browser, and multi-instance realtime rehearsals and retain
   their evidence before changing the claim from controlled beta to public
   production.

---

## Executive conclusion

LiveCode Arena remains strongly aligned with its original academic aim: a controlled, C++-first learning platform combining structured practice, immediate evaluation, real-time competition, and gamified progression.

However, it is not presently safe to represent the current branch as deployment-ready. I found two confirmed release-blocking defects, several high-severity security and privacy gaps, and a mismatch between passing unit tests and the production paths those tests do not exercise.

The biggest concern is not that the refactors changed the product into the wrong system. Most changes support the intended product. The problem is that integration assurance, operational safety, and truthful readiness evidence have fallen behind the volume of change.

My overall judgment:

- Core academic objectives: substantially achieved.
- Controlled local demonstration: viable after fixing the two release blockers.
- Controlled beta: conditional on access-control, runner containment, and migration verification.
- Public production: not ready.
- The documented “68% production readiness” is no longer defensible as release evidence until the deployment and migration paths work end to end.

No tracked repository files were modified during this review.

---

## 1. Audit scope

I reviewed:

- The newest 20 commits, from `c1abb0e` on 1 July 2026 through `09fda16` on 10 July 2026.
- The five most recent merges:
  - `93bfd3a` — PR #18, UX improvements.
  - `e3959a9` — PR #19, analytics/profile security.
  - `3d86ef0` — PR #21, redesign.
  - `2cca8b2` — PR #22, backend refactor pass 1.
  - `8b554b4` — PR #23, backend refactor/database normalization.
- The pre-change first-parent baseline immediately before the oldest audited merge: `5d7566b6a3bf17c5376ff4a02b99a48c1ea59b78`.
- Approximately 400 changed files and roughly 40,000 additions/19,000 deletions between that baseline and the current branch.
- All repository documentation categories: product, system, architecture, API, deployment, operations, testing, security, planning, history, legal, presentation, runner/Piston, and final-report material. High-authority requirement documents were read in detail.
- The original project guidelines and current final report:
  - [Project Guidelines Final Submission.pdf](</C:/Users/DERRICK/Desktop/livecode-arena_/docs/final-report-review/Project Guidelines Final Submission.pdf>)
  - [Live Code Arena Final Document Draft 4.pdf](</C:/Users/DERRICK/Desktop/livecode-arena_/docs/final-report-review/Live Code Arena Final Document Draft 4.pdf>)

The newest 20 commits contain no merge commits, so the five merges were audited as an additional earlier window.

---

## 2. Original aim and requirements

The original system target is:

> A gamified real-time programming platform that develops programming problem-solving skills through structured practice, competitive coding, immediate feedback, and controlled C++ evaluation.

The intended product loop is “Learn → Practice → Prove → Reflect → Return,” where progress reflects understanding rather than activity or speed alone. This is clearly stated in [PRODUCT_IDENTITY.md](/C:/Users/DERRICK/Desktop/livecode-arena_/docs/product/PRODUCT_IDENTITY.md:15).

The core requirements are:

1. Investigate learning platforms, judges, gamification, and secure execution.
2. Provide synchronous multiplayer coding.
3. Provide concept-, difficulty-, and progression-based practice.
4. Use gamification to reinforce learning.
5. Compile and evaluate C++ submissions against predefined tests.
6. Evaluate correctness, usability, responsiveness, fairness, privacy, and reliability.
7. Protect learner data, submissions, secret tests, and administration.
8. Remain truthful about its academic-prototype scope.

The documentation itself says the system is a supervised academic prototype, not a commercial judge. It records 90% academic objective completion but only 68% production readiness in [OBJECTIVE_COMPLETION_ASSESSMENT.md](/C:/Users/DERRICK/Desktop/livecode-arena_/docs/presentation/OBJECTIVE_COMPLETION_ASSESSMENT.md:13), while the current readiness report explicitly limits it to controlled beta in [PRODUCTION_READINESS_REPORT.md](/C:/Users/DERRICK/Desktop/livecode-arena_/docs/PRODUCTION_READINESS_REPORT.md:5).

### Alignment assessment

| Objective | Current assessment |
|---|---|
| Research and design | Aligned and well documented |
| Structured practice | Aligned; frontend refactors preserve the intended learning path |
| Real-time competition | Functionally present, but insufficient abuse, load, and browser-level validation |
| Gamification | Aligned; recent notification changes reduce noise |
| Automated C++ evaluation | Functionally aligned, but runner isolation is not strong enough for unrestricted public use |
| Security/privacy | Partially achieved; access-control and deletion gaps remain |
| Reliability/evaluation | Most deviated area: unit evidence is being treated too close to production evidence |
| Multi-language support | Removing incomplete JS/Python/Java paths was not a deviation; C++-first is the stated scope |

---

## 3. Confirmed critical findings

### P0 — Production deployment bootstrap is incompatible with the normalized schema

Render starts the backend using `npm run deploy:init` in [render.yaml](/C:/Users/DERRICK/Desktop/livecode-arena_/render.yaml:10).

That bootstrap still:

- Looks for `seed_v7.sql`, although the current file is named differently.
- Queries `users.role = 'admin'`.
- Inserts `password_hash` and `role`.

Those fields no longer match the normalized `users` schema, which uses `password`, `is_admin`, and `admin_role`. See [deploymentInit.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/scripts/deploymentInit.js:192) and the current schema in [livecode v6.sql](</C:/Users/DERRICK/Desktop/livecode-arena_/backend/config/db_versions/working_version/livecode v6.sql:56>).

Impact:

- A new deployment can fail before the application starts.
- Administrator seeding is unreliable.
- CI does not exercise the same startup command.
- Documentation describing deployment readiness does not match the deployed path.

This became an integration regression during merge #23: the schema changed, but the deployment bootstrap was not updated.

### P0 — Migration v28 is invalid and unsafe to retry after partial failure

[production_v28_grading_migration_reliability.sql](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/config/db_versions/working_version/production_v28_grading_migration_reliability.sql:36) updates `legal_documents.is_public`.

That column is absent from both:

- The clean base schema at [livecode v6.sql](</C:/Users/DERRICK/Desktop/livecode-arena_/backend/config/db_versions/working_version/livecode v6.sql:78>).
- The legal document migration at [production_v26_legal_documents.sql](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/config/db_versions/working_version/production_v26_legal_documents.sql:1).

The migration runner executes statements sequentially and records the ledger only after all statements succeed; it does not wrap the migration in a recoverable transaction. See [migrate.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/database/migrate.js:404).

Consequences on MySQL:

1. Earlier `ALTER TABLE` statements may auto-commit.
2. The `is_public` statement fails.
3. No v28 ledger entry is written.
4. A retry encounters duplicate columns/indexes from the partially applied first attempt.

The clean-install checksum check does not catch this because the clean schema pre-populates the migration ledger without semantically executing each upgrade file.

---

## 4. High-severity security and trust findings

### P1 — Scoped admin roles are not consistently enforced by the API

The middleware admits `owner`, `admin`, `content_manager`, `support`, and `viewer` to the admin router in [adminMiddleware.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/middleware/adminMiddleware.js:38).

The intended permission map makes `viewer` audit-only, but several read endpoints lack controller-level permission checks:

- User lists/details: [usersController.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/controllers/admin/usersController.js:56)
- Secret test cases: [contentController.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/controllers/admin/contentController.js:1080)
- Session lists/details: [sessionsController.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/controllers/admin/sessionsController.js:21)
- Settings and parts of system/analytics access.

These routes are exposed under the shared admin router, for example [adminRoutes.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/routes/adminRoutes.js:64).

Impact:

- Viewer accounts can access information beyond “view audit.”
- Secret test cases, learner email addresses, deletion details, session history, submissions, or code may be exposed.
- Frontend navigation restrictions do not protect the API.

There is also no database constraint ensuring `is_admin` and `admin_role` remain consistent. A row with `is_admin = false` but `admin_role = 'viewer'` or stronger is still accepted by the middleware.

### P1 — The C++ runner is process separation, not a robust hostile-code sandbox

The runner executes compiled user binaries directly with `spawn()` in [execute.js](/C:/Users/DERRICK/Desktop/livecode-arena_/cpp-runner-service/src/runner/execute.js:30). The child environment is empty, but it still runs inside the same long-lived container and under the same user as the Node runner service. The container filesystem is owned by that account in [Dockerfile](/C:/Users/DERRICK/Desktop/livecode-arena_/cpp-runner-service/Dockerfile:15).

Missing controls include:

- Per-execution memory and process limits.
- Network isolation.
- Read-only application filesystem.
- Seccomp/syscall filtering.
- cgroups or equivalent CPU/memory enforcement.
- A per-submission container or microVM.
- Separation between the untrusted binary and the runner process holding `RUNNER_API_KEY`.

A malicious submission could potentially exhaust memory/processes, kill the runner, modify same-user files, access network resources, or inspect same-user process state.

The existing explainer correctly acknowledges that this is not a perfect sandbox in [ISOLATED_CPP_RUNNER_EXPLAINER.md](/C:/Users/DERRICK/Desktop/livecode-arena_/docs/presentation/ISOLATED_CPP_RUNNER_EXPLAINER.md:281). It is acceptable only under tightly controlled academic usage until stronger containment exists.

### P1 — Client-controlled telemetry can be abused and can corrupt operational evidence

Commit `e1c1f0a` added `telemetry:socket_ack`. Any authenticated socket can send events handled at [socketHandler.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/socket/socketHandler.js:163), which are persisted through [telemetryService.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/services/telemetryService.js:67).

The server does not appear to:

- Rate-limit these acknowledgements.
- Verify the event ID was actually emitted to that user.
- Verify supplied session, round, or submission IDs belong to the user.
- Enforce a bounded set of outstanding acknowledgements.

Impact:

- Authenticated users can generate high-volume database writes.
- Telemetry can be poisoned with false latency/status data.
- Database growth can become a denial-of-service vector.

The socket layer still lacks the real-time rate limiting already listed as unfinished in the pre-change documentation.

### P1 — Account deletion anonymization retains direct identifiers in audit evidence

The deletion implementation replaces username/email and removes code/preferences/notifications, which is a meaningful improvement. However, the audit record then stores the original username and email in `metadata` at [usersController.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/controllers/admin/usersController.js:807).

Other linked records may still contain IP addresses, user agents, activity metadata, legal acceptances, security history, reports, or telemetry.

Impact:

- “Anonymized” is more accurately partial pseudonymization.
- The implementation may conflict with the project’s own retention/deletion promises.
- Tests only check selected cleared fields, not the complete data inventory.

This should receive jurisdiction-specific legal review; the repository legal documents are themselves correctly labelled as pre-production templates.

### P1 — First registration can become owner unsafely

Registration counts users and grants the first account `owner` privileges at [authController.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/controllers/authController.js:216).

Problems:

- On an empty public database, the first visitor becomes system owner.
- Two concurrent first registrations can both observe a zero count.
- No database uniqueness rule or bootstrap token guarantees a single intended owner.
- The broken deployment seed increases the likelihood of an empty system reaching public registration.

---

## 5. Medium-severity gaps

- Legal documents are hardcoded in [legalDocumentService.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/services/legalDocumentService.js:5), despite also being stored in the database. There is no reliable current-version/reacceptance enforcement for existing users.
- Production email-change and verification flows create tokens but do not call an email delivery function. The email service only implements password-reset delivery at [emailService.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/services/emailService.js:90).
- Privacy toggles are persisted, but I found no learner-facing backend read path enforcing `profileVisible`, `showActivity`, or `showStats`.
- Account export is incomplete compared with the policy’s access/export expectations.
- Production database TLS uses `rejectUnauthorized: false` in [database.js](/C:/Users/DERRICK/Desktop/livecode-arena_/backend/config/database.js:91), which encrypts traffic without properly verifying the database identity.
- Access tokens remain in browser `localStorage` in [AuthContext.jsx](/C:/Users/DERRICK/Desktop/livecode-arena_/frontend/src/context/AuthContext.jsx:82), making a successful XSS capable of stealing the token.
- Socket `lobby:join` accepts a client-supplied username, allowing visible display-name spoofing even though the authenticated user ID remains server-derived.
- The deployment smoke script still tests “Piston C++ runtime” while Render is configured for `isolated_cpp`.
- Frontend deployment E2E remains `continue-on-error`, weakening it as a release gate.
- Documentation still contains stale Piston and notification semantics, including [PRACTICE_EDGE_CASES.md](/C:/Users/DERRICK/Desktop/livecode-arena_/docs/planning/PRACTICE_EDGE_CASES.md:15) and old production-smoke claims in [RELEASE_NOTES.md](/C:/Users/DERRICK/Desktop/livecode-arena_/RELEASE_NOTES.md:100).

---

## 6. Commit and merge assessment

### Newest 20 commits

| Commits | Assessment |
|---|---|
| `c1abb0e`, `cdfeed3`, `5738942`, `09fda16` | Documentation/planning intent is good, but some claims and execution-provider references drift from code |
| `b9c32b0`, `6d96c8d`, `0be1aad`, `38063c2`, `ba60ada` | Frontend extraction/refactor aligns with maintainability; regression coverage is too thin for the number of behavior-bearing components changed |
| `6aecf35`, `6858758` | Tooling and CSS consolidation are aligned and low risk |
| `3ff9b23`, `376190b`, `f39fb19` | CI fixes are necessary, but repeated follow-up fixes indicate insufficient pre-merge validation |
| `e1c1f0a` | Telemetry supports operational visibility but introduced an unbounded, client-controlled write path |
| `eb1b015`, `3d6c1a6` | Legal acceptance/deletion align with trust requirements, but implementation is incomplete and overstates anonymization |
| `45bf6f4` | UX/inactivity extension is aligned; session-security implications need explicit tests |
| `31fa6d5`, `2f2129d`, `09fda16` | Migration/notification reliability intent is strong; migration v28 is the most serious regression in the window |
| `2f2129d`, `5738942`, `09fda16` | Moving transient challenge/match-ready feedback from inbox to toasts aligns with “alive, not noisy,” but documentation and migrations were not kept fully consistent |

### Five merges

| Merge | Assessment |
|---|---|
| `93bfd3a` / PR #18 | UX improvements align with the product identity |
| `e3959a9` / PR #19 | Analytics/profile security align with trust, but email and privacy behavior remain incomplete |
| `3d86ef0` / PR #21 | Redesign supports coherent product presentation |
| `2cca8b2` / PR #22 | Backend refactor and removal of incomplete language harnesses narrowed the system to its truthful C++ scope |
| `8b554b4` / PR #23 | Major architectural improvement, but it created the largest integration risk: schema normalization was not propagated to deployment bootstrap and migration assurance |

---

## 7. Validation results

The following passed:

- Backend: 45 suites, 228 tests.
- Frontend: 10 suites, 61 tests.
- Frontend production build: 2,030 modules transformed successfully.
- Runner JavaScript syntax checks.
- Migration file integrity: 11 active migration files match the clean-install checksum ledger.

These results provide useful unit/regression confidence, but they do not validate:

- Render’s actual `deploy:init` command.
- An upgrade from schema v27 through v28 on MySQL.
- Recovery from a partially applied migration.
- The complete admin-role authorization matrix.
- Browser-level practice/lobby/arena/admin journeys.
- Two-client reconnect/challenge/forfeit behavior.
- Hostile-code containment.
- Backup restoration.
- Production monitoring and alerts.

The latest final report appropriately leaves staging and production evidence as placeholders. Those placeholders should not be replaced by unit-test results.

---

## 8. Full recovery plan

### Phase 0 — Contain current risk

1. Do not promote the current branch to unrestricted public production.
2. Disable open registration on empty environments or require a one-time owner bootstrap token.
3. Restrict the runner to controlled users and rotate `RUNNER_API_KEY` if it has been publicly deployed.
4. Back up every existing database and record each environment’s schema/ledger state before changing migrations.

### Phase 1 — Repair release blockers

1. Replace `deploy:init` with one canonical deployment sequence:
   - Validate environment.
   - Initialize a genuinely empty database.
   - Apply/verify migrations.
   - Provision the owner explicitly and idempotently.
   - Start the server.
2. Remove stale `role`, `password_hash`, `seed_v7.sql`, and unconditional Piston assumptions.
3. Repair migration v28:
   - Inventory whether each environment is unstarted, partially applied, or fully recorded.
   - Add or deliberately remove the `is_public` design consistently.
   - Make every operation safe against partial application.
   - Provide a one-time repair path for environments where session columns already exist.
4. Test both:
   - Fresh clean installation.
   - Upgrade from a real v27 database snapshot.

### Phase 2 — Restore authorization and trust boundaries

1. Apply permissions to every admin route, including reads.
2. Build a role-by-endpoint matrix for owner/admin/content manager/support/viewer/user.
3. Add automated allow/deny tests for every matrix cell.
4. Make `admin_role` the authoritative field and enforce consistency with a database constraint or remove the duplicated `is_admin` representation.
5. Verify that only content-authorized roles can read secret tests and solutions.

### Phase 3 — Harden realtime and execution

1. Add per-user and per-event Socket.io rate limits.
2. Correlate telemetry acknowledgements with server-issued events.
3. Reject arbitrary session/round/submission telemetry identifiers.
4. Derive all displayed identity fields from authenticated server data.
5. Execute each submission in an ephemeral sandbox with:
   - CPU, wall-clock, memory, output, and PID limits.
   - No network.
   - Read-only base filesystem and disposable working directory.
   - Seccomp/AppArmor or equivalent.
   - No runner secrets visible to the submitted process.
6. Add malicious submission tests: fork bomb, memory exhaustion, filesystem access, network access, process inspection, and runner termination.

### Phase 4 — Complete privacy and account lifecycle

1. Create a table-by-table personal-data and retention map.
2. Remove original email/username from post-deletion audit metadata or encrypt/restrict it under an explicitly documented legal retention basis.
3. Clear or anonymize IP/user-agent/security/activity records according to policy.
4. Make export cover all user-associated data promised by policy.
5. Drive legal document versions from one authoritative source.
6. Require reacceptance when required document versions change.
7. Connect verification and email-change flows to actual email delivery.
8. Enforce privacy preferences on every learner-facing profile/stat/activity endpoint.

### Phase 5 — Build trustworthy release evidence

Required release gates:

- Fresh-install and v27→v28 migration rehearsals pass.
- Partial-migration recovery is demonstrated.
- Render-equivalent deployment starts successfully.
- Admin-role matrix passes.
- Browser E2E covers registration, login, practice, lobby, arena, profile, deletion, and admin.
- Two-client competition/reconnect tests pass.
- Staged load test passes agreed budgets.
- Runner containment tests pass.
- Backup restoration completes on a fresh database.
- Monitoring and alerting detect database, queue, runner, socket, and grading failures.
- Frontend E2E is no longer allowed to fail without blocking release.
- No unresolved P0 or P1 findings remain.

### Phase 6 — Documentation and change governance

1. Establish a requirements traceability matrix linking every requirement to:
   - Implementation.
   - Test evidence.
   - Operational evidence.
   - Known limitation.
2. Correct stale Piston, notification, deployment, and production-readiness statements.
3. Treat architecture/schema/deployment changes as one coordinated change set.
4. Require migration upgrade tests and deployment-start tests in CI.
5. Use focused commit messages that expose schema, migration, security, and behavior changes.
6. Add architecture decisions for:
   - C++-only scope.
   - Admin-role model.
   - Legal-document authority.
   - Runner threat model.
   - Migration strategy.

## Final verdict

The system has not fundamentally deviated from its educational aim. Its core learning, practice, competition, and C++ evaluation direction remains sound.

The deviation is in assurance: recent changes moved the implementation faster than deployment validation, migration safety, authorization consistency, sandbox security, and evidence quality. Fixing the two P0 defects first, then closing the P1 trust boundaries and enforcing the release gates above, will place the project back on a defensible academic-prototype track and create a credible path toward controlled beta and eventual production.
