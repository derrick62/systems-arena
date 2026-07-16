# Incident lifecycle

Status: Target design  
Owner: Engineering  
Last reviewed: July 16, 2026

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

## Phase 1 implementation

The current static preview represents `Briefing` and `Investigating` visually,
but does not create a durable state machine. The session identifier
`preview-worker-queue-outage` is a routing fixture, not a persisted session.

## Authority

The future backend must own:

- session state;
- scenario version;
- provisioned runtime identity;
- action timeline;
- health assertions;
- recovery status;
- evaluation status; and
- cleanup status.

The browser may optimistically present actions but must not become authoritative
for incident state or evaluation.

