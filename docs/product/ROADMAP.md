# Systems Arena roadmap

Status: Active working roadmap
Owner: Product and engineering
Last reviewed: July 16, 2026

## Purpose

This is the canonical delivery roadmap for Systems Arena. It defines the order
in which the inherited LiveCode Arena codebase will become a realistic systems
debugging and incident-response training platform.

Individual phase documents may add implementation detail, but they must not
silently contradict this roadmap. When priorities change, update this file and
record a decision when the change is architecturally significant.

## Status definitions

| Status | Meaning |
|---|---|
| Complete | Exit criteria have been met and verified |
| In progress | Active implementation phase |
| Next | Approved immediate next phase |
| Planned | Accepted future work |
| Proposed | Direction requires further validation |
| Deferred | Intentionally postponed |

## Roadmap summary

| Phase | Name | Status | Primary outcome |
|---:|---|---|---|
| 0 | Fork baseline | Complete | Independent, verified Systems Arena repository |
| 1 | Product shell | Complete | Systems Arena routes, navigation, branding, and previews |
| 2 | Scenario domain foundation | Next | Persisted scenarios and incident sessions |
| 3 | Incident-session lifecycle | Planned | Authoritative, resumable session state machine |
| 4 | First scenario runtime | Planned | Real reproducible Worker Queue Outage environment |
| 5 | Evidence and observability | Planned | Live logs, health, queue state, and system events |
| 6 | Controlled engineering workspace | Planned | Safe configuration, terminal, query, and service actions |
| 7 | Investigation notebook | Planned | Recorded hypotheses, evidence, notes, and timeline |
| 8 | Recovery verification | Planned | Observable and hidden assertions prove safe recovery |
| 9 | Resolution report and evaluation | Planned | Complete incident evaluated with explainable feedback |
| 10 | Competency progression | Planned | Evidence-backed learner skill profile and recommendations |
| 11 | Scenario administration | Planned | Versioned scenario authoring, validation, and publishing |
| 12 | Retire inherited competition domains | Planned | Systems Arena-only product and codebase |
| 13 | Security and isolation hardening | Planned | Safe execution of untrusted learner actions |
| 14 | Operations and deployment | Planned | Reliable hosted scenario infrastructure |
| 15 | Additional scenarios | Planned | Broader failure catalogue and competency coverage |
| 16 | Guided learning | Planned | Structured instruction and progressive independence |
| 17 | Team incident response | Proposed | Collaborative, role-based incident training |
| 18 | Production readiness and launch | Planned | Defensible public beta |

## Milestones

### Foundation milestone — complete

Phases 0–1 establish the independent repository and visible product direction.

### First complete learning loop

Phases 2–9 produce the first end-to-end scenario:

```text
Briefing
→ provision failing system
→ investigate live evidence
→ record hypotheses
→ apply mitigation
→ verify recovery
→ submit root-cause report
→ receive evaluation
```

### Productization milestone

Phases 10–14 add progression, administration, codebase retirement, security,
and hosted operations.

### Expansion and launch milestone

Phases 15–18 expand scenario coverage, add learning and team modes, and prepare
the platform for public use.

---

## Phase 0 — Fork baseline

Status: Complete

### Objective

Create an independent Systems Arena repository from a verified LiveCode Arena
baseline without modifying the original project.

### Delivered

- Independent project and Git repository
- Exact source provenance
- Clean Systems Arena root history for GitHub
- Local inherited-history archive
- Baseline backend, frontend, and runner verification
- Package identity changes
- Initial documentation system and ADR process

### Exit criteria

- [x] Original LiveCode Arena repository remains unchanged
- [x] Systems Arena has an independent remote
- [x] Clean source snapshot is pushed to GitHub
- [x] Baseline tests and build pass
- [x] Fork provenance is documented

Detailed evidence: [Phase 0 baseline](../planning/PHASE_0_BASELINE.md).

## Phase 1 — Product shell

Status: Complete

### Objective

Make Systems Arena visibly and structurally operate as its own product before
removing inherited domains.

### Delivered

- Engineer dashboard
- Scenario catalogue
- Worker Queue Outage briefing
- Preview incident workspace
- Activity-history destination
- Systems Arena navigation and primary branding
- Redirects from inherited player routes
- Product identity, user journey, lifecycle, and boundary documentation

### Exit criteria

- [x] New product routes render behind existing authentication
- [x] Navigation no longer exposes Practice or Compete
- [x] Scenario can be browsed from dashboard to preview workspace
- [x] Preview limitations are clearly disclosed
- [x] Frontend build and regression suites pass

