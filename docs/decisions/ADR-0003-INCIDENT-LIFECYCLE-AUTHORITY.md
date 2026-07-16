# ADR-0003: Backend-authoritative incident lifecycle

Status: Accepted
Date: July 17, 2026
Decision owners: Product and engineering

## Context

Incident sessions will eventually control provisioned infrastructure, learner
actions, recovery checks, and evaluation. Browser-owned state or unrestricted
status updates would allow duplicate runtimes, invalid transitions, and
untrustworthy evaluation histories.

## Decision

The backend owns incident state. Legal transitions are defined in the domain
service, persisted with optimistic state versions, and recorded in an
append-only event timeline in the same transaction.

The database enforces at most one active session per learner and scenario using
a generated active marker and unique key. Repeated start requests reuse the
active session. Transition retries use a session-scoped idempotency key.

## Consequences

- Browser refresh and request retry cannot create parallel active attempts.
- Every accepted state change has durable evidence.
- Terminal sessions permit a later new attempt because the generated marker is
  `NULL` for terminal statuses.
- Runtime provisioning will integrate with the same transition API in Phase 4.
- Administrative overrides require a separate, audited design rather than
  bypassing learner transition rules.

