# Full-Stack Developer Crash Course Through LiveCode Arena

**Purpose:** Use this project as a living classroom for becoming a stronger full-stack developer, system thinker, code reader, debugger, collaborator, and AI-assisted engineer.

This is not a generic React or Node tutorial. It teaches full-stack development through the system in front of you: LiveCode Arena, a C++-first coding platform with practice, competitive arena matches, admin operations, code execution, realtime events, database state, deployment workflows, and production-readiness work.

The goal is simple: you should become able to explain this system naturally because you understand how it thinks.

---

## 1. The Mindset First

Good developers are not people who memorized every framework. Good developers are people who can look at an unclear system and slowly make it clear.

They ask:

- What is this system trying to do?
- Who uses it?
- What happens when a user clicks this button?
- Where is the source of truth?
- What can fail?
- How would I prove this works?
- How would I explain it to someone else?

LiveCode Arena is a good learning project because it forces you to think across many layers:

- user experience
- frontend state
- backend routes
- authentication
- database design
- realtime communication
- background jobs
- code execution
- security
- deployment
- monitoring
- documentation

A shallow developer sees folders. A strong developer sees flows.

---

## 2. What This System Is

LiveCode Arena is a full-stack coding platform.

In plain English:

> Users learn C++ concepts in Practice, compete in live coding matches in Arena, and admins manage curriculum, users, content quality, platform health, and audit records.

In technical terms:

```text
React frontend
  -> Express API
  -> MySQL database
  -> Redis and BullMQ queue
  -> Socket.io realtime layer
  -> C++ execution providers
  -> Vercel and Render deployment
```

The system has three major product surfaces:

| Surface | Who uses it | Purpose |
|---------|-------------|---------|
| Player app | Learners and competitors | Dashboard, Practice, Lobby, Arena, Profile |
| Admin app | Operators and content managers | Problems, concepts, users, sessions, analytics, operations, audit logs |
| Execution system | Backend and runner services | Compile and run C++ safely through configured providers |

When explaining the project, start with the product before the technology. Technology exists to serve the product.

---

## 3. The Big System Map

Use this map whenever you feel lost:

```text
Browser
  |
  | React routes, forms, pages, Socket.io client
  v
Frontend src/
  |
  | Axios HTTP calls and Socket.io events
  v
Backend server.js
  |
  +--> routes/
  |      |
  |      v
  |    controllers/
  |      |
  |      v
  |    services/
  |      |
  |      +--> models / SQL / MySQL
  |      +--> queues / Redis / workers
  |      +--> execution providers / C++ runner
  |
  +--> socket/socketHandler.js
  |
  +--> healthService / auditService / backup jobs
```

Important files to know:

| Area | Files |
|------|-------|
| Frontend routes | `frontend/src/App.jsx` |
| Frontend API client | `frontend/src/services/api.js` |
| Frontend auth state | `frontend/src/context/AuthContext.jsx` |
| Frontend realtime state | `frontend/src/context/SocketContext.jsx` |
| Backend entrypoint | `backend/server.js` |
| HTTP route definitions | `backend/routes/` |
| Request handlers | `backend/controllers/` |
| Business rules | `backend/services/` |
| Socket.io events | `backend/socket/socketHandler.js` |
| Queue | `backend/queues/submissionQueue.js` |
| Worker | `backend/workers/submissionWorker.js` |
| Execution router | `backend/services/executionEngineService.js` |
| Execution providers | `backend/execution_engine/providers/` |
| Isolated runner | `cpp-runner-service/` |
| Shared execution helpers | `shared/execution/` |
| Database baseline | `backend/config/db_versions/working_version/` |
| Migrations | `backend/database/migrate.js` |
| Deployment | `render.yaml`, `.github/workflows/` |

If you can connect these files in your mind, you can understand most of the system.

---

## 4. How To Read This Codebase

Do not start by opening random files. Start from a user workflow.

Good code reading follows a path:

1. Pick a user action.
2. Find the frontend route or component.
3. Find the API call or Socket.io event.
4. Find the backend route.
5. Find the controller.
6. Find the service.
7. Find the database query, queue, execution provider, or socket emission.
8. Find the response back to the frontend.
9. Ask what can fail at every boundary.

Example: login.

```text
User enters credentials
  -> frontend/src/pages/Login/Login.jsx
  -> useAuth().login(...)
  -> frontend/src/context/AuthContext.jsx
  -> frontend/src/services/api.js
  -> POST /api/auth/login
  -> backend/routes/authRoutes.js
  -> backend controllers/services
  -> MySQL users table
  -> JWT and refresh session
  -> frontend stores token/user
  -> redirect to /dashboard or /admin
```

Example: practice code submission.

```text
User submits C++ code in Practice
  -> PracticeArena page
  -> API request to practice submission endpoint
  -> practiceController
  -> executionEngineService
  -> isolated_cpp or piston provider
  -> runner compiles and runs tests
  -> result normalized
  -> progress/rewards updated
  -> frontend displays result
```

Example: arena challenge.

```text
User joins lobby
  -> Socket.io connection authenticates with JWT
  -> socketHandler joins user/lobby rooms
  -> challenger sends lobby:challenge
  -> lobbyService validates availability
  -> target receives lobby:challenge_received
  -> target accepts
  -> matchmakingService creates session
  -> both users receive match:start_countdown
  -> Arena loads session and rounds
```

This is how experienced developers read systems: through motion.

---

## 5. Frontend Development Through This Project

The frontend is a React app using Vite for production builds.

Its job is not just to show screens. Its job is to turn backend state into useful human workflows.

Important frontend ideas:

| Concept | Where to study | What it teaches |
|---------|----------------|-----------------|
| Routing | `frontend/src/App.jsx` | How product surfaces are organized |
| Auth state | `frontend/src/context/AuthContext.jsx` | How login, session restore, logout, and idle timeout work |
| API client | `frontend/src/services/api.js` | How requests attach tokens, retry, deduplicate, handle 401/403/429 |
| Socket state | `frontend/src/context/SocketContext.jsx` | How realtime identity connects to frontend state |
| Player pages | `frontend/src/pages/Dashboard`, `Practice`, `Lobby`, `Arena`, `Profile` | Core user workflows |
| Admin pages | `frontend/src/pages/admin` | Operational workflows and role-aware UI |
| Shared components | `frontend/src/components` | Reuse, UI consistency, and interaction patterns |

A strong frontend developer asks:

- What does the user need to understand right now?
- What state is local, and what state belongs to the server?
- What happens during loading, error, empty, and success states?
- Can the user accidentally double-submit?
- Does the UI recover when the token expires?
- Is this page useful on a smaller screen?

In this project, `api.js` is especially important because it is the gatekeeper between browser and backend. It attaches JWTs, handles refresh, redirects disabled or stale sessions, deduplicates mutating requests, and applies rate-limit cooldowns.

That is frontend engineering, not just UI.

---

## 6. Backend Development Through This Project

The backend is an Express API with routes, controllers, services, middleware, Socket.io, queues, workers, and provider-based execution.

The clean way to understand it:

```text
server.js wires the app together.
routes/ defines URLs.
controllers/ handles request and response.
services/ owns business rules.
models/ and SQL own persistence.
middleware/ handles cross-cutting concerns.
socket/ owns realtime events.
queues/ and workers/ own async work.
```

Good backend developers care about boundaries.

Controllers should not become giant business-rule files. Services should not know too much about HTTP. Database queries should be intentional. Middleware should be predictable. Errors should be handled consistently.

When reading a backend feature, ask:

- What route exposes this behavior?
- What validation happens before business logic?
- What service owns the rule?
- What database rows are read or changed?
- Is the action authenticated?
- Is it authorized?
- Is it audited?
- What happens if a dependency is down?

This project has strong examples:

- `healthService` checks database, Redis, execution providers, queue, and worker readiness.
- `auditService` records sensitive admin mutations.
- `executionEngineService` routes C++ execution through configured providers.
- `submissionQueue` and `submissionWorker` separate submission intake from background execution.
- `socketHandler` authenticates realtime connections and owns lobby/match event rules.

