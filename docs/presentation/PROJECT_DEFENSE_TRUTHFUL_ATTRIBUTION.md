# LiveCode Arena Defense: Original Work, Borrowed Tools, Inspiration, and Honest Limits

**Purpose:** Prepare a truthful project defense that answers doubts about what is original, what is borrowed, what is inspired by existing systems, and what should not be claimed.

**Project:** LiveCode Arena  
**Author:** Derrick Bwalya  
**Prepared:** June 2026  
**Scope checked:** Repository structure, frontend/backend code, database schema, execution services, tests, documentation, and comparable programming-practice platforms.

---

## 1. Short Defense Position

The honest defense is:

> LiveCode Arena is my integrated academic software project for structured C++ programming practice, real-time peer competition, automated judging, learner progress tracking, and school-managed administration. I did not invent code editors, online judges, or competitive programming platforms. I used existing tools and ideas where appropriate, especially Monaco for browser-based code editing and Piston/Judge0-style research for code execution. My contribution is the design and implementation of the LiveCode Arena system around a school-managed practice-to-competition workflow, with its own database model, backend services, frontend pages, admin console, game rules, progression logic, execution-provider abstraction, and C++ runner integration.

This is the cleanest position because it is both strong and true. It does not pretend that every concept in the system is new to the world. It explains that the project contribution is in the application design, integration, implementation, and educational workflow.

---

## 2. What The Project Is

LiveCode Arena is a C++-first programming practice and competition platform with three connected areas:

1. **Practice Arena:** Students learn and solve programming problems by concept and progression level.
2. **Compete/Arena:** Students challenge peers in timed head-to-head coding rounds.
3. **Admin Console:** School/admin users manage learners, concepts, problems, test cases, sessions, analytics, settings, and system readiness.

The system is not just a code runner. It combines:

- learner authentication and roles
- structured curriculum levels and concepts
- practice problem progression
- real-time lobby and match flow
- automated C++ judging
- visible and secret test cases
- match lives, rounds, scoring, ELO, XP, and achievements
- learner recovery and recommendations
- admin content management
- admin audit logs
- analytics and operations dashboards
- deployment and execution-provider configuration

Repository evidence:

- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/EXECUTION.md`
- `docs/product/GAME_RULES.md`
- `docs/product/ADMIN_GUIDE.md`
- `backend/services/`
- `backend/controllers/`
- `backend/config/db_versions/working_version/livecode v6.sql`
- `frontend/src/pages/`
- `cpp-runner-service/`

---

## 3. What Is Original To This Project

The strongest defensible original work is not that every idea is globally unique. It is that this particular system, data model, rules, screens, and integrations were built for the LiveCode Arena educational goal.

### 3.1 Product Concept and Educational Workflow

Original project-specific contribution:

- The separation of **Practice** and **Compete** as two connected learning stages.
- The idea that practice builds readiness, and competition pressure-tests what was learned.
- The school/admin-managed workflow, where an institution can maintain content and monitor system usage.
- A learner journey where dashboard recommendations, recovery items, concept mastery, XP, achievements, and match outcomes all support programming practice.

Similar systems have coding problems and contests, but LiveCode Arena's local design joins these into a school-oriented teaching loop:

```text
Practice concepts -> build readiness -> compete with peers -> review results -> improve through practice
```

### 3.2 System Architecture

The project-specific architecture is:

```text
React/Vite frontend
  -> REST API + Socket.io
  -> Express controllers
  -> domain services
  -> MySQL data model
  -> Redis/BullMQ queue
  -> execution provider router
  -> Piston or isolated C++ runner
