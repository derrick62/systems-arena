# ADR-0001: Fork LiveCode Arena

Status: Accepted  
Date: July 16, 2026  
Decision owners: Product and engineering

## Context

Systems Arena needs mature platform capabilities including authentication,
roles, audit logs, realtime delivery, queues, database migrations, code editing,
testing, and deployment foundations.

LiveCode Arena already implements these capabilities, but its primary domain is
C++ practice and head-to-head competitive coding. Systems Arena instead focuses
on realistic debugging, incident response, and system maintenance.

## Decision

Create Systems Arena as an independent Git repository forked from the verified
LiveCode Arena `main` commit
`6fff506c395d8ea345fae43a21cb86fbaca138f3`.

Preserve history and attribution, remove the inherited remote, tag the fork
point, then transform the application incrementally while keeping it runnable.

## Consequences

### Benefits

- Mature cross-cutting platform capabilities can be reused.
- Existing tests provide regression protection.
- Product validation can focus on the scenario experience sooner.
- Historical architectural decisions remain traceable.

### Costs

- The repository temporarily contains extensive irrelevant domain code.
- Naming and database concepts will be inconsistent during transition.
- Some inherited abstractions may constrain the new design if retained blindly.
- Documentation must clearly separate current inherited behavior from target
  Systems Arena behavior.

## Alternatives considered

### Greenfield rebuild

Rejected for the initial product because it would require rebuilding secure
authentication, administration, realtime infrastructure, migrations, testing,
and deployment before validating the core learning experience.

### New branch in LiveCode Arena

Rejected because the products have different domain models, roadmaps, and
deployment futures. A long-lived branch would increase accidental coupling and
make ownership unclear.

### Shared monorepo

Deferred. Shared packages may be extracted later when both products expose a
stable, genuinely common boundary.

## Follow-up

- Establish Systems Arena documentation and terminology.
- Introduce the product shell before destructive domain removal.
- Review inherited dependencies using the removal and reuse matrix.
- Create additional ADRs for scenario isolation, controlled terminal execution,
  evaluation rules, and database strategy.