---

## 7. Database Thinking

The database is the durable truth.

Frontend state can disappear. Backend memory can restart. Socket rooms can be lost. The database is where long-term facts live.

In this project, MySQL stores:

- users
- auth/session-related data
- curriculum levels and concepts
- problems and test cases
- practice progress
- competitive sessions
- rounds and submissions
- rewards and analytics
- admin audit logs
- migration records

A good developer studies the schema to understand the product.

Ask:

- What entities exist?
- Which tables reference each other?
- What does the system consider permanent?
- What should never be deleted because history depends on it?
- What indexes exist for common queries?
- How does the system evolve schema safely?

Important principle:

> Database design is product design with consequences.

For example, archiving a problem is safer than deleting it if submissions, sessions, progress, and audit history reference it. That is not just a technical decision. It preserves truth.

---

## 8. Lessons From The Backend Normalization Pass

The recent backend normalization work is one of the best learning examples in this project because it shows how real systems improve without a reckless rewrite.

What changed:

- old compatibility probes were removed after the v6 schema became the trusted baseline
- the retired `userModel` facade was replaced by focused domain models
- large admin controller responsibilities were split into clearer domain controllers
- `users` was narrowed toward identity/auth ownership
- lower-risk user domains moved into split tables:
  - `user_preferences`
  - `user_account_security`
  - `user_lifecycle`
  - `user_activity_summary`
  - `user_progress_summary`
- high-risk auth fields stayed on `users`: `password`, `auth_version`, `is_admin`, `admin_role`, and `disabled_at`
- the final closeout migration removed the duplicated legacy user-domain columns from `users`

The important lesson is this:

> Refactoring is safest when you separate behavior from storage before changing storage.

We did not begin by moving columns. We first created clearer model boundaries and tests. That gave the system a place to absorb the database change without forcing controllers and services to know every schema detail.

### Lesson 1: Normalization Is Ownership

Normalization is not just "make more tables." It asks:

- Which module owns this fact?
- Which workflows depend on it?
- Is this value a direct security guard or descriptive metadata?
- Can we change storage without changing the API contract?

That is why `disabled_at` stayed on `users`, while `disabled_by`, `disabled_reason`, deletion request fields, and anonymization metadata moved to `user_lifecycle`. One field blocks access immediately. The others describe lifecycle history.

### Lesson 2: Keep High-Risk Reads Simple

Auth and permission checks should stay direct.

The system kept these on `users`:

- password verification
- auth-version invalidation
- admin role checks
- disabled-account enforcement

This reduces coupling between login/session safety and lower-risk profile/account metadata. A normalized design that makes auth fragile is not an improvement.

### Lesson 3: Transitional Dual-Writes Are Boring, Valuable, And Temporary

During the migration, split tables received writes while legacy `users` columns were retained. Reads preferred split tables and fell back to `users`.

That transition pattern mattered because it let us:

- preserve current behavior
- verify the new access path
- avoid a big-bang migration
- delay legacy-column removal until the system had proven stable

Once targeted tests, migration ordering, lint, and the full backend suite were green, the final migration removed those duplicated columns. The final state is cleaner: split tables are now the source of truth for preferences, account security, lifecycle metadata, activity rollups, and progress rollups.

### Lesson 4: Tests Are Design Guardrails

The tests did more than check syntax. They caught a real query issue: a support query referenced the lifecycle alias before joining the split table. That is the value of focused tests around behavior before and after refactoring.

Good tests in this pass protected:

- login streak and XP writes
- reward XP writes
- admin disable behavior
- account deletion/self-deactivation
- notification audience filtering
- learner support filtering
- admin user list/detail response shape
- migration schema shape

The lesson:

> A refactor without tests is a bet. A refactor with targeted tests is engineering.

### Lesson 5: Documentation Is Part Of The Change

When schema ownership changes, future developers need a map. The code can be correct and still be hard to maintain if the docs still describe the old world.

The permanent reference is now:

```text
docs/reference/DATABASE_NORMALIZATION.md
```

The temporary checklist was useful while the project was still open, but the permanent documentation is the lasting artifact once the normalization is complete.

### How To Explain This Refactor

Use this explanation:

> We reduced coupling by moving user subdomains behind focused models and split tables. We preserved behavior by keeping API response shapes stable, used temporary dual-writes during the migration, then removed the duplicated legacy columns once the split paths were verified. High-risk auth fields stayed on `users`, while preferences, account security, lifecycle metadata, activity summary, and progress summary gained clearer ownership.

That is what mature backend work looks like: smaller ownership boundaries, less runtime guesswork, and more evidence.

---

## 9. Realtime Systems Thinking

Socket.io powers the lobby and arena experience.

Realtime systems are harder than normal HTTP because state can change without a page refresh.

LiveCode Arena uses Socket.io for:

- lobby presence
- challenge delivery
- challenge responses
- match countdowns
- match room joins
- opponent submitted events
- disconnect and reconnect grace
- forfeit events

Important rooms:

| Room | Purpose |
|------|---------|
| `lobby` | Broadcast lobby player list |
| `user:<id>` | Send direct events to all sockets for a user |
| `session:<id>` | Send match events to players in one session |

The system now includes a Redis adapter smoke:

```bash
cd backend
npm run smoke:socket:redis
```

That test starts two Socket.io servers and proves room events cross instance boundaries through Redis. This matters because without a Redis adapter, multiple backend instances do not automatically share Socket.io rooms.

The lesson:

> Horizontal scaling is not just “run more servers.” You must know what state was process-local and how it becomes shared.

---

## 10. Code Execution Thinking

Code execution is one of the riskiest parts of the platform.

Users submit C++ code. The system must compile and run it without trusting it.

The execution path:

```text
practiceController or submissionService
  -> executionEngineService.run(...)
  -> provider sequence
  -> isolated_cpp / piston / native_cpp
  -> compile and run
  -> normalize result
  -> return verdict
```

`executionEngineService` teaches a major system design idea: provider routing.

Instead of hardcoding one execution method everywhere, the system has an abstraction:

- Piston provider
- isolated C++ runner provider
- native C++ provider for development-only fallback

That makes the system more flexible and safer.

Good execution-system questions:

- Is this provider safe enough for production?
- What timeout protects the system?
- What output limit prevents abuse?
- What happens if the provider is down?
- Is fallback allowed?
- Are errors normalized so the frontend can understand them?
- Are unsupported languages rejected clearly?

This is systems thinking: one feature, many failure modes.

---

## 11. Security Thinking

Security is not a feature you add at the end. It is a habit across the system.

In this project, security appears in many places:

- JWT authentication
- refresh-token lifecycle
- disabled-account enforcement
- auth-version invalidation when roles/status change
- Socket.io handshake authentication
- admin permissions
- audit logging
- rate limiting
- Helmet security headers
- CORS configuration
- protected runner API key
- production environment validation
- password-confirmed admin step-up for sensitive actions

Security questions to ask:

- Who is allowed to do this?
- How do we prove they are allowed?
- What happens if their role changes while they are logged in?
- Could a user forge an ID in a request?
- Does the server trust frontend-provided identity?
- Are sensitive admin actions audited?
- Are secrets kept out of logs?
- Are dangerous production settings blocked?

The mature lesson:

> Never let the frontend be the source of authority for identity or permission.

The frontend can guide the user experience. The backend must enforce the rule.

---

## 12. Production Readiness

A beginner asks, “Does it work?”

A production-minded developer asks:

- Does it still work when Redis is down?
- Does it fail safely when execution providers are unavailable?
- Can operators see what is wrong?
- Can we restore the database?
- Can we deploy without guessing?
- Can we smoke test the deployment?
- Can we handle load?
- Can we explain the remaining risks?

LiveCode Arena has readiness pieces:

- `/health/live`
- `/health/ready`
- Admin Operations page
- production smoke scripts
- frontend browser smoke
- Redis adapter smoke
- load-test baseline
- backup job
- migration tooling
- CI workflow
- deployment workflows
- production readiness report

