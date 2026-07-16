# LiveCode Arena System Explanation

> Current-state note: this is a broad conceptual explanation. For canonical operational details, use [README.md](../README.md), [ARCHITECTURE.md](../ARCHITECTURE.md), [API.md](../API.md), [EXECUTION.md](../EXECUTION.md), and [DEPLOYMENT.md](../DEPLOYMENT.md). Execution is now provider-based rather than Piston-only.

**Status:** Baseline explanation document  
**Audience:** Product, technical, operations, and non-technical readers  
**Last updated:** June 2026

---

## 1. Why The System Exists

LiveCode Arena exists to help learners become better programming thinkers, not only faster typists.

Many coding platforms focus mainly on syntax, isolated questions, or competitive ranking. LiveCode Arena is designed around a fuller learning loop:

```text
Learn the concept.
Practice until it becomes usable.
Compete to test it under pressure.
Reflect, improve, and return sharper.
```

The system is C++-first today. Its goal is to help users understand programming fundamentals, solve problems, build confidence, and test their thinking in real-time competitive matches.

The product promise is:

```text
LiveCode Arena helps learners become faster, clearer, and more confident problem solvers by combining concept mastery, deliberate practice, and competitive pressure.
```

In simple terms:

- **Practice** helps the learner build skill.
- **Arena competition** tests that skill under pressure.
- **Feedback and rewards** help the learner see progress.
- **Admin tools** help operators keep the platform healthy and the curriculum useful.

---

## 2. Who The System Serves

### Learners

Learners use the platform to:

- follow a programming learning path
- practice concepts
- submit C++ solutions
- compete against other users
- track XP, achievements, and level growth
- review progress and improve over time

### Competitors

Competitors use the arena to:

- challenge other users
- solve timed problems
- test accuracy and speed
- win rounds and matches
- build competitive rating through ELO

### Admins And Operators

Admins use the system to:

- manage concepts, levels, problems, and test cases
- review users, sessions, analytics, rewards, and audit logs
- monitor operational health
- investigate platform issues
- maintain content quality

### Technical Maintainers

Developers and maintainers use the system documentation to understand:

- architecture
- data flow
- database structure
- API behavior
- realtime match rules
- execution engine flow
- deployment needs
- security boundaries
- testing expectations
- future refactor and audit plans

---

## 3. Product Identity

LiveCode Arena should feel like a training arena for programming judgment.

It should not feel like:

- a generic quiz app
- a syntax-only tutorial
- a leaderboard-only competition site
- a noisy game that forgets learning

The product should feel:

- focused
- energetic
- serious
- encouraging
- practical
- clear about the next step

The main user question the system should answer is:

```text
What should I do next to become a better programmer?
```

---

## 4. High-Level System Overview

LiveCode Arena is a web application with a React frontend, Node/Express backend, MySQL database, Socket.io realtime layer, Redis/BullMQ queueing, and provider-based C++ execution.

```text
                          +----------------------+
                          |      User Browser     |
                          |  React / Vite SPA     |
                          +----------+-----------+
                                     |
                 +-------------------+-------------------+
                 |                                       |
                 v                                       v
        +------------------+                    +------------------+
        | REST API Calls   |                    | Socket.io Events |
        | auth/practice/   |                    | lobby/arena      |
        | admin/match/etc. |                    | realtime flows   |
        +--------+---------+                    +---------+--------+
                 |                                        |
                 +-------------------+--------------------+
                                     |
                                     v
                          +----------------------+
                          | Node.js / Express API |
                          +----------+-----------+
                                     |
          +--------------------------+--------------------------+
          |                          |                          |
          v                          v                          v
 +----------------+          +---------------+          +----------------+
 | MySQL Database |          | Redis/BullMQ  |          | Execution      |
 | users, rounds, |          | queues/jobs   |          | providers      |
 | problems, etc. |          |               |          | C++ compile/run|
 +----------------+          +---------------+          +----------------+
```

---

## 5. Major System Areas

### Frontend

The frontend is a React single-page application built with Vite.

It contains:

- Dashboard
- Practice Learning Path
- Practice Arena
- Lobby
- Arena
- Match Result
- Profile
- Profile Security
- Admin Console

The frontend communicates with the backend through:

- REST API calls using Axios
- Socket.io events for realtime lobby and arena behavior