Detailed evidence: [Phase 1 product shell](../planning/PHASE_1_PRODUCT_SHELL.md).

## Phase 2 — Scenario domain foundation

Status: Next

### Objective

Introduce the first real Systems Arena backend domain and replace static
frontend scenario fixtures with persisted data.

### Deliverables

- Scenario and scenario-version models
- Competencies and learning objectives
- Scenario services, artifacts, evidence definitions, and hints
- Incident-session records
- Reviewed database migration
- Scenario catalogue and briefing APIs
- Frontend integration with real APIs
- Minimal administrator scenario visibility
- Domain and API tests

### Dependencies

- Phase 1 route and frontend boundaries
- Database migration discipline inherited from LiveCode Arena

### Exit criteria

- A published scenario is read from the database rather than a frontend fixture
- An authenticated learner can create an incident-session record
- Scenario versions remain stable for already-created sessions
- Invalid or unpublished scenarios cannot start sessions
- APIs, migrations, tests, and current-state documentation agree

## Phase 3 — Incident-session lifecycle

Status: Planned

### Objective

Implement the backend-authoritative, resumable incident lifecycle.

### Deliverables

- Lifecycle states and transition rules
- Start, resume, abandon, expire, and reset operations
- Session ownership and authorization
- Idempotent transition handling
- Session timeline foundation
- Recovery after browser or API interruption
- Lifecycle tests and operational failure contracts

### Dependencies

- Persisted scenarios and incident sessions from Phase 2

### Exit criteria

- The backend rejects invalid state transitions
- A learner can resume the correct active session
- Duplicate start requests do not create duplicate runtimes or attempts
- Expired and abandoned sessions have explicit terminal states
- Browser state is never authoritative for lifecycle status

## Phase 4 — First scenario runtime

Status: Planned

### Objective

Provision a reproducible, genuinely failing Worker Queue Outage environment.

### Deliverables

- Scenario runtime contract
- API, worker, Redis, queue, and database components
- Incorrect Redis worker configuration fault
- Synthetic order traffic
- Provisioning worker
- Runtime identity and session isolation
- Health monitoring
- Reset, teardown, timeout, and cleanup
- Provisioning failure recovery

### Dependencies

- Incident lifecycle from Phase 3
- An accepted runtime-isolation ADR

### Exit criteria

- Starting a session creates an isolated failing environment
- The same scenario starts in a deterministic initial state
- One learner cannot affect another learner’s runtime
- Reset restores the original fault and data state
- Expired sessions are cleaned automatically

## Phase 5 — Evidence and observability

Status: Planned

### Objective

Make the incident workspace reflect real runtime state and evidence.

### Deliverables

- Structured application and worker logs
- Service-health signals
- Queue depth and job-age signals
- Configuration and deployment history
- System events
- Correlation identifiers
- Evidence filtering and searching
- Socket.io evidence streaming
- Evidence retention for replay

### Dependencies

- Running scenario environment from Phase 4

### Exit criteria

- Workspace evidence originates from the learner’s runtime
- Evidence timestamps share a consistent clock model
- Reconnection recovers missed evidence without silent gaps
- Evidence cannot leak between sessions
- The root cause can be discovered from available evidence

## Phase 6 — Controlled engineering workspace

Status: Planned

### Objective

Allow learners to investigate and change the scenario safely.

### Deliverables

- Configuration viewer and editor
- Source viewer or scoped editor
- Controlled terminal commands
- Safe database-query interface
- Service restart and rollback actions
- Command allowlists and authorization
- CPU, memory, process, output, and time limits
- Complete action audit trail
- Clear distinction between read and mutation actions

### Dependencies

- Runtime isolation from Phase 4
- Evidence pipeline from Phase 5
- Accepted threat model and controlled-execution ADR

### Exit criteria

- Learners can diagnose and fix the worker configuration fault
- Disallowed commands and paths are blocked server-side
- Every mutation is attributable and timestamped
- Resource limits prevent runaway actions
- Scenario secrets and platform infrastructure are inaccessible

## Phase 7 — Investigation notebook

Status: Planned

### Objective

Record the learner’s reasoning as part of the training experience.

### Deliverables

- Hypotheses with proposed, supported, rejected, and confirmed states
- Evidence attachments
- Investigation notes
- Timeline of learner and system actions
- Progressive hints
- Hint-use records
- Reflection prompts
- Resume-safe notebook persistence

### Dependencies

- Durable sessions from Phase 3
- Evidence identifiers from Phase 5

### Exit criteria

- Hypotheses and notes survive reconnection
- Evidence can be attached without duplicating its full payload
- Timeline ordering is deterministic
- Hint use is visible to the learner and evaluator
- Evaluation can distinguish methodical investigation from random changes

