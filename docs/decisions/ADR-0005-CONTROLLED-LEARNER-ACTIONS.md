# ADR-0005: Controlled learner actions

Status: Accepted  
Date: July 17, 2026

## Context

The learner must investigate and repair a system without receiving arbitrary shell, filesystem, network, or database access to the platform host.

## Decision

The embedded learner workspace exposes domain operations rather than a general command interpreter. The backend accepts four exact commands, one exact read-only aggregate query, and one configuration key with two valid values. Requests are ownership checked, limited to 4 KB, closed outside investigative lifecycle states, and recorded whether they succeed, fail, or are rejected.

These operations execute bounded database statements and no child processes, host paths, network targets, environment secrets, or learner-supplied SQL. Therefore CPU, process, output, filesystem, and command time limits are enforced structurally by the absence of arbitrary execution; the API still applies request size and normal HTTP rate limits.

## Consequences

- The local MVP supports genuine diagnosis and repair of Worker Queue Outage.
- A terminal-like UI does not imply shell access.
- New commands require explicit backend implementation and security tests.
- A future container provider may broaden the interface only after Phase 13 threat-model controls are accepted.
