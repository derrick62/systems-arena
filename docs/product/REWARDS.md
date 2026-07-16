# Reward System

LiveCode Arena separates player rewards into distinct concepts so progression stays understandable and fair.

## Reward Types

- **ELO** is competitive skill rating. It changes only from competitive match outcomes.
- **XP** is player progression. It is earned from learning and participation milestones.
- **Points** are round or match performance scoring. They explain how well a player performed in a moment.
- **Achievements** are future milestone badges. They should be built on top of the reward event ledger.

## Current XP Rules

- First-time practice solve: awards the problem's `xp_reward`.
- First-time concept completion: awards `100 XP`.
- Competitive match completion: awards `15 XP`.
- Competitive match win: awards `50 XP`.
- Daily login: existing login flow awards `5 XP`.
- Login streak milestones: existing login flow awards `25 XP` at 7 days and `100 XP` at 30 days.

## Player Levels

Player level is calculated from `user_progress_summary.total_xp`; it is not stored as a separate database column.

This keeps XP as the single source of truth and avoids future data drift. If reward rules change later, level displays can be recalculated consistently from the player's total XP.

Current early thresholds:

- Level 1: `0 XP`
- Level 2: `100 XP`
- Level 3: `250 XP`
- Level 4: `500 XP`
- Level 5: `850 XP`
- Level 6: `1300 XP`
- Level 7: `1850 XP`
- Level 8: `2500 XP`
- Level 9: `3250 XP`
- Level 10: `4100 XP`

Level titles are framed around developer growth rather than generic game rank:

- Level 1: Novice
- Level 2: Syntax Scout
- Level 3: Logic Builder
- Level 4: Problem Solver
- Level 5: Debug Tactician
- Level 7: Algorithm Apprentice
- Level 9: Code Strategist
- Level 11: Arena Contender
- Level 13: Systems Thinker
- Level 15+: LiveCode Master

Higher levels continue from the backend progression service using an increasing XP gap. The API returns a `progression` object with:

- `level`
- `title`
- `totalXp`
- `currentLevelXp`
- `nextLevelXp`
- `xpIntoLevel`
- `xpForNextLevel`
- `xpRemaining`
- `progressPercent`

The frontend reads this object on Dashboard and Profile. It also has a matching fallback normalizer so older or partial API responses still render safely during deployment.

## Achievements

Achievements are stored in `user_reward_events` with `event_type = 'achievement_unlock'`.

Current achievements:

- `first_practice_solve`: First Clean Solve, `25 XP`
- `first_concept_mastered`: Concept Mastered, `50 XP`
- `first_arena_match`: First Arena Match, `25 XP`
- `first_arena_win`: Pressure Solver, `75 XP`

Achievement unlocks use event keys such as `achievement:first_practice_solve`, so each badge can only award once per user. The badge metadata stores the achievement title, description, and tier for frontend display.

The `/api/auth/progress` response includes an `achievements` array. Profile renders those achievements as compact badges in the player history area.

## Reward Feedback

Practice submissions return `rewards` in the `/api/practice/submit` response. The practice success modal summarizes the current user's earned XP, points, and newly unlocked achievements before the learner moves to the next problem.

Competitive match finalization returns `rewards` through round-end and forfeit events. Arena passes those rewards to the Match Result page, which filters by the current user and shows the earned XP and achievements for that match ending.

Reward events include `userId` in API/socket payloads so frontend surfaces can safely receive multi-player reward arrays and display only the active player's rewards.

## Admin Visibility

Admin user detail responses include a `rewardLedger` object for support and production review. It contains:

- `totals`: XP awarded, points awarded, reward event count, and achievement count.
- `breakdown`: event counts and award totals grouped by `event_type`.
- `recentEvents`: the 25 most recent reward events with source, metadata, and timestamp.

The Admin User Detail page renders this ledger so operators can inspect why a player has a given XP total, which achievements unlocked, and whether reward events were recorded as expected. This is a read-only support surface; reward edits still require database-level intervention and should be avoided outside controlled maintenance.

The Admin Analytics page also includes a Rewards tab for platform-level reward visibility. It shows total XP and points awarded, reward event counts, rewarded users, achievement unlocks, reward type breakdowns, top XP earners, achievement unlock counts, and recent reward events.

## Duplicate Protection

XP awards are recorded in `user_reward_events`.

Each user receives a stable event key for each reward source, for example:

- `practice_solve:42`
- `concept_completion:4`
- `match_completion:18`
- `match_win:18`
- `achievement:first_arena_win`

The database enforces uniqueness on `(user_id, event_key)`, so retries, repeated submissions, and repeated match-finalization calls do not duplicate XP.

The reward event and XP summary update are committed in the same database transaction. Daily login and streak XP also use reward events. Migration `production_v28_grading_migration_reliability.sql` records any earlier direct XP as a one-time legacy baseline event, allowing the ledger and Growth Record total to be compared exactly.

Winning arena round points use `arena_round_score:<roundId>` event keys. The score breakdown remains in submission result data while the awarded points are queryable from the reward ledger.

## Design Notes

Practice rewards do not affect ELO. Competitive ELO remains a skill signal, while XP reflects broader engagement and growth.

Dashboard now shows level as a quick progression signal beside readiness, daily training, next milestone, and rank. Profile shows a more deliberate developer identity card with XP progress, a growth record, and achievement badges for earned milestones.
