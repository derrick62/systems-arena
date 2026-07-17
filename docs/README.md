# Systems Arena documentation

This directory is the documentation entry point for Systems Arena.

## Documentation status

Last verified: July 16, 2026.

Systems Arena is currently transitioning from the inherited LiveCode Arena
codebase. Documentation therefore uses these status labels:

| Status | Meaning |
|---|---|
| Current implementation | Verified against code that exists today |
| Target design | Accepted direction that is not fully implemented |
| Proposed | Under consideration and not yet accepted |
| Historical | Retained for context and not authoritative |
| Superseded | Replaced by another named document |

If a target-design document conflicts with current code, the current
implementation remains operational truth until the relevant phase is completed.

## Start here

| Document | Status | Purpose |
|---|---|---|
| [Product vision](./PRODUCT_VISION.md) | Target design | Product problem, audience, principles, and experience |
| [MVP scope](./product/MVP_SCOPE.md) | Target design | First release boundaries and success criteria |
| [Phase 0 baseline](./planning/PHASE_0_BASELINE.md) | Current implementation | Fork evidence and verification results |
| [Removal and reuse matrix](./planning/REMOVAL_AND_REUSE_MATRIX.md) | Target design | What is retained, transformed, retired, or deferred |
| [Fork ADR](./decisions/ADR-0001-FORK-LIVECODE-ARENA.md) | Accepted | Why Systems Arena began as a fork |
| [Fork baseline](./history/FORK_BASELINE.md) | Historical evidence | Exact source provenance |
| [Phase 1 product shell](./planning/PHASE_1_PRODUCT_SHELL.md) | Current implementation | New routes, branding, previews, and redirects |
| [Product identity](./product/PRODUCT_IDENTITY.md) | Accepted | Naming, terminology, tone, and visual direction |
| [Incident lifecycle](./architecture/INCIDENT_LIFECYCLE.md) | Target design | Session states and future authority |
| [Canonical roadmap](./product/ROADMAP.md) | Active | Phases 0–18, dependencies, deliverables, and exit criteria |
| [Phase 2 scenario domain](./planning/PHASE_2_SCENARIO_DOMAIN.md) | Current implementation | Persisted scenario versions, competencies, services, and sessions |
| [Phase 3 incident lifecycle](./planning/PHASE_3_INCIDENT_LIFECYCLE.md) | Current implementation | Idempotent starts, legal transitions, resume, expiration, and timeline |
| [Phase 4 first scenario runtime](./planning/PHASE_4_FIRST_SCENARIO_RUNTIME.md) | Current implementation | Provisioning, isolation, reset, teardown, and cleanup |
| [Learner MVP phases 5–10](./planning/LEARNER_MVP_PHASES_5_10.md) | Current implementation | Evidence through evaluation and competency progression |

## Documentation areas

```text
architecture/  System boundaries, lifecycle, runtime, and state ownership
decisions/     Architecture Decision Records (ADRs)
development/   Local development, testing, database, and coding standards
history/       Provenance and inherited historical records
operations/    Deployment, security, observability, and runbooks
planning/      Phase plans, audits, and transition matrices
product/       Product identity, scope, journeys, and scenario design
reference/     API, events, environment, errors, and detailed references
```

Many inherited documents remain in place while the transition is underway.
Unless linked above or explicitly relabeled, they should be treated as
historical LiveCode Arena material pending review.

## Documentation rules

1. State whether a document describes current implementation or target design.
2. Include a last-verified date on canonical current-state documents.
3. Record consequential and difficult-to-reverse decisions as ADRs.
4. Update docs in the same change as the behavior they describe.
5. Link claims to code authorities where practical.
6. Prefer editable Mermaid diagrams over image-only architecture diagrams.
7. Move outdated planning documents to history or mark them superseded.
8. Do not silently rewrite historical records.

## Definition of documented

A meaningful implementation phase is documented when:

- its scope and acceptance criteria are recorded;
- current architecture documentation reflects the resulting code;
- important decisions have ADRs;
- setup, test, environment, and operational commands are verified;
- the changelog describes user-visible or operational changes; and
- inherited documents that became misleading are relabeled or superseded.
