# System Evolution

> Historical note: this document explains how the system evolved. For current operational truth, use [ARCHITECTURE.md](../ARCHITECTURE.md), [EXECUTION.md](../EXECUTION.md), and [DEPLOYMENT.md](../DEPLOYMENT.md). The current execution model is provider-based and no longer Piston-only.

**Last updated:** June 2026  
**Current chapter:** Isolated execution, runner protection, responsive UX, and dashboard performance  
**Purpose:** Track the story of how LiveCode Arena has changed, why it changed, and where it is going next.

This document is the living narrative of LiveCode Arena. The changelog records what changed. Release notes summarize a release. This file explains the journey: the product ideas, architectural turns, lessons learned, and maturity path of the system.

When the system meaningfully changes, add a new chapter here. Capture the reason for the change, what improved, what became simpler or harder, and what the next chapter should care about.

---

## How To Update This File

Add a new entry when a change affects the system's direction, operating model, product shape, or architecture.

Good entries include:

- a new execution engine or language strategy
- a major product surface such as Practice, Arena, Profile, or Admin
- a security or production-readiness milestone
- a change in data model or workflow ownership
- a known failed direction that taught the team something useful
- a new deployment, scaling, or operations model

Each chapter should answer:

1. What changed?
2. Why did it change?
3. What did the system learn?
4. What remains unresolved?
5. What does the next chapter need to build on?

Suggested format:

```md
## Version / Phase Name

**Period:** Month Year  
**Theme:** Short summary  
**System posture:** Prototype / staging / beta / production candidate

### What Changed

### Why It Mattered

### Lessons Learned

### Remaining Gaps

### Next Direction
```

---

## Origin: Competitive Coding Arena

**Period:** Early development  
**Theme:** Prove the core game idea  
**System posture:** Prototype

LiveCode Arena began as a real-time competitive coding product: players would enter a match, solve programming challenges, and win rounds by submitting correct code faster than an opponent.

The earliest system idea centered on the arena itself:

- authenticated users
- coding problems
- match sessions
- rounds
- submissions
- live updates
- lives and winners

The product question was simple: can coding practice feel like a live contest instead of a solitary exercise?

### What Changed

The first architecture took shape around a React frontend, a Node/Express backend, MySQL persistence, and Socket.io for realtime events. This established the foundation that still exists today.

### Why It Mattered

The platform needed a backend that could own game rules and a frontend that could react quickly to match state. Socket.io became the natural fit for lobby presence, challenge events, match rooms, and opponent activity.

### Lessons Learned

The arena is not just a UI. It is a state machine. Rounds, timers, lives, submissions, and disconnects all interact. The system needed clear ownership over match lifecycle rules.

### Remaining Gaps

Early versions focused more on proving match flow than on production hardening, content quality, observability, or secure realtime identity.

---

## Phase 1: Authentication, Sessions, and Rounds

**Period:** Foundation phase  
**Theme:** Turn the game loop into persistent state  
**System posture:** Local development / prototype

The system grew from a concept into an application with persistent users, sessions, rounds, and submissions.

### What Changed

The backend began organizing responsibilities into controllers, services, models, routes, and middleware. Sessions became the core match container. Rounds became the repeatable unit of competition.

Key ideas introduced:

- JWT login and protected routes
- user stats
- sessions with two participants
- rounds ordered inside sessions
- lives for each player
- submissions tied to rounds and problems
- Socket.io rooms for match updates

### Why It Mattered

This phase gave the arena memory. A match was no longer only a frontend interaction; it became durable database state that could be inspected, resumed, and analyzed.

### Lessons Learned

The system learned that match state must have one source of truth. The database became the durable truth, while Socket.io became the notification layer.

Timers also became a central challenge. A round cannot depend only on client timers because refreshes, disconnects, and backend restarts can happen.

### Remaining Gaps

Round-ending logic needed stronger protection against races between a correct submission and a timeout. Realtime events still needed stronger identity checks.

---

## Phase 2: Practice Mode Joins the Arena

**Period:** Product expansion phase  
**Theme:** Practice should feed competition readiness  
**System posture:** Feature-complete local/staging flow

The system expanded beyond live competition into structured learning. Practice mode introduced curriculum levels, concepts, practice problems, progress tracking, hints, explanations, and learning-path unlocks.

### What Changed

Practice mode added:

- curriculum levels
- concepts
- practice problem lists
- practice problem detail pages
- immediate practice submission feedback
- user practice progress
- concept progress
- readiness signals

The product model changed from "compete now" to "learn, practice, then compete."

### Why It Mattered

