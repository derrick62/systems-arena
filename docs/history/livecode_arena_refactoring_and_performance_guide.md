# LiveCode Arena Frontend Refactoring and Performance Guide

## Purpose

This guide records the current frontend refactoring and performance direction for LiveCode Arena.

It should be read as a current-state roadmap, not a redesign proposal. The product direction is strong: Dashboard, Practice, Lobby, Arena, Profile, Notifications, and Admin are already real product surfaces. The next work is to make those surfaces easier to maintain, safer to change, and better isolated for performance tuning.

The guiding rule is:

```txt
Preserve behavior and visual direction.
Refactor by responsibility.
Measure before deeper optimization.
Avoid broad rewrites.
```

---

## Current State Snapshot

Reviewed against the current frontend codebase:

- Build/runtime: Vite is the production and development build path.
- Tests: Jest still runs through `react-scripts`; Vitest migration is deliberately deferred until we choose to add and validate the new test dependencies.
- Tooling scripts: `test:ci`, `verify`, and `build:summary` make the current test/build path explicit and keep route chunk visibility available after Vite builds.
- Routing: major public, player, practice, and admin routes are already lazy-loaded through `lazyWithPreload` in `frontend/src/App.jsx`.
- Preloading: role-based route preloading already runs after first paint using `requestIdleCallback` when available.
- Monaco: the code editor is isolated behind `CodeEditor` and loads Monaco from local static assets copied into `public/monaco`.
- API service: centralized Axios service includes token attachment, refresh-token retry, rate-limit cooldowns, request deduplication, and `getDeduped` for repeated GET reads.
- Notifications: notification state has stale windows and backoff for unread count, list, and preferences.
- Route timing: development route performance logging exists through `RoutePerformanceTracker`.

This means the next frontend work is no longer "add route-level lazy loading." That foundation exists. The next work is:

- reduce large page responsibility,
- isolate timer/socket/editor state,
- make render boundaries easier to profile,
- consolidate large CSS files,
- keep heavy routes and editor paths from drifting back into shared bootstrap code.

---

## Current Hotspots

The largest page files are now the clearest maintainability risks:

```txt
AdminAnalytics.jsx              ~951 lines after analytics data hook, helper, and chrome extraction
Arena.jsx                      ~1059 lines after boundary refactor
PracticeArena.jsx               ~460 lines after report hook extraction
Lobby.jsx                       ~229 lines after challenge setup hook extraction
AdminProblemEditor.jsx          ~822 lines
AdminProblems.jsx               ~266 lines after data hook, helper, and table/filter extraction
Dashboard.jsx                   ~230 lines after data hook, helper, and visual section extraction
PracticeLearningPath.jsx        ~163 lines after data hook, helper, and visual section extraction
ProfileSecurity.jsx             ~677 lines
AdminUserDetail.jsx             ~647 lines
```

The largest CSS files are also page-level maintainability risks:

```txt
Arena.css                      ~2477 lines after CSS consolidation
PracticeLearningPath.css       ~2350 lines after CSS consolidation
PracticeArena.css              ~2170 lines after CSS consolidation
Lobby.css                      ~1860 lines after CSS consolidation
Profile.css                    ~1575 lines
App.css                        ~1226 lines
AdminProblems.css               ~940 lines
AdminAnalytics.css              ~894 lines
Dashboard.css                   ~871 lines
Notifications.css               ~863 lines
AdminLayout.css                 ~838 lines
```

These sizes are not automatically bad, but they show where future changes will become slow and risky unless responsibilities are separated.

---

## What Is Already Working

Do not undo these pieces casually:

- Route chunks already keep admin and heavy workspace pages out of the first route load.
- Monaco is no longer bundled as ordinary page code and is loaded from a stable local static path.
- API request dedupe reduces duplicate dashboard, notification, lobby, admin reference-data, and settings reads.
- Backend read-model caching already exists for published practice learning path, lobby concept counts, admin concepts, levels, tags, and settings.
- Recent performance work captured a production build snapshot:
  - main shared JS around 222.56 kB raw / 71.76 kB gzip,
  - API shared chunk around 47.28 kB raw / 18.04 kB gzip,
  - Arena route JS moved from about 32.29 kB raw / 10.58 kB gzip before the Arena refactor to about 38.99 kB raw / 12.75 kB gzip after component/hook extraction and memoization,
  - PracticeArena route JS is currently about 23.33 kB raw / 7.27 kB gzip after pure-helper, problem-set hook, submission hook, visual component extraction, and report hook extraction,
  - Lobby route JS is currently about 18.82 kB raw / 5.31 kB gzip after pure helper, hook, visual component, and challenge setup hook extraction,
  - PracticeLearningPath route JS is currently about 16.22 kB raw / 4.56 kB gzip after data hook, helper, and visual component extraction,
  - Dashboard route JS is currently about 16.04 kB raw / 5.33 kB gzip after data hook, helper, and visual component extraction,
  - AdminProblems route JS is currently about 17.74 kB raw / 5.26 kB gzip after data hook, helper, filter, import notice, bulk bar, and table extraction,
  - AdminAnalytics route JS is currently about 34.01 kB raw / 6.60 kB gzip after data hook, analytics helper, header, and tab rail extraction,
  - heavier isolated route chunks include AdminAnalytics, Arena, AdminProblemEditor, and PracticeArena.
- Development route timing budgets already warn on slow route paint paths.

This foundation changes the priority order. The highest-value next work is structural isolation, not first-pass lazy loading.

---

## Main Problem With The Current Pattern

Several route components still act as page, data layer, state machine, socket coordinator, timer owner, modal manager, and renderer all at once.

Large page components commonly include:

- data fetching,
- API response normalization,
- derived product decisions,
- socket subscriptions,
- polling and timers,
- editor state,
- loading/error/empty states,
- modal state,
- repeated JSX blocks,
- navigation actions,
- responsive-specific UI decisions.

This works while the app is small. At the current size, it makes changes harder to review and harder to profile. Performance tuning also becomes blunt because a one-second timer or socket event can re-render more UI than it needs to.

The correct next step is controlled refactoring by responsibility.

---

## Product Rule

Every major page should answer one product question:

```txt
Dashboard: What should I do next?
Practice Learning Path: Where am I in my skill journey, and what should I learn or recover next?
Practice Arena: What problem am I solving, what feedback matters, and what should I do after this attempt?
Lobby: Who can I play, what topic will we play, and what happens next?
Arena: What is the current challenge, what is my match state, and what action matters now?
Profile: Who am I becoming, and what proof of growth have I earned?
Admin: What needs attention, what is healthy, and what requires action?
Notifications: What requires my attention now?
```

This keeps refactoring grounded in product behavior instead of file-count cleanup.

---

## Refactoring Principle

Do not split files randomly.

Split by responsibility:

```txt
Page.jsx
  - owns page layout and top-level route decisions
  - connects page hooks to UI components
  - chooses loading, error, empty, and main states

hooks/
  - own data fetching
  - own sockets
  - own timers
  - own polling
  - own async actions

utils/
  - own pure calculations
  - own status normalization
  - own recommendation logic
  - own formatting

components/
  - own visual sections
  - receive props
  - avoid direct API knowledge where possible

styles/
  - own page-specific styling
  - avoid repeated override layers
  - use shared tokens consistently
```

A good refactor should make the page easier to read without changing what users see.

---