## Phase 8 — Recovery verification

Status: Planned

### Objective

Determine whether the system has recovered safely rather than merely appearing
healthy momentarily.

### Deliverables

- Public health checks
- Hidden recovery assertions
- Queue-drain verification
- Duplicate-order detection
- Regression checks
- Stability observation window
- Partial-recovery detection
- Verification reports
- Repeatable and idempotent verification jobs

### Dependencies

- Mutable workspace from Phase 6
- Runtime state and traffic from Phase 4

### Exit criteria

- Correct configuration restores worker processing
- Queue backlog returns below the defined threshold
- New and queued orders complete without duplication
- Superficial restarts without root recovery fail verification
- Verification explains failed outcome categories without exposing hidden answers

## Phase 9 — Resolution report and evaluation

Status: Planned

### Objective

Complete the first learning loop with a structured incident report and
explainable evaluation.

### Deliverables

- Impact, symptoms, root cause, evidence, mitigation, prevention, and follow-up
  report fields
- Evaluation rubric
- Diagnosis and evidence assessment
- Operational-safety assessment
- Verification assessment
- Communication-quality assessment
- Hint-dependence and investigation-efficiency signals
- Evaluation summary and session replay

### Dependencies

- Notebook and timeline from Phase 7
- Recovery assertions from Phase 8

### Exit criteria

- A learner can complete the Worker Queue Outage scenario end to end
- Evaluation separates recovery from diagnosis quality
- Feedback cites observable actions and outcomes
- Multiple valid recovery approaches can receive credit
- Evaluation results are durable and reviewable

## Phase 10 — Competency progression

Status: Planned

### Objective

Convert scenario evidence into a meaningful engineering development profile.

### Deliverables

- Competency evidence records
- Proficiency-level model
- Dashboard progress summaries
- Strength and development-area feedback
- Recommended next scenarios
- Activity and evaluation history
- Protection against overstating mastery from one attempt

### Dependencies

- Explainable evaluation from Phase 9

### Exit criteria

- Every competency claim links to supporting scenario evidence
- Failed and assisted attempts contribute appropriately
- Recommendations reflect demonstrated gaps and prerequisites
- A single aggregate score is not the sole representation of ability

## Phase 11 — Scenario administration

Status: Planned

### Objective

Allow authorized staff to create, validate, version, and publish scenarios.

### Deliverables

- Scenario editor
- Draft, review, published, and archived workflow
- Immutable published versions
- Fault and runtime configuration
- Evidence and hint configuration
- Recovery-assertion configuration
- Preview and validation sessions
- Publishing readiness checks
- Administrative audit events

### Dependencies

- Stable requirements learned from the first complete scenario
- Scenario versioning from Phase 2

### Exit criteria

- A scenario can be maintained without direct database editing
- Publishing fails closed when runtime or recovery checks are incomplete
- Existing sessions retain their original scenario version
- Sensitive scenario answers are permission-protected

## Phase 12 — Retire inherited competition domains

Status: Planned

### Objective

Remove LiveCode Arena functionality after Systems Arena replacements are
operational.

### Removal order

1. Lobby challenges
2. Matchmaking
3. Arena rounds and lives
4. Match results and reviews
5. Practice curriculum
6. Algorithm problems and test cases
7. Elo, rewards, achievements, and competitive analytics
8. Obsolete Socket.io events and timers
9. Obsolete database tables and migrations
10. Unneeded execution providers
11. Vendored Piston source
12. C++-specific product assumptions

### Dependencies

- Scenario, session, evaluation, progression, and admin replacements

### Exit criteria

- No user route or backend API depends on competitive domains
- No production configuration starts unused competition services
- Database removals preserve required account and audit history
- Tests and documentation contain only intentional historical references
- Fresh installation produces a Systems Arena-only system

## Phase 13 — Security and isolation hardening

Status: Planned

### Objective

Prepare the platform to execute untrusted learner actions safely.

### Deliverables

- Formal threat model
- Container and process isolation
- Network egress and service-access restrictions
- Read-only and writable filesystem boundaries
- CPU, memory, process, disk, and time quotas
- Per-session credentials and secret isolation
- Abuse detection and rate limiting
- Emergency runtime termination
- Security test suite and review checklist

### Dependencies

- Real controlled-action behavior from Phase 6
- Mature scenario runtime from Phase 4

### Exit criteria

- Learner actions cannot access the host or another session
- Secrets are scoped and automatically rotated or destroyed
- Resource exhaustion is contained
- Security-critical actions are audited
- Threat-model mitigations have automated or rehearsed verification