Competition alone can be intimidating and noisy. Practice gives users a way to build skill before entering a live match. It also gives the platform data about readiness, weak areas, and concept mastery.

### Lessons Learned

Practice and competition should not become two separate products. They need shared concepts, shared judging behavior, and a clear learning loop.

The system also learned that content quality matters as much as code quality. A weak problem, missing test case, unclear hint, or bad expected output can break trust.

### Remaining Gaps

Practice still has known product edge cases:

- unlock thresholds are hardcoded
- time tracking is not fully implemented end to end
- skip analytics are coarse
- empty concept handling needs stronger admin validation

These are tracked in [PRACTICE_EDGE_CASES.md](../planning/PRACTICE_EDGE_CASES.md).

---

## Phase 3: Early Execution Experiments

**Period:** Execution discovery phase  
**Theme:** Submitted code must be judged safely and consistently  
**System posture:** Experimental / transitional

Code execution became the hardest technical boundary. The system explored earlier execution paths before settling on the current one.

### What Changed

Earlier documentation and historical implementation notes referenced Python subprocess execution and later Judge0-style multi-language ambitions. Those directions helped clarify what the platform needed, but they are not the current active runtime path.

### Why It Mattered

Execution is the trust center of the product. If judging is unreliable, users cannot trust practice feedback or competition outcomes.

The team learned that adding language support is not just adding a runtime. It requires:

- editor support
- starter code
- harnesses
- content written for the language
- test cases that match language expectations
- admin workflows
- error messaging
- health checks
- end-to-end tests

### Lessons Learned

Multi-language support is a product feature, not a config flag. Supporting many languages too early risks spreading the system thin.

### Remaining Gaps

Historical execution docs created confusion because they described old runtime paths. The documentation has since been cleaned up to state the current truth: LiveCode Arena is C++-first and uses provider-based execution, with the isolated C++ runner as the current hosted/default path and Piston optional when authorized or self-hosted.

---

## Phase 4: C++-First Direction and Piston

**Period:** Earlier architecture consolidation
**Theme:** Choose one language path and make it credible  
**System posture:** Historical core, later superseded by provider-based execution

The system consolidated around C++ as the production-supported language and Piston as the active execution service at that stage. This was an important step away from earlier multi-language experiments, but it is no longer the full current execution model.

### What Changed

The active execution flow at this stage was:

```text
practiceController / submission worker
  -> executionEngineService
  -> pistonService
  -> Piston /api/v2/execute
  -> gcc=10.2.0
```

Defaults at this stage:

```env
EXECUTION_ENGINE=piston
SUPPORTED_LANGUAGES=cpp
PISTON_API_URL=http://localhost:2000/api/v2
```

Practice submissions run immediately through the shared execution service. Competitive submissions are queued through BullMQ/Redis and processed by the submission worker.

Later phases replaced this Piston-only assumption with provider routing through `piston`, `isolated_cpp`, `native_cpp`, and `auto`. The current hosted deployment uses `isolated_cpp` by default.

### Why It Mattered

Choosing C++ first reduced ambiguity. It let the platform focus on problem quality, harness behavior, compile/runtime feedback, and fair competition rules.

Piston moved submitted code outside the Node API process, improving the execution boundary and making the runtime dependency explicit.

### Lessons Learned

Centralizing execution behind `executionEngineService` matters. Practice and competition should not drift into different judging behavior.

Visible and secret tests also became a clearer product boundary:

- visible tests support learning and credibility
- secret tests protect assessment quality

### Remaining Gaps

The execution path was credible for controlled beta, but public production still needed:

- execution-provider health monitoring
- queue-depth monitoring
- failed-job alerting
- load testing
- stronger deployment automation

---

## Phase 5: Admin as an Operations Surface

**Period:** Product maturity phase  
**Theme:** The system needs operators, not just players  
**System posture:** Staging/Beta ready

As content and sessions became more complex, admin tooling became a major product surface.

### What Changed

The admin console expanded into dedicated areas:

- Admin Dashboard
- Admin Profile
- Problems
- Concepts
- Levels
- Users
- Sessions
- Analytics
- Import
- Settings

Admin Dashboard became a cockpit for next actions. Deep work moved into sidebar pages. Admin Profile separated operator identity from player history.

### Why It Mattered

LiveCode Arena depends on content quality. Admins need to see blockers such as missing visible tests, missing secret tests, invalid metadata, weak problem coverage, and suspicious sessions.

### Lessons Learned

Dashboards should guide action, not hold every detail. Problems, Sessions, Analytics, and Users each need focused workspaces.

The system also learned that admin UX is part of production readiness. If operators cannot understand content health, players will feel the failures later.