Important frontend runtime settings use Vite-style environment variables:

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
VITE_IDLE_LOGOUT_MINUTES=30
VITE_IDLE_WARNING_SECONDS=60
```

Legacy `REACT_APP_*` values are still read during transition, but new environments should use `VITE_*`.

### Backend

The backend is a Node.js / Express API.

It handles:

- authentication
- refresh-token rotation
- password reset and password change
- practice progress
- problem submission
- match and session state
- admin operations
- rewards
- audit logs
- health checks
- execution requests

### Database

MySQL stores the durable system state:

- users
- concepts
- levels
- problems
- test cases
- practice progress
- sessions
- rounds
- submissions
- rewards
- audit logs
- settings
- migrations

The current clean install baseline is:

```text
backend/config/db_versions/working_version/livecode v6.sql
backend/config/db_versions/working_version/seed v7.sql
```

All new SQL should remain compatible with MySQL 8.4 strict behavior.

### Realtime Layer

Socket.io handles live interactions:

- lobby presence
- challenge invites
- challenge acceptance
- match room joining
- round phase updates
- opponent submission notices
- forfeit and disconnect behavior

### Execution Engine

The current execution path is provider-based.

```text
Frontend submission
        |
        v
Backend controller/service
        |
        v
executionEngineService
        |
        v
selected provider
        |
        v
Piston or isolated C++ runner
```

The current supported production language is C++.

---

## 6. User Journey

### Basic Learner Journey

```text
Register/Login
    |
    v
Dashboard
    |
    v
Choose current training action
    |
    v
Practice a concept
    |
    v
Submit solution
    |
    +--> Correct: earn XP, progress, maybe achievement
    |
    +--> Incorrect: receive feedback and next-step guidance
    |
    v
Build readiness
    |
    v
Enter Arena
    |
    v
Compete
    |
    v
Review Match Result
    |
    v
Return to practice sharper
```

### Competition Journey

```text
Player enters Lobby
    |
    v
Player challenges another user
    |
    v
Opponent accepts
    |
    v
Backend creates session and rounds
    |
    v
Both players join Arena room
    |
    v
Round starts
    |
    v
Players read problem, then code
    |
    v
Submissions are judged
    |
    v
Round winner/life changes are applied
    |
    v
Match ends when rules decide winner
    |
    v