## Phase 14 — Operations and deployment

Status: Planned

### Objective

Operate hosted scenario sessions reliably and cost-consciously.

### Deliverables

- Staging and production deployment architecture
- Scenario provisioning workers
- Runtime capacity and admission controls
- Queue, cleanup, and dependency monitoring
- Metrics, alerts, and structured logs
- Backup and restore procedures
- Migration release discipline
- Cost and idle-runtime controls
- Operational dashboards and runbooks
- Failure and recovery drills

### Dependencies

- Hardened runtime from Phase 13

### Exit criteria

- Staging can run the complete scenario repeatedly
- Provisioning and cleanup failures alert operators
- Capacity limits fail gracefully
- Restore and migration rollback procedures are rehearsed
- Per-session infrastructure cost can be measured

## Phase 15 — Additional scenarios

Status: Planned

### Objective

Expand competency coverage after the first scenario engine is proven.

### Suggested scenario order

1. Missing database index causing latency
2. Authentication failure caused by environment configuration
3. Duplicate processing caused by unsafe retries
4. Background worker silently stopping
5. Database connection-pool exhaustion
6. Message ordering failure
7. Cache invalidation incident
8. Faulty database migration
9. Expired certificate
10. Authorization or security incident

### Dependencies

- Scenario authoring and validation from Phase 11
- Hosted runtime from Phase 14

### Exit criteria

- Scenarios cover distinct competencies and failure categories
- Every scenario meets runtime, evidence, recovery, and teaching standards
- Catalogue difficulty and prerequisites are evidence based
- Adding scenarios does not require new platform-specific code by default

## Phase 16 — Guided learning

Status: Planned

### Objective

Turn the simulator into a progressive learning environment.

### Deliverables

- Guided and independent modes
- Progressive contextual hints
- Technique explanations
- Prerequisites and learning paths
- Post-incident teaching notes
- Completed-scenario walkthroughs
- Recovery exercises
- Instructor visibility

### Dependencies

- Multiple validated scenarios from Phase 15
- Competency model from Phase 10

### Exit criteria

- Guidance teaches investigation methods rather than revealing answers
- Learners can progress from supported to independent scenarios
- Learning paths adapt to demonstrated competency evidence
- Instructor summaries are useful without exposing unnecessary private detail

## Phase 17 — Team incident response

Status: Proposed

### Objective

Support collaborative, role-based incident training.

### Deliverables

- Team sessions and invitations
- Incident commander and specialist roles
- Shared timeline, notes, and hypotheses
- Role-aware evidence and permissions
- Coordination and communication events
- Team resolution report
- Team evaluation and replay

### Dependencies

- Stable solo lifecycle, runtime, evaluation, and operations
- An accepted collaboration and authority design

### Exit criteria

- Multiple engineers can act without corrupting session state
- Incident authority and responsibility are explicit
- Communication and coordination can be reviewed fairly
- Reconnection and participant loss do not invalidate the session

## Phase 18 — Production readiness and launch

Status: Planned

### Objective

Prepare Systems Arena for a defensible public beta.

### Deliverables

- End-to-end and failure-path coverage
- Load, capacity, and soak testing
- Independent security review
- Accessibility review
- Legal-document rewrite and counsel review
- Privacy, retention, and deletion verification
- Scenario-quality standards
- Backup, restore, and disaster-recovery drills
- Cost model and launch limits
- Beta feedback and support process
- Public setup, user, admin, and operational documentation

### Dependencies

- Productization and hosted operations from Phases 10–16
- Team mode is not required for the initial public beta

### Exit criteria

- Critical user journeys pass end to end in production-like staging
- Security and privacy launch blockers are resolved
- Capacity and cost limits are enforced
- Operators can detect, mitigate, and recover from defined failures
- Product claims match implemented behavior
- A controlled public beta can be supported safely

---

## Working rules

1. Work on one primary phase at a time unless a security or correctness issue
   requires interruption.
2. Do not mark a phase complete until its exit criteria are verified.
3. Create a detailed phase document when that phase begins.
4. Update this roadmap when phase scope or order changes.
5. Record consequential architectural choices as ADRs.
6. Keep current implementation separate from target design in documentation.
7. Keep the application runnable and tested through domain retirement.
8. Do not expand the scenario catalogue before the first complete learning loop
   is proven.

## Immediate next action

Begin Phase 2 by designing the scenario domain and database migration. Before
implementation, agree on scenario versioning, incident-session ownership, and
the minimal API contracts needed to replace `frontend/src/data/scenarioPreview.js`.
