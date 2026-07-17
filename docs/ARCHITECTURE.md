# Architecture

Systems Arena is a React frontend backed by an Express API, MySQL persistence, Socket.IO live updates, and optional Redis-backed Socket.IO fan-out.

## Bounded contexts

- Identity and account security: registration, login, refresh tokens, legal acceptance, account management.
- Scenario catalog: versioned scenario definitions, evidence sources, actions, recovery checks, and publication workflow.
- Incident runtime: isolated learner session state and deterministic scenario simulation.
- Investigation: notes, hypotheses, evidence, and chronological timeline.
- Controlled workspace: allowlisted configuration, commands, queries, restarts, and audited outcomes.
- Evaluation and progression: recovery verification, resolution reports, scoring, feedback, competency evidence, and history.
- Administration: scenario lifecycle, user oversight, notifications, deletion requests, and audit logs.

## Runtime flow

```text
React client -> Express API -> domain services -> MySQL
       |             |
       +--Socket.IO--+-- optional Redis adapter
                         |
                  incident live events
```

The API owns lifecycle transitions. The browser renders current state and requests actions but cannot declare recovery or completion independently. Scenario runtime data is scoped to an incident session. Every learner intervention is validated and audited.

## Health

`/health/live` proves the process is running. `/health/ready` checks required dependencies. Redis is optional unless the deployment uses multiple API instances.
