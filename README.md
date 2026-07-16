# Systems Arena

Systems Arena is a hands-on training platform where software engineers practise
debugging, incident response, and the safe maintenance of realistic software
systems.

The project was forked from LiveCode Arena so it can reuse mature platform
foundations such as authentication, role-based administration, realtime
communication, background jobs, audit logging, code editing, database
migrations, tests, and deployment tooling. Competitive coding functionality is
still present during the transition and will be removed incrementally.

## Project status

| Area | Current state |
|---|---|
| Product stage | Foundation and domain transition |
| Current runtime | Verified inherited LiveCode Arena baseline |
| Target experience | Solo systems-debugging and incident-response labs |
| First vertical slice | Diagnose and restore a failed background worker |
| Source baseline | LiveCode Arena commit `6fff506c395d8ea345fae43a21cb86fbaca138f3` |
| Baseline tag | `livecode-arena-fork-baseline` |

The current application still behaves primarily like LiveCode Arena. Documents
marked **Target design** describe intended Systems Arena behavior; documents
marked **Current implementation** describe code that exists today.

## Product direction

A learner should be able to:

1. Select a realistic incident scenario.
2. Assess its symptoms and operational impact.
3. Inspect code, logs, service health, configuration, and system history.
4. Record and test hypotheses.
5. Apply a safe mitigation or fix.
6. Verify that the system has recovered without regressions.
7. Submit a root-cause report and receive structured feedback.

The first release focuses on solo training. Collaborative incident response,
competitive modes, company-specific scenarios, and author marketplaces are
later possibilities.

## Repository structure

```text
backend/             Express API, services, jobs, persistence, and tests
frontend/            React/Vite application
cpp-runner-service/  Inherited isolated C++ execution service
shared/              Shared execution utilities
piston/              Inherited Piston source pending removal review
docs/                Product, architecture, planning, and operational truth
```

## Documentation

Start with [the documentation index](./docs/README.md).

Important foundation documents:

- [Product vision](./docs/PRODUCT_VISION.md)
- [Canonical roadmap](./docs/product/ROADMAP.md)
- [MVP scope](./docs/product/MVP_SCOPE.md)
- [Removal and reuse matrix](./docs/planning/REMOVAL_AND_REUSE_MATRIX.md)
- [Phase 0 baseline](./docs/planning/PHASE_0_BASELINE.md)
- [Fork decision record](./docs/decisions/ADR-0001-FORK-LIVECODE-ARENA.md)
- [Fork provenance](./docs/history/FORK_BASELINE.md)

## Baseline verification

The inherited baseline was verified on July 16, 2026:

```text
Backend:  59 suites, 284 tests passed
Frontend: production build passed
Runner:   syntax checks passed
```

Commands:

```bash
cd backend
npm test -- --runInBand --coverage=false

cd ../frontend
npm run build

cd ../cpp-runner-service
npm run check
```

## Development posture

- Keep the application runnable throughout the transition.
- Introduce replacement domain boundaries before deleting inherited ones.
- Remove features in small, dependency-aware increments.
- Judge incident resolutions by observable system outcomes, not one exact patch.
- Update documentation in the same change as architecture or behavior.
- Preserve inherited history, but never present it as current Systems Arena truth.
