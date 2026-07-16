# Next Implementation Phase Plan

**Status:** Superseded implementation plan
**Last updated:** June 2026  
**Purpose:** Record the practical implementation order used for the product-hardening cycle.

This document is now a historical plan, not the current system description. The first-version work for durable match review, stronger concept mastery, practice recovery, shared recommendations, and the calm journey pass has been implemented. For current behavior, use:

- `docs/planning/BASELINE_ANALYSIS.md`
- `docs/history/SYSTEM_OVERVIEW.md`
- `docs/API.md`
- `docs/product/USER_GUIDE.md`
- `RELEASE_NOTES.md`

Remaining work is no longer "build the first version"; it is to deepen these systems with better analytics, longitudinal mastery evidence, scheduled/adaptive recovery, and continued UX simplification.

---

## Guiding Principle

The next work should strengthen the core product loop:

```text
Learn the concept.
Practice until it becomes usable.
Compete to test it under pressure.
Reflect, improve, and return sharper.
```

This cycle should not jump into broad redesign, mobile, database normalization, or general refactoring yet. Those are important, but they should come after the current learning loop is more durable and easier to explain.

The priority is:

```text
Make the current product promise accurate, persistent, and coherent.
```

---

## What We Are Deferring

These items should stay planned future work for now:

- full database audit and normalization
- broad code refactor
- mobile app implementation
- full visual redesign
- seasons, social systems, and large community features
- AI coaching or advanced adaptive learning

Reason:

The system has a clear product direction now, but some core pieces are still first-version implementations. We should harden the current loop before expanding the surface area.

---

## Implementation Documentation Rule

During Phase 1 through Phase 5 implementation, do not update docs as part of the phase work.

Reason:

The implementation may change shape as we inspect the code and verify behavior. Updating docs during each phase can create churn and stale partial documentation. Instead, implementation should focus on code, tests, and manual verification. Documentation should be updated only after the implementation cycle stabilizes.

Docs are handled in Phase 6 as a dedicated catch-up and release-readiness phase.

---

## Phase 1: Persist Match Reflection

### Goal

Turn completed matches into durable learning artifacts.

Today, match reflection depends mostly on frontend navigation state from Arena to Match Result. That works only in the normal flow. It is not enough for production because a user should be able to refresh, reopen, or directly visit a completed match review.

### Why This Comes First

Competition should strengthen learning. Without durable reflection, the arena risks becoming only a winner/loser result screen.

This is the Chess.com-style improvement loop:

```text
Play -> Review -> Understand -> Practice -> Return sharper
```

### Backend Work

- Add a backend match review endpoint, for example:

```text
GET /api/match/:sessionId/review
```

- Build the first version from existing tables:
  - `sessions`
  - `rounds`
  - `problems`
  - `concepts`
  - `submissions`

- Return a stable review payload:
  - match result
  - concept tested
  - player summary
  - opponent summary
  - round-by-round outcomes
  - problem title and concept
  - winner per round
  - submission result per player where available
  - useful timing fields where available
  - recommended practice target when possible

### Frontend Work

- Update Match Result to load review data when a `sessionId` is available.
- Keep the current navigation-state reflection as an instant fallback while backend review loads.
- Show a clear reloadable reflection page.
- Add a simple practice recommendation such as:

```text
Practice this concept before another arena match.
```

### Expected Affected Files

Backend files likely affected:

| File | Expected Work |
|------|---------------|
| `backend/routes/matchRoutes.js` or equivalent match route file | Add `GET /api/match/:sessionId/review` route. |
| `backend/controllers/matchController.js` or equivalent match controller | Add controller method that validates access and returns review payload. |
| `backend/services/sessionService.js` | Add or reuse session lookup and participant validation logic. |
| `backend/services/roundService.js` | Reuse round outcome data where available. |
| `backend/services/matchReviewService.js` | New service if the review logic is substantial enough to deserve its own boundary. |
| `backend/config/database.js` / query helper usage | Use existing MySQL query patterns; keep queries MySQL 8.4 compatible. |
| `backend/__tests__/controllers/*` or `backend/__tests__/services/*` | Add focused tests for authorized review access and review payload shape. |

Frontend files likely affected:

| File | Expected Work |
|------|---------------|
| `frontend/src/pages/MatchResult/MatchResult.jsx` | Load backend review by `sessionId`; keep navigation-state reflection as fallback. |
| `frontend/src/pages/MatchResult/MatchResult.css` | Adjust states for loading, fallback, empty review, and durable review display if needed. |
| `frontend/src/services/api.js` or a match API helper | Add review fetch call if the project pattern prefers named API helpers. |
| `frontend/src/pages/Arena/Arena.jsx` | Keep current navigation-state reflection; only adjust if payload shape needs alignment. |

