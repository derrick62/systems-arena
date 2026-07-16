# Refactor, Performance, And Product Lessons

**Purpose:** Capture what this refactor taught us about good programming, maintainable frontend architecture, performance work, realtime systems, professional UI/UX, and the remaining PracticeArena product gaps.

This is a learning document, not just a changelog. The goal is to understand why the work matters and how to think like a stronger engineer next time.

---

## 1. What Performance Improvements Have We Made So Far?

Not every performance improvement is "the page loads 50% faster." Some improvements are direct runtime wins. Others are performance readiness wins: they make it possible to measure, isolate, and improve the real bottlenecks without guessing.

### Frontend Improvements

```text
1. Large page components were split by responsibility.
   Arena, PracticeArena, Lobby, Learning Path, Dashboard, AdminProblems, and AdminAnalytics now have clearer helper, hook, and component boundaries.

2. Live state was moved toward hooks.
   Timers, sockets, polling, recovery, submission logic, and page loading are easier to isolate and reason about.

3. Pure logic moved into helpers.
   Result handling, progress math, filtering, status labels, recommendations, and page view-model logic are now easier to test without rendering a full page.

4. Route chunks remain isolated.
   Vite still emits separate chunks for heavy route surfaces such as Arena, PracticeArena, AdminAnalytics, and AdminProblemEditor.

5. CSS duplication was reduced.
   Arena, PracticeArena, PracticeLearningPath, and Lobby CSS had duplicate or stale declarations removed. This reduced emitted CSS for the largest page styles.

6. AdminAnalytics Decision tab is now more focused.
   It hides empty sections, uses extracted components, and separates action queues from operational telemetry.
```

### Backend And Telemetry Improvements

```text
1. A durable telemetry table now exists.
   `system_event_metrics` stores operational timing and reliability evidence.

2. Telemetry recording is fail-soft.
   `telemetryService` logs telemetry failures but does not break gameplay or API requests.

3. Match creation timing is persisted.
   We now record how long HTTP-created and socket-created matches take.

4. Practice submit timing is persisted.
   PracticeArena submit now records API timing details such as problem loading, execution, progress saving, and post-submit work.

5. Socket delivery can be measured.
   Server socket payloads include `eventId` and `serverSentAt`, and the frontend sends acknowledgements back.

6. Disconnect reasons are recorded.
   Socket disconnects now store the reason and whether grace/forfeit behavior started.

7. AdminAnalytics now surfaces telemetry.
   Admins can see match creation p95, socket delivery p95, disconnect reasons, and slow practice submissions by problem/concept.
```

### What This Means In Plain English

Before this work, we could say, "The app feels slow," or "The match did not feel realtime." Now the system can begin answering:

```text
- Was match creation slow?
- Did the socket event reach the browser slowly?
- Did users disconnect because of network, tab close, transport close, or server behavior?
- Are practice submissions slow because of code execution, database writes, or post-submit reward/progress work?
- Which problems or concepts are repeatedly slow?
```

That is the beginning of professional performance engineering: measure first, then optimize the measured bottleneck.

---

## 2. What We Learned About Good Programming

### Lesson 1: Refactor By Responsibility, Not By File Size

A smaller file is not automatically better. A better file is one where each part has a clear job.

Good split:

```text
Page component:
- coordinates hooks
- passes props
- chooses layout

Hook:
- owns stateful behavior
- talks to APIs/sockets/timers

Helper:
- calculates values
- has no side effects
- can be tested easily

Component:
- renders one focused piece of UI
```

Bad split:

```text
- moving random code into random files
- creating abstractions before the responsibility is clear
- splitting so aggressively that the flow becomes harder to follow
```

### Lesson 2: Extract Pure Helpers First

Pure helpers are the safest starting point because they do not touch sockets, timers, API calls, navigation, or rendering lifecycles.

Examples:

```text
- winner/result resolution
- progress calculations
- filter/sort logic
- label formatting
- status mapping
- recommendation/risk scoring
```

This is a good general rule:

> If logic can be tested without React, extract and test it before moving live state.

### Lesson 3: Hooks Should Own Live State

Live state includes:

```text
- timers
- sockets
- polling
- API loading
- submissions
- recovery
- navigation guards
```

When this logic is buried in page JSX, the page becomes hard to read and easy to break. Moving live state into hooks gives the system cleaner boundaries.

### Lesson 4: Behavior Preservation Comes Before Improvement

A refactor should first prove:

```text
- the same buttons still work
- the same API calls still happen
- the same recovery behavior still works
- the same socket events still flow
- the same user-visible results still appear
```

Only after that should we improve the behavior.

This prevents a common mistake: changing structure and product behavior at the same time, then not knowing which change caused a bug.

### Lesson 5: Performance Needs Evidence

Guessing is not performance work.

Professional performance work asks:

```text
- What is slow?
- How often is it slow?
- Is p95 bad or only the average?
- Is the backend slow, the socket path slow, or the browser render slow?
- Can we reproduce it?
- Can we prove the fix helped?
```

That is why telemetry matters.

### Lesson 6: CSS Accumulates History

CSS often grows through layers:

```text
- first version
- quick fix
- responsive patch
- later redesign
- emergency override
- old selector that no longer matches JSX
```

The lesson is not "delete CSS aggressively." The lesson is:

```text
- remove exact duplicate declarations first
- remove dead selectors when JSX no longer renders them
- consolidate only when the visual behavior is understood
- verify build output and UI after changes
```

### Lesson 7: UI Quality Comes From State Clarity

Good UI/UX is not just nicer colors.

Professional UI depends on clear states:

```text
- loading
- empty
- error
- disabled
- pending
- recovering
- success
- partial data
- no data yet
```

The AdminAnalytics Decision tab became more useful when it stopped showing empty boxes everywhere and only displayed sections with real information.

---

## 3. How The System Improved

### Maintainability

```text
- Page files are closer to orchestration shells.
- Shared logic is easier to test.
- UI sections are easier to scan and edit.
- AdminAnalytics Decision tab is now componentized.
- PracticeArena and Arena are less overloaded than before.
```

### Performance Readiness

```text
- Build output is visible through repeatable build summaries.
- Route chunks remain separated.
- CSS output is smaller in the largest page styles.
- Live state boundaries make future render profiling easier.
- Telemetry gives us real backend/socket/practice timing evidence.
```

### Product Reliability

```text
- Match creation timing can be observed.
- Socket delivery can be observed.
- Disconnect reasons can be investigated.
- Practice submission slowness can be traced.
- Admins have a better operational view in Decision Analytics.
```

### UI/UX

```text
- Decision Analytics is easier to scan.
- Empty admin sections are hidden when they have no useful data.
- Telemetry appears only when there is actual telemetry or a meaningful gap.
- The tab better separates learning/content actions from platform health.
```

---

## 4. How To Improve Performance From Here

### Step 1: Define Real-Time Budgets

We should decide target numbers.

Example targets:

```text
- match creation p95 under 1500ms
- socket delivery acknowledgement p95 under 300ms
- reconnect/rejoin p95 under 1000ms
- practice submit API p95 under an agreed threshold
- official Arena result delivery p95 under 1000ms after judge completion
```

Without budgets, "fast" is just a feeling.

### Step 2: Add Trend Views, Not Only Snapshots

Admin currently sees snapshot telemetry. The next professional step is trend charts:

```text
- match creation p50/p95 over time
- socket delivery p50/p95 over time
- disconnect reasons by day
- practice submit p95 by concept/problem over time
- slowest operations in the last 24 hours vs last 7 days
```

This helps answer:

```text
- Is the system getting worse?
- Did a deployment improve or hurt performance?
- Are slowdowns temporary or recurring?
```

### Step 3: Audit Remaining Critical Socket Events

The current socket acknowledgement path covers helper-emitted user/lobby events. We should audit and instrument more critical events:

```text
- round ended
- submission result
- opponent submitted
- opponent disconnected/reconnected
- match forfeited
- result modal/resolution events
```

A realtime system is only professional when the important live events are observable.

### Step 4: Separate Server Time From Browser Time

Server metrics tell only part of the story.

We also need browser-side profiling:

```text
- React render time
- editor mount/update time
- route transition time
- long tasks
- layout shift
- mobile viewport behavior
```

This is where browser-level QA and profiling become important.

### Step 5: Add Rollups Before Telemetry Becomes Large

Raw telemetry is useful early. Over time it can grow.

A professional system eventually needs:

```text
- raw rows retained for a limited period
- daily/hourly rollups
- p50/p95/p99 summaries
- cleanup policy
- indexes that match dashboard queries
```

### Step 6: Optimize The Slowest Measured Path First

Do not optimize randomly.

Use the telemetry:

```text
If match creation is slow:
  inspect matchmaking/session/round creation queries.

If socket delivery is slow:
  inspect Socket.io rooms, Redis adapter, network path, and client ack timing.

If practice submit is slow:
  inspect execution provider timing, DB writes, progress updates, rewards, and problem loading.

If render is slow:
  profile the route in the browser before adding memoization everywhere.
```

---

## 5. How To Make The System Feel Truly Real-Time

Realtime is not just "we use sockets." A professional realtime system has four properties:

```text
1. Fast delivery
   Events reach the browser quickly.

2. Observable delivery
   The system can prove when events were sent and acknowledged.

3. Recoverable state
   If a socket event is missed, HTTP recovery can reconstruct the current state.

4. Clear user feedback
   Users understand whether the system is loading, reconnecting, waiting, failed, or resolved.
```

For LiveCode Arena, this means:

```text
- every match event should have a recovery path
- every critical socket event should have an event id
- clients should acknowledge critical events
- disconnects should explain what is happening
- reconnect should restore match state without confusing the player
- result resolution should be server-authoritative
```