Important commands:

```bash
cd backend
npm run smoke:production
npm run e2e:arena
npm run load:baseline
npm run smoke:socket:redis
```

```bash
cd frontend
npm run build
npm run smoke:production
```

Production readiness is evidence. If you cannot show evidence, you only have hope.

---

## 13. What Makes A Good System

A good system is not one with the most clever code. A good system is understandable, changeable, testable, observable, and honest about its limits.

Good systems have:

- clear boundaries
- simple mental models
- consistent naming
- stable data ownership
- safe failure behavior
- enough tests around important behavior
- logs and health checks
- secure defaults
- documented operational procedures
- migration and backup discipline
- room to evolve

LiveCode Arena is moving toward that shape. It has clear surfaces, provider-based execution, health checks, audit logs, smoke tests, migration tracking, and a documentation structure that separates canonical guides from history.

The remaining work also matters:

- external monitoring and alerting
- backup restore drill
- staged load-test results
- production token-storage decision
- continued audit coverage as sensitive admin actions expand
- realtime rate limits
- staging rehearsal for multi-instance scaling

A professional system does not hide unfinished work. It names it.

---

## 14. What Makes A Good Developer

Good developers are built by habits.

### Curiosity

You ask why the system works this way, not just how to change it.

### Patience

You read before editing. You trace before guessing. You let the system teach you.

### Precision

You use exact names, exact errors, exact commands, exact assumptions.

### Taste

You prefer simple, consistent solutions that fit the codebase.

### Responsibility

You do not treat tests, docs, security, or operations as someone else's job.

### Communication

You explain tradeoffs clearly. You name uncertainty. You write docs future people can trust.

### Debugging discipline

You move from symptom to cause:

```text
What happened?
Where did it happen?
What changed?
What evidence do I have?
What is the smallest thing I can test?
What did the test prove?
```

The best developers are not always the fastest typists. They are the best at reducing confusion.

---

## 15. How To Explain This System

Practice these explanations until they feel natural.

### 30-second explanation

LiveCode Arena is a full-stack C++ learning and competition platform. The React frontend gives users Practice, Lobby, Arena, Profile, and Admin workflows. The Express backend handles auth, curriculum, matches, submissions, analytics, admin operations, and health checks. MySQL stores durable state, Redis supports queues and realtime scaling, Socket.io powers live lobby and match events, and C++ execution is routed through provider-based services like the isolated runner or Piston.

### Product explanation

The product helps users learn programming concepts through Practice, then apply them in competitive coding matches. Admins can manage curriculum, problems, users, sessions, analytics, audit logs, and platform health. The system is designed so learning progress, content quality, execution safety, and realtime competition all support each other.

### Technical architecture explanation

The frontend is a Vite React app with lazy-loaded routes and centralized auth/API handling. The backend is an Express app with route-controller-service boundaries, MySQL persistence, Redis-backed queues, Socket.io realtime events, and provider-based C++ execution. The deployment shape uses Vercel for frontend, Render for backend and the isolated runner, MySQL and Redis for state, and GitHub Actions for CI/CD and smoke checks.

### Production readiness explanation

The system is controlled-beta ready because it has auth hardening, sensitive admin step-up authentication, readiness endpoints, admin operations, audit logs, execution-provider isolation, CI, smoke tests, backups, load-test tooling, and Redis adapter smoke coverage. Public production still needs external monitoring, restore-drill proof, staged load evidence, token-storage finalization, realtime rate limits, and multi-instance staging rehearsal.

---

## 16. How To Work With AI Well

AI is powerful, but it should make you more active, not passive.

Use AI for:

- mapping unfamiliar code
- tracing feature flows
- explaining errors
- generating test ideas
- drafting docs
- comparing implementation options
- reviewing code for risks
- building checklists

Do not use AI as a replacement for understanding.

Good AI prompts:

```text
Trace the login flow end to end. Identify the files involved and explain what each layer owns.
```

```text
Review this change for production risks. Focus on auth, data integrity, error handling, and tests.
```