```

Original implementation areas include:

- role-aware frontend routing
- protected player/admin surfaces
- practice APIs
- lobby/match APIs
- Socket.io real-time challenge and match events
- submission queueing and recovery
- admin routes and role permissions
- health/readiness checks
- provider fallback rules
- migration discipline and database versions

Relevant files:

- `docs/ARCHITECTURE.md`
- `backend/server.js`
- `backend/routes/`
- `backend/controllers/`
- `backend/services/`
- `backend/socket/socketHandler.js`
- `backend/queues/submissionQueue.js`
- `backend/workers/submissionWorker.js`

### 3.3 Database Design

The database schema is a major project-specific artifact. It contains tables for:

- users and account security
- refresh tokens and password resets
- curriculum levels and concepts
- problems and test cases
- problem tags
- sessions, rounds, and submissions
- user stats
- reward events
- notifications
- practice progress
- concept progress
- admin audit logs
- activity events
- learner support notes
- game settings
- migrations

Evidence: `backend/config/db_versions/working_version/livecode v6.sql`.

This schema is not Monaco, Piston, or Judge0. It is the project's own persistence model for the educational and competitive workflow.

### 3.4 Practice Mode

Project-specific practice features include:

- concept-based learning path
- level unlocking
- concept readiness thresholds
- practice problem ordering
- progress tracking per user/problem
- skip tracking and recovery
- hint reveal rules
- accepted-code storage
- detailed practice feedback
- concept mastery calculations
- practice reward events

Relevant files:

- `backend/controllers/practiceController.js`
- `backend/services/conceptMasteryService.js`
- `backend/services/practiceRecoveryService.js`
- `backend/services/recommendationService.js`
- `frontend/src/pages/practice/PracticeLearningPath.jsx`
- `frontend/src/pages/practice/PracticeArena.jsx`

### 3.5 Competition/Arena Rules

The Arena game logic is project-specific. It defines:

- live lobby presence
- player challenges
- solo and competitive matches
- server-selected problems
- same problem for both competitors
- reading phase and coding phase
- lives per player
- one official submit per round
- run console as preview execution
- queued official submissions
- visible/secret judge result handling
- wrong-submission lockout
- both-failed round resolution
- timeout resolution
- ELO, XP, and reward behavior

Relevant files:

- `docs/product/GAME_RULES.md`
- `backend/services/sessionService.js`
- `backend/services/roundService.js`
- `backend/services/submissionService.js`
- `backend/services/matchmakingService.js`
- `backend/socket/socketHandler.js`
- `frontend/src/pages/Lobby/Lobby.jsx`
- `frontend/src/pages/Arena/Arena.jsx`
- `frontend/src/pages/MatchResult/MatchResult.jsx`

### 3.6 Admin Console

The admin console is one of the clearest original system contributions because it makes the platform school-managed rather than only a public coding game.

Admin features include:

- admin dashboard
- users management
- concepts and levels
- problem editor
- archived problem recovery
- test case management
- content reports
- analytics
- notifications
- settings
- sessions review
- operations readiness
- audit logs
- scoped admin roles
- sensitive-action step-up authentication

Relevant files:

- `docs/product/ADMIN_GUIDE.md`
- `frontend/src/pages/admin/`
- `frontend/src/components/admin/`
- `backend/controllers/admin/`
- `backend/services/adminAnalyticsService.js`
- `backend/services/auditService.js`
- `backend/services/adminStepUpService.js`

### 3.7 Execution Abstraction and Isolated C++ Runner Integration

The project did not invent the concept of running code in a sandbox. However, the project-specific execution layer is meaningful:

- `executionEngineService` routes to providers.
- Providers include `piston`, `isolated_cpp`, and `native_cpp`.
- Fallback is allowed only for provider availability failures, not for wrong answers or syntax errors.
- The isolated C++ runner is a separate service with its own API key, health endpoints, temp directories, compile timeout, run timeout, and output limit.
- Practice and competition share normalized execution results.

Relevant files:

- `docs/EXECUTION.md`
- `backend/services/executionEngineService.js`
- `backend/execution_engine/providers/`
- `backend/execution_engine/harnesses/`
- `shared/execution/`
- `cpp-runner-service/src/`

---

## 4. What Is Borrowed Or Used As A Tool

The following should be openly acknowledged.

| Tool/Library/Service | What it does | How LiveCode Arena uses it | What not to claim |
| --- | --- | --- | --- |
| React | Frontend UI library | Builds the user/admin interface | Do not claim to have invented component-based UI |
| Vite | Frontend build tooling | Runs/builds frontend app | Do not claim custom bundler work |
| Monaco Editor | Browser code editor | Provides the code editing surface | Do not claim the editor itself is original |
| `@monaco-editor/react` | React wrapper for Monaco | Loads Monaco into React components | Do not claim editor integration was built from scratch |
| Node.js/Express | Backend server framework | REST API and middleware | Do not claim original web server framework |
| Socket.io | Real-time communication | Lobby, challenges, arena events, reconnect behavior | Do not claim raw WebSocket protocol implementation |
| MySQL | Database | Stores users, problems, sessions, submissions, progress | Do not claim database engine implementation |
| Redis/BullMQ | Queue infrastructure | Queues official submissions | Do not claim custom distributed queue engine |
| JWT/bcrypt | Auth/security tools | Tokens and password hashing | Do not claim cryptography was invented |
| Piston | External/open-source code execution engine | Optional execution provider and research basis | Do not claim Piston source code is yours |
| Judge0 | Researched online code execution API | Used as related research/comparison | Do not claim Judge0 is part of the current active implementation unless actually configured |
| Docker | Containerization | Runs database, Redis, runner, optional Piston | Do not claim container technology is original |

This is normal software engineering. Projects are expected to use frameworks and libraries. The original work is in how they are selected, configured, integrated, and combined to meet project requirements.

---

## 5. Monaco: What Is Yours And What Is Not

Monaco is not original to LiveCode Arena.

Microsoft describes Monaco as the fully featured code editor from VS Code and a browser-based code editor. Source: [microsoft/monaco-editor on GitHub](https://github.com/microsoft/monaco-editor).

What Monaco provides:

- browser-based code editor
- syntax highlighting
- editor model/view behavior
- keyboard/editor features
- web-worker-based language features

What LiveCode Arena adds around Monaco:

- when and where the editor appears
- practice and arena editor layout
- local Monaco asset loading
- C++ language configuration in the app context
- Run and Submit workflows
- connection to problem prompts and test cases
- connection to backend execution APIs
- feedback display after judging
- editor use inside game phases and one-submit rules

Repository evidence:

- `frontend/package.json` includes `monaco-editor` and `@monaco-editor/react`.
- `frontend/scripts/copyMonacoAssets.js` copies Monaco static assets.
- `frontend/src/components/CodeEditor/CodeEditor.jsx` loads Monaco locally and on demand.
- `frontend/src/pages/practice/PracticeArena.jsx` and `frontend/src/pages/Arena/Arena.jsx` use the editor inside the learning/game flow.

Good defense statement:

> Monaco is a third-party browser code editor. I used it because building a professional editor from scratch would be outside the scope of the project. My work was integrating Monaco into LiveCode Arena's practice and competition flows, loading it locally, connecting it to the execution backend, and designing the surrounding learner experience.

---

## 6. Piston, Judge0, And Code Execution

### 6.1 Piston

Piston describes itself as a high-performance general-purpose code execution engine, and its README says it is designed to run untrusted code. Source: [engineer-man/piston on GitHub](https://github.com/engineer-man/piston).

Important truth:

- The `piston/` directory in this repository is third-party Piston source code.
- That source code should not be presented as authored by Derrick.
- LiveCode Arena uses Piston as an optional provider/integration target.
- The current project documentation explains that the active free-tier deployment path uses the isolated C++ runner, not public Piston by default.
- Piston's public API is no longer freely public as of February 15, 2026; the Piston README says users without authorization may run their own instance because it is open source.

Repository evidence:

- `piston/`
- `backend/execution_engine/providers/pistonProvider.js`
- `backend/execution_engine/pistonService.js`
- `backend/__tests__/services/pistonService.test.js`
- `docs/EXECUTION.md`

Good defense statement:

> Piston is not my code. I researched it as a code execution engine and kept support for it as an optional provider. My project-specific work is the provider abstraction, the API integration, the result normalization, the fallback rules, and the decision to provide an isolated C++ runner for the current deployment constraints.

### 6.2 Judge0

Judge0 is an open-source, sandboxed online code execution system with support for many languages and use cases such as competitive programming platforms, e-learning platforms, online code editors, and online IDEs. Source: [Judge0 official website](https://judge0.com/).

Important truth:

- Judge0 is a related system and research reference.
- The current repository does not show Judge0 as an active execution provider.
- If asked, do not say LiveCode Arena uses Judge0 unless a real Judge0 provider has been implemented and configured.

Good defense statement:

> Judge0 helped me understand the online judge/code execution space. It is related work, not my implementation. LiveCode Arena's current code execution path is provider-based, with Piston optional and the isolated C++ runner as the practical configured path.

### 6.3 Isolated C++ Runner

The isolated C++ runner is project-specific implementation work. It is not the same as claiming full industry-grade sandboxing, but it is a real separate execution service.

It provides:

- separate process/service from backend
- `/health/live`, `/health/ready`, and `/execute`
- API-key protection for execution
- temporary per-run directories
- C++ compile step
- per-test execution
- timeout handling
- output limits
- visible/secret test separation
- result normalization

Relevant files:

- `cpp-runner-service/README.md`
- `cpp-runner-service/src/server.js`
- `cpp-runner-service/src/runner/compile.js`
- `cpp-runner-service/src/runner/execute.js`
- `cpp-runner-service/src/runner/harnessAdapter.js`
- `shared/execution/`

Honest limitation:

> The isolated C++ runner improves separation from the backend, but it is not the same as a fully hardened public online judge infrastructure. Production hardening still needs container restrictions, memory/CPU limits, network restrictions, monitoring, and load testing.

---

## 7. Similar Systems And What People May Point To

Panel members may compare LiveCode Arena to LeetCode, HackerRank, Codeforces, CodeChef, Judge0 IDE, or Piston-based online IDEs. That comparison is fair. The defense should not deny similarity. It should explain the difference in scope and contribution.

| Existing system | Similarity to LiveCode Arena | Difference from LiveCode Arena |
| --- | --- | --- |
| LeetCode | Coding problems, online submissions, practice focus | LiveCode Arena is school-managed, C++-first, with peer arena matches and admin governance for a local institution |
| HackerRank | Coding challenges, skills practice, assessments, hiring/education features; HackerRank says millions of developers use it to practice and certify skills ([source](https://www.hackerrank.com/)) | LiveCode Arena is not a hiring platform; it is an academic project centered on local learners, curriculum concepts, and supervised competition |
| Codeforces | Contests, problemsets, rating, competitive programming; Codeforces presents contests/problemset/rating features on its site ([source](https://codeforces.com/)) | LiveCode Arena is not a global competitive programming community; it focuses on practice-to-competition learning for students |
| CodeChef | Courses, practice problems, contests | LiveCode Arena is smaller and locally administered, with its own admin console and C++ runner path |
| Judge0 IDE/API | Online code execution and editor-like experiences; Judge0 supports code execution platforms and e-learning use cases ([source](https://judge0.com/)) | LiveCode Arena is the learning/game/admin application around execution, not just execution infrastructure |
| Piston examples/Web IDEs | Code execution backend | LiveCode Arena uses/learns from Piston but implements its own platform logic, database, practice flow, match rules, and admin console |

The key answer:

> Similarity of category is not copying. A hospital system, school system, and banking system may all have login pages and dashboards, but originality is judged in the specific design, implementation, data model, workflow, and purpose. LiveCode Arena belongs to the known category of programming-practice and online-judge systems, but its implementation and school-managed practice/competition loop are project-specific.

---

## 8. What Could Be Mistaken As Copied

### 8.1 The Piston Folder

This is the most obvious risk.

The repository contains a `piston/` directory with Piston source code and language packages. That is third-party open-source code. It should be clearly labelled as vendor/third-party/external if the panel sees the repository.

Defense:

> The `piston/` directory is included for optional self-hosting/testing of the Piston execution engine. It is not claimed as original LiveCode Arena code. The LiveCode Arena integration code is in the backend provider layer and execution service abstraction.

Recommendation:

- In the final presentation, explicitly mention Piston under "External tools used".
- If submitting code, consider adding a `THIRD_PARTY_NOTICE.md` or improving README wording so Piston is unmistakably marked as third-party.

### 8.2 Monaco Static Assets

The frontend copies Monaco assets into `frontend/public/monaco/`. These are generated/copied assets from the installed Monaco package.

Defense:

> Monaco assets are third-party editor assets used to make the browser editor work locally. They are not original project source.

### 8.3 Common UI Patterns

Login pages, dashboards, admin tables, settings forms, and modals are standard web application patterns. A panel may say they look familiar.

Defense:

> These are common web patterns. The project-specific work is the data, permissions, workflows, routes, and behavior behind them.

### 8.4 Online Judge Concepts

Visible tests, hidden tests, compile errors, runtime errors, wrong answers, time limits, and accepted submissions are standard online judge concepts.

Defense:

> I did not invent online judging terminology. I implemented these concepts in my own project context and connected them to practice progress, arena rules, and admin-managed educational content.

### 8.5 Gamification Concepts

XP, achievements, ELO, lives, and leader-style progress are standard gamification/competition ideas.

Defense:

> The concepts are known, but the implementation is tied to LiveCode Arena's specific match rules, practice completion, concept mastery, reward event idempotency, and database model.

---

## 9. "Mine vs Borrowed vs Inspired" Summary

| Area | Mine / project-specific | Borrowed tool/library | Inspired by |
| --- | --- | --- | --- |
| Project idea | Practice + compete + admin-managed school platform | None | LeetCode, HackerRank, Codeforces, online judges |
| Frontend app | Pages, routes, learner/admin workflows, UI integration | React, Vite, CSS, Monaco wrapper | Modern coding platforms |
| Code editor | Integration into practice/arena, local loading, key behavior | Monaco Editor, `@monaco-editor/react` | VS Code-like web editing |
| Backend API | Routes, controllers, services, auth flows, admin flows | Express, middleware libraries | Standard REST architecture |
| Real-time arena | Lobby, challenges, match events, reconnect/forfeit behavior | Socket.io | Multiplayer applications and coding battles |
| Database | Schema and relationships for LiveCode Arena | MySQL engine | LMS, online judge, competition systems |
| Code execution | Provider router, result normalization, C++ runner integration | Piston optional, Node child processes in runner, Docker | Piston, Judge0, online judge architecture |
| Admin console | School management, content quality, analytics, audit logs | React/Express/MySQL foundations | LMS/admin dashboards |
| Game rules | Reading/coding phases, lives, one-submit rule, both-failed resolution | None directly | Competitive programming and gamification |
| Tests/docs | Project tests and documentation | Jest, Testing Library | Standard software quality practice |

---

## 10. Questions The Panel May Ask

### Q1. Is this copied from LeetCode, HackerRank, or Codeforces?

Answer:

> No. It is in the same category of programming-practice platforms, so there are natural similarities: problems, submissions, tests, and competitions. But the implementation is my own project: my database schema, backend services, frontend routes, admin console, practice-to-arena workflow, match rules, execution-provider abstraction, and C++ runner integration. I used those platforms as related systems and inspiration, not as copied source code.

### Q2. Did you build the code editor yourself?

Answer:

> No. I used Monaco Editor, which is a third-party browser code editor from Microsoft. Building a full code editor from scratch would be unrealistic and outside the project scope. My work was integrating Monaco into the platform, loading it locally, connecting it to problem data, execution, practice feedback, and arena rules.

### Q3. Did you build Piston?

Answer:

> No. Piston is open-source third-party code. It was researched and included as an optional execution provider/self-hosting path. My work is the LiveCode Arena backend integration, provider routing, fallback rules, result normalization, and the separate isolated C++ runner used for the current practical deployment path.

### Q4. Did you use Judge0?

Answer:

> Judge0 was part of my research into online code execution systems. It is related work. The current repository does not show an active Judge0 provider. The active execution design is provider-based with Piston optional and the isolated C++ runner as the configured C++ path.

### Q5. What is technically hardest or most original here?

Answer:

> The hardest part is not one single library. It is integrating the whole system: practice progression, real-time match state, one-submit round rules, queued judging, visible/secret test feedback, concept mastery, rewards, admin content management, audit logs, and execution providers into one consistent platform.

### Q6. Why use existing libraries at all?

Answer:

> That is standard software engineering. The goal of the project is not to reimplement React, Monaco, MySQL, Socket.io, or a code editor from scratch. The goal is to build a working educational programming platform. I used established tools for infrastructure and focused original effort on the project-specific workflows and logic.

### Q7. How do you prove you understand the code?

Answer:

> I can explain the request flow. For example, in practice mode the frontend sends code and problem ID to the backend. The practice controller validates the user and problem, calls `executionEngineService`, receives a normalized result, updates `user_practice_progress`, updates concept progress, awards rewards if applicable, records activity, and returns detailed feedback to the learner. In competition mode, official submissions are queued, judged by a worker, update the round/session state, and emit progress/results through Socket.io.

### Q8. Is the system production-ready?

Answer:

> It is a strong academic prototype and suitable for controlled/supervised use, but I would not claim unrestricted public-production readiness. The documentation already identifies remaining work such as external monitoring, restore drills, larger load testing, stricter production hardening, and execution sandbox strengthening.

### Q9. Why only C++?

Answer:

> C++ keeps the scope controlled and matches the intended learning context. The system design has provider abstraction and could support more languages later, especially through Piston or Judge0-like services, but the current production-supported path is C++ so the UI, content, tests, and runner behavior remain reliable.

### Q10. What if someone says "this is just an online judge"?

Answer:

> Automated judging is one part of the system, but LiveCode Arena is broader. It includes learning progression, practice recovery, real-time peer competition, match rules, rewards, admin content management, analytics, audit logs, notifications, and operational readiness. The online judge concept is a component, not the whole project.

---

## 11. Evidence From The Repository

### 11.1 Substantial Project Footprint

Excluding `node_modules`, `piston/`, and generated Monaco public assets, the repository contains hundreds of project files across:

- `backend/`
- `frontend/src/`
- `cpp-runner-service/`
- `shared/`
- `docs/`
- database schema/migrations
- tests
- deployment files

This does not prove every line was written without assistance, but it shows a full implemented system rather than only a copied template.

### 11.2 Test Coverage Evidence

The repository includes tests for:

- authentication
- admin users
- admin content
- admin analytics
- practice controller
- submission controller
- socket authentication
- socket real-time regressions
- execution provider routing
- isolated C++ provider
- Piston service integration
- native C++ provider safety
- rewards
- sessions
- rounds
- notifications
- database/user table contracts

Relevant folders:

- `backend/__tests__/`
- `frontend/src/__tests__/`

### 11.3 Documentation Evidence

The project has documentation for:

- architecture
- API
- execution
- security
- deployment
- testing
- operations
- product rules
- admin guide
- readiness report
- final defense/presentation material

Relevant folder:

- `docs/`

---

## 12. Areas To Be Careful About

These are places where overclaiming could damage credibility.

### Do not say:

- "I built Monaco."
- "I built Piston."
- "I invented online judging."
- "This is completely different from LeetCode/HackerRank/Codeforces."
- "This is fully production-ready for public internet scale."
- "The runner is perfectly secure against all malicious code."
- "Judge0 is implemented" unless a real provider exists.
- "Every file in the repository is my original code" because `piston/`, Monaco assets, lockfiles, and dependencies are not.

### Say instead:

- "I integrated Monaco as the editor."
- "I used Piston as optional third-party execution infrastructure."
- "I researched Judge0 as related work."
- "I implemented the LiveCode Arena platform logic and workflows."
- "The project is a strong academic prototype with clear production-hardening work remaining."
- "The execution runner is isolated from the backend and has important safety controls, but further hardening is required for public production."

---

## 13. Recommended Defense Script

Use this when introducing the project:

> LiveCode Arena is a school-managed programming practice and competition platform. The core idea is that students should not only solve isolated problems, but should practice concepts first and then test their readiness in peer competition. The system therefore has two student-facing loops: Practice Arena for structured C++ learning, and Compete/Arena for live head-to-head coding rounds. It also has an admin console so a school can manage users, curriculum concepts, problems, test cases, analytics, and system health.

Then address originality:

> I want to be clear about attribution. I did not build every underlying technology from scratch. The editor uses Monaco, which is a third-party browser code editor. Code execution research included Piston and Judge0. Piston is included as optional third-party infrastructure and is not my code. My project contribution is the LiveCode Arena system around those technologies: the architecture, database schema, backend services, frontend workflows, real-time arena rules, practice progression, admin console, execution-provider abstraction, C++ runner integration, testing, and documentation.

Then explain contribution:

> The part I am defending is the working integration and project-specific logic. A student can register, practice by concept, run or submit C++ code, receive feedback, build progress, enter the lobby, challenge another learner, compete in timed rounds, and have results stored. An admin can manage the educational content, review users and sessions, inspect analytics, and monitor operations. That complete workflow is the implemented project.

Then close with limits:

> I would describe it as a strong academic prototype for controlled use, not as a commercial-scale public online judge. The documentation identifies future work around monitoring, load testing, backup restore drills, and stronger sandbox restrictions. That honesty is important because code execution systems require careful production hardening.

---

## 14. One-Minute Technical Flow Explanation

If asked to explain how the system works technically:

> The frontend is a React/Vite app with routes for dashboard, practice, lobby, arena, profile, and admin. It communicates with an Express backend using REST APIs and Socket.io. MySQL stores users, curriculum, problems, test cases, sessions, rounds, submissions, progress, rewards, notifications, settings, and audit logs. In practice mode, the backend directly calls the execution engine and returns educational feedback. In competitive mode, official submissions are queued through BullMQ, processed by a worker, judged through the configured execution provider, saved to the database, and then pushed back to users through Socket.io. The execution layer is provider-based, so it can route to Piston, the isolated C++ runner, or native C++ in controlled development mode. The current practical path is the isolated C++ runner.

---

## 15. Final Truthful Claim

The project should be defended as:

> A working, original integration project for a school-managed C++ practice and competition platform, built using standard web technologies and carefully attributed third-party tools.

Not as:

> A completely new invention of online judging, code editing, or code execution infrastructure.

That distinction is not a weakness. It is how credible software projects are defended.

---

## 16. Sources Used For Similar-System And Tool Context

- Monaco Editor GitHub repository: https://github.com/microsoft/monaco-editor
- Piston GitHub repository: https://github.com/engineer-man/piston
- Judge0 official website: https://judge0.com/
- HackerRank official website: https://www.hackerrank.com/
- Codeforces official website: https://codeforces.com/
- LeetCode official website: https://leetcode.com/

