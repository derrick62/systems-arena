---
status: canonical
owner: architecture
last_verified: 2026-07-14
---

# State ownership

This reference explains which component is authoritative when state disagrees.

| State | Authority | Cache/projection | Restart behavior |
|---|---|---|---|
| User identity, roles, auth version | MySQL | Access-token claims | Reloaded from MySQL; stale tokens are rejected |
| Refresh sessions | MySQL plus HttpOnly cookie token | Browser cookie | Durable until revoked or expired |
| Sessions, rounds, lives, winners | MySQL | React and Socket payloads | Startup recovery restores active round scheduling |
| Official submissions and results | MySQL | Arena result state | Durable |
| Production submission jobs | Redis/BullMQ | Queue health view | Survive API restart |
| Inline submission jobs | API process memory | None | Lost on process exit; development only |
| Lobby presence and challenges | API memory | Browser lobby state | Lost on API restart; Redis adapter only transports events |
| Socket user/session rooms | Socket.io process; Redis adapter across instances | Client connection | Rejoined after reconnect |
| Round countdown display | MySQL timestamps | Browser timer | Recalculated from server state |
| Curriculum and reference data | MySQL | Short-lived application cache | Reloaded after restart or invalidation |
| Problem execution bundles | MySQL | Problem execution cache | Reloaded after restart or invalidation |
| Notifications and audit records | MySQL | Browser lists/unread count | Durable |
| Page loading and editor state | Browser memory | React state | Lost unless explicitly persisted |

## Rules

- Never resolve a match from browser state alone.
- Never treat a Socket event as durable proof when MySQL disagrees.
- In-memory locks reduce duplicate work but database constraints and transactions enforce correctness.
- Local caches may improve reads but must have an explicit mutation-driven invalidation owner.
- Multi-instance operation requires Redis-backed job processing and cross-instance Socket delivery; it does not make in-memory lobby state globally authoritative by itself.

