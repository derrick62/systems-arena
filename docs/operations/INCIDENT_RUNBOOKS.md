# Platform incident runbooks

## API unavailable

Check process health, port ownership, startup logs, environment validation, and database reachability. Restart only after identifying whether the failure is process-local or dependency-driven.

## Database unavailable

Stop migrations and state-changing operations, verify credentials/network/TLS, restore connectivity, then check migration ledger and recent incident writes before reopening traffic.

## Realtime updates delayed

Confirm Socket.IO connectivity and configured origins. In multi-instance deployments, verify Redis adapter connectivity. REST state remains authoritative; reconnect clients and validate event catch-up.

## Incorrect learner runtime state

Do not edit incident rows ad hoc. Capture the session ID, timeline, actions, and scenario version; reproduce against the same version; then use a reviewed repair procedure with an audit record.