### Remaining Gaps

Admin operations still need:

- stronger audit logging
- publish validation
- production-safe settings controls
- clearer migration discipline
- better analytics around practice struggle and problem quality

---

## Phase 6: Player Experience Matures

**Period:** Current product polish  
**Theme:** Separate current mission from history  
**System posture:** Staging/Beta ready

The player-facing experience became more deliberate. Dashboard, Practice, Compete, Arena, Results, and Profile each gained clearer ownership.

### What Changed

The player dashboard became mission control:

- current mission
- readiness
- focus area
- rank identity
- quick actions

Profile became the archive:

- match history
- practice progress
- rank and record
- account actions

### Why It Mattered

A dashboard should tell the user what to do next. A profile should show who they are and what they have done. Splitting those responsibilities made the product easier to understand.

### Lessons Learned

The system is not only a code runner. It is a learning loop. The best next action matters.

### Remaining Gaps

Player experience still depends on stronger data signals:

- better practice time tracking
- better problem analytics
- stronger readiness recommendations
- clearer recovery from active/stale matches

---

## Phase 7: Production Readiness Takes Shape

**Period:** Current operational phase  
**Theme:** Make the system honest about readiness  
**System posture:** Controlled beta / internal event ready after validation

The documentation and operational posture now distinguish between "works in staging" and "ready for public production."

### What Changed

The system now documents:

- health checks
- readiness checks
- Piston setup
- v6 database baseline
- backup command
- staging/beta status
- public-production gaps
- security hardening requirements

### Why It Mattered

This made the system more honest. A platform can be useful before it is public-production ready, as long as its risks are visible.

### Lessons Learned

Production readiness is not one feature. It is a collection of habits:

- monitoring
- alerting
- restore drills
- repeatable deployment
- security review
- load testing
- operational runbooks
- clear ownership of failure modes

### Remaining Gaps

Before public production, the system still needs:

- monitoring and alerting
- backup restore drill
- CI/CD
- load testing
- API versioning strategy
- horizontal scaling plan

---

## Phase 8: Trust Boundaries and Test Signal

**Period:** May 2026  
**Theme:** Replace client-trusted identity with server-verified identity and restore reliable regression tests  
**System posture:** Controlled beta with stronger security baseline

The first production-readiness implementation pass focused on identity and test confidence. Competitive submissions and core realtime events now derive user identity from JWT-authenticated server context instead of trusting user IDs sent by the browser.

### What Changed

Competitive submission routes now require authentication. The submission controller uses the authenticated request user, and the Arena client no longer sends `userId` in the submit payload.

Socket.io connections now authenticate during the handshake. Core lobby and match events use `socket.data.userId`, and match-room joins require the authenticated user to be a session participant.

The frontend regression suite was also stabilized. Dashboard tests now mock the current dashboard API contract, and unused mock files were removed from `src/__tests__` so Jest no longer treats helper files as empty test suites.

### Why It Mattered

Identity is a trust boundary. A public system cannot let a client claim who submitted code or who joined a match room. This change moves the platform closer to production by making identity server-owned for the highest-risk competitive paths.

The test cleanup matters for a different reason: production hardening needs a truthful safety net. A failing test suite caused by stale tests hides real regressions. The frontend suite now passes again and can be used as a baseline for the next hardening work.

### Lessons Learned

Security work and test work should move together. When a trust boundary changes, client payloads, backend controllers, socket handlers, tests, and docs all need to tell the same story.

The system also learned that frontend tests need endpoint-aware mocks as the app grows. A single generic mocked API response is too fragile once a page depends on multiple related endpoints.

### Remaining Gaps

The new realtime auth baseline covers core lobby and match events, but broader realtime hardening remains:

- server-side pending challenge correlation
- realtime rate limiting
- socket token refresh/reconnect behavior
- end-to-end socket impersonation tests
- Redis Socket.io adapter before horizontal scaling

Test coverage also still needs to grow across practice, admin content workflows, queue processing, and match lifecycle edge cases.

### Next Direction

The next chapter should focus on operational visibility: readiness details, queue depth and failed-job visibility, Piston health, worker lifecycle logs, and alert-ready signals.

---

## Phase 9: Operations Visibility Becomes a Product Surface

**Period:** May 2026  
**Theme:** Give monitoring tools and human operators the same operational truth  
**System posture:** Controlled beta with an operator-facing readiness panel

The system now treats health data as both infrastructure output and admin-facing product information. Machine-readable endpoints remain available for load balancers and monitoring tools, while admins can view the same dependency signals in a dedicated Operations page.

