# Incident lifecycle

Status: Current implementation through session lifecycle
Owner: Engineering
Last reviewed: July 17, 2026

## States

```mermaid
stateDiagram-v2
    [*] --> Available
    Available --> Briefing
    Briefing --> Provisioning
    Provisioning --> Investigating
    Provisioning --> ProvisionFailed
    Investigating --> Mitigating
    Mitigating --> Investigating
    Mitigating --> Verifying
    Verifying --> Investigating: assertions fail
    Verifying --> Reporting: recovery confirmed
    Reporting --> Evaluating
    Evaluating --> Evaluated
    Investigating --> Abandoned
    ProvisionFailed --> [*]
    Evaluated --> [*]
    Abandoned --> [*]
```

## Phase 3 implementation

Sessions are durable, user-owned, version-bound, resumable, and constrained by
the transition matrix. Runtime provisioning remains a Phase 4 concern, so
entering `provisioning` does not yet create infrastructure.

## Authority

The backend owns:

- session state;
- scenario version;
- lifecycle status and state version;
- creation and transition timeline;
- expiration and abandonment;

The future runtime phases add ownership of:

- provisioned runtime identity;
- action timeline;
- health assertions;
- recovery status;
- evaluation status; and
- cleanup status.

The browser may optimistically present actions but must not become authoritative
for incident state or evaluation.

