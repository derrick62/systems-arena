# User journeys

Status: Target design with Phase 1 shell implemented  
Owner: Product  
Last reviewed: July 16, 2026

## Primary learner journey

```mermaid
flowchart LR
    A["Engineer dashboard"] --> B["Scenario catalogue"]
    B --> C["Incident briefing"]
    C --> D["Provision session"]
    D --> E["Investigate evidence"]
    E --> F["Record hypotheses"]
    F --> G["Mitigate or fix"]
    G --> H["Verify recovery"]
    H --> I["Submit report"]
    I --> J["Review evaluation"]
```

Phase 1 implements the dashboard, catalogue, briefing, preview workspace, and
activity destination. Provisioning through evaluation remains future work.

## Returning learner

1. See an active incident on the dashboard.
2. Resume the incident without resetting its state.
3. Review the existing timeline and hypotheses.
4. Continue investigation or mitigation.

## Guided learner

1. Enter a scenario with learning objectives and expected tools.
2. Receive progressive hints when investigation stalls.
3. Learn why a technique is useful, not only where to click.
4. Complete reflection after recovery.

## Administrator

1. Review scenario availability and runtime health.
2. Inspect sessions and failed provisioning.
3. Manage users and access.
4. Review audit logs.

Scenario authoring is deferred until the first vertical slice establishes the
real scenario-definition requirements.