### What Changed

Readiness now includes database, Redis, Piston runtime, submission queue, and submission worker visibility. Queue health includes waiting, active, delayed, completed, and failed job counts. Worker status reports whether a worker is visible and flags the dangerous case where jobs are pending but no worker is available.

Admins now have a dedicated Operations page in the admin sidebar. It shows dependency status, queue counts, visible workers, API uptime, and a manual refresh action. A protected `/api/admin/health` endpoint exposes the same readiness data with liveness details for the admin UI.

### Why It Mattered

The system needed to answer two related questions:

1. Can automated infrastructure safely send traffic here?
2. Can a human operator quickly understand what is broken?

Separating those audiences while using the same health service keeps the system consistent. Monitoring tools can poll `/health/ready`, and admins can use the Operations page during event operations or incident response.

### Lessons Learned

Health endpoints are not only "up or down" checks. For LiveCode Arena, code execution and queue processing are central product dependencies. If Piston is down, Redis is unreachable, jobs are backing up, or no worker is processing submissions, the system may look online while the arena is effectively broken.

### Remaining Gaps

This phase adds visibility, but external alerting still needs to be connected. Public production still needs:

- alert rules for readiness failures
- queue backlog and failed-job alerts
- Piston runtime alerts
- worker heartbeat or explicit worker process metrics
- incident dashboards outside the application

### Next Direction

The next production-readiness chapter should improve delivery and recovery: route-level performance, backup restore drills, incident runbook execution, and deployment smoke checks that include the new readiness signals.

---

## Phase 10: Route-Split Frontend and Operations Workspace

**Period:** May 2026  
**Theme:** Reduce initial frontend weight and give operators a durable workspace  
**System posture:** Controlled beta with improved frontend delivery shape

The frontend moved to route-level lazy loading. Public pages, protected player pages, practice pages, and admin pages now load as route chunks instead of being pulled into the main application bundle up front.

### What Changed

`App.jsx` now uses `React.lazy` and `Suspense` for route components. The Admin Operations UI moved out of the Admin Dashboard and into `/admin/operations`, with its own sidebar entry and page-specific styles.

The dashboard returned to its intended job: next admin move, catalog readiness, critical blockers, and platform pulse. Operations now owns dependency health, queue counts, worker visibility, uptime, and refresh behavior.

### Why It Mattered

Production readiness is not only backend reliability. First-load performance affects the user experience and the credibility of the product. Splitting routes reduced the main JavaScript bundle and moved page CSS into route chunks.

Operationally, a health panel embedded in the dashboard is useful at first, but incidents need a dedicated workspace. Moving Operations into the sidebar makes it easier for admins to keep open during events and failure diagnosis.

### Lessons Learned

The first optimization pass should prefer low-risk structural wins before dependency surgery. Route splitting improved the main bundle without changing feature behavior.

At this point in the journey, the build still reported large chunks because heavy vendor/editor assets remained. That became the next optimization target rather than a mixed concern hidden in the main bundle.

### Remaining Gaps

- analyze large vendor/editor chunks
- complete deeper Monaco editor loading strategy
- add bundle analysis tooling
- add route-level smoke coverage for admin Operations

### Next Direction

The next performance chapter should identify which packages own the large chunks and decide whether to defer, split, or replace them. Phase 11 records the first pass on that work.

---

## Phase 11: Monaco Trim and C++ Editor Alignment

**Theme:** Keep the stronger editor, load less of it
**Status:** In progress

### Starting Point

After route splitting, the main application bundle was much smaller, but the production build still showed very large lazy chunks owned by Monaco. The biggest cost was not ordinary page code. It came from loading Monaco broadly, including language services that the current C++-first product does not need.

At the same time, parts of the UI still displayed historical multi-language choices even though production execution is C++ only. That created product confusion and unnecessary editor loading pressure.

### What Changed

The shared editor wrapper now loads Monaco's editor API on demand and registers the C++ language contribution explicitly. Arena and Practice now present C++ as the only selectable production language, and practice submissions fall back to `cpp` instead of a historical Python default.

The frontend Jest coverage configuration excludes the browser-only Monaco wrapper from coverage collection because it uses worker-loading syntax that is intended for the production browser build, not Jest's coverage parser.

### Why It Mattered

This preserved Monaco's familiar VS Code-like coding experience while removing large unused Monaco language assets from the production build. It also made the UI match the execution truth: the platform is C++-first until another language has runtime, harness, content, admin, health, and test coverage.

The frontend build now uses Vite. The build no longer depends on Create React App's production bundler or its large bundle recommendation warning. The largest lazy editor chunks are still meaningful in size, but they are better aligned with what users actually need.

