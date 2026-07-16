# Practice Mode Edge Cases

**Last updated:** May 2026  
**Status:** Current implementation notes and improvement backlog

Practice mode is the learning path that feeds arena readiness. It is implemented through `practiceController`, `user_practice_progress`, `user_concept_progress`, curriculum levels, concepts, problems, and test cases.

## Current Behavior

- Only published concepts with at least one practice problem are shown in the learning path.
- Level 1 is unlocked by default.
- A topic unlocks after the previous topic in the same level is completed.
- Later levels unlock when the previous level reaches at least 50% progress.
- Concept completion requires solving all practice problems in the concept.
- Practice submissions run immediately through `executionEngineService` and Piston.
- Practice feedback may expose visible test details, hints, and explanations.
- Secret test details should remain protected.

## Known Edge Cases

| Area | Current Behavior | Risk | Recommended Fix |
|------|------------------|------|-----------------|
| Empty concepts | Published concepts with no practice problems are filtered from the learning path | Manual URL access can still produce a weak empty-state experience | Add admin publish validation and frontend empty states |
| Unlock threshold | Level unlock threshold is hardcoded at 50% | Operators cannot tune progression without code changes | Move threshold to settings or level config |
| Skip analytics | `skipped` shares the same progress row and preserves previous attempt count | Analytics cannot easily separate immediate skip from skip after struggle | Add `skip_count` or more granular skip metadata |
| Time tracking | `time_spent_seconds` appears in some reads, but full frontend-to-backend tracking is not complete | Weak insight into problem difficulty and learner struggle | Add per-problem time tracking on submit/skip |
| Completion UX | Completion behavior is frontend-driven | May interrupt users before they review their final answer | Prefer a dismissible panel or inline completion banner |

## Admin Guardrails

Before publishing a concept or problem set, admins should verify:

- the concept has at least one practice problem
- the concept has enough competitive problems if it is used for arena readiness
- each production problem has visible tests
- each assessment-grade problem has secret tests
- expected output matches normalized stdout
- hints and explanations are present for learning-oriented practice problems
- difficulty, tags, points, XP, and estimated time are set consistently

## Suggested Improvements

### 1. Publish Validation

Add backend validation before a concept can be published:

- at least one practice problem
- no draft/incomplete required metadata
- visible tests exist for each practice problem
- competitive readiness checks where applicable

This prevents bad content from reaching learners.

### 2. Configurable Unlock Threshold

Move the 50% level unlock rule into configuration:

- short term: environment variable
- long term: admin settings or per-level field

The lock reason text should reflect the configured threshold.

### 3. Better Skip Analytics

Track whether a user skipped immediately or after attempts. A backward-compatible schema option is:

```sql
ALTER TABLE user_practice_progress ADD COLUMN skip_count INT DEFAULT 0;
```

Then update skip behavior to increment `skip_count` without losing attempt history.

### 4. Practice Time Tracking

Track elapsed seconds from problem load to submit/skip:

- frontend records problem start time
- submit/skip payload includes elapsed seconds
- backend clamps unreasonable values
- analytics aggregate average time by problem, concept, and user

This supports difficulty calibration and learner support.

### 5. Completion Experience

Prefer a completion UI that preserves context:

- dismissible overlay at minimum
- side panel or inline banner preferred
- Escape key and focus management for accessibility
- clear next actions: continue learning, review profile, or compete

## Regression Checklist

After changes to practice mode, verify:

- a new user can load the learning path
- locked concepts show a clear reason
- solved problems update problem and concept progress
- skipped problems update progress without false completion
- a concept completes only when all practice problems are solved
- practice submit returns useful feedback for correct, wrong, syntax error, runtime error, and timeout cases
- admin content changes are reflected in the learning path
- dashboard/profile practice summaries still load
