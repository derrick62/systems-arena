# ADR-0002: Incremental route transition

Status: Accepted  
Date: July 16, 2026  
Decision owners: Product and engineering

## Context

LiveCode Arena player routes are deeply connected to frontend components,
Socket.io events, APIs, services, database tables, tests, and operational
configuration. Deleting them before replacement product boundaries exist would
create a large unstable change.

## Decision

Introduce Systems Arena player routes first, remove inherited player routes
from navigation, and redirect their public URLs to the closest new destination.
Keep inherited implementation code temporarily until each backend domain is
traced and retired deliberately.

## Consequences

- Users encounter the new product shell immediately.
- Authentication and generic account surfaces remain stable.
- The repository temporarily contains unreachable frontend domain code.
- Bundle chunks may still include inherited code references until imports are
  fully removed.
- Removal can proceed in smaller, testable changes.

## Follow-up

- Add scenario and incident backend domains.
- Remove lobby and matchmaking first.
- Remove arena rounds and match results next.
- Remove practice curriculum after replacement learning paths exist.