What should be done:

- Reconstruct review from existing persisted data before adding new tables.
- Confirm access control so only match participants or admins can view a review.
- Preserve the current Match Result user experience while making it reloadable.
- Add tests around review access and payload shape.
- Do not update docs in this phase.

### Not In This Phase

- full replay
- code diff analysis
- AI-generated match review
- advanced opponent comparison

### Success Criteria

- A completed match result can be reopened after refresh.
- Round outcomes are reconstructed from backend data.
- Match Result no longer depends only on navigation state.
- The user understands what happened and what to practice next.

---

## Phase 2: Strengthen Concept Mastery

### Goal

Make concept mastery more trustworthy and explainable.

Current mastery labels are useful, but still shallow. The system should avoid calling something `Mastered` unless the evidence supports it.

### Why This Comes Second

Concept mastery is the bridge between practice and arena readiness. If mastery is weak, recommendations and readiness will also be weak.

This follows the Khan Academy lesson:

```text
Progress should represent understanding, not just activity.
```

### Backend Work

- Keep the simple labels:
  - `Not Started`
  - `Practicing`
  - `Strong`
  - `Mastered`

- Improve the calculation using existing data:
  - solved practice problems
  - attempted practice problems
  - skipped problems
  - failed attempts
  - recent activity
  - arena results for the concept where available
  - readiness threshold

- Extend the mastery response with:
  - `status`
  - `label`
  - `score`
  - `reason`
  - `nextAction`
  - `riskSignals`

Example reason:

```text
Strong because you solved 4 of 5 loop problems with low skips.
```

Example risk signal:

```text
High attempts on recent problems.
```

### Frontend Work

- Show the reason where it helps the user decide what to do next.
- Avoid adding mastery clutter back into the Practice Arena solving surface.
- Use mastery mainly in:
  - Dashboard
  - Learning Path
  - Profile
  - future recommendations

### Expected Affected Files

Backend files likely affected:

| File | Expected Work |
|------|---------------|
| `backend/services/conceptMasteryService.js` | Improve mastery scoring with attempts, skips, recency, and arena evidence where available. |
| `backend/controllers/practiceController.js` | Return richer mastery payloads where practice and learning path data are already returned. |
| `backend/services/sessionService.js` or match query service | Provide arena result evidence by concept if needed. |
| `backend/__tests__/services/conceptMasteryService.test.js` | Extend coverage for skip penalties, attempt penalties, and reason/risk signal output. |
| `backend/__tests__/controllers/practiceController.test.js` if present | Update payload expectations if controller response changes. |

Frontend files likely affected:

| File | Expected Work |
|------|---------------|
| `frontend/src/pages/practice/PracticeLearningPath.jsx` | Display improved mastery reason or risk signal only where it helps decision-making. |
| `frontend/src/pages/Dashboard/Dashboard.jsx` | Use improved mastery signal for training focus/readiness if appropriate. |
| `frontend/src/pages/Profile/Profile.jsx` | Use improved mastery state for growth record summaries if appropriate. |
| `frontend/src/pages/practice/PracticeArena.jsx` | Avoid adding mastery clutter back into the solving surface. |
| Related CSS files | Small layout adjustments only if new reason/risk text is surfaced. |

What should be done:

- Keep the labels simple.
- Make the scoring more defensible.
- Include clear reason strings.
- Do not overstate `Mastered`.
- Keep SQL MySQL 8.4 compatible.
- Do not update docs in this phase.

### Not In This Phase

- complex hidden scoring
- AI-generated mastery explanations
- large new analytics tables unless truly needed

### Success Criteria

- Mastery labels are explainable.
- `Mastered` is harder to earn and more credible.
- Skips and repeated failed attempts reduce confidence.
- The frontend can tell users why a concept has its current state.

---

## Phase 3: Build A Practice Recovery Queue

### Goal

Make mistakes reusable for learning.

The system should bring users back to skipped, failed, or repeatedly attempted problems. Struggle should become a recovery path, not a dead end.

### Why This Comes Third

Practice feedback has improved, but it is still moment-based. A recovery queue turns feedback into an ongoing learning loop.

This supports deliberate practice:

```text
Find the weak spot -> Return to it -> Strengthen it -> Move forward
```

### Backend Work