## Updated Priority Order

The old "add route-level lazy loading" phase is now complete. The current safest order is:

```txt
1. Record current route and bundle baseline before each major refactor.
2. Extract pure utility logic from the target page.
3. Extract data-fetching hooks.
4. Extract socket, timer, and polling hooks.
5. Extract large UI sections into local page components.
6. Move fast-changing state lower in the tree.
7. Consolidate page CSS in the same feature area.
8. Lazy-load heavy modals or panels only when they become material.
9. Run focused tests and build after each page refactor.
10. Profile render behavior before adding memoization broadly.
```

Do not combine visual redesign, logic movement, and API redesign in one pass.

---

# Page-by-Page Direction

## Arena

Arena is the highest-risk frontend surface because it handles live match state, server-time timers, socket events, polling recovery, code editor state, official submissions, run results, round transitions, forfeits, navigation guards, and match result resolution.

Current signals:

- `Arena.jsx` has already been reduced from the largest page file to an orchestration shell of about 1059 lines.
- Live behavior has been moved into focused hooks while preserving the original match flow.
- Pure winner/reflection/status/template logic now lives in local Arena utilities with focused tests.
- Visual sections now live in local Arena components.
- The page still owns top-level match state, navigation, and the final wiring between hooks and UI.

Current structure:

```txt
src/pages/Arena/
  Arena.jsx
  Arena.css

  hooks/
    useArenaMatchRecovery.js
    useArenaNavigationGuard.js
    useArenaRoundTimer.js
    useArenaSocket.js
    useArenaSubmission.js

  utils/
    arenaStorage.js
    languageTemplates.js
    matchReflection.js
    submissionStatus.js

  components/
    ArenaHeader.jsx
    ArenaModals.jsx
    ArenaStatusScreen.jsx
    ArenaWorkbench.jsx
    ProblemPanel.jsx
    RoundResultOverlay.jsx
```

Completed Arena work:

```txt
1. Recorded production build/test baseline.
2. Extracted language template and starter-code helpers.
3. Extracted winner, match reflection, round reflection, and status helpers.
4. Added focused helper tests.
5. Extracted round timer, socket, submission, navigation guard, and match recovery hooks.
6. Extracted header, problem panel, workbench, modals, loading/get-ready screens, and round result overlay.
7. Added targeted memoization and stable callback props for render isolation.
8. Re-ran frontend tests and production builds after each slice.
```

Performance focus:

- The refactor improved runtime render boundaries more than bundle size.
- Arena JS increased from about 32.29 kB raw / 10.58 kB gzip to about 38.99 kB raw / 12.75 kB gzip because code moved into more modules/components and memoization adds some wrapper code.
- Timer ticks still update the header intentionally.
- Memoized components can now skip unrelated renders when timer, modal, socket, or error state changes do not affect their props.
- Monaco options are memoized so the editor does not receive a fresh options object on unrelated renders.
- Further optimization should be profiling-led, especially around splitting `ArenaWorkbench` into editor, console, and controls if typing causes avoidable sibling re-renders.

Testing focus:

- refresh recovery,
- active match recovery,
- stale socket event ignored,
- official submit idempotency,
- missed socket result polling,
- forfeit confirmation,
- back/refresh navigation guard,
- round transition overlays,
- final result winner resolution.

---

## Practice Arena

Practice Arena has many of the same editor and submission concerns as Arena, but with a lower real-time risk profile.

Current status:

- First baseline/pure-helper slice is complete.
- Problem-set loading, resume selection, resume persistence, and individual problem loading now live in `usePracticeProblemSet`.
- Run, Submit, progress-stage transitions, submit locking, local solved-progress updates, reward state, and mini-celebration triggers now live in `usePracticeSubmission`.
- Feedback, progress/result display, report form, and completion screen JSX now live in local PracticeArena components.
- Problem panel, progress navigation, editor panel, run console, and action controls now live in local PracticeArena components.
- Report open/category/message/notice/submission state and problem-report API submission now live in `usePracticeReport`.
- `PracticeEditorPanel` keeps Monaco editor options as a stable module constant instead of creating a new options object on each page render.
- `PracticeArena.jsx` is now about 460 lines.
- `practiceArenaUtils.js` owns practice starter templates, progress-stage copy, resume selection, problem-status normalization, feedback class/status mapping, practice type labels, and solved-count calculation.
- Focused helper tests cover resume priority, status defaults, feedback labels/classes, solved counts, and starter code.
- Latest PracticeArena route JS is about 23.33 kB raw / 7.27 kB gzip.

Recommended structure:

```txt
src/pages/practice/
  PracticeArena.jsx
  PracticeArena.css

  hooks/
    usePracticeProblemSet.js
    usePracticeReport.js
    usePracticeSubmission.js
    usePracticeRun.js
    usePracticeProgress.js
    useProblemReport.js

  utils/
    practiceArenaUtils.js
    practiceFeedback.js
    practiceNavigation.js

  components/
    PracticeCompletionScreen.jsx
    PracticeFeedbackPanel.jsx
    PracticeReportBox.jsx
    PracticeResultZone.jsx
    PracticeProblemPanel.jsx
    PracticeEditorPanel.jsx
    PracticeProgressRail.jsx
    PracticeProgressNav.jsx
```

Extract first:

- done: pure progress, feedback, language, resume-selection, and solved-count helpers,
- done: problem loading and resume behavior hook,
- done: run/submit actions,
- done: feedback/progress/report/completion visual sections,
- done: problem panel, editor panel, action bar, and progress navigation components,
- done: report state/actions hook,
- next: move to Lobby live-state refactor.

Performance focus:

- keep editor state isolated,
- memoize problem navigation/progress calculations after extraction,
- avoid recalculating solved counts directly in render for every state change,
- mount report/completion modals only when needed.

---

## Lobby

Lobby is a live state page. The issue is not route load size; it is responsiveness and socket/timer reliability.

Current status:

- First baseline/pure-helper slice is complete.
- Presence normalization, presence metadata, concept filtering, player availability counts, lobby state labels, incoming challenge expiry percentage, and per-player challenge button state now live in `lobbyUtils.js`.
- Lobby join/leave, player list updates, heartbeat, incoming challenge setup, challenge declined/failed/expired notices, match countdown start, match errors, and incoming challenge timer cleanup now live in `useLobbySocket`.
- Incoming challenge Accept/Decline response emission and state reset now live in `useLobbyChallengeResponse`.
- Match countdown ticking and Arena navigation now live in `useLobbyMatchCountdown`.
- Match countdown screen, incoming challenge card, pending challenge banner, player list/card, and challenge setup modal now live in local Lobby components.
- Concept loading, concept filtering state, challenge setup modal state, and challenge send action now live in `useLobbyChallengeSetup`.
- Focused helper tests cover presence normalization, concept filtering, availability counts, state labels, expiry percentage clamping, and per-player challenge state.
- `Lobby.jsx` is now about 229 lines.
- Latest Lobby route JS is about 18.82 kB raw / 5.31 kB gzip.

Recommended structure:

```txt
src/pages/Lobby/
  Lobby.jsx
  Lobby.css

  hooks/
    useLobbyChallengeResponse.js
    useLobbyChallengeSetup.js
    useLobbyMatchCountdown.js
    useLobbySocket.js
    useLobbyConcepts.js
    useChallengeExpiryTimer.js
    useMatchCountdown.js

  utils/
    lobbyPresenceUtils.js
    lobbyFilters.js
    lobbyUtils.js

  components/
    LobbyHeader.jsx
    LobbyNotice.jsx
    PlayerList.jsx
    PlayerCard.jsx
    ChallengeSetupModal.jsx
    IncomingChallengeCard.jsx
    PendingChallengeBanner.jsx
    MatchCountdownScreen.jsx
    LobbyEmptyState.jsx
```

Extract first:

- done: pure lobby filtering, presence, challenge-state, and expiry helpers,
- done: socket join/leave/heartbeat and event handlers,
- done: challenge response helpers and match countdown timer/navigation behavior,
- done: PlayerList, PlayerCard, challenge setup, incoming challenge, pending challenge, and countdown UI sections,
- done: concept loading and challenge setup state/action hook.
- next: move to Dashboard and Practice Learning Path.

Performance focus:

- keep countdown updates inside the countdown component,
- memoize filtered concepts if the concept list grows,
- debounce concept search only if input lag appears,
- avoid nested scroll containers on mobile,
- keep challenge setup modal mounted only while open.

---

## Dashboard

Dashboard is a product cockpit. It should stay focused on next action, active match, readiness, progress, and recovery.

Current state:

- It already uses `api.getDeduped`.
- The first structural pass is complete.
- The route component now coordinates route state, navigation, modal state, derived view-model data, and child sections.
- The `/api/dashboard/summary` read remains the preferred path, with the older progress/active-match fallback retained.

Current structure:

```txt
src/pages/Dashboard/
  Dashboard.jsx
  Dashboard.css

  hooks/
    useDashboardData.js

  utils/
    dashboardUtils.js

  components/
    DashboardEmptyState.jsx
    DashboardHero.jsx
    DashboardNextMoveCard.jsx
    DashboardSecondaryPanels.jsx
    DashboardShell.jsx
    DashboardStatsBar.jsx
```

Completed:

- `useDashboardData` owns summary loading, fallback loading, refresh, hydration, error state, and normalized state setters.
- `dashboardUtils` owns number/range normalization, ELO tiers, progression/stat normalization, recovery item normalization, result normalization, and the Dashboard view model.
- Hero, stats strip, empty state, next-move card, secondary panels, loading state, and error alert now live in focused local components.
- The route component is now about 230 lines.
- Focused helper tests cover rank math, progression/stat normalization, recovery shape normalization, and empty/recovery view-model states.
- Latest Dashboard route JS is about 16.04 kB raw / 5.33 kB gzip. This is a small increase from the earlier baseline of about 13.69 kB raw / 4.74 kB gzip, caused by clearer module/component boundaries and direct helper coverage.

Performance focus:

- keep the first useful view focused on active match, next action, readiness, and level/rank,
- treat match history, concept analytics, and deeper recovery lists as lower-priority display data,
- split backend endpoints only if measured summary latency grows.

---

## Practice Learning Path

Practice Learning Path is already a guided curriculum map. The first structural pass is complete: API loading, topic/level helper logic, briefing UI, hero, level tabs, arena-ready topics, level sections, and topic rows are now separated from the route component.

Current structure:

```txt
src/pages/practice/
  PracticeLearningPath.jsx
  PracticeLearningPath.css

  hooks/
    useLearningPath.js

  utils/
    learningPathUtils.js

  components/
    learningPath/
      ArenaReadyTopics.jsx
      LearningLevelSection.jsx
      LearningLevelStack.jsx
      LearningLevelTabs.jsx
      LearningPathHero.jsx
      LearningPathStates.jsx
      LearningTopicRow.jsx
      TopicBriefingScreen.jsx
```

Completed:

- `useLearningPath` owns API fetch, loading, error, and refresh state.
- `learningPathUtils` owns flattened topic derivation, visible level filtering, progress clamping, topic action/status/readiness labels, briefing threshold, and level summaries.
- The route component is now about 163 lines and mostly coordinates route state, navigation, derived values, and child sections.
- Focused helper tests cover progress clamping, objective splitting, topic flattening, next/recommended topic selection, readiness/status labels, level summaries, arena-ready topics, and briefing threshold fallback.
- Latest PracticeLearningPath route JS is about 16.22 kB raw / 4.56 kB gzip. This is a small increase from the earlier baseline of about 14.64 kB raw / 4.10 kB gzip, caused by clearer module/component boundaries rather than new product behavior.

Performance focus:

- memoize flattened topic lists,
- render only visible/filtered levels when possible,
- avoid recalculating topic status on unrelated UI state,
- consider virtualization only if topic rows grow into hundreds.

CSS focus:

- merge compact/mobile override passes into a predictable stylesheet order,
- keep preferred desktop compactness in base rules instead of late overrides.

---

## Admin Pages

Admin surfaces are numerous and table-heavy. Refactoring should prioritize the pages that combine filters, tables, modals, and large data transforms.

Highest-value candidates:

```txt
AdminAnalytics.jsx
AdminProblemEditor.jsx
AdminProblems.jsx
AdminUserDetail.jsx
AdminSettings.jsx
AdminLayout.jsx
```

Recommended structure for table-heavy pages:

```txt
hooks/
  useAdminProblemsData.js

utils/
  adminProblemsUtils.js
  adminAnalyticsUtils.js

components/
  problems/
    AdminProblemsHeader.jsx
    AdminProblemsImportNotices.jsx
    AdminProblemsFilters.jsx
    AdminProblemsBulkBar.jsx
    AdminProblemsTable.jsx
  analytics/
    AdminAnalyticsHeader.jsx
    AdminAnalyticsTabs.jsx
```

Completed in the first Admin pass:

- `AdminProblems` now uses `useAdminProblemsData` for server-side pagination/filter fetching, concept loading, selected-row cleanup, loading, and errors.
- `adminProblemsUtils` owns import banner parsing/formatting, content health checks, review filter counts, active filter counts, row presentation fallback, and health flags.
- `AdminProblems` header, import notices, review/full filters, bulk-selection bar, and table now live in local components. Archive and bulk archive modals remain page-level.
- `AdminProblems.jsx` is now about 266 lines.
- `AdminAnalytics` now uses `useAdminAnalyticsData` for the seven analytics reads, tolerant support-queue fetch, loading, error, and refresh state.
- `adminAnalyticsUtils` owns problem analytics filtering/sorting, problem signal classification, submission summaries, practice topic summaries, duration/status/reward formatting, and decision issue rankings.
- `AdminAnalytics` header and tab rail now live in local components. The large tab bodies remain the next best follow-up inside the Admin surface.
- `AdminAnalytics.jsx` is now about 951 lines.
- Focused helper tests cover AdminProblems import/health/filter/row presentation logic and AdminAnalytics summaries/filtering/formatting/ranking logic.

Performance focus:

- server-side pagination and filtering for large datasets,
- one page-level modal instead of per-row hidden modal trees,
- memoized table rows only after profiling,
- virtualization only for truly large table views,
- filter state in URL when it improves admin workflow.

AdminAnalytics-specific focus:

- keep expensive derived arrays in memoized utilities,
- split each analytics tab into a child component,
- avoid rendering hidden tab bodies if they are heavy.

---

## Profile And Security

Profile should not become a second Dashboard. It is identity, history, and proof of growth.

Recommended structure:

```txt
src/pages/Profile/
  Profile.jsx
  ProfileSecurity.jsx
  Profile.css

  hooks/
    useProfileSummary.js
    useProfileSecurity.js

  utils/
    profileFormatters.js
    achievementUtils.js

  components/
    ProfileIdentityHeader.jsx
    ProgressTimeline.jsx
    AchievementGrid.jsx
    PracticeRecord.jsx
    MatchRecord.jsx
    AccountSecurityCard.jsx
    ProfileSecurityPanel.jsx
```

Performance focus:

- avoid duplicating Dashboard summary derivations,
- keep account/security flows visually and structurally separate from growth-history sections,
- mount sensitive/security modals only when needed.

---

## Notifications

Notification context is functional and already uses stale windows and backoff. The possible performance issue is context breadth.

Current context value includes:

- notifications,
- unread count,
- loading,
- preferences,
- fetch actions,
- mark-read actions,
- update-preferences action.

If React Profiler shows broad re-renders from notification updates, split the provider into:

```txt
NotificationUnreadContext
  - unreadCount
  - fetchUnreadCount
  - toast state

NotificationListContext
  - notifications
  - loading
  - fetchNotifications
  - markRead
  - markAllRead

NotificationPreferencesContext
  - preferences
  - fetchPreferences
  - updatePreferences
```

Do not split this preemptively. Confirm with profiling first.

---

# Shared Standards

## Shared Loading, Error, Empty, And Feedback States

Some shared components already exist, including `ErrorMessage`, `FeedbackMessage`, `LoadingSkeleton`, `ConfirmModal`, `VisibleTestCases`, `RunConsole`, `RewardSummary`, and `Card`.

The next step is standardization rather than reinvention:

```txt
- Use ErrorMessage consistently for retryable page failures.
- Use FeedbackMessage consistently for notices and non-blocking feedback.
- Keep LoadingSkeleton variants page-shaped, not generic blank spinners.
- Add a shared EmptyState only if repeated empty-state patterns continue to diverge.
```

Avoid every page inventing its own loading, error, empty, and notice markup.

---

## Shared Status Colors

Use color meaning consistently:

```txt
Blue   = primary action, progress, active guidance
Green  = complete, ready, connected, success
Amber  = recovery, warning, waiting, locked-but-explainable
Red    = error, destructive action, failed state
Slate  = neutral, inactive, secondary information
```

Colors should communicate state, not decorate at random.

---

## CSS Refactoring Rules

The goal is predictability, not making files tiny at all costs.

Use this stylesheet order:

```txt
1. Page shell
2. Shared local elements
3. Header/hero
4. Main layout
5. Cards/sections
6. Lists/rows/tables
7. Forms/controls
8. Modals/overlays
9. Loading/error/empty states
10. Tablet media query
11. Mobile media query
12. Small-phone query
13. Touch-device polish
```

Avoid this pattern:

```txt
Base rules
Responsive rules
Compact pass
More base overrides
More responsive overrides
Final mobile patch
Emergency patch
```

If a compact pass is now the preferred design, merge it into base rules.

---

# Performance Strategy

## Clarification

Refactoring alone does not make pages faster.

It makes performance work possible by giving the app better boundaries:

- route-level lazy loading,
- smaller shared imports,
- heavy component isolation,
- memoized expensive calculations,
- reduced re-renders,
- cleaner data fetching,
- better loading states,
- leaner API responses.

Route-level lazy loading is already done. The next strategy is to protect it and improve render isolation.

---

## Route Loading And Preloading

Current state:

- all major routes are lazy-loaded,
- route components expose `preload`,
- role-based preloading runs after first paint,
- Arena preloads after the user reaches Lobby.

Keep:

- admin-heavy pages behind confirmed admin role,
- Arena isolated until it is likely needed,
- Monaco out of shared layout/context imports.

Review:

- whether learner route preloading should wait until Dashboard settles,
- whether admin preload set is too broad for lower-powered machines,
- whether preloading ever competes with first useful route rendering.

---

## Heavy Components

Good candidates for lazy loading only when measured or visibly useful:

- challenge setup modal,
- large admin import/review panels,
- analytics tab bodies,
- match review tools,
- achievement galleries,
- rarely used security/account modals.

Do not lazy-load tiny components. It adds complexity without meaningful gain.

---

## Memoization

Use memoization where it protects real work:

- flattened topic lists,
- filtered concepts,
- table row models,
- analytics summaries,
- recommendation calculations,
- expensive date/number formatting across many rows.

Do not wrap everything in `useMemo` or `React.memo`. Memoization has a readability and correctness cost.

---

## Render Isolation

Fast-changing state should live as low as possible:

```txt
Timer state -> timer component or timer hook.
Editor state -> editor panel or editor hook.
Socket connection status -> only components that need it.
Run output -> console/result panel.
Filter input -> filter component until query state is needed elsewhere.
Modal internals -> modal component while mounted.
```

This matters most in Arena, PracticeArena, Lobby, Dashboard, NotificationBell, and Admin tables.

---

## API Performance

Frontend refactoring should not force API splitting prematurely.

Keep current consolidated reads while they are fast:

- dashboard summary,
- practice learning path,
- lobby concepts,
- admin reference data.

Consider API separation only when measurement shows payload size or response time is the bottleneck:

```txt
Dashboard initial:
  - active match
  - next action
  - readiness summary
  - top-level stats

Dashboard details:
  - match history
  - concept analytics
  - full recovery list

Learning path initial:
  - levels
  - topic names
  - progress
  - lock state
  - recommended next step

Topic details:
  - full explanations
  - objectives
  - deeper readiness details
```

---

## Measurement Checklist

Before and after each major page refactor:

```txt
- Run the relevant page tests if they exist.
- Run the frontend production build.
- Compare route chunk sizes when build output changes.
- Use React DevTools Profiler for the touched route.
- Check route timing logs in development.
- Test desktop, tablet, and mobile layout.
- Confirm no socket/timer cleanup regressions.
- Confirm no Monaco/static asset loading errors.
```

For render audits, start with:

```txt
Auth context
Notification context
Header
Dashboard
Lobby
Arena
PracticeArena
PracticeLearningPath
Profile
AdminLayout
AdminAnalytics
AdminProblems
```

---

# Suggested Folder Pattern

Use feature folders for large product surfaces:

```txt
src/
  components/
    Card/
    ConfirmModal/
    ErrorMessage/
    FeedbackMessage/
    LoadingSkeleton/

  hooks/
    useDebouncedValue.js
    useAsyncAction.js

  utils/
    formatters.js
    routes.js

  pages/
    Dashboard/
      Dashboard.jsx
      Dashboard.css
      hooks/
      utils/
      components/

    Arena/
      Arena.jsx
      Arena.css
      hooks/
      utils/
      components/

    Lobby/
      Lobby.jsx
      Lobby.css
      hooks/
      utils/
      components/

    practice/
      PracticeLearningPath.jsx
      PracticeLearningPath.css
      PracticeArena.jsx
      PracticeArena.css
      hooks/
      utils/
      components/

    admin/
      AdminProblems.jsx
      AdminProblems.css
      hooks/
      utils/
      components/
```

Shared components stay global. Page-specific sections stay close to their page.

---

# Testing After Refactor

Every refactor should be behavior-preserving.

## Arena