Match Result shows outcome and reflection
```

---

## 7. Competition Rules

The arena is designed to test problem-solving under pressure.

### Match Start

- A player may challenge another eligible player from the lobby.
- The challenged player may accept or decline.
- When accepted, the backend creates a match session.
- Both users are routed into the arena.
- Problems are selected from competitive problems for the chosen concept where applicable.

### Round Phases

Rounds can move through phases such as:

- waiting
- reading
- coding
- ended

The reading phase gives users time to understand the problem before coding begins.

### Submission Rules

- Players submit C++ code.
- Code is executed through the backend execution service.
- Visible tests help users understand basic correctness.
- Secret tests protect assessment quality.
- A correct submission can win the round.
- A wrong submission can lock the player out of the current round.
- If both players submit wrong while time remains, the round can end immediately and both players lose life.

### Lives And Winning

The arena is lives-based.

- Players start with a configured number of lives.
- Losing a round can reduce lives.
- The match ends when the rules determine a winner, such as when one player has no lives remaining.
- Forfeit or disconnect behavior can also resolve the match depending on backend rules.

### Match Reflection

The current Match Result page shows first-version durable reflection:

- match outcome
- concept pressure test
- round outcomes
- clean solves
- missed rounds
- recommended next move
- player and opponent summary
- submission details where persisted data is available
- practice target for the concept or missed problem

Current implementation:

- `GET /api/match/:sessionId/review` reconstructs the review from persisted session, round, problem, concept, and submission data.
- Only match participants or admins can review a match.
- Match Result can load the review after refresh or direct navigation when a `sessionId` is available.

Remaining limits:

- The review is not a full replay.
- It does not perform code-diff analysis or AI review.
- Timing fields are exposed from persisted round data, but speed-vs-correctness analytics are still first-version.

---

## 8. Practice Rules

Practice is concept-focused.

Users move through a learning path and practice problems connected to programming concepts.

Practice outcomes can include:

- correct solve
- wrong answer
- syntax/compiler error
- runtime error
- timeout
- skipped problem

Practice feedback gives next-step guidance. The goal is not only to judge the user, but to help them recover and improve.

Current implementation:

- `GET /api/practice/recovery` returns a small deterministic recovery queue from `user_practice_progress`.
- Recovery items include skipped problems, attempted-unsolved problems, and high-attempt unsolved work.
- Recovery items include a reason, priority, and direct practice route where possible.
- Dashboard, Learning Path, and Match Result can point learners back toward recovery work.

Remaining limits:

- Recovery is deterministic and intentionally small, not spaced repetition.
- It does not yet schedule review over time or generate adaptive remediation.

---

## 9. Rewards And Progression Rules

LiveCode Arena separates reward concepts so they do not become confusing.

| Reward Type | Meaning |
|-------------|---------|
| XP | General learner progression |
| ELO | Competitive skill rating |
| Points | Round or moment performance scoring |
| Achievements | Meaningful milestone badges |

### XP Examples

- first-time practice solve
- first-time concept completion
- competitive match completion
- competitive match win
- daily login
- login streak milestone

### Level Titles

Levels use programming-growth language, such as:

- Novice
- Syntax Scout
- Logic Builder
- Problem Solver
- Debug Tactician
- Algorithm Apprentice
- Code Strategist
- Arena Contender
- Systems Thinker
- LiveCode Master

### Achievement Examples

Current achievements include:

- First Clean Solve
- Concept Mastered
- First Arena Match
- Pressure Solver

Future achievements should keep meaningful learning language, such as:

- Loop Control
- Conditional Thinking
- Function Builder
- Debug Breakthrough
- Comeback Win
- Consistency Streak

### Duplicate Protection

Reward events are recorded with stable event keys. This prevents duplicate XP from repeated submissions, retries, or repeated match-finalization calls.

---

## 10. Admin Rules And Responsibilities

Admins are responsible for maintaining the platform.

Admin capabilities include:

- content management
- problem management
- concept and level management
- user review
- session review
- reward analytics
- operations health checks
- audit log review
- settings management

Sensitive admin mutations are recorded in audit logs.

Admin logs should not store secrets, passwords, JWTs, or full source-code payloads.

---

## 11. Architecture For Technical Readers

### Layered View

```text
+--------------------------------------------------------------+
|                        React Frontend                         |
| Dashboard | Practice | Lobby | Arena | Profile | Admin Console |
+--------------------------+-----------------------------------+
                           |
                           | REST + Socket.io
                           v
+--------------------------------------------------------------+
|                       Express Backend                         |
| Controllers -> Services -> Data Access / Execution / Rewards  |
+-----------+----------------+----------------+----------------+
            |                |                |
            v                v                v
+----------------+   +----------------+   +--------------------+
| MySQL          |   | Redis/BullMQ    |   | Execution providers|
| durable state  |   | queues/jobs     |   | C++ compile/run    |
+----------------+   +----------------+   +--------------------+
```

### Simplified Domain Model

```text
+-------------+        +-------------------+
| User        | 1    * | UserPractice      |
+-------------+        +-------------------+
| user_id     |        | user_id           |
| username    |        | problem_id        |
| email       |        | status            |
| total_xp    |        | attempts          |
| elo_rating  |        | skipped_at        |
+-------------+        +-------------------+
       |
       | 1
       |                 +-------------+       +-------------+
       +------------ *   | Session     | 1   * | Round       |
                         +-------------+       +-------------+
                         | session_id  |       | round_id    |
                         | player1_id  |       | session_id  |
                         | player2_id  |       | problem_id  |
                         | status      |       | winner_id   |
                         +-------------+       +-------------+
                                                    |
                                                    | *
                                                    v
                                             +--------------+
                                             | Submission   |
                                             +--------------+
                                             | submission_id|
                                             | user_id      |
                                             | round_id     |
                                             | result       |
                                             +--------------+
```

### Curriculum Model

```text
+----------+       +----------+       +----------+       +-----------+
| Level    | 1   * | Concept  | 1   * | Problem  | 1   * | Test Case |
+----------+       +----------+       +----------+       +-----------+
| level_id |       | concept_id       | problem_id       | test_id   |
| title    |       | title            | title            | input     |
| order    |       | order            | type             | expected  |
+----------+       +----------+       +----------+       +-----------+
```

### Match Sequence

```text
Player A       Frontend       Socket.io/API       Backend        MySQL
   |              |                |                 |             |
   | challenge B  |                |                 |             |
   |------------->|                |                 |             |
   |              | emit challenge |                 |             |
   |              |--------------->| validate user   |             |
   |              |                |---------------->|             |
   |              |                |                 | save state  |
   |              |                |                 |------------>|
   |              |                | notify B        |             |
   |              |<---------------|                 |             |
   |              |                |                 |             |