### Lessons Learned

Editor choice is a product decision as much as a dependency decision. Monaco is heavier than alternatives, but it gives competitive programmers a familiar, capable environment. The better production move was to keep Monaco and reduce its scope before considering a replacement.

Monaco now loads from local static assets copied into `public/monaco`, keeping the editor path stable during and after the Vite migration. Missing Monaco assets in `build/monaco/vs/` should be treated as a release blocker.

### Remaining Gaps

- add a dedicated bundle analysis script to track chunk ownership over time
- add a browser smoke test for loading the editor in Arena and Practice
- consider moving Monaco to Vite-native loading only after the static editor path has stayed stable

### Next Direction

The next performance step should be measurement discipline: make bundle analysis repeatable in CI or release checks so future changes cannot quietly reintroduce large first-load costs.

---

## Phase 12: Audit, Analytics, CI, and Scale Readiness

**Theme:** Turn operator trust into product infrastructure
**Status:** In progress

### Starting Point

The system had become stronger around identity, realtime auth, health checks, and frontend delivery. The remaining production gaps were less about feature shape and more about accountability, proof, and operational discipline.

Admins could change important records, but the system did not yet keep a durable history of those changes. Practice progress existed, but time and skip behavior were not yet strong enough to guide content calibration. CI was still manual, and realtime scale-out needed an adapter path before multiple API instances could be considered.

### What Changed

The database gained `admin_audit_logs`, and the backend gained an `auditService` helper used by current admin mutation surfaces: content, test cases, users, sessions, settings, levels, and bulk import. The admin console now includes a dedicated Audit Logs page.

Practice now sends time-spent information on submit and skip. The backend stores total time, last duration, skip count, and skip reason, and admin practice analytics now surface average practice time, skip events, and struggle signals.

Content readiness moved from passive visibility toward enforcement. Problem readiness is available through an admin endpoint, and concept publishing validates linked problems for core execution readiness.

A baseline GitHub Actions CI workflow now runs backend syntax checks, migration-plan validation, backend tests, curriculum audit, frontend tests, and frontend production build. Socket.io can now use the Redis adapter when `SOCKET_REDIS_ADAPTER_ENABLED=true`, giving the system a controlled path toward multi-instance realtime testing.

### Why It Mattered

Production systems need memory. Audit logging gives operators a reliable way to answer who changed what and when. Practice analytics make content quality more evidence-driven. CI gives every change a repeatable proof path. The optional Redis adapter avoids pretending the single-process realtime model is horizontally scalable before it has actually been validated.

### Lessons Learned

Readiness is a ladder. The system does not need to scale horizontally today, but it needs a clear and testable path for when that day comes. Likewise, content quality improves fastest when admin workflows turn weak signals into actionable blockers and review surfaces.

### Remaining Gaps

- run and document a backup restore drill
- add external monitoring and alerting
- add deployment automation and post-deploy smoke checks
- load test API, Socket.io, Redis, MySQL, configured execution providers, and workers together
- decide production access-token storage and add sensitive-action step-up authentication
- validate multi-instance realtime behavior with the Redis adapter enabled

### Next Direction

The next production-readiness chapter should prove recovery and deployment: restore drill, monitoring alerts, smoke checks, and load tests.

---

## Phase 13: Execution Isolation and Provider Routing

**Period:** June 2026  
**Theme:** Move from one execution path to a provider-based execution boundary  
**System posture:** Controlled beta with a safer execution architecture  
**Commit anchor:** `40888a5eb` (`Execution-Engine fix/work`)

After the Piston consolidation phase, the system needed a stronger answer to a production question: what happens when the main execution provider is unavailable, and how do we keep untrusted C++ away from backend secrets?

### What Changed

The execution layer became provider-based.

The backend now routes execution through:

```text
executionEngineService
  -> pistonProvider
  -> isolatedCppProvider
  -> nativeCppProvider
```

The isolated C++ runner was added as its own service under `cpp-runner-service/`, with compile, execute, filesystem, harness adapter, and normalization modules. Shared execution helpers moved into `shared/execution/` so the backend and runner can stay aligned on harness generation and output normalization.

The backend gained tests for:

- execution-engine provider selection
- isolated C++ provider behavior
- native C++ provider behavior
- Piston provider behavior
- health-service execution checks
- shared execution normalization

Docker Compose and Render configuration were updated so the runner can be deployed separately from the backend.

### Why It Mattered

This changed execution from a single-service dependency into a controlled provider architecture. Practice and competition still call the same backend abstraction, but the backend can now select or fall back between providers for infrastructure failures.