- Add a recovery endpoint, for example:

```text
GET /api/practice/recovery
```

- Derive recovery items from `user_practice_progress`.
- Include problems where:
  - status is `skipped`
  - status is `attempted` but not solved
  - attempts are high
  - skip reason exists

- Return the top recovery items first.
- Start with a small useful version:
  - top 3 recovery problems
  - concept
  - problem
  - reason
  - route target

### Frontend Work

- Add a Dashboard recovery card when recovery work exists.
- Add a small Learning Path recovery indicator for affected concepts.
- Let Match Result point to recovery practice after missed rounds or losses.
- Route to the exact problem when possible.

### Expected Affected Files

Backend files likely affected:

| File | Expected Work |
|------|---------------|
| `backend/routes/practiceRoutes.js` | Add `GET /api/practice/recovery` route. |
| `backend/controllers/practiceController.js` | Add recovery controller or delegate to a recovery service. |
| `backend/services/practiceRecoveryService.js` | New service if recovery selection logic needs a clean boundary. |
| `backend/services/conceptMasteryService.js` | Reuse mastery/risk signals if helpful, without coupling too tightly. |
| `backend/__tests__/controllers/practiceController.test.js` or service tests | Add tests for skipped, attempted-unsolved, high-attempt recovery items. |

Frontend files likely affected:

| File | Expected Work |
|------|---------------|
| `frontend/src/pages/Dashboard/Dashboard.jsx` | Add Recovery Practice card when recovery items exist. |
| `frontend/src/pages/Dashboard/Dashboard.css` | Style recovery card compactly. |
| `frontend/src/pages/practice/PracticeLearningPath.jsx` | Add small recovery indicator for affected concepts. |
| `frontend/src/pages/practice/PracticeLearningPath.css` | Style recovery indicator without crowding the page. |
| `frontend/src/pages/practice/PracticeArena.jsx` | Support routing to a specific recovery problem if route/query state is used. |
| `frontend/src/pages/MatchResult/MatchResult.jsx` | Link missed/lost concept to recovery where available. |
| `frontend/src/services/api.js` or practice API helper | Add recovery fetch call if needed. |

What should be done:

- Start with top 3 recovery problems.
- Prefer deterministic recovery selection.
- Route to exact problem where possible.
- Keep the recovery UI calm and small.
- Do not build spaced repetition yet.
- Do not update docs in this phase.

### Not In This Phase

- full spaced repetition system
- calendar scheduling
- complex adaptive drill engine
- AI remediation

### Success Criteria

- Skipped and failed problems appear as recovery actions.
- Dashboard can show a clear recovery next step.
- Users can resume weak work without searching manually.

---

## Phase 4: Create A Shared Recommendation Contract

### Goal

Make the system speak with one voice about what the user should do next.

Today, Dashboard, Practice, Arena Readiness, Match Result, and Profile can all provide guidance. That is useful, but it can become inconsistent if each surface invents its own recommendation logic.

### Why This Comes Fourth

Recommendations need stronger input first. Match reflection, concept mastery, and recovery queue give the recommendation system better evidence.

This follows the Duolingo-style lesson:

```text
One clear next action is more powerful than many competing prompts.
```

### Backend Work

- Define a shared recommendation object:

```json
{
  "type": "practice_recovery",
  "label": "Recover Loops",
  "reason": "You skipped 2 loop problems and missed 1 arena round.",
  "target": {
    "conceptId": 4,
    "problemId": 18
  },
  "route": "/practice/4?problemId=18",
  "priority": 90
}
```

- Start with deterministic priorities:
  - recovery work first
  - current concept continuation
  - arena readiness
  - next unlocked topic
  - general practice

- Use existing services rather than building a large recommendation engine.

### Frontend Work

- Use the same recommendation shape across:
  - Dashboard
  - Practice Learning Path
  - Profile
  - Match Result

- Show:
  - action label
  - reason
  - button/route

### Expected Affected Files

Backend files likely affected:

| File | Expected Work |
|------|---------------|
| `backend/services/recommendationService.js` | New shared deterministic recommendation service. |
| `backend/controllers/authController.js` or progress/dashboard controller | Include `nextAction` in progress/dashboard response if that is the existing Dashboard data path. |
| `backend/controllers/practiceController.js` | Reuse `nextAction` shape in learning path/practice responses where appropriate. |
| `backend/controllers/matchController.js` or match review controller | Reuse `nextAction` shape in match review response. |
| `backend/services/practiceRecoveryService.js` | Feed recovery recommendations into shared contract. |
| `backend/services/conceptMasteryService.js` | Feed mastery/readiness recommendations into shared contract. |
| Backend tests for affected services/controllers | Add tests for priority order and response shape. |

