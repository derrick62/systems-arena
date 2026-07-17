# Operations

Monitor API availability, request failures, database pool health, Socket.IO connections, incident event delivery, action failure rates, evaluation latency, and migration status.

Operational checks:

- `/health/live` returns success for process liveness.
- `/health/ready` returns success only when required dependencies are available.
- Scenario publication and learner incident smoke tests pass after deployment.
- Audit events exist for sensitive admin and learner workspace actions.
- Database backups are recent and restore tests are recorded.

For an outage, preserve timestamps and request IDs, identify affected incident sessions, stop unsafe actions if needed, restore the required dependency, verify incident state consistency, communicate impact, and record corrective work.
