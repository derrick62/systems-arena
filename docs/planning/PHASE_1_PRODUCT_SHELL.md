# Phase 1: product shell

Status: Implemented  
Owner: Product and engineering  
Last verified: July 16, 2026

## Objective

Make Systems Arena visibly and structurally operate as its own product before
removing inherited LiveCode Arena domains.

## Implemented routes

| Route | Purpose |
|---|---|
| `/dashboard` | Engineer mission control |
| `/scenarios` | Scenario catalogue |
| `/scenarios/:scenarioId` | Incident briefing |
| `/incidents/:sessionId` | Preview incident workspace |
| `/activity` | Future investigation and evaluation history |
| `/profile` | Inherited account profile |
| `/admin/*` | Inherited administration pending domain transition |

Inherited player routes now redirect:

| Inherited route | Redirect |
|---|---|
| `/practice/*` | `/scenarios` |
| `/lobby` | `/scenarios` |
| `/arena` | `/scenarios` |
| `/match-result/*` | `/activity` |

## Product surfaces

- Systems Arena primary branding and browser metadata
- Dashboard explaining the incident-training loop
- Static worker-queue-outage scenario fixture
- Scenario catalogue and briefing
- Responsive incident workspace shell
- Editable investigation hypothesis field
- Read-only configuration, logs, service health, and recent-change evidence
- Disabled mitigation, verification, terminal, and report actions
- Empty activity-history state

## Honesty boundary

Phase 1 does not provision infrastructure, inject faults, persist incident
sessions, execute learner commands, or evaluate recovery. Every affected
surface identifies itself as a preview.

## Acceptance criteria

- [x] New primary player navigation is active
- [x] Normal navigation contains no Practice or Compete entry
- [x] New product routes are protected by existing authentication
- [x] Worker outage scenario can be browsed from dashboard to workspace
- [x] Inherited competitive routes redirect safely
- [x] Primary login, signup, header, and browser branding use Systems Arena
- [x] Profile, notifications, legal, and admin routes remain available
- [x] Frontend production build passes
- [x] Backend regression suite remains green

## Deferred work

- Scenario database schema
- Incident-session persistence
- Runtime provisioning and cleanup
- Controlled terminal execution
- Fault injection
- Recovery assertions
- Evaluation and competency scoring
- Complete legal-document rewriting
- Admin scenario authoring
- Removal of inherited frontend and backend domains