Player B accepts |                |                 |             |
   |------------->| emit accept    |                 |             |
   |              |--------------->| create session  |             |
   |              |                |---------------->|             |
   |              |                |                 | insert rows |
   |              |                |                 |------------>|
   |              | route arena    |                 |             |
   |<-------------|<---------------|                 |             |
```

### Submission Sequence

```text
Frontend       Backend API       Execution Service       Provider      MySQL
   |               |                    |                  |           |
   | submit code   |                    |                  |           |
   |-------------->| validate request   |                  |           |
   |               |------------------->| run C++          |           |
   |               |                    |----------------->| compile   |
   |               |                    |<-----------------| result    |
   |               | apply judging      |                  |           |
   |               |----------------------------------------------->|
   |               | save submission/result                         |
   |<--------------| response/reward/feedback                       |
```

---

## 12. API And Data Flow

The backend exposes API routes for:

- authentication
- user progress
- practice
- match state
- submissions
- admin content
- admin analytics
- admin operations
- audit logs

General API flow:

```text
HTTP Request
    |
    v
Middleware
    |
    +--> auth check
    +--> admin check where required
    +--> rate limiting
    +--> validation
    |
    v
Controller
    |
    v
Service
    |
    +--> database query
    +--> execution service
    +--> reward service
    +--> audit service
    |
    v