```txt
- Loads active match from route state.
- Recovers active match after refresh.
- Ignores stale socket events.
- Timer phase changes correctly.
- Run Code works.
- Official Submit works once per round.
- Missed socket result polling resolves.
- Forfeit confirmation works.
- Back/refresh guard works.
- Round result overlay appears.
- Match result navigation resolves winner correctly.
- Editor does not remount unnecessarily.
```

## Practice Arena

```txt
- Loads concept problem set.
- Restores saved/resume problem.
- Run Code works.
- Submit works.
- Feedback and reward events render.
- Solved progress updates.
- Next problem navigation works.
- Completion state appears.
- Report problem modal works.
```

## Dashboard

```txt
- Loads dashboard summary.
- Refresh works.
- Error state appears and retry works.
- Active match appears.
- Rejoin active match works.
- Forfeit confirmation works.
- Recovery card appears when recovery items exist.
- Next action routes correctly.
- Mobile layout does not overflow.
```

## Learning Path

```txt
- Loads successfully.
- Error state appears.
- Level tabs work.
- Recommended next step works.
- Topic briefing opens.
- Start practice works.
- Locked levels explain why they are locked.
- Arena-ready topics route to lobby correctly.
- Mobile topic cards do not overflow.
```

## Lobby

```txt
- Joins lobby.
- Leaves lobby on unmount.
- Heartbeat works.
- Player list updates.
- Challenge modal opens.
- Concept search works.
- Challenge sends.
- Challenge declined clears pending state.
- Challenge expired clears pending state.
- Incoming challenge countdown works.
- Accept challenge routes toward match.
- Decline challenge works.
- Match countdown routes to Arena.
- Reconnecting state is clear.
```

## Admin

```txt
- Filters work.
- Pagination works where present.
- Search works.
- Empty state works.
- Row actions work.
- Modals are mounted once where practical.
- Large lists do not cause obvious input lag.
- Permission denied states remain intact.
```

## General

```txt
- No console errors.
- No memory leaks from timers or sockets.
- No broken imports.
- No duplicate CSS conflicts.
- No horizontal scrolling on mobile.
- Keyboard focus still works in modals.
- Buttons remain accessible and readable.
```

---

# Recommended Implementation Plan

## Phase 1: Measurement Baseline

Goal:
Make future improvements measurable.

Tasks:

```txt
- Keep the current production build size snapshot.
- Add or document a repeatable bundle analysis command if chunk ownership becomes unclear.
- Use React DevTools Profiler on Dashboard, Lobby, Arena, PracticeArena, and Notification flows.
- Record which interactions trigger broad re-renders.
```

## Phase 2: Arena Boundary Refactor

Goal:
Make the highest-risk live page safer.

Status:
Completed as the first frontend refactoring campaign.

Tasks:

```txt
- Done: extracted pure Arena helpers.
- Done: extracted round timer hook.
- Done: extracted socket subscription hook.
- Done: extracted submission/run hook.
- Done: extracted navigation guard and match recovery hooks.
- Done: extracted problem, header, workbench, modals, status screens, and overlay components.
- Done: kept UI behavior unchanged through small behavior-preserving slices.
- Done: ran focused tests and production builds after each slice.
```

## Phase 3: Practice Arena Refactor

Goal:
Reuse editor/submission lessons from Arena in the lower-risk practice surface.

Tasks:

```txt
- Done: record PracticeArena baseline and extract pure helpers.
- Done: extract problem-set loading and resume hook.
- Done: extract run and submit hooks.
- Done: extract feedback/progress/report/completion visual components.
- Done: extract problem panel, editor panel, action bar, and progress navigation components.
- Done: extract report state/actions hook.
- Next: move to Lobby live-state refactor.
```

## Phase 4: Lobby Refactor

Goal:
Make live matchmaking state safer and more responsive.

Tasks:

```txt
- Done: record Lobby baseline and extract pure helpers.
- Done: extract useLobbySocket.
- Done: extract challenge response helpers and match countdown timer/navigation behavior.
- Done: extract PlayerCard, PlayerList, ChallengeSetupModal, IncomingChallengeCard, PendingChallengeBanner, and MatchCountdownScreen.
- Done: extract useLobbyChallengeSetup for concept loading and challenge setup state/actions.
- Next: move to Practice Learning Path, then Dashboard.
- Keep countdown state localized.
```

## Phase 5: Practice Learning Path

Goal:
Make the guided curriculum map easier to evolve without changing the learner flow.

Tasks:

```txt
- Done: record current PracticeLearningPath build/chunk baseline.
- Done: extract useLearningPath for API loading, refresh, and error state.
- Done: extract learningPathUtils for topic, level, progress, readiness, and briefing helpers.
- Done: extract briefing, hero, tabs, arena-ready strip, level stack, level section, and topic row components.
- Done: add focused helper tests.
- Done: verify frontend tests and production build.
```

## Phase 6: Dashboard

Goal:
Make the learner cockpit easier to evolve and safer to tune.

Tasks:

```txt
- Done: record current Dashboard build/chunk baseline.
- Done: extract useDashboardData for summary loading, fallback loading, refresh, hydration, and error state.
- Done: extract dashboardUtils for rank, progression, stats, recovery, result, readiness, and view-model helpers.
- Done: extract hero, stats strip, empty state, next-move card, secondary panels, loading state, and error alert.
- Done: preserve next action, active match/rejoin, recovery card, empty state, error state, and summary behavior.
- Done: add focused helper tests.
- Done: verify frontend tests and production build.
```

## Phase 7: Admin Surfaces

Goal:
Keep operator workflows maintainable as data grows.

Tasks:

```txt
- Done: record AdminAnalytics and AdminProblems build/chunk baseline.
- Done: extract AdminProblems data/filter/pagination hook.
- Done: extract AdminProblems import, content-health, review-filter, active-filter, and row-presentation helpers.
- Done: extract AdminProblems header, import notices, filters, bulk bar, and table.
- Done: keep AdminProblems archive and bulk archive modals mounted at page level.
- Done: extract AdminAnalytics data hook.
- Done: extract AdminAnalytics filtering, signal, summary, formatting, and decision-ranking helpers.
- Done: extract AdminAnalytics header and tab rail.
- Done: add focused helper tests.
- Done: verify frontend tests and production build.
- Remaining follow-up: split the large AdminAnalytics tab bodies if future analytics work remains active.
```

## Phase 8: Tooling Cleanup

Goal:
Reduce long-term build/test complexity.

Tasks:

```txt
- Done: review current frontend test/build tooling and coverage configuration.
- Done: keep react-scripts/Jest for now to avoid dependency churn during the refactor campaign.
- Done: add explicit test:ci script for the current non-watch coverage test path.
- Done: add verify script that runs test:ci, Vite production build, and build summary.
- Done: add build:summary script that reads emitted Vite assets and reports largest JS/CSS files with gzip sizes.
- Done: preserve Vite production output path and Monaco static asset copy.
- Deferred: migrate to Vitest only as a dedicated dependency/toolchain migration.
```

## Phase 9: CSS Maintenance Checkpoint

Goal:
Reduce repeated page-level CSS without redesigning the UI.

Tasks:

```txt
- Done: keep deployment and isolated C++ hardening out of this pass.
- Done: remove stale Arena/PracticeArena action-copy selectors no longer rendered by JSX.
- Done: move Arena editor action buttons onto the shared App.css button contract.
- Done: remove duplicated Arena pulse keyframe so the active animation definition is explicit.
- Done: verify frontend tests, production build, and build summary.
- Result: Arena.css emitted output moved from about 30.89 kB raw / 6.08 kB gzip to about 29.71 kB raw / 5.88 kB gzip.
- Result: PracticeArena.css emitted output moved from about 32.23 kB raw / 6.10 kB gzip to about 31.45 kB raw / 5.99 kB gzip.
- Remaining follow-up: perform manual browser QA before deeper CSS consolidation.
```

## Phase 10: Frontend Route and API QA Checkpoint

Goal:
Validate the refactor campaign against the running local frontend/backend without touching deployment or isolated C++ hardening.

Tasks:

```txt
- Done: start the Vite frontend locally on http://localhost:3000.
- Done: confirm backend liveness and readiness on http://localhost:5000.
- Done: route-smoke Dashboard, Lobby, Practice, Notifications, AdminAnalytics, AdminProblems, Login, Signup, and Forgot Password through the Vite SPA fallback.
- Done: create a temporary local learner QA account because the seed intentionally creates no default users.
- Done: verify authenticated learner APIs for /api/auth/me, /api/dashboard/summary, /api/practice/learning-path, /api/lobby/concepts, /api/lobby/players, and /api/notifications.
- Done: verify a learner receives 403 from AdminAnalytics/AdminProblems APIs.
- Done: verify Learning Path content is present through data.levels, with 10 levels and 80 total problems.
- Done: verify Practice loads the first recommended concept, with 8 problems for concept 1.
- Blocked: true visual browser QA because the in-app browser connector failed before attaching, and Playwright is not installed in the project.
- Remaining follow-up: run browser-level QA once the browser connector or Playwright smoke setup is available.
```

## Phase 11: Deeper CSS Consolidation

Goal:
Reduce dead cascade declarations in the largest page-level stylesheets without changing selectors, class names, component markup, or visual intent.

Tasks:

```txt
- Done: analyze exact duplicate selectors in the same cascade context across Arena, PracticeArena, PracticeLearningPath, and Lobby.
- Done: remove earlier declarations when the same selector/media context redeclared the same property later.
- Done: preserve later cascade owners so final computed CSS remains behavior-preserving.
- Done: keep the cleanup mechanical: no redesign, no selector renames, no markup rewrites.
- Done: verify frontend tests, production build, build summary, and diff whitespace.
- Result: PracticeLearningPath.css source moved from about 2575 lines to about 2350 lines.
- Result: PracticeArena.css source moved from about 2324 lines to about 2170 lines.
- Result: Arena.css source moved from about 2564 lines to about 2477 lines.
- Result: Lobby.css source moved from about 1900 lines to about 1860 lines.
- Result: PracticeLearningPath emitted CSS moved from about 30.02 kB raw / 5.61 kB gzip to about 27.09 kB raw / 5.23 kB gzip.
- Result: PracticeArena emitted CSS moved from about 31.45 kB raw / 5.99 kB gzip to about 29.23 kB raw / 5.74 kB gzip.
- Result: Arena emitted CSS moved from about 29.71 kB raw / 5.88 kB gzip to about 28.81 kB raw / 5.77 kB gzip.
- Result: Lobby emitted CSS moved from about 24.44 kB raw / 4.92 kB gzip to about 23.72 kB raw / 4.85 kB gzip.
- Remaining follow-up: browser-level visual QA is still required before doing riskier CSS restructuring.
```

## Phase 12: Behavior Assurance, Lessons, and Professionalization Plan

Goal:
Make sure the refactor preserved behavior, capture what we learned, and define the next path toward a more real-time, professional product.

### Refactor Assurance Plan

```txt
1. Automated verification
   - Keep running `npm run verify` after each frontend cleanup.
   - Keep helper tests for extracted pure logic.
   - Add tests only where behavior is risky, not merely because a file changed.

2. Browser-level product QA
   - Verify Dashboard next-action, active-match, recovery, and empty states.
   - Verify Lobby presence, challenge send, challenge accept/decline, countdown, and reconnect notices.
   - Verify Arena match load, reading phase, coding phase, run, submit, result overlay, refresh recovery, and forfeit.
   - Verify PracticeArena problem load, run, submit, progress, feedback, report form, skip, and completion flow.
   - Verify Learning Path topic navigation, topic briefing, next action, locked levels, and practice handoff.
   - Verify Notifications list, unread count, preferences, and mark-read behavior.
   - Verify AdminAnalytics and AdminProblems load, filter, empty, permission-denied, and table actions.

3. Data/API QA
   - Keep route-smoke checks for public, learner, and admin route fallbacks.
   - Keep backend health/readiness checks.
   - Use a temporary learner account for learner API checks.
   - Use an admin account or seeded staging admin for admin UI checks.

4. Manual regression notes
   - Record any visual regressions with route, viewport, user role, browser, and screenshot.
   - Fix regressions in the smallest owning component or stylesheet.
   - Avoid mixing regression fixes with new redesign work.
```

### Before And After Line Counts

These are approximate source line counts captured during the refactor campaign. Some early baselines were discussed during the campaign but were not all recorded in the guide before the first extraction; those are marked clearly.

```txt
Frontend page components

File                         Before refactor              After refactor / current
Arena.jsx                    old baseline not captured     ~1059 lines
PracticeArena.jsx            ~686 lines                    ~460 lines
Lobby.jsx                    old baseline not captured     ~229 lines
PracticeLearningPath.jsx     ~686 lines                    ~163 lines
Dashboard.jsx                ~708 lines                    ~230 lines
AdminProblems.jsx            ~728 lines                    ~266 lines
AdminAnalytics.jsx           ~1147 lines                   ~951 lines

Large page CSS

File                         Before CSS cleanup            After consolidation / current
Arena.css                    ~2644 lines                   ~2477 lines
PracticeArena.css            ~2371 lines                   ~2170 lines
PracticeLearningPath.css     ~2575 lines                   ~2350 lines
Lobby.css                    ~1900 lines                   ~1860 lines
```

Important interpretation:

```txt
- Lower line count is not the main win.
- The real win is clearer responsibility ownership.
- Route JS sometimes grew because extracted helpers/components create cleaner module boundaries.
- Runtime performance should be judged by measured render, API, socket, and queue timings.
```

### Lessons From This Refactor

```txt
1. Refactor by responsibility, not by file size.
   A smaller file is only better when ownership becomes clearer.

2. Preserve behavior before improving behavior.
   The safest sequence was helper extraction, hook extraction, component extraction, then CSS consolidation.

3. Pure helpers are the best first move.
   Winner logic, feedback labels, status mapping, progress math, and filtering logic became easier to test.

4. Hooks should own live state.
   Sockets, timers, polling, recovery, and submissions are easier to reason about when they are not buried inside page JSX.

5. CSS accumulates history.
   The largest CSS win came from removing dead cascade declarations left by earlier refinement passes.

6. Module boundaries can increase bundle size.
   Cleaner components and memoization can add bytes. That is acceptable when maintainability and render isolation improve.

7. Measurement must become a product feature.
   Before persisted timing data, "real-time" quality is mostly a feeling. A professional system stores and reviews latency evidence.

8. UI/UX polish depends on state clarity.
   Better loading, disabled, recovery, empty, and pending states come from clean state models, not decoration.
```

### What Improved

