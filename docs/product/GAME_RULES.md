# LiveCode Arena Game Rules

**Last updated:** June 2026  
**Primary game language:** C++  
**Source of truth:** backend services, database settings, and active content in MySQL

This document defines the game rules that govern LiveCode Arena. It covers the player journey, practice mode, arena matches, submissions, scoring, rewards, progression, content rules, and admin-controlled settings.

## Core Game Model

LiveCode Arena has three connected loops:

1. **Practice** teaches C++ concepts through ordered problems.
2. **Arena** tests those concepts in timed live rounds.
3. **Progression** records skill, XP, achievements, readiness, and match history.

Practice is the preparation loop. Arena is the pressure-test loop. Rewards and analytics connect both loops so players know what to do next.

## Player Eligibility

- A player must be authenticated to use dashboard, practice, lobby, arena, submissions, notifications, profile, and analytics routes.
- A player account can be disabled by an admin. Disabled accounts cannot continue normal play.
- Access tokens include an auth version. If an admin changes a user's role or account status, stale sessions must refresh before continuing.
- Seed data creates no default users. Normal registration remains non-admin; the initial owner must be provisioned explicitly with the protected bootstrap credential.

## Supported Language

- Production gameplay currently supports C++ only.
- Submissions with unsupported languages are rejected with an unsupported-language result.
- Execution providers may technically support more runtimes, but they are not game-supported until the UI, content, tests, and admin workflows are ready for them.

## Practice Mode Rules

Practice is the structured learning path.

- Practice content is grouped by curriculum levels and concepts.
- Only published concepts with active practice problems appear in the player learning path.
- Practice selection mode is `ordered_progression`.
- Practice problems load by concept order and problem order.
- Practice problems may be `guided`, normal `practice`, or assessment-style tasks.
- Practice problems are separate from competitive arena problems, even when they teach the same concept.

### Practice Unlock Rules

- Level 1 is unlocked by default.
- The first concept in an unlocked level is available.
- Later concepts in a level unlock when the previous concept is completed.
- A later level unlocks when the previous level reaches at least 50 percent progress.
- A concept is completed when the player solves all practice problems counted for that concept.

### Practice Submission Rules

- Practice submissions execute immediately through the configured execution provider.
- A practice problem can be attempted more than once.
- Correct practice submissions mark the problem as `solved`.
- Incorrect practice submissions mark or keep the problem as `attempted`, unless it was already solved.
- A solved practice problem stays solved even if a later attempt fails.
- Practice attempts record attempt count, last submitted code, accepted code when solved, language, time spent, and last attempt time.
- Practice feedback is educational and can include visible test feedback, explanations, hints, guidance, execution timing, and mastery updates.

### Practice Skip Rules

- A player may skip a practice problem.
- Skipping marks the problem as `skipped` unless the problem was already solved.
- Skip reasons may be `before_attempt` or `after_attempt`.
- Skipped problems enter recovery guidance and can reduce mastery/readiness signals until recovered.
- Skipping does not award solve XP.

### Hint Rules

- Hints are not shown when a problem has no hint.
- Assessment problems do not reveal hints.
- Problems with `hint_level = none` do not reveal hints.
- Problems with `hint_level = medium` can reveal hints after at least one attempt.
- Problems with `hint_level = light` can reveal hints after at least two attempts.
- Other hint levels may reveal hints immediately when a hint exists.

## Concept Mastery and Readiness

Concept mastery is a player guidance signal, not a hard arena gate.

- Readiness is based mainly on solved practice percentage.
- Each concept can define a readiness threshold percentage.
- If no threshold is provided, the default target is 80 percent.
- Required solves are calculated as `ceil(thresholdPercent / 100 * totalPracticeProblems)`.
- Skips, failed attempts, and repeated-attempt problems reduce the mastery score.
- Arena wins can improve the concept mastery signal.
- Arena losses can reduce the concept mastery signal.

Mastery statuses:

| Status | Meaning |
|--------|---------|
| `not_started` | No meaningful activity yet. |
| `practicing` | Player has attempts, solves, or skips but has not stabilized the concept. |
| `strong` | Player reached the readiness target with a healthy enough score. |
| `mastered` | Player solved all practice problems with no active recovery signals and low failure pressure. |

Recovery signals include skipped problems, repeated failed attempts, high-attempt problems, and arena evidence showing the concept still needs pressure practice.

## Lobby Rules