The most important product effect is stability: a provider outage can be handled as an availability problem instead of becoming a platform-wide judging failure.

The most important security effect is separation: the isolated runner does not need database credentials, JWT secrets, Redis credentials, admin secrets, or frontend configuration.

### Lessons Learned

Execution is a platform boundary, not just a utility function.

The system learned that a safer production design needs three layers:

- backend owns policy and request identity
- provider owns routing and failure handling
- runner owns compile/run work under limits

Fallback must stay narrow. It is correct to fall back when a provider is unavailable. It is not correct to fall back because user code has a syntax error, wrong answer, runtime error, or timeout caused by the submitted program.

### Remaining Gaps

- capture provider latency and failure metrics externally
- prove fallback behavior in staging
- keep Piston and isolated-runner judging behavior aligned
- document provider-specific incident response
- decide the final long-term private runner network model

### Next Direction

The next step was to protect the public runner and make the hosted deployment model explicit.

---

## Phase 14: Public Runner Protection and Deployment Shape

**Period:** June 2026  
**Theme:** Make the free hosted runner usable without making it openly executable  
**System posture:** MVP/staging deployment with explicit runner trust boundary  
**Commit anchors:** `9d7c0221a`, `7e359b382`, `a56d2e76a`, `430084b45`, `8a34ccec3`

The isolated runner was initially added as a separate service, but deployment reality mattered. Render private services require paid infrastructure, while the immediate goal was a free or low-cost testing deployment.

### What Changed

The runner deployment moved toward a public Render web service protected at the application layer.

The backend and runner now share `RUNNER_API_KEY`:

- backend reads `RUNNER_API_KEY` through `backend/config/env.js`
- `isolatedCppProvider` sends the key to the runner
- runner `POST /execute` requires the key
- runner health endpoints remain public for liveness/readiness checks
- `render.yaml` carries the backend and runner secret placeholders

The Render blueprint now includes both:

- `livecode-backend`
- `livecode-cpp-runner`

### Why It Mattered

This made the deployment model honest. The runner can be public for free-tier hosting, but the execution endpoint is not supposed to be public in practice.

The system became clearer about secrets:

- frontend must never call the runner
- frontend must never receive `RUNNER_API_KEY`
- runner should not receive backend secrets
- backend is the only public app surface that should ask the runner to execute code

### Lessons Learned

Infrastructure cost changes architecture. A paid private service is cleaner, but a protected public runner can be acceptable for MVP, staging, and supervised beta if the boundary is explicit and monitored.

The runner should stay narrow even when public:

- compile/run C++
- enforce request/code/test/output/rate limits
- return structured results
- reject unauthorized execution

### Remaining Gaps

- move the runner to private networking when budget allows
- add alerting for runner unauthorized attempts
- add log redaction around runner authorization failures
- test key rotation during deployment
- verify cold-start behavior on free hosting

### Next Direction

The system needed documentation that matched the new execution reality instead of leaving older Piston-only notes in place.

---

## Phase 15: Execution Documentation Consolidation

**Period:** June 2026  
**Theme:** Replace scattered execution notes with a single operational guide  
**System posture:** Provider-based execution with clearer maintenance rules  
**Commit anchor:** `1e7ee548b` (`live-code-execution-engine-guide.md upload`)

After the isolated runner work, older execution docs became confusing. Some described one-off fixes, some described isolation plans, and some still framed the system as Piston-only.

### What Changed

The historical execution-fix and isolation-plan documents were removed and replaced with [Execution Deep Dive](../reference/EXECUTION_DEEP_DIVE.md).

That guide captured:

- provider roles
- safe fallback rules
- backend production config
- runner production config
- `RUNNER_API_KEY` handling
- local Docker test flow
- Render runner deployment order
- health checks
- troubleshooting
- maintenance and key rotation

### Why It Mattered

Execution is too risky for scattered documentation. Operators and future contributors need one place that explains what is safe, what is temporary, and what must not happen in production.

This reduced the chance that someone would accidentally:

- enable native C++ in production
- put backend secrets into the runner
- expose the runner execution endpoint
- configure `ISOLATED_CPP_RUNNER_URL` with `/execute` appended
- expect fallback on user-code failures

### Lessons Learned

Documentation is part of the execution boundary. If the docs are ambiguous, the system is easier to misconfigure.

The better standard is to document:

- what the code supports
- what production should use
- what development may use
- what must be treated as break-glass only

### Remaining Gaps

- keep deployment docs synchronized with `render.yaml`
- keep API docs synchronized with `backend/routes/`
- add provider-failure test procedures to regular release checks