Frontend files likely affected:

| File | Expected Work |
|------|---------------|
| `frontend/src/pages/Dashboard/Dashboard.jsx` | Render shared `nextAction` as the primary recommendation. |
| `frontend/src/pages/practice/PracticeLearningPath.jsx` | Use shared recommendation when appropriate. |
| `frontend/src/pages/Profile/Profile.jsx` | Use shared recommendation carefully, likely as a growth next step. |
| `frontend/src/pages/MatchResult/MatchResult.jsx` | Use match review/recovery recommendation using same shape. |
| `frontend/src/utils/recommendations.js` | Add frontend normalizer if needed for safe fallback rendering. |
| Related CSS files | Keep one primary action visually clear. |

What should be done:

- Define one recommendation object shape.
- Keep priority rules deterministic.
- Include human-readable reasons.
- Avoid many competing recommendations.
- Keep frontend rendering resilient to partial data.
- Do not update docs in this phase.

### Not In This Phase

- machine-learning recommendations
- many ranked options on every page
- hidden black-box scoring

### Success Criteria

- The user sees one primary next action.
- The reason is clear.
- Different pages do not contradict each other.
- Recommendation behavior is deterministic and testable.

---

## Phase 5: Calm Full-Journey UX Pass

### Goal

Make the full user journey feel focused, intentional, and calm.

The product has gained useful signals. The next risk is clutter. The UX pass should make the current signals easier to understand, not add more decoration.

### Why This Comes Fifth

The UX pass should happen after the backend/product signals are stronger. Otherwise, we may polish surfaces around incomplete logic.

This follows the Figma/Notion lesson:

```text
Powerful systems feel better when the interface stays calm.
```

### Pages To Review

- Login
- Dashboard
- Practice Learning Path
- Practice Arena
- Lobby
- Arena
- Match Result
- Profile

### Review Questions Per Page

For each page, define:

- What is the user's main question here?
- What is the primary action?
- What are the secondary actions?
- What signals should stay?
- What signals should be removed?
- Is anything duplicated elsewhere?
- Does the page help the user continue the learning loop?

### UI Rules

- one primary next action per page
- no duplicate mastery/readiness signals
- keep Practice Arena focused on solving
- keep Dashboard directional
- keep Match Result reflective
- keep Profile as a growth record
- keep admin pages compact and operational
- avoid XP/badge/readiness noise

### Expected Affected Files

Frontend files likely affected:

| File | Expected Work |
|------|---------------|
| `frontend/src/pages/Login/Login.jsx` and CSS | Confirm entry experience is clear and not over-explained. |
| `frontend/src/pages/Dashboard/Dashboard.jsx` and CSS | Ensure one primary next action, reduce duplicate signals, keep command-center feel. |
| `frontend/src/pages/practice/PracticeLearningPath.jsx` and CSS | Keep learning path less crowded; ensure readiness/recovery/mastery signals do not compete. |
| `frontend/src/pages/practice/PracticeArena.jsx` and CSS | Keep solving surface focused; avoid adding extra product panels near the editor. |
| `frontend/src/pages/Lobby/Lobby.jsx` and CSS | Confirm challenge flow is clear and concept readiness does not clutter lobby. |
| `frontend/src/pages/Arena/Arena.jsx` and CSS | Confirm phase labels, timers, submission actions, and opponent state are clear. |
| `frontend/src/pages/MatchResult/MatchResult.jsx` and CSS | Make reflection, outcome, and next action easy to scan. |
| `frontend/src/pages/Profile/Profile.jsx` and CSS | Keep profile as a growth record, not a duplicate dashboard. |
| Shared components such as cards/buttons/badges | Adjust only when repeated UI patterns need consistency. |

Backend files likely affected:

| File | Expected Work |
|------|---------------|
| Backend response services/controllers from earlier phases | Small response-shape adjustments only if the UX pass reveals missing data. |

What should be done:

- Audit pages as one journey, not separate screens.
- Remove or reduce duplicate signals.
- Keep one primary action per page.
- Avoid full redesign.
- Avoid new backend complexity unless a missing field blocks clarity.
- Do not update docs in this phase.

### Not In This Phase

- full visual redesign
- new branding system
- public profile/social layer
- seasons or leaderboards

### Success Criteria

