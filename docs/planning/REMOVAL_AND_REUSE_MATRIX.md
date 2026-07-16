# Removal and reuse matrix

Status: Target design  
Owner: Engineering  
Last reviewed: July 16, 2026

This matrix guides the transition. A `Retire` decision authorizes investigation
and planned removal, not immediate deletion.

| Inherited capability | Decision | Systems Arena direction |
|---|---|---|
| Authentication and refresh sessions | Retain | Engineer identity and secure sessions |
| Account recovery and security | Retain | Preserve mature account controls |
| Legal acceptance and privacy controls | Retain and revise | Update product-specific language later |
| Role and permission system | Transform | Learner, author, reviewer, operator roles |
| Admin audit logs | Retain | Scenario and operational mutation history |
| Notifications | Transform | Incident alerts, feedback, and announcements |
| React/Vite application shell | Retain | New product routes and navigation |
| Monaco editor | Retain | Code and configuration inspection/editing |
| Socket.io | Transform | Live logs, health changes, and collaboration later |
| MySQL migration system | Retain | Scenario and incident-session persistence |
| Redis and BullMQ | Retain | Scenario lifecycle and simulated worker jobs |
| Health and telemetry services | Transform | Lab runtime and dependency health |
| Lobby and player challenges | Retire | No MVP equivalent |
| Matchmaking | Retire | No MVP equivalent |
| Arena rounds and lives | Retire | Replace with incident lifecycle |
| Elo and competitive results | Retire | Replace with competency evidence |
| Practice curriculum | Retire | Replace with scenario catalogue and paths |
| Coding problems and test cases | Transform then retire | Scenario definitions and recovery assertions |
| Submission queue | Transform | Resolution evaluation and lab operations |
| Reward and XP model | Defer decision | Possible competency progression later |
| Competitive leaderboards | Retire | Team or learning comparisons are later work |
| Isolated C++ runner | Defer decision | Keep until scenario command boundary is designed |
| Piston source tree | Planned removal | No known MVP requirement |
| Render/Vercel deployment files | Retain and revise | Adapt after the runtime boundary is known |
| Existing automated test structure | Retain | Replace domain-specific tests incrementally |

## Removal order

1. Hide and replace player navigation and routes.
2. Introduce the scenario and incident-session domain.
3. Remove lobby challenges and matchmaking.
4. Remove arena round and match-result behavior.
5. Remove practice curriculum behavior.
6. Remove competitive scoring and rewards after dependencies are mapped.
7. Remove unused execution providers and vendored Piston.
8. Simplify deployment configuration around the scenario runtime.

## Safety rule

Each removal must trace and address:

- frontend routes and components;
- API routes and controllers;
- domain services and models;
- Socket.io events and timers;
- jobs and queues;
- database tables and migrations;
- automated tests;
- documentation and environment variables; and
- deployment dependencies.