- Lobby presence is realtime through Socket.io.
- Socket.io connections must authenticate with the current JWT.
- The server derives player identity from the verified token. Clients must not be trusted as identity sources.
- Players can join the lobby, see available players, challenge another player, accept or reject challenges, or start a solo match.
- A player already in an active match cannot be placed into another active match.
- Competitive matches require two different players.
- Solo matches use the same user as both participants and are treated differently for stats and rewards.

## Arena Match Creation Rules

- A match requires valid participants.
- Competitive mode requires two distinct users.
- Solo mode requires one valid user.
- A match may use a selected concept or fall back to a random available concept.
- The selected concept must have enough competition-ready problems.
- A match currently requires at least five ready competitive problems for the chosen concept.
- If enough ready problems are not available, match creation fails and the player should choose another concept or ask an admin to improve content.
- Player rows are locked during match creation so concurrent requests cannot put the same player into multiple active matches.

## Arena Problem Selection Rules

- Arena selection mode is `difficulty_bucket_random`.
- The default difficulty sequence is `Easy,Easy,Medium,Medium,Hard`.
- The sequence can contain Easy, Medium, and Hard values.
- The sequence may contain up to 10 rounds, but the standard match uses 5 rounds.
- Both players in the same round receive the same server-selected problem.
- `arena_same_problem_for_players` must remain `true` for fairness.
- Arena tries to avoid competitive problems recently seen by either player when `arena_avoid_recent_repeats` is `true`.
- If recent-repeat protection leaves too few candidates, selection can fall back to eligible problems without the recent-repeat exclusion.
- If no exact difficulty candidate is available for a slot, the system tries fallback difficulties:
  - Easy slot: Medium, then Hard
  - Medium slot: Easy, then Hard
  - Hard slot: Medium, then Easy

## Arena Match Structure

- Each match contains multiple rounds.
- The default maximum is 5 rounds.
- Each player starts with a configurable number of lives.
- The default is 3 lives per player.
- Match state includes server time, lives, total rounds, round timing, current problem, and scoring metadata.
- A match ends when a player reaches 0 lives or no playable rounds remain.
- When no rounds remain, the player with more lives wins.
- If both players have the same lives when the match ends without a round winner, the match is a draw.
- In solo mode, running out of lives or failing to win before available rounds end can produce no winner.

## Round Phases

Each arena round has three authoritative phases:

| Phase | Rule |
|-------|------|
| `reading` | Player can view the problem but cannot run or submit code. |
| `coding` | Player can run preview execution and make an official submission. |
| `ended` | Round is closed. New official submissions are blocked. |

Round state is determined by server timestamps:

- Before `reading_end_time`: reading phase.
- Before `end_time`: coding phase.
- After `end_time`: ended phase.

### Round Timing Formula

Arena timing is dynamic:

```text
Total Time = Level Base Time * Difficulty Multiplier
Reading Time = Total Time * Reading Percentage
Coding Time = Total Time - Reading Time
```

Default difficulty multipliers:

| Difficulty | Multiplier |
|------------|------------|
| Easy | 1.0 |
| Medium | 1.6 |
| Hard | 2.4 |

Default level timing:

| Level | Base Time | Reading Percent |
|-------|-----------|-----------------|
| 1 | 45s | 18% |
| 2 | 50s | 18% |
| 3 | 55s | 18% |
| 4 | 60s | 17% |
| 5 | 65s | 16% |
| 6 | 70s | 15% |
| 7 | 75s | 15% |
| 8 | 80s | 15% |
| 9 | 90s | 15% |
| 10 | 90s | 15% |

Admins with settings permission can adjust level base times, reading percentages, lives, rounds, and selection settings within validation limits.

## Arena Run and Submit Rules

- Run console is preview execution.
- Preview execution does not create an official submission.
- Preview execution does not update player progress.
- Preview execution is available only after coding starts.
- Submit is official.
- Each player gets exactly one official submission attempt per round.
- The one-submit rule applies even if the official submission is wrong, errors, times out, or fails visible/secret tests.
- A retry with the same idempotency key recovers the same official attempt. It must not create a second official submission.
- A different second official submit in the same round is blocked.
- Competitive submissions are queued and judged by a worker.
- Arena receives progress states such as queued, compiling, running, judging, complete, and failed.
- The status endpoint can recover queued or completed submission results if a socket event is missed.

Official submissions are blocked when:

- The round is in reading phase.
- The round already ended.
- The round already has a winner.
- The user already submitted this round.
- The language is unsupported.
- The round or problem cannot be found.

## Arena Judging Rules

- A correct official submission wins the round if the round is still open.
- A correct submission that completes after someone else already won is correct but does not win the round.
- Wrong answers, syntax errors, runtime errors, time-limit errors, output-limit errors, and blocked execution do not win the round.
- Visible test details may be exposed for feedback and credibility.
- Secret test details remain hidden to protect assessment quality.
- Competitive feedback is intentionally narrower than practice feedback.

Game-facing competitive statuses include:

| Status | Meaning |
|--------|---------|
| `correct` | The solution passed the required tests. |
| `wrong` | The program ran but output did not match expected output. |
| `error` | Compile, runtime, timeout, output-limit, or execution error. |
| `blocked` | Game state or execution policy blocked the submission. |
| `unsupported_language` | The requested language is not supported for gameplay. |

## Round Resolution Rules

- If a player submits correctly, that player wins the round.
- When a player wins a round, the opponent loses one life.
- If both competitive players submit and neither has a correct result, the round ends immediately and both lose one life.
- In solo mode, if the solo participant submits and fails, the round ends and the player loses one life.
- If the round timer expires before a winner is decided, the round ends with no winner.
- On a no-winner timeout, both competitive players lose one life.
- On a solo timeout, the solo player loses one life.
- If a submission was accepted before the deadline but is still pending at timeout, the server can wait for a short grace window before finalizing the timeout.
- Once a round ends, its timers are cancelled.
- If the match is not over, the next waiting round starts automatically.

## Match End Rules

A match ends when:

- At least one player has 0 lives after a round.
- No remaining active/waiting rounds are available.
- A player forfeits.
- An admin or operational path force-ends a session.

Winner rules:

- If a correct submission causes the final life loss, that submitter is the match winner.
- If a no-winner round causes the match to end, the player with more remaining lives wins.
- If both competitive players have equal lives at match end, the match is a draw.
- If a player forfeits, the opponent wins.
- In solo mode, a no-winner ending can record no winner.

## Forfeit and Disconnect Rules

- A participant may forfeit an active match.
- Forfeit immediately completes the match.
- The forfeiting player is the loser.
- The opponent is the winner.
- Forfeit events are emitted to the match room.
- Disconnect and reconnect are communicated through Socket.io events so the opponent can see connection state.
- A disconnect alone is not the same as a forfeit unless the active server flow explicitly finalizes it that way.

## ELO Rules

ELO is the competitive skill rating.

- Default ELO is 1200.
- ELO changes only from non-solo competitive match finalization.
- Practice does not affect ELO.
- Solo matches do not affect ELO.
- ELO uses a K-factor of 32.
- Expected score follows the standard ELO formula.
- Winner actual score is 1.0.
- Loser actual score is 0.0.
- Draw actual score is 0.5 for both players.
- ELO changes are stored on the session and applied to user stats.
- Competitive finalization locks the session and both player-stat rows and commits the match result, ELO, record, XP, and achievements as one transaction.
- `sessions.result_finalized_at` prevents duplicate or partial finalization retries.
- Draws increase matches played but do not count as losses. Solo sessions do not alter the competitive record or ELO.

## XP, Points, and Achievements

XP is progression. Points are performance evidence. Achievements are one-time milestone rewards.

### XP Rules

| Event | XP |
|-------|----|
| Practice solve | Problem `xp_reward`, fallback 10 XP |
| First concept completion | 100 XP |
| Competitive match completion | 15 XP |
| Competitive match win | 50 XP |
| First practice solve achievement | 25 XP |
| First concept mastered achievement | 50 XP |
| First arena match achievement | 25 XP |
| First arena win achievement | 75 XP |

Login rewards are part of the auth/progression flow:

- Daily login can award 5 XP.
- 7-day login streak milestone can award 25 XP.
- 30-day login streak milestone can award 100 XP.

### Points Rules

- Practice solve rewards can include the problem's `points` value.
- Arena round score is calculated for a correct round submission:

```text
Round Score = Base Problem Points + Speed Bonus
Speed Bonus = up to 20% of Base Problem Points based on time remaining
```

- Points explain performance but do not replace ELO.
- A winning arena round score is recorded in the reward ledger as an idempotent `arena_round_score` points event.

### Duplicate Protection

Reward events are idempotent.