```txt
Maintainability:
- Arena, PracticeArena, Lobby, Learning Path, Dashboard, and Admin pages now have clearer helper/hook/component boundaries.
- More product logic lives in tested utility files.
- Page components increasingly act as orchestration shells.
- CSS has fewer redundant cascade declarations.

Performance readiness:
- Live-state hooks create better future render boundaries.
- Editor options are more stable in Arena/PracticeArena paths.
- Route chunks remain isolated.
- Build summary now gives repeatable JS/CSS visibility.
- CSS output is smaller for the largest page styles.

Product safety:
- Tests and build verification are now part of the workflow.
- Route/API smoke checks confirmed major route fallback and learner APIs.
- Admin APIs correctly deny learner accounts.
- Key realtime/API timings now have a persistent telemetry path.
```

### How To Improve Real-Time Performance From Here

```txt
1. Use persisted timing telemetry.
   Match creation latency, socket event delivery latency, disconnect reasons, and practice submit API timings now have a durable metrics path.

2. Define real-time budgets.
   Example targets:
   - lobby challenge delivery p95 under 300 ms after server emit,
   - match creation p95 under 1500 ms,
   - socket reconnect/rejoin p95 under 1000 ms,
   - practice submit API p95 visible on admin/dashboard surfaces,
   - Arena official result delivery p95 under 1000 ms after judge completion.

3. Add event correlation IDs.
   Use challengeId, sessionId, roundId, submissionId, socketId, and requestId consistently in logs and persisted metrics.

4. Measure client-to-server and server-to-client paths separately.
   Server processing time alone does not prove real-time UX.

5. Make Socket.io delivery observable.
   Emit server timestamps and require client acknowledgements for critical events such as challenge received, match countdown, round ended, and submission result.

6. Keep active match state recoverable.
   Every live socket event should have an HTTP recovery path so refresh/reconnect never strands the player.

7. Add admin operational views.
   Admin should see p50/p95/p99 timing, failure rate, disconnect counts, challenge expiry/decline counts, and queue/judge health.

8. Profile render behavior in browser.
   Use React Profiler or browser Performance tools before adding more memoization.
```

### Professional UI/UX Direction

```txt
1. Browser-level visual QA first.
   Use desktop and mobile screenshots for Dashboard, Lobby, Arena, PracticeArena, Learning Path, Notifications, AdminAnalytics, and AdminProblems.

2. State-specific UI polish.
   Improve loading, empty, error, pending, reconnecting, disabled, submitting, and recovery states.

3. Real-time confidence cues.
   Show connection quality, reconnect status, pending challenge expiry, submission progress, and recovery actions without clutter.

4. Reduce live-flow uncertainty.
   Arena should always answer:
   - What phase am I in?
   - What action matters now?
   - Did my submission count?
   - What happens if I refresh or disconnect?

5. Improve mobile ergonomics.
   Verify tap targets, editor height, scroll behavior, sticky controls, modal sheets, and result overlays on real phone sizes.

6. Use measured UX thresholds.
   If an action takes more than 300-500 ms, show progress. If it takes more than 2 seconds, show a specific state and recovery path.
```

### PracticeArena Unfinished Or Weakly Implemented Ideas

```txt
1. Browser-level visual QA is still pending.
   The current tests prove helper behavior and build safety, not actual editor/responsive UX.

2. PracticeArena still depends on broad CSS with layered refinement history.
   It is cleaner after consolidation, but not yet a true design-system split.

3. Completion/report flows are extracted, but richer UX validation is still needed.
   We should test report submission, completion choices, skip flow, mini-celebration, and reward display in-browser.

4. Practice recovery could become more explicit.
   The system has resume/recovery behavior, but the user-facing recovery story can be made clearer.

5. Run vs Submit could be explained through state, not text.
   The UI should make it obvious that Run is local visible-test feedback and Submit records progress.
```

### Instrumentation Gap Implementation

Previous source of truth:
`backend/services/adminAnalyticsService.js` reported these gaps:

```txt
- match creation latency is not persisted yet
- socket delivery latency is not persisted yet
- disconnect reason counts need explicit event logging
- practice submit API timings are logged but not yet stored for dashboard aggregation
```

Implemented state:

```txt
1. Added telemetry persistence.
   Migration: `backend/config/db_versions/working_version/production_v25_system_event_metrics.sql`
   Table: `system_event_metrics`
   Stores event type, context, entity, user/session/round/submission/socket ids, duration, status, reason, metadata, and created_at.

2. Added fail-soft telemetry service.
   File: `backend/services/telemetryService.js`
   Exposes:
   - recordMetric()
   - recordTiming()
   - recordSocketEvent()
   - getMetricCounts()
   Telemetry insert failures are logged as warnings and do not break gameplay/API requests.

3. Persisted match creation latency.
   HTTP path:
   - `backend/controllers/matchController.js:createMatch`
   - records success/failure duration, mode, conceptId, opponentId, sessionId, and roundId.
   Socket path:
   - `backend/socket/socketHandler.js` accepted challenge flow, lobby solo flow, and generic `match:create`.
   - records success/failure duration with source metadata.

4. Persisted socket delivery observability.
   Server:
   - `emitToLobbyUser()` and `emitToUser()` add `eventId` and `serverSentAt`.
   - queued/no-socket emits are recorded as `socket_emit`.
   Client:
   - `frontend/src/context/SocketContext.jsx` sends `telemetry:socket_ack` for instrumented payloads.
   Server ack handler:
   - records `socket_delivery_ack` with server-to-client latency.

5. Persisted disconnect reason counts.
   Updated `backend/socket/socketHandler.js` disconnect handler to accept the Socket.io reason argument.
   Record:
   - reason
   - userId
   - sessionId
   - inLobby
   - active match status
   - whether grace timer started
   - whether disconnect ended in forfeit

6. Persisted practice submit timings.
   Source: `backend/controllers/practiceController.js:submitSolution`
   Store apiMs, problemLoadMs, executionMs, progressWriteMs, postJudgeMs, status, correctness, conceptId, and problemId.

7. Updated AdminAnalytics gap behavior.
   File: `backend/services/adminAnalyticsService.js`
   The instrumentation gap list is now derived from `system_event_metrics` counts.
   Once a metric type exists, the corresponding old gap disappears from the admin decision analytics payload.

8. Added tests.
   - telemetry service normalizes and inserts metric rows
   - telemetry service ignores insert failures
   - telemetry service loads metric counts
   - admin analytics keeps only gaps that still have no metric coverage
```

Remaining instrumentation/dashboard work:

```txt
1. Add deeper trend charts for the new telemetry:
   - match creation over time
   - socket ack latency over time
   - disconnect reasons over time
   - practice submit p95 by concept/problem over time

   Current status:
   AdminAnalytics now shows snapshot cards/lists for match creation p95, socket delivery p95,
   disconnect reason counts, and slow practice submissions by problem/concept.

2. Add retention/rollup strategy if telemetry volume grows.
   Example: keep raw rows for 30-90 days, then aggregate daily p50/p95/p99.

3. Add more critical socket events to the same ack path.
   The first pass covers helper-emitted user/lobby events. Round-ended and submission-result events should be audited next.
```

Implementation rule:

```txt
Instrumentation is now in place for the named gaps.
Once real timings are persisted, optimize the slowest measured path first.
```

---

# What Not To Do

Avoid:

```txt
- rewriting every page at once,
- redesigning while moving logic,
- splitting files only to reduce line counts,
- adding memoization everywhere without profiling,
- splitting APIs before latency or payload size justifies it,
- moving Monaco imports into shared layout/context code,
- preloading heavy routes too early,
- adding CSS patches at the bottom forever,
- duplicating recommendation/readiness logic across Dashboard, Practice, Lobby, and Profile,
- weakening socket/timer cleanup during refactors.
```

---

# Current Best Next Step

Move to follow-up work only when there is a specific product or maintenance reason.

Reason:

- Arena has completed its first boundary refactor and targeted render pass.
- PracticeArena has completed its first boundary refactor and is now small enough to act mostly as an orchestrator.
- Lobby has completed its first live-state and visual boundary refactor and is now small enough to act mostly as an orchestrator.
- Practice Learning Path has completed its first structural pass and is now small enough to act mostly as an orchestrator.
- Dashboard has completed its first structural pass and is now small enough to act mostly as an orchestrator.
- AdminProblems has completed its first data/filter/table boundary pass and is now small enough to act mostly as an orchestrator.
- AdminAnalytics has completed its first data/helper/chrome pass; its large tab bodies remain a follow-up only if analytics work stays active.
- Tooling cleanup has completed the conservative script/build-summary pass.

The completed PracticeArena pass was behavior-preserving:

```txt
1. Done: record current PracticeArena build/chunk baseline.
2. Done: extract pure progress, feedback, language, and navigation helpers.
3. Done: extract problem-set loading and resume behavior.
4. Done: extract run and submit behavior.
5. Done: extract feedback/progress/report/completion visual sections.
6. Done: extract problem panel, editor panel, action bar, and progress navigation components.
7. Done: extract report state/actions hook.
8. Verified tests and production build.
```

Completed Lobby pass:

```txt
1. Done: record current Lobby build/chunk baseline.
2. Done: extract pure lobby filtering/presence/challenge helper logic.
3. Done: extract lobby socket hook.
4. Done: extract challenge response helpers and match countdown timer/navigation behavior.
5. Done: extract PlayerList, PlayerCard, challenge setup, incoming challenge, pending challenge, and countdown UI sections.
6. Done: extract concept loading and challenge setup state/action hook.
7. Verified tests and production build.
```

Completed Practice Learning Path pass:

```txt
1. Done: record current PracticeLearningPath build/chunk baseline.
2. Done: extract useLearningPath for API loading, refresh, and error state.
3. Done: extract learningPathUtils for topic/level/progress/readiness helpers.
4. Done: extract briefing, hero, tabs, arena-ready, level, and topic row visual sections.
5. Done: add focused helper tests.
6. Done: verify tests and production build.
```

Completed Dashboard pass:

```txt
1. Done: record current Dashboard build/chunk baseline.
2. Done: extract useDashboardData for summary loading, fallback loading, refresh, hydration, and error state.
3. Done: extract dashboardUtils for rank/progression/stats/recovery/result/readiness/view-model helpers.
4. Done: extract hero, stats strip, empty state, next-move card, secondary panels, loading state, and error alert.
5. Done: add focused helper tests.
6. Done: verify dashboard summary, active match/rejoin, recovery card, empty state, error state, and next action routing through existing tests.
7. Done: verify frontend tests and production build.
```

Completed Admin pass:

```txt
1. Done: record AdminAnalytics and AdminProblems build/chunk baseline.
2. Done: extract AdminProblems data/filter/pagination hook.
3. Done: extract AdminProblems import/content-health/review-filter/row helpers.
4. Done: extract AdminProblems header, import notices, filters, bulk bar, and table.
5. Done: keep AdminProblems archive modals page-level.
6. Done: extract AdminAnalytics data hook and analytics helper logic.
7. Done: extract AdminAnalytics header and tab rail.
8. Done: add focused helper tests.
9. Done: verify frontend tests and production build.
```

Completed Tooling Cleanup pass:

```txt
1. Done: review current frontend test/build tooling and coverage configuration.
2. Done: keep react-scripts/Jest for now; defer Vitest to a dedicated dependency migration.
3. Done: add test:ci for the current non-watch coverage test path.
4. Done: add verify to run tests, production build, and build summary.
5. Done: add build:summary to report emitted Vite JS/CSS assets and gzip sizes.
6. Done: preserve Vite production build, Monaco static asset copy, and route chunk visibility.
```

Completed CSS Maintenance checkpoint:

```txt
1. Done: prune stale Arena and PracticeArena action-copy CSS.
2. Done: let Arena editor action buttons use the shared `.btn` / `.btn-primary` foundation.
3. Done: remove duplicated Arena pulse keyframe behavior.
4. Done: verify tests, Vite production build, and build summary.
```

Completed Frontend Route/API QA checkpoint:

```txt
1. Done: Vite route fallback returned 200 for public, learner, and admin route URLs.
2. Done: backend /health/live and /health/ready returned 200.
3. Done: authenticated learner APIs returned 200 for dashboard, learning path, practice, lobby, and notifications.
4. Done: admin APIs correctly returned 403 for the learner QA account.
5. Blocked: visual/browser QA until the browser connector or Playwright smoke dependency is available.
```

Completed Deeper CSS Consolidation checkpoint:

```txt
1. Done: remove redundant earlier declarations from exact duplicate selector/media contexts.
2. Done: consolidate Arena, PracticeArena, PracticeLearningPath, and Lobby CSS without changing JSX contracts.
3. Done: reduce all four largest page CSS assets in raw and gzip output.
4. Done: verify tests, Vite production build, build summary, and diff whitespace.
```

Completed Instrumentation checkpoint:

```txt
1. Done: add `system_event_metrics` migration for durable operational telemetry.
2. Done: add fail-soft `telemetryService` for timing, socket, and metric-count recording.
3. Done: persist match creation latency for HTTP, challenge-accept, lobby solo, and socket match-create paths.
4. Done: persist PracticeArena submit API timings with problem/concept/language/status metadata.
5. Done: add server socket event ids/timestamps and client socket delivery acknowledgements.
6. Done: persist disconnect reasons, grace-timer starts, and disconnect-forfeit starts.
7. Done: make AdminAnalytics instrumentation gaps depend on actual telemetry coverage.
8. Done: add AdminAnalytics telemetry cards/lists for match creation p95, socket delivery p95,
   disconnect reason counts, and slow practice submits by problem/concept.
9. Done: add `system_event_metrics` to the base `livecode v6.sql` schema and apply it to the local Docker MySQL database.
10. Done: verify targeted backend telemetry/admin/socket tests, backend syntax, and frontend production build.
```

Remaining major milestones: none in this roadmap campaign.

Browser-level product QA remains intentionally deferred.

Recommended next non-browser focus:

```txt
1. Add deeper AdminAnalytics trend charts for the new telemetry metrics.
2. Add telemetry retention or daily rollups if raw metrics volume grows.
3. Audit remaining critical socket events, especially round-ended and submission-result paths, and move them through the ack-capable emit helpers.
4. Continue PracticeArena product polish: clearer recovery state, Run-vs-Submit affordance, completion/report validation, and reward feedback polish.
```

This sequence improves the riskiest code first while preserving the product direction that already works.
> **Historical planning record.** Use [Performance Testing](../PERFORMANCE_TESTING.md) and [Execution Pipeline](../architecture/EXECUTION_PIPELINE.md) for current guidance.