- A new user can understand what to do next.
- The main product loop is obvious.
- Practice, competition, and reflection feel connected.
- Useful signals are visible without overwhelming the page.

---

## Phase 6: Documentation And Release Notes

### Goal

Make documentation match the stabilized product behavior.

### Why This Comes Sixth

Docs should be updated after behavior stabilizes, otherwise they will drift during implementation.

Production readiness is not only code. It is also clarity.

### Docs To Update

- `docs/history/SYSTEM_OVERVIEW.md`
- `docs/product/PRODUCT_IDENTITY.md`
- `docs/product/ROADMAP.md`
- `docs/planning/BASELINE_ANALYSIS.md`
- `docs/product/REWARDS.md`
- `docs/API.md`
- `docs/product/USER_GUIDE.md`
- `docs/reference/SYSTEM_TEST_CHECKLIST.md`
- `RELEASE_NOTES.md`

### Expected Affected Files

Documentation files likely affected:

| File | Expected Work |
|------|---------------|
| `docs/history/SYSTEM_OVERVIEW.md` | Update the baseline explanation with implemented review, mastery, recovery, and recommendation behavior. |
| `docs/product/PRODUCT_IDENTITY.md` | Mark which product identity pieces are now stronger and what remains next. |
| `docs/product/ROADMAP.md` | Update roadmap statuses after phases are stable. |
| `docs/planning/BASELINE_ANALYSIS.md` | Replace old gap descriptions with accurate post-implementation analysis. |
| `docs/product/REWARDS.md` | Update only if reward or achievement behavior changed during implementation. |
| `docs/API.md` | Document new endpoints such as match review and recovery. |
| `docs/product/USER_GUIDE.md` | Explain user-facing match review, recovery, and next-action behavior. |
| `docs/reference/SYSTEM_TEST_CHECKLIST.md` | Add manual and automated verification steps for the new loop. |
| `RELEASE_NOTES.md` | Add production-ready release notes for the completed cycle. |

What should be done:

- Update docs only after Phase 1 through Phase 5 implementation stabilizes.
- Capture actual behavior, not intended behavior.
- Add endpoint details only for endpoints actually built.
- Add manual verification steps for the complete product loop.

### What To Add

- implemented status
- first-version status
- remaining production gaps
- manual verification steps
- updated screenshots or UI notes later if needed
- API endpoint details for new backend routes
- updated match/recovery/recommendation behavior

### Success Criteria

- A developer can understand the current behavior from docs.
- A tester can verify the product loop from docs.
- A non-technical reader can understand what changed and why it matters.
- Release notes accurately describe the cycle.

---

## Phase 7: Full Visual Redesign Later

### Goal

Revisit the overall visual language only after the core product loop is stronger.

### Why This Is Last

A full redesign requires particular attention. It should not be mixed with backend logic, recommendation changes, mastery changes, or recovery logic.

The product should first become:

- accurate
- durable
- coherent
- explainable

Then visual polish can make it feel more mature.

### Possible Future Redesign Areas

- stronger product identity
- more cohesive visual hierarchy
- improved mobile responsiveness
- more intentional arena atmosphere
- profile as a stronger growth record
- dashboard as a cleaner training command center
- admin as a denser operations workspace

### Success Criteria

- Visual polish supports the product identity.
- The UI feels professional and calm.
- The redesign does not hide or confuse the learning loop.

---

## Work Not Included In This Cycle

The following are still important, but should be planned after this cycle:

### Database Audit And Normalization

Use `docs/history/SYSTEM_OVERVIEW.md` as the baseline. Audit the schema against documented behavior before changing tables.

### Code Refactor

Refactor after the product loop is more durable. Use the documented system behavior as the reference so cleanup does not change meaning accidentally.

### Mobile App

Consider after API contracts, match review, recovery queue, and recommendation contract are stable. Mobile should extend the learning journey; desktop remains the best full coding and arena experience.

---

## Recommended Implementation Order

```text
Phase 1: Persist Match Reflection
Phase 2: Strengthen Concept Mastery
Phase 3: Practice Recovery Queue
Phase 4: Shared Recommendation Contract
Phase 5: Calm Full-Journey UX Pass
Phase 6: Documentation And Release Notes
Phase 7: Full Visual Redesign Later
```

This order is intentional:

- reflection makes competition useful after the match
- mastery makes progress more trustworthy
- recovery makes practice more deliberate
- recommendations unify the next action
- UX pass keeps the expanded signals calm
- docs capture the stabilized behavior
- visual redesign waits until the product logic is stronger