- Each reward has a stable event key, such as `practice_solve:42` or `match_win:18`.
- The database prevents duplicate reward events for the same user and event key.
- Retried submissions, repeated match-finalization calls, and repeated achievement checks must not duplicate XP.

## Player Levels

Player level is calculated from total XP.

Current early thresholds:

| Level | Total XP |
|-------|----------|
| 1 | 0 |
| 2 | 100 |
| 3 | 250 |
| 4 | 500 |
| 5 | 850 |
| 6 | 1300 |
| 7 | 1850 |
| 8 | 2500 |
| 9 | 3250 |
| 10 | 4100 |

Level titles use developer-growth language, such as Novice, Syntax Scout, Logic Builder, Problem Solver, Debug Tactician, Algorithm Apprentice, Code Strategist, Arena Contender, Systems Thinker, and LiveCode Master.

## Notifications

Persistent in-app notifications can be created for:

- Match results.
- Achievement unlocked.
- Concept completed.
- Admin system announcements.
- Account updates.

Notifications are in-app only. Browser push and email delivery are intentionally not part of the current rule set.

Challenge received and match ready are transient socket/toast events. They do not create notification records or unread items.

## Content Rules

Only active, unarchived problems are eligible for normal player flows.

Practice-ready content should include:

- Clear title and prompt.
- Correct concept and level.
- Correct type: practice or competitive.
- Difficulty that matches the task.
- Visible tests for learner trust.
- Secret tests for assessment quality.
- Tags for curriculum balance.
- Hint, explanation, learning goal, and pattern metadata where applicable.

Competitive-ready content must be assessment-grade:

- It must be active and unarchived.
- It must have enough tests to judge reliably.
- It should include visible tests for credibility and secret tests for hidden coverage.
- It should not expose hints in arena play.
- It should transfer the concept without reusing practice answers directly.

Problem archive rules:

- Archiving is a soft delete.
- Archived problems are hidden from active practice and arena selection.
- Historical sessions, submissions, progress, tags, test cases, and audit history remain intact.
- Restoring a problem returns it to active flows if it otherwise satisfies selection/readiness rules.

## Admin Game-Control Rules

Admins manage the system but should not bypass game integrity.

- Admin routes require authentication and admin privileges.
- Scoped admin roles control who can manage users, content, settings, imports, audit logs, and sensitive actions.
- Sensitive admin actions are audited.
- Role/status changes increment auth version and force stale sessions to refresh.
- Settings changes invalidate cached reference data immediately.
- Problem, concept, level, test case, import, archive, restore, and settings changes clear affected reference caches.
- Admin settings validation prevents unsupported selection modes and fairness-breaking arena settings.

Settings constraints:

- `practice_selection_mode` must remain `ordered_progression`.
- `arena_selection_mode` must remain `difficulty_bucket_random`.
- `arena_same_problem_for_players` must remain `true`.
- `arena_avoid_recent_repeats` must be `true` or `false`.
- `arena_difficulty_sequence` must contain only Easy, Medium, and Hard values.
- The difficulty sequence cannot be empty and cannot exceed 10 entries.
- Level base times must be between 10 and 600 seconds.
- Level reading percentages must be between 5 and 30 percent.
- Numeric core settings such as lives and rounds must be positive and within validation limits.

## Recovery and Reliability Rules

- Active matches can be recovered after browser refresh through the active-match endpoint.
- Round timers are recovered after server restart when active rounds still exist.
- Socket.io events are used for live updates, but HTTP status endpoints remain the recovery path.
- Competitive submissions use queue progress events and can be recovered by submission ID.
- Same idempotency key means the same official submit attempt, not a new attempt.
- Health/readiness checks report database, Redis, execution providers, queue, and worker status.

## Rate Limit Rules

Default traffic limits:

| Area | Limit | Window |
|------|-------|--------|
| General API | 1000 requests | 15 minutes |
| Auth | 10 requests | 1 minute |
| Submissions | 30 requests | 1 minute |
| Execution preview | 120 requests | 1 minute |

Health endpoints are outside the general user quota. Auth, official submissions, and execution preview have separate stricter lanes.

## Rule Ownership

When behavior and documentation disagree, these sources win in order:

1. Backend service logic and database transactions.
2. Current `game_settings` values.
3. Active database content and readiness state.
4. API responses and Socket.io events.
5. This document and other product docs.

Any gameplay change should update this file, the API docs when routes/payloads change, and the admin/user docs when player-facing behavior changes.