```text
Before editing, inspect the current patterns and tell me where this feature belongs.
```

```text
Explain this file as if I need to maintain it next month.
```

Bad AI prompts:

```text
Fix everything.
```

```text
Make it production ready.
```

```text
Add feature.
```

The difference is context. AI performs better when you ask like an engineer.

Rules for working with AI:

1. Ask it to inspect before editing.
2. Make it explain its assumptions.
3. Ask for file references.
4. Ask for tests or verification.
5. Review its output.
6. Do not accept code you cannot explain.
7. Use it to sharpen your thinking, not outsource your judgment.

The highest-value AI workflow is:

```text
Explore -> Explain -> Plan -> Implement -> Verify -> Document -> Reflect
```

---

## 17. The Developer's Notebook

When reading any system, keep notes in this shape:

```text
Feature:

User goal:

Frontend files:

Backend routes:

Controllers:

Services:

Database tables:

Realtime events:

External dependencies:

Failure modes:

Tests:

Open questions:

How I would explain it:
```

This turns confusion into structure.

Try it for:

- login
- signup
- practice submission
- lobby challenge
- match forfeit
- admin problem archive
- admin problem restore
- admin audit logs
- production smoke
- backup
- Redis adapter smoke

---

## 18. Code Review Mindset

When reviewing code, do not only ask if it runs.

Ask:

- Is the behavior correct?
- Is the ownership clear?
- Is the change smaller than it could be?
- Does it fit existing patterns?
- Are errors handled?
- Are permissions enforced on the backend?
- Does it preserve data integrity?
- Could it break existing workflows?
- Is there a test for the risk?
- Do the docs need updating?

For LiveCode Arena, always pay special attention to:

- auth and role checks
- user ID trust boundaries
- Socket.io event identity
- code execution safety
- database migrations
- admin mutations
- reward/progression changes
- queue behavior
- production environment values

Good review is an act of care. You are protecting users, operators, future developers, and your own future self.

---

## 19. Debugging Playbook

Use this when something breaks.

### Step 1: Name the symptom

Bad:

```text
It doesn't work.
```

Good:

```text
Submitting a correct C++ practice solution returns SYSTEM_ERROR after 30 seconds.
```

### Step 2: Locate the boundary

Is the problem in:

- browser rendering?
- frontend state?
- API request?
- backend route?
- database query?
- queue?
- worker?
- execution provider?
- Socket.io event?
- deployment environment?

### Step 3: Find evidence

Use:

- browser console
- network tab
- backend logs
- request IDs
- health endpoints
- database rows
- queue status
- test output
- smoke scripts

### Step 4: Make one small test

Examples:

```bash
curl http://localhost:5000/health/ready
```

```bash
cd backend
npm run smoke:production
```

```bash
cd frontend
npm run build
```

### Step 5: Explain the cause

If you cannot explain why the fix works, you are not finished.

---

## 20. Learning Path

### Phase 1: Map the system

Read:

- `README.md`
- `docs/README.md`
- `docs/ARCHITECTURE.md`
- `frontend/src/App.jsx`
- `backend/server.js`

Exercise:

Draw the system from browser to database to execution runner.

### Phase 2: Understand authentication

Read:

- `frontend/src/context/AuthContext.jsx`
- `frontend/src/services/api.js`
- `frontend/src/components/ProtectedRoute/ProtectedRoute.jsx`
- backend auth routes/controllers/services
- `backend/socket/socketHandler.js` authentication section

Exercise:

Explain how a stale role or disabled account is handled on HTTP and Socket.io.

### Phase 3: Understand Practice

Read:

- Practice frontend pages
- practice routes/controllers
- `executionEngineService`
- execution providers
- shared execution helpers

Exercise:

Trace a correct C++ submission from editor to verdict.

### Phase 4: Understand Arena

Read:

- Lobby page
- Arena page
- `socket/socketHandler.js`
- `lobbyService`
- `matchmakingService`
- `sessionService`
- `submissionQueue`
- `submissionWorker`

Exercise:

Explain how a challenge becomes a session.

### Phase 5: Understand Admin

Read:

- admin pages
- `adminController`
- `auditService`
- admin permissions utility
- admin routes

Exercise:

Explain why admin audit logs matter and what should be audited.

### Phase 6: Understand Operations

Read:

- `docs/DEPLOYMENT.md`
- `docs/OPERATIONS.md`
- `docs/SECURITY.md`
- `docs/TESTING.md`
- `docs/PRODUCTION_READINESS_REPORT.md`

Exercise:

Explain what remains before public production.

### Phase 7: Build something small

Choose one:

- add a new admin filter
- add a new health-check detail
- add a frontend empty state
- add a backend service test
- improve a runbook
- add one more smoke assertion

Rule:

You must trace, implement, test, and document.

---

## 21. Vocabulary Through This Project

| Term | Meaning in this project |
|------|-------------------------|
| Route | A URL mapping such as `/api/auth/login` or React path `/dashboard` |
| Controller | Backend function that handles request/response |
| Service | Backend module that owns business rules |
| Middleware | Code that runs before routes, such as auth, rate limits, logging |
| Model | Data-access layer or database-facing logic |
| Migration | Controlled database schema/data change |
| Seed | Baseline data installed into a database |
| Provider | Swappable implementation behind a shared interface |
| Queue | Redis/BullMQ-backed async work list |
| Worker | Process that consumes queued jobs |
| Socket room | Realtime grouping for targeted events |
| Source of truth | The place where durable truth lives, usually MySQL |
| Readiness | Whether the system can safely receive real traffic |
| Liveness | Whether the process is alive |
| Smoke test | Fast test proving critical paths are wired correctly |
| Fallback | Secondary path used when the preferred path is unavailable |
| Observability | Ability to understand system behavior from logs, metrics, health checks |
| Idempotency | Repeating an action safely without duplicate harmful effects |
| Race condition | Bug caused by timing between concurrent operations |
| Trust boundary | Place where data crosses from less-trusted to more-trusted context |

---

## 22. Your Standard For Mastery

You are becoming strong with this system when you can:

- explain every major folder's purpose
- trace login end to end
- trace practice submission end to end
- trace arena challenge end to end
- explain why Socket.io uses user/session/lobby rooms
- explain why Redis matters for queues and horizontal realtime scaling
- explain how code execution is isolated and routed
- explain the database baseline and migration idea
- explain current production readiness and remaining risks
- read a new feature without panic
- ask AI precise questions and verify its answers
- make a small change, test it, and document it

The real goal is not to memorize files.

The real goal is to build an engineer's instinct:

> I can enter a system, understand its shape, improve it carefully, and explain my reasoning.

That instinct is what makes you valuable.

---

## 23. Practice Prompts

Use these prompts with yourself or AI.

```text
Explain the login flow in LiveCode Arena from button click to dashboard redirect.
```

```text
Trace a practice submission through frontend, backend, execution provider, and result rendering.
```

```text
What are the main trust boundaries in this system?
```

```text
What state is stored in the frontend, backend memory, Redis, and MySQL?
```

```text
What would break if we ran two backend instances without the Socket.io Redis adapter?
```

```text
What evidence proves this system is controlled-beta ready?
```

```text
What are the top five risks before public production?
```

```text
Review this feature for data integrity, auth, tests, and docs.
```

```text
Teach this file to me like I will maintain it next month.
```

---

## 24. Final Advice

Do not rush past confusion. Confusion is where the learning is.

For the deeper lessons from the frontend/admin refactor, telemetry work, performance thinking, realtime direction, and PracticeArena follow-ups, read:

```text
docs/learning/REFACTOR_PERFORMANCE_AND_PRODUCT_LESSONS.md
```

When the system feels too large, shrink the problem:

```text
One user action.
One route.
One service.
One table.
One test.
One explanation.
```

Then connect the pieces.

That is full-stack development. Not knowing everything at once, but knowing how to build understanding deliberately.

LiveCode Arena is your training ground. Treat every feature as both product work and developer education.