### Next Direction

Once execution was safer and better explained, attention shifted back to the product surfaces users actually touch every day.

---

## Phase 15.5: Dead Path Cleanup

**Period:** June 2026

**Theme:** Remove superseded backend experiments without changing active product behavior

**System posture:** C++-first provider execution, lobby-based matching, Practice/Admin problem APIs

After the learning-loop hardening pass, the codebase still carried a few older implementation paths that were no longer part of the running product.

### What Was Removed

- The inactive direct Python execution stack under `backend/execution_engine/python_engine/`.
- The old Python test-runner template under `backend/execution_engine/templates/`.
- Broken legacy `/api/problems` route/controller code that no current frontend path used.
- Deprecated `/api/matchmaking/join` route/controller code from the older queue-based matching direction.
- Orphan backend modules for early auth, test-case, matchmaking, user-stats, and abandoned-session cleanup abstractions.

### Why It Mattered

The removed code was not carrying current product behavior. Keeping it made the system harder to reason about because future contributors could mistake old experiments for supported paths.

The active behavior stayed on these current paths:

- problem access through Practice and Admin APIs
- match creation through Lobby challenges and `/api/match/create`
- C++ execution through `executionEngineService` and configured providers
- auth through `authController` and the current account/session services

### Verification

The cleanup was verified with backend syntax checks, backend tests, frontend tests, frontend production build, `git diff --check`, and a removed-symbol reference sweep.

---

## Phase 16: Responsive UX Pass Across Player and Admin Surfaces

**Period:** June 2026  
**Theme:** Make the platform usable beyond a wide desktop viewport  
**System posture:** Controlled beta with stronger mobile and small-screen ergonomics  
**Commit anchors:** `7cf160aa0`, `07183febc`, `474df9fea`, `c0b4f4cd4`, `c6bde7e18`, `c4efdf4c0`, `c6ccb67f5`, `ef7a928c0`

The product had become powerful, but several important surfaces still carried desktop-first assumptions. Arena, Practice, Lobby, Header, and Admin workflows needed better layout behavior on smaller screens.

### What Changed

Recent UI passes improved:

- Arena responsiveness
- Practice Arena responsiveness
- Practice Learning Path responsiveness
- Lobby mobile layout
- user header mobile behavior
- Admin console mobile layout
- Admin Problems responsive behavior

The changes focused mostly on CSS/layout and component structure rather than changing product rules.

### Why It Mattered

Even if coding is best on desktop, users still navigate, review progress, manage sessions, check admin data, and recover account state on smaller screens. A platform feels less mature when core screens collapse under narrower viewports.

The admin side matters too. Operators may need to check health, users, sessions, or content from a laptop, tablet, or narrow browser during an event.

### Lessons Learned

Responsive work is not decoration. It is operational resilience for the UI.

The system learned that dense coding and admin surfaces need:

- stable headers
- predictable navigation
- scrollable work areas
- compact controls
- layout rules that preserve the primary task

### Remaining Gaps

- browser-level smoke tests for key mobile widths
- visual regression checks for Arena, Practice, Lobby, and Admin
- continued tuning of Monaco/editor behavior on narrow screens
- accessibility pass for keyboard and screen-reader flows

### Next Direction

After the responsive pass, the next frontend maturity step was speed: reduce repeated request cost and make the dashboard load faster.

---

## Phase 17: Dashboard Performance and Auth-State Hardening

**Period:** June 2026  
**Theme:** Make the first authenticated experience faster and less chatty  
**System posture:** Controlled beta with a more focused dashboard API  
**Commit anchors:** `24d5160cb`, `de234c474`, `ff1bf0702`, `265346dc0`, merged by `e03def956`

The dashboard became a central product surface, but its data depended on several backend calls and repeated auth-state checks. Recent performance work moved that experience toward a dedicated summary path.

### What Changed

The backend added:

- `dashboardController`
- `dashboardService`
- `dashboardRoutes`
- `/api/dashboard/summary`
- performance indexes in `production_v9_performance_indexes.sql`
- related updates to `livecode v6.sql`

Authentication and dashboard-related backend code changed to reduce unnecessary work and centralize summary loading.

Frontend changes updated:

- `AuthContext`
- Dashboard data loading
- Login UI
- Signup UI
- dashboard tests

Render configuration was also updated alongside this performance pass.

### Why It Mattered

Dashboard is the first meaningful screen after login. It should not feel slow, fragmented, or dependent on a scattered set of expensive calls.

Creating a dedicated summary endpoint makes the dashboard more intentional:

- backend owns the aggregation
- frontend gets a clearer contract
- tests can mock one product-level summary
- indexes support the hot path

### Lessons Learned

Performance is often a product-shape issue before it is a micro-optimization issue. If a page needs a coherent summary, the backend should expose a coherent summary instead of making the browser assemble it from unrelated calls.

Auth state also needs to be cheap and predictable because every protected surface depends on it.

### Remaining Gaps

- measure dashboard p95 latency in staging
- add external monitoring for `/api/dashboard/summary`
- keep indexes reviewed as dashboard analytics evolve
- add browser smoke coverage for login -> dashboard flow

### Next Direction

The next system chapter should prove this work under real event conditions: load rehearsal, monitoring, restore drill, and deployment smoke checks.

---

## Current State: June 2026

**Theme:** C++-first, provider-based execution, responsive beta platform  
**System posture:** Useful and coherent, but not public-production complete

Current truth:

- React frontend
- Express backend
- Socket.io realtime
- MySQL database
- Redis/BullMQ queue
- provider-based C++ execution
- Piston provider
- isolated C++ runner provider
- development-only native C++ provider
- public runner protected by `RUNNER_API_KEY` in current free Render model
- C++ as production-supported language
- route-level frontend code splitting
- C++-scoped Monaco editor loading
- responsive Arena, Practice, Lobby, Header, and Admin improvements
- dedicated dashboard summary API
- performance indexes for dashboard/auth hot paths
- admin audit logging and Audit Logs page
- classified audit logs with category, severity, and status
- auth-version invalidation for role/status changes
- failed-login lockout through durable login security events
- refresh-token rotation with hashed token families and reuse detection
- baseline CI for backend checks, curriculum audit, frontend tests, and frontend build
- practice time and skip analytics
- optional Socket.io Redis adapter for scale testing
- v6 schema and v7 professional CS curriculum seed baseline
- no seeded default accounts
- first user becomes admin

The system is strong enough for controlled evaluation. It should not yet be opened to unrestricted public traffic.

## Next Evolution

The next chapters should move the system from beta to production candidate.

### Security Hardening

- improve token storage and refresh strategy
- decide production access-token storage and add realtime rate limiting
- extend audit logging whenever new admin mutation surfaces are added

### Operational Maturity

- add external monitoring
- add queue and execution-provider alerts
- document a successful restore drill
- add deployment automation and post-deploy smoke checks
- run load tests
- define incident response owners

### Product Maturity

- improve practice analytics
- tune readiness recommendations
- strengthen admin publish validation
- improve session recovery and stale-match handling
- add better content quality workflows

### Scale Readiness

- validate Socket.io Redis adapter under multiple API instances
- decide worker deployment topology
- define multi-node session strategy
- test queue behavior under load

### Future Language Expansion

Additional languages should only be added after the platform can fully support them as product experiences:

- runtime installed
- harnesses built
- Monaco mode configured
- starter code added
- problems authored for that language
- admin tooling supports it
- health checks verify it
- end-to-end tests cover it

Until then, C++ remains the production language.

---

## Evolution Index

| Phase | Theme | Status |
|-------|-------|--------|
| Origin | Competitive coding arena concept | Historical |
| Phase 1 | Auth, sessions, rounds | Foundation |
| Phase 2 | Practice joins competition | Product expansion |
| Phase 3 | Execution experiments | Historical learning |
| Phase 4 | C++ and Piston consolidation | Historical core |
| Phase 5 | Admin operations surface | Current core |
| Phase 6 | Player experience maturity | Current core |
| Phase 7 | Production readiness | Continuing |
| Phase 8 | Trust boundaries and test signal | Current core |
| Phase 9 | Operations visibility | Current core |
| Phase 10 | Route-split frontend and operations workspace | Current core |
| Phase 11 | Monaco trim and C++ editor alignment | Current core |
| Phase 12 | Audit, analytics, CI, and scale readiness | Current core |
| Phase 13 | Execution isolation and provider routing | Current core |
| Phase 14 | Public runner protection and deployment shape | Current core |
| Phase 15 | Execution documentation consolidation | Current core |
| Phase 16 | Responsive UX pass across player and admin surfaces | Current core |
| Phase 17 | Dashboard performance and auth-state hardening | Current core |

The next entry should be added when the system completes a meaningful production-readiness milestone or makes a major architectural/product turn.
> **Historical system record.** Use [Architecture](../ARCHITECTURE.md), [Arena Lifecycle](../architecture/ARENA_LIFECYCLE.md), and [Execution Pipeline](../architecture/EXECUTION_PIPELINE.md) for current truth.
