# Product vision

Status: Target design  
Owner: Product and engineering  
Accepted: July 16, 2026

## Vision

Systems Arena is a safe, realistic training environment where software
engineers learn to understand, debug, restore, and maintain real systems.

Unlike isolated programming exercises, scenarios require learners to work with
unfamiliar code, logs, metrics, service dependencies, configuration, queues,
databases, deployments, and incomplete evidence.

## Product promise

Systems Arena should help an engineer answer:

- What is failing and who is affected?
- Which evidence supports that conclusion?
- Is the observed error a symptom or the root cause?
- What is the safest immediate mitigation?
- How can recovery be verified?
- What change prevents the incident from recurring?

## Primary users

1. Junior and mid-level engineers developing production-debugging judgment.
2. Engineering teams training new hires without risking production systems.
3. Universities teaching practical software engineering and operations.
4. Experienced engineers expanding into unfamiliar systems disciplines.

Hiring assessment may become a product mode later, but it is not the foundation
of the learning experience.

## Core experience

```mermaid
flowchart LR
    A["Receive incident"] --> B["Assess impact"]
    B --> C["Inspect evidence"]
    C --> D["Form hypothesis"]
    D --> E["Run experiment"]
    E --> F{"Root cause understood?"}
    F -- "No" --> C
    F -- "Yes" --> G["Mitigate or fix"]
    G --> H["Verify recovery"]
    H --> I["Report and reflect"]
    I --> J["Receive feedback"]
```

## Product principles

### Realistic, not theatrical

Scenarios must behave like systems rather than static riddles. Evidence may be
noisy, failures may cross service boundaries, and restarting everything should
not automatically count as diagnosis.

### Process matters

Evaluation should consider evidence use, operational safety, verification, and
communication—not only whether the final system happens to pass.

### Outcomes over exact patches

Multiple valid mitigations may exist. Recovery is determined through observable
health and safety assertions rather than comparison with one expected diff.

### Safe failure

Learners must be free to test hypotheses, make mistakes, reset the lab, and see
the consequences without affecting real users or infrastructure.

### Progressive independence

Guided scenarios teach investigation techniques. Later scenarios remove hints
and increase system ambiguity.

### Explainable evaluation

Feedback must show which evidence and outcomes affected the score. A learner
should understand how to improve.

## Initial product boundary

The first release is a solo incident-training platform. It does not initially
attempt to provide full production observability, Kubernetes simulation,
multiplayer incident command, or arbitrary customer repositories.

The first vertical slice is a background worker that stops processing jobs
after an incorrect Redis configuration change.