---

## 6. Professional UI/UX Direction

The product should feel calm, clear, and operational.

### For Admin

Admin screens should prioritize:

```text
- scanability
- dense but organized information
- clear filters
- visible actions
- hidden empty noise
- status labels that mean something
- tables and cards that help decisions
```

The Decision tab should answer:

```text
- What needs attention?
- Why does it need attention?
- What should I do next?
- Is the platform itself healthy?
```

### For PracticeArena

PracticeArena should prioritize:

```text
- clear problem focus
- obvious Run vs Submit meaning
- visible progress
- useful feedback
- clear completion flow
- easy recovery after refresh
- non-intrusive reporting
```

### For Arena

Arena should prioritize:

```text
- confidence in live state
- clear timer behavior
- clear opponent status
- clear reconnect/forfeit state
- authoritative result resolution
- no ambiguous waiting states
```

### General UI Lesson

Good UI does not show everything all the time.

It shows:

```text
- what matters now
- what changed
- what needs action
- what the user can safely ignore
```

---

## 7. PracticeArena Ideas Still Unfinished Or Weakly Implemented

PracticeArena is much cleaner structurally, but there are still product ideas that need polish.

### 1. Recovery/Resume Story

The system has recovery behavior, but the user-facing story can be clearer.

Questions to answer:

```text
- If I refresh, what exactly was restored?
- Was my code saved?
- Was my progress saved?
- Did I return to the same problem?
- Did I lose run output or only temporary UI state?
```

Possible improvement:

```text
Show a small recovery notice only when there is meaningful recovered state.
```

### 2. Run vs Submit Meaning

Run and Submit should feel different.

Plain meaning:

```text
Run:
  quick feedback against visible/local tests.

Submit:
  official attempt that updates progress, mastery, rewards, and completion.
```

Possible improvement:

```text
Use clearer button states, result zones, and progress feedback so the difference is understood without long explanation text.
```

### 3. Completion Flow

The completion screen exists, but it should be tested and polished as a product moment.

Questions:

```text
- What happens after solving the last problem?
- Is the next recommended action obvious?
- Does the learner understand what they unlocked?
- Is Arena readiness clear?
```

### 4. Report Flow

Problem reporting is extracted, but the full browser flow still needs validation.

Things to verify:

```text
- opening report form
- selecting reason
- submitting report
- success state
- failure state
- avoiding duplicate/confusing submissions
```

### 5. Skip Flow

Skipping should be clear and intentional.

Questions:

```text
- Does the learner know skip affects progress?
- Is there useful guidance after skip?
- Does the next problem selection feel correct?
```

### 6. Reward Feedback

Rewards exist, but the feedback can become more polished.

Possible improvements:

```text
- clearer reward summary
- better completion celebration
- visible concept progress changes
- better transition from practice success to next action
```

### 7. Browser-Level Visual QA

This is still intentionally deferred.

PracticeArena needs browser checks for:

```text
- desktop layout
- mobile layout
- editor sizing
- run console
- feedback panel
- report form
- completion screen
- long problem statements
- long error messages
```

### 8. Design-System Cleanup

PracticeArena CSS is cleaner, but still broad.

Future cleanup:

```text
- shared button/control patterns
- shared panel layouts
- shared status/result components
- fewer page-specific one-off styles
```

---

## 8. General Lessons Beyond This Project

These lessons apply to many software projects:

```text
1. Do not refactor everything at once.
   Work in small behavior-preserving slices.

2. Measure before optimizing.
   A slow feeling is a clue, not a diagnosis.

3. Keep dangerous live behavior isolated.
   Sockets, timers, and recovery logic deserve clear ownership.

4. Make empty UI quiet.
   Showing empty cards everywhere makes dashboards harder to use.

5. Build observability into the product.
   Admins need evidence, not just logs hidden on a server.

6. Prefer boring reliability over clever abstractions.
   A clear helper or hook beats a magical abstraction.

7. Document what changed and why.
   Future developers need the reasoning, not only the final code.

8. Professional systems are recoverable.
   Refresh, reconnect, retry, and failure states matter as much as the happy path.
```

---

## 9. Best Next Steps

```text
1. Run browser-level QA for PracticeArena, Arena, Lobby, Dashboard, Learning Path, Notifications, and AdminAnalytics.

2. Add telemetry trend charts.
   Start with match creation p95, socket delivery p95, disconnect reasons, and practice submit p95.

3. Audit remaining critical socket events.
   Make round/result/submission events observable and recoverable.

4. Improve PracticeArena product polish.
   Focus on recovery, Run vs Submit clarity, completion flow, reporting, skip flow, and reward feedback.

5. Define performance budgets.
   Decide what p95 numbers count as healthy, watch, and needs review.

6. Add telemetry rollups once data volume grows.
   Keep raw metrics useful without letting the table become noisy forever.
```