Response
```

---

## 13. Security And Trust

Current security foundations include:

- bcrypt password hashing
- JWT-authenticated HTTP routes
- refresh-token rotation
- disabled-account enforcement
- role-aware admin authorization
- admin audit logs
- Helmet security headers
- CORS restricted by backend environment
- route-specific rate limiting
- parameterized MySQL queries
- Piston execution boundary
- browser inactivity logout
- backend refresh-token idle expiry

Known public-production gaps:

- production access-token storage decision is still needed
- admin step-up authentication is still needed for sensitive actions
- external monitoring and alerting are still needed
- restore drills are still needed
- larger load and abuse testing is still needed

---

## 14. Deployment And Operations

Typical deployment shape:

```text
Frontend static host / nginx
        |
        +--> serves frontend/build
        +--> SPA fallback to index.html
        +--> serves /assets/*
        +--> serves /monaco/*
        |
        v
Backend API host
        |
        +--> MySQL
        +--> Redis/BullMQ
        +--> execution providers
```

Important production checks:

- backend health endpoints respond
- database connection is healthy
- Redis/queue is healthy
- configured execution providers are ready
- Piston `gcc=10.2.0` is installed when Piston is configured
- frontend build completes
- Monaco assets are present
- Socket.io proxy supports WebSocket upgrade
- database backups run
- restore drill is tested

---

## 15. Testing And Quality

Current verification categories:

- backend tests
- frontend Jest tests
- frontend Vite build
- database migration plan validation
- curriculum audit
- arena E2E checks
- production smoke checks
- manual product smoke testing

Frontend CI now runs:

```text
Jest tests -> Vite production build
```

Important manual smoke checks:

- login
- dashboard
- practice learning path
- practice editor
- Ctrl + Enter submission
- lobby challenge
- arena match
- match result
- profile
- admin pages

---

## 16. Maintainability Principles

The system should be maintained with these rules:

- Keep product behavior clear before refactoring.
- Prefer small, focused changes.
- Keep SQL MySQL 8.4 compatible.
- Keep reward, practice, and match rules explainable.
- Avoid hidden magic in recommendations.
- Keep frontend surfaces calm and purposeful.
- Keep admin surfaces compact and operational.
- Do not refactor and change behavior at the same time unless necessary.
- Update docs when system behavior changes.

---

## 17. Future Database Audit Plan

This document does not perform the database audit. It defines how to approach it later.

### Goal

Confirm that the database is normalized, consistent, query-efficient, production-safe, and aligned with the documented system behavior.

### Phase 1: Inventory

- list all tables
- list primary keys and foreign keys
- list indexes
- list status fields and timestamp fields
- identify soft-delete patterns
- identify audit/accountability fields
- identify reward, practice, match, and admin data areas

### Phase 2: Relationship Review

- verify user/session/round/submission relationships
- verify concept/level/problem/test-case relationships
- verify reward-event relationships
- verify admin-audit relationships
- verify practice-progress relationships

### Phase 3: Normalization Review

- find duplicated data
- find columns that belong in separate tables
- find tables carrying multiple responsibilities
- confirm calculated values are not stored unnecessarily
- confirm stored values are intentionally durable where needed

### Phase 4: Index And Query Review

- inspect slow or high-risk queries
- verify indexes for auth, practice, arena, admin, and analytics paths
- check query plans for important dashboards and match flows
- ensure all new SQL remains MySQL 8.4 strict-mode compatible

### Phase 5: Migration And Clean Install Review

- verify `livecode v6.sql`
- verify `seed v7.sql`
- verify migration ledger behavior
- verify clean install
- verify migration from an existing database

### Expected Output

The audit should produce:

- findings
- severity levels
- proposed schema changes
- migration plan
- rollback plan
- test plan
- docs updates needed

No schema changes should be made until the audit findings are reviewed.

---

## 18. Future Code Refactor Plan

This document does not perform the code refactor. It defines how to approach it later.

### Goal

Improve maintainability without changing product behavior.

### Phase 1: Code Inventory

- list major backend controllers
- list major backend services
- list frontend pages and shared components
- identify large files
- identify repeated logic
- identify unclear boundaries

### Phase 2: Behavior Map

- map practice flow
- map arena flow
- map reward flow
- map recommendation flow
- map admin flow
- map auth/session flow

### Phase 3: Refactor Candidates

Possible future candidates:

- deeper shared recommendation usage across all product surfaces
- richer match review analytics beyond the current durable review service
- recovery queue expansion into scheduled review
- concept mastery history and trend modeling
- frontend journey simplification
- admin analytics query organization
- repeated frontend display logic

### Phase 4: Refactor Rules

- no unrelated redesigns
- no behavior changes without tests
- no SQL changes hidden inside code cleanup
- preserve MySQL 8.4 compatibility
- keep frontend build passing
- update docs after each meaningful boundary change

### Phase 5: Verification

Each refactor should include:

- relevant backend tests
- relevant frontend tests
- frontend build
- manual smoke path
- database migration check if SQL is touched

### Expected Output

The refactor work should produce:

- smaller, clearer modules
- better service boundaries
- less duplicated logic
- easier documentation
- lower future feature risk

---

## 19. Future Mobile App Consideration

A mobile app is possible if it uses the same backend.

The correct product stance:

```text
Desktop remains the best full coding and arena experience.
Mobile should extend the learning journey, not replace the desktop arena.
```

Possible mobile-friendly experiences:

- login/profile
- progress review
- achievements
- learning path browsing
- concept reading
- lightweight quizzes later
- match history review
- recovery queue review
- notifications later

Mobile experiences that need caution:

- full code editor
- timed arena coding
- complex admin tools

Before building mobile, the backend should have:

- stable API contracts
- clear auth model
- mobile-safe session handling
- documented match review and recovery contracts
- shared recommendation contract coverage for mobile-safe next actions
- documented rate limits

---

## 20. Current Production Readiness Summary

LiveCode Arena is suitable for local development, staging, and controlled beta usage.

It is not yet ready for unsupervised public production until the remaining production requirements are complete, especially:

- monitoring and alerting
- restore drills
- public deployment automation
- stronger production token-storage decision
- load and abuse testing
- richer match reflection analytics beyond the durable first version
- concept mastery history and stronger longitudinal evidence
- scheduled/adaptive recovery beyond the current deterministic queue
- broader shared recommendation adoption across every user surface
- continued calm full-journey UX review

---

## 21. Baseline Conclusion

LiveCode Arena now has a coherent product direction:

```text
Learn.
Practice.
Compete.
Reflect.
Return sharper.
```

This document should be used as the baseline for:

- explaining the system to stakeholders
- onboarding technical contributors
- guiding future database audit work
- guiding future refactor work
- planning mobile expansion
- keeping future implementation aligned with the product identity

The system should continue growing carefully: practical first, explainable always, and centered on helping users become better programming thinkers.
> **Historical conceptual record.** Use [Architecture](../ARCHITECTURE.md) and the [documentation index](../README.md) for current truth.
