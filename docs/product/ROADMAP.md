# Product Roadmap: Now, Next, Later

This document turns the broader product identity roadmap into an execution order.

The goal is to keep LiveCode Arena moving toward a product that feels purposeful, shippable, and alive without losing the core mission: helping learners understand programming fundamentals, practice deliberately, and solve problems under pressure.

## Classification Logic

Roadmap items are grouped by product value, implementation risk, and dependency order.

This roadmap should be treated as a decision filter, not permission to build every idea immediately. The product should grow through small, useful, verified improvements that strengthen the core learning loop.

Practical rule:

```text
If it does not help the user know what to do next, learn better, practice better, compete better, or help us ship safely, it waits.
```

Every proposed feature should answer these questions before implementation:

- What user problem does this solve?
- What existing data or system can we use?
- What is the smallest useful version?
- How will we verify it works?
- Does it preserve the core learning purpose?

This keeps the roadmap focused on product value instead of feature volume.

### Now

Work that strengthens the current product using systems already in place. These items should improve the user experience and production readiness without requiring a deep redesign.

### Next

Work that builds the deeper learning engine. These items are important, but they depend on stronger data modeling, curriculum logic, or more careful UX.

### Later

Work that can create long-term differentiation, retention, and community energy, but should wait until the core learning loop is stable and meaningful.

## Practical Product Guardrails

These guardrails should shape all roadmap execution.

### Build Small, Useful Versions First

Each roadmap item should start with the smallest version that improves the current product. A useful feature that ships cleanly is better than a large system that delays learning and creates maintenance risk.

For example:

- Start with a simple "next recommended action" before building a full recommendation engine.
- Start with readable concept status labels before building complex mastery scoring.
- Start with a compact match summary before building a full replay or analysis system.

Reasoning:

- The system is still becoming production-ready.
- Smaller changes are easier to test and reason about.
- The product will improve faster when each release teaches us something.

### Use Existing Data Before Creating New Systems

Prefer using data already available from users, practice progress, sessions, submissions, rewards, achievements, and admin analytics before adding new tables or services.

Reasoning:

- Existing data can already support better user guidance.
- New models should be added only when existing data cannot answer the product question.
- This reduces database complexity and migration risk.

### Make Learning The Center

Progression, competition, rewards, and visuals should always point back to learning fundamentals and improving problem-solving ability.

Reasoning:

- The core product is not a generic game.
- XP, badges, and arena wins are useful only when they reinforce real growth.
- The product should reward understanding, consistency, and better thinking.

### Avoid Heavy Features Until The Core Loop Is Strong

Some ideas are valuable later but risky now:

- seasons
- public profiles
- social feeds
- AI coaching
- complex adaptive learning
- large visual redesigns
- heavy analytics dashboards
- new systems without immediate use

Reasoning:

- These features can distract from the learning loop.
- They require more moderation, design, data, or operational maturity.
- They work best after users already understand why they should return.

### Verify Every Change

Each meaningful change should include verification appropriate to its risk.

Expected verification:

- frontend build for UI changes
- focused tests where logic changes
- backend tests for API or service changes
- MySQL 8.4-compatible SQL for database queries
- documentation updates when behavior changes

Reasoning:

- Production readiness depends on repeatable confidence.
- Quiet CI and clean builds reduce release friction.
- MySQL 8.4 compatibility remains a standing requirement.

### Keep The Experience Clear

The product should feel more alive without becoming busy. A user should know what changed, why it matters, and what to do next.

Reasoning:

- A focused interface creates confidence.
- Too many signals can make progress feel confusing.
- Clear direction is more valuable than decorative excitement.

## Now

### 1. Dashboard As Training Command Center

The dashboard is the first major screen after login. It should immediately answer: where am I, what am I becoming, and what should I do next?

What to build:

- current level and title emphasis
- next recommended action
- "Continue mastering X" concept card
- daily training entry point
- arena readiness signal
- recent achievement or improvement summary
- next milestone preview

Why now:

- The system already has XP, levels, achievements, practice data, and arena data.
- This gives the product more life quickly.
- It reduces user uncertainty after login.
- It makes existing systems feel connected instead of scattered.

Expected impact:

- clearer daily return loop
- stronger first impression
- better user direction
- more meaningful dashboard

### 2. Profile As Growth Record

The profile should become a record of the user's development, not only an account/statistics page.

What to build:

- stronger level identity
- achievement timeline
- mastered concepts section
- learning streak summary
- arena record summary
- recent progress history
- personal bests where available

Why now:

- Profile already displays progression and achievements.
- The reward system and user progress endpoint already provide useful data.
- This turns progress into identity, which gives users a reason to care.

Expected impact:

- users can see their journey
- achievements feel more meaningful
- profile becomes a motivation surface
- the product feels more personal

### 3. Reward And Achievement Language Polish

Rewards now exist technically. The next step is making them feel intentional and educational.

What to build:

- refined level titles
- clearer achievement names
- better achievement descriptions
- reward language tied to learning behavior
- documentation of reward philosophy

Why now:

- Low implementation risk.
- High product identity value.
- It improves the emotional meaning of the reward system.
- It prevents XP and badges from feeling generic.

Expected impact:

- more purposeful progression
- stronger user motivation
- clearer product personality
- better consistency across UI and docs

### 4. Admin Reward And Product Visibility

Production systems need operational visibility. If users earn XP and achievements, admins need to understand the reward economy.

What to build:

- global reward analytics
- top XP earners
- achievement unlock counts
- reward event volume
- recent reward activity
- unusual reward pattern indicators later

Why now:

- Per-user Reward Ledger already exists.
- This is a natural extension of the admin support surface.
- It helps validate whether rewards are working as intended.

Expected impact:

- better production support
- easier reward auditing
- stronger confidence in the progression system
- useful data for future tuning

### 5. Docs And Release Readiness

As the product grows, the system must remain explainable and maintainable.

What to build:

- update product identity docs
- keep reward system docs current
- keep API docs current
- keep Docker/MySQL workflow docs current
- maintain production release notes
- maintain migration and clean-install notes

Why now:

- The product is changing quickly.
- Clear docs reduce confusion and regressions.
- Production readiness is not only code; it is also operational clarity.

Expected impact:

- smoother development
- easier onboarding
- safer releases
- better long-term maintainability

## Current First-Version Learning Loop

These items are now implemented as practical first versions. They should be hardened and deepened before large new product surfaces are added.

### 1. Concept Mastery Model

XP shows general progression, but concept mastery shows whether the learner is actually understanding fundamentals.

Current status:

- concept status labels: Not Started, Practicing, Strong, Mastered
- score, reason, next action, risk signals, readiness target, and remaining solves
- penalties for skipped problems, failed attempts, and high-attempt unsolved work
- readiness-aware labels used across practice and progress surfaces

What remains:

- concept mastery history
- stronger longitudinal confidence
- richer admin visibility into mastery/risk signals
- careful copy so `Mastered` is not overstated

Expected impact:

- clearer learning progress
- better recommendations
- stronger practice-to-arena connection
- more educational value than XP alone

### 2. Better Practice Feedback

Practice should teach, not only judge.

Current status:

- concept reinforcement messages
- post-solve and post-miss guidance
- skip guidance that saves the problem as recovery work
- top recovery queue for skipped and attempted-unsolved practice problems
- direct routes back to recovery problems where possible

What remains:

- common mistake hints that depend on stronger content metadata
- deeper submitted-code analysis
- optional recovery session modes after the simple queue proves useful

Expected impact:

- users understand why a solution works
- mistakes become learning moments
- practice becomes more deliberate
- the system feels more like a coach

### 3. Arena Readiness

Users should understand when they are prepared to compete in a concept.

Current status:

- readiness labels per concept
- practice thresholds before arena recommendation
- "Ready for Arena" dashboard/profile signal where appropriate
- concept-specific arena recommendations

What remains:

- stronger readiness calculation beyond solved percentage and current mastery signals
- continued UX review so readiness remains helpful rather than noisy

Expected impact:

- better confidence before competing
- healthier competitive experience
- stronger learning loop
- less random arena participation

### 4. Match Reflection

Competitive matches should become learning moments.

Current status:

- durable match review endpoint: `GET /api/match/:sessionId/review`
- reloadable Match Result reflection
- concept tested summary
- round-by-round performance
- player and opponent summary
- recommended practice after missed/lost rounds

What remains:

- deeper speed-vs-correctness summary
- richer opponent comparison
- no full replay or AI review until persisted analytics justify it

Expected impact:

- losses become useful
- wins become explainable
- competition reinforces learning
- users know how to improve after matches

## Later

### 1. Seasons And Leaderboards

Seasons can create return energy and community excitement, but they should not become the center of the product before the learning loop is strong.

What to build later:

- weekly leaderboard
- monthly arena season
- concept-specific rankings
- seasonal badges
- historical rank summaries

Why later:

- Competition can distort behavior if introduced too heavily too early.
- The product should first make learning meaningful.
- Leaderboards work better when there is enough user activity.

Expected impact:

- stronger retention
- friendly rivalry
- clearer competitive goals
- reasons to return over weeks and months

### 2. Community And Social Identity

Social features can make the arena feel alive, but they require care around privacy, moderation, and activity volume.

What to build later:

- public profiles
- friend challenges
- activity feed
- milestone announcements
- shareable progress cards
- team or cohort challenges

Why later:

- Social features need enough active users to feel meaningful.
- They introduce moderation and privacy concerns.
- The personal learning loop should be strong first.

Expected impact:

- stronger word-of-mouth
- more reasons to invite others
- sense of belonging
- more visible user identity

### 3. AI Or Adaptive Coaching

Adaptive coaching could become powerful, but only after the product has a clear learning model.

What to build later:

- personalized explanations
- code review hints
- adaptive practice recommendations
- weakness detection
- coach-style next steps

Why later:

- It can become expensive or inconsistent if added too early.
- It should depend on solid concept mastery and feedback systems.
- The product should first know what it wants to teach before adding adaptive intelligence.

Expected impact:

- more personalized learning
- stronger support for struggling users
- better practice recommendations
- higher perceived product intelligence

### 4. Advanced Product Research

Research should sharpen product decisions, not delay obvious improvements.

Research areas:

- mastery learning
- habit formation
- educational game design
- competitive motivation
- onboarding psychology
- learning retention
- community design

Why later:

- There is already enough clarity to improve the product now.
- Deeper research becomes more useful once real users create behavior data.
- Research should be tied to specific product decisions.

Expected impact:

- better long-term product strategy
- stronger learning design
- clearer retention model
- more defensible product choices

## Recommended Execution Order

1. Dashboard as Training Command Center
2. Profile as Growth Record
3. Reward and achievement language polish
4. Admin reward and product visibility
5. Docs and release readiness
6. Concept mastery model first version
7. Better practice feedback and recovery first version
8. Arena readiness first version
9. Durable match reflection first version
10. Seasons and leaderboards
11. Community and social identity
12. AI or adaptive coaching
13. Advanced product research

## Current Recommendation

The next product push should deepen the current learning loop rather than expand the product surface. Match review, mastery, recovery, and recommendations now exist as first versions; the next work should improve their accuracy, verification, and calm presentation.

After that, seasons, community, and adaptive coaching can build on a more trustworthy learning engine.
