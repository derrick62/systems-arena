# ADR-0004: Scenario runtime provider and isolation boundary

Status: Accepted  
Date: July 17, 2026  
Decision owners: Product and engineering

## Context

Systems Arena needs reproducible failing systems whose state cannot leak between learners. Local development must remain usable without Docker, while hosted execution requires stronger container or microVM isolation.

## Decision

The incident domain talks to a scenario-runtime provider, never directly to Docker, Redis, or host processes. Every runtime has an opaque identity, belongs to exactly one incident session, persists its generation and health, and supports provision, inspect, reset, teardown, and cleanup.

Phase 4 ships an `embedded` provider for deterministic local development. It persists isolated API, worker, queue, database, and synthetic-job state under the incident runtime identity. It executes no learner-controlled code and is not approved as the hosted security boundary.

A future `container` provider must implement the same contract with per-session networks, credentials, storage, resource quotas, and teardown guarantees before hosted learner mutations are enabled.

## Consequences

- Local development and lifecycle tests do not require Docker.
- Reset and cleanup semantics can mature before hosted orchestration is chosen.
- Runtime data is isolated by foreign keys and unique runtime identities.
- The embedded provider models component behavior but is not container isolation.
- Phase 13 remains responsible for the production threat model and hardened provider.
