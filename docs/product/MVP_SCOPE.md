# MVP scope

Status: Target design  
Owner: Product and engineering  
Accepted: July 16, 2026

## Objective

Prove that a learner can investigate and restore one realistic failing system
and receive useful feedback on both the outcome and investigation process.

## Required journey

1. Register or log in.
2. View the engineer dashboard.
3. select an available scenario.
4. Read the incident briefing.
5. Start an isolated incident session.
6. Inspect logs, health, configuration, code, and system events.
7. Record at least one hypothesis.
8. Apply a controlled mitigation or fix.
9. Run recovery verification.
10. Submit a root-cause report.
11. Receive structured evaluation and a session timeline.

## First scenario

### Worker queue outage

Orders continue to enter the API, but a background worker no longer processes
them after a configuration change.

Expected learner outcomes:

- Distinguish healthy API intake from failed asynchronous processing.
- Use queue depth and worker logs as evidence.
- Identify an incorrect Redis connection configuration.
- Restore the worker safely.
- Verify that pending jobs drain.
- Verify that no duplicate orders are created.
- Explain root cause, impact, mitigation, and prevention.

## Required product surfaces

- Authentication and account recovery
- Engineer dashboard
- Scenario catalogue
- Scenario briefing
- Incident workspace
- Investigation notebook and hypotheses
- Controlled actions or terminal
- Verification controls
- Resolution report
- Evaluation summary
- Minimal administrator scenario visibility

## Required platform capabilities

- Reproducible scenario state
- Fault injection
- Timestamped action tracking
- Structured logs and system events
- Health and recovery assertions
- Session reset and cleanup
- Evaluation against observable outcomes
- Auditability for administrative changes

## Explicitly out of scope

- Multiplayer incident response
- Public competitive leaderboards
- Company repository ingestion
- Kubernetes-cluster simulation
- Full Grafana, Prometheus, or commercial APM emulation
- Scenario marketplace
- Interview-proctoring features
- General-purpose arbitrary command execution
- Multiple polished scenarios before the first vertical slice is validated

## MVP success criteria

- A learner can complete the full journey without manual operator intervention.
- The same scenario can be reset and replayed deterministically.
- Evaluation distinguishes recovery, diagnosis, verification, and reporting.
- At least three technically valid investigation paths are supported.
- Unsafe or incomplete recovery is detected by hidden health assertions.
- The application remains deployable and documented.

