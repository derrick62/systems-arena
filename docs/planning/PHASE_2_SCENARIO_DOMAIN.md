# Phase 2: scenario domain foundation

Status: Implemented
Owner: Product and engineering
Last verified: July 16, 2026

## Objective

Replace frontend-only scenario definitions with a persisted, versioned backend
domain and create the first durable incident-session record.

## Domain ownership

| Entity | Responsibility |
|---|---|
| `competencies` | Stable engineering skill definitions |
| `scenarios` | Product identity, publication state, and current version pointer |
| `scenario_versions` | Immutable briefing and runtime definition used by sessions |
| `scenario_version_competencies` | Ordered competency coverage for a version |
| `scenario_services` | Services presented by a scenario version |
| `scenario_artifacts` | Code, configuration, logs, metrics, events, and documents |
| `scenario_hints` | Ordered guided-investigation help |
| `incident_sessions` | Learner attempt bound to one scenario version |

## API

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/scenarios` | List published current scenario versions |
| `GET` | `/api/scenarios/:slug` | Read a published scenario briefing |
| `POST` | `/api/scenarios/:slug/sessions` | Create a briefing-state incident session |
| `GET` | `/api/scenarios/sessions/:publicId` | Read a user-owned session and its fixed scenario version |

All routes require authentication and current legal acceptance through the
existing server middleware boundary.

## Versioning decision

`scenarios.current_version_id` selects the version shown in the catalogue.
`incident_sessions.scenario_version_id` records the exact version used when a
session starts. Publishing a later version therefore cannot rewrite an existing
attempt’s briefing, runtime key, competencies, or evaluation inputs.

## First persisted scenario

Migration `production_v31_scenario_domain.sql` installs Worker Queue Outage v1
and its initial competencies and service map.

## Exit criteria

- [x] Published scenarios are loaded from MySQL
- [x] Catalogue and briefing APIs exist
- [x] Frontend catalogue and briefing use the APIs
- [x] Starting a scenario creates a durable session
- [x] Sessions bind to an immutable scenario version
- [x] Unpublished or missing scenarios cannot start sessions
- [x] Migration and API contracts have automated coverage
- [x] Current domain and API behavior are documented

## Deferred to Phase 3

- Active-session reuse and concurrency policy
- Lifecycle transition enforcement
- Resume, abandon, expiration, and reset APIs
- Session timeline and state-transition audit records
