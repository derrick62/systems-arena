---
status: canonical
owner: backend-realtime
last_verified: 2026-07-14
verified_against:
  - backend/socket/socketHandler.js
  - backend/queues/submissionQueue.js
  - backend/services/submissionProgressService.js
---

# Socket event reference

All connections are authenticated. User-targeted events use `user:{userId}` rooms, match events use `session:{sessionId}`, and lobby presence uses the `lobby` room. MySQL remains authoritative; reconnect and HTTP status recovery repair missed events.

## Connection and telemetry

| Event | Direction | Purpose |
|---|---|---|
| `socket:rate_limited` | Server → client | Socket event-rate ceiling was exceeded |
| `telemetry:socket_ack` | Client → server | Acknowledges an issued realtime event for delivery measurement |

## Lobby

| Event | Direction | Purpose |
|---|---|---|
| `lobby:join` | Client → server | Join authenticated lobby presence |
| `lobby:leave` | Client → server | Leave lobby presence |
| `lobby:heartbeat` | Client → server | Refresh presence without rebroadcasting the lobby |
| `lobby:players` | Server → lobby | Authoritative in-process presence projection |
| `lobby:challenge` | Client → server | Challenge an available user |
| `lobby:challenge_received` | Server → target | Deliver a pending challenge |
| `lobby:challenge_response` | Client → server | Accept or decline an issued challenge |
| `lobby:challenge_declined` | Server → challenger | Target declined |
| `lobby:challenge_expired` | Server → challenger | Pending challenge timed out |
| `lobby:challenge_failed` | Server → client | Challenge was invalid, stale, or unavailable |
| `lobby:solo` | Client → server | Request a solo competitive session |

## Match lifecycle

| Event | Direction | Purpose |
|---|---|---|
| `match:create` | Client → server | Create a match from validated lobby state |
| `match:created` | Server → participant | Match identity and initial state |
| `match:start_countdown` | Server → participant | Transient start countdown |
| `match:join_room` | Client → server | Authorised participant joins session room |
| `match:submitted` | Client → server | Inform opponent that an accepted attempt was submitted |
| `match:opponent_submitted` | Server → opponent | Opponent-status projection only; not judge authority |
| `match:round_ended` | Server → session | Durable round outcome projection |
| `match:forfeit` | Client → server | Request participant forfeit |
| `match:forfeited` | Server → session | Authoritative forfeit outcome |
| `match:opponent_forfeited` | Server → participant | Compatibility/user-facing forfeit notification |
| `match:opponent_disconnected` | Server → session | Reconnect grace started |
| `match:opponent_reconnected` | Server → session | Grace timer cancelled after valid rejoin |
| `match:error` | Server → client | Match operation failed |

## Submission execution

| Event | Direction | Purpose |
|---|---|---|
| `submission:progress` | Server → user | `queued`, `compiling`, `running`, `judging`, `complete`, or `failed` stage |
| `submission:result` | Server → user | Official judge result and performance fields |

`submission:result` is recoverable through `/api/submissions/:id/status`. `match:round_ended` is recoverable through authoritative match state. Clients must reject payloads for stale session, round, or submission identity.

