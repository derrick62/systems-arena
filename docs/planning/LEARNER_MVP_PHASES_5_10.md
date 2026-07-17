# Learner MVP: Phases 5–10

Status: Current implementation  
Last verified: July 17, 2026

## Complete learner loop

The first Worker Queue Outage scenario now supports the full learner journey: retained runtime evidence, controlled investigation and mitigation, a durable notebook, recovery verification, structured reporting and evaluation, and evidence-backed competency progress.

## Phase outcomes

| Phase | Implemented outcome |
|---:|---|
| 5 | Structured logs, health, metrics, configuration and deployment events; filtering, correlation IDs, retained replay, Socket.IO delivery, and polling gap recovery |
| 6 | Allowlisted configuration changes, commands and aggregate query; worker restart; server-side ownership checks; rejection and mutation audit records |
| 7 | Persistent hypotheses, notes, evidence references, hints, and action timeline |
| 8 | Idempotent checks for worker connectivity, queue drain, 25 original orders, three probe orders, duplicates, dependency health, and a durable three-second stability window |
| 9 | Retry-safe structured resolution report, observable-action feedback, five-dimension evaluation, and deterministic session replay |
| 10 | Durable evidence-linked competency records, incident history, emerging/developing/proficient levels, confidence limits, and gap-based recommendations |

## Safety boundary

The learner can only change `QUEUE_REDIS_PORT`, run four named commands, and execute one documented aggregate query. The backend ignores client attempts to select arbitrary processes, paths, tables, commands, or configuration keys. Every accepted and rejected action is recorded.

This local embedded runtime executes no arbitrary learner code. Public hosting still requires the hardened container provider and Phase 13 threat-model work.

Evidence is real with respect to the embedded runtime state: it is emitted from provisioning, configuration, health, queue, and controlled-action mutations and retained under the runtime identity. It is not container stdout from a production runtime provider; that distinction remains governed by ADR-0004.

## Completion path

1. Inspect evidence and confirm the Redis port mismatch.
2. Change `QUEUE_REDIS_PORT` from `6380` to `6379`.
3. Run `worker:restart`, or use the bounded `worker:rollback` action to restore the known-good port and restart in one audited step.
4. Run recovery checks.
5. Submit all required report sections.
6. Review the evaluation and Activity competency history.

## Verification

Run `npm run smoke:learner` from `backend/` to create a disposable learner, complete the full MySQL-backed scenario, assert evidence, verification, evaluation, and four competency records, then remove the fixture.
