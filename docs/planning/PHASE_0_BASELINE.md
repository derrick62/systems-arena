# Phase 0: fork baseline

Status: Current implementation  
Owner: Engineering  
Last verified: July 16, 2026

## Purpose

Create an independent Systems Arena repository with an auditable, working
LiveCode Arena baseline before product transformation begins.

## Source evidence

| Field | Value |
|---|---|
| Source project | LiveCode Arena |
| Source repository | `https://github.com/derrick62/LiveCode-Arena.git` |
| Source branch | `main` |
| Source commit | `6fff506c395d8ea345fae43a21cb86fbaca138f3` |
| Source working tree | Clean |
| Systems Arena baseline tag | `livecode-arena-fork-baseline` |

The inherited `origin` remote was removed after cloning so the new repository
cannot accidentally push Systems Arena changes into LiveCode Arena.

## Verification evidence

### Backend

Command:

```bash
cd backend
npm test -- --runInBand --coverage=false
```

Result: 59 suites passed; 284 tests passed.

### Frontend

Command:

```bash
cd frontend
npm run build
```

Result: Vite production build completed successfully.

### Isolated C++ runner

Command:

```bash
cd cpp-runner-service
npm run check
```

Result: all configured Node syntax checks passed.

### Documentation checker

Command:

```bash
cd backend
npm run docs:check
```

Result: the inherited checker runs, but currently reports missing canonical
metadata in eight inherited LiveCode Arena documents:

- `docs/architecture/ARENA_LIFECYCLE.md`
- `docs/architecture/EXECUTION_PIPELINE.md`
- `docs/architecture/STATE_OWNERSHIP.md`
- `docs/reference/ENVIRONMENT.md`
- `docs/reference/ERROR_CODES.md`
- `docs/reference/SOCKET_EVENTS.md`
- `docs/testing/ARENA_E2E.md`
- `docs/operations/INCIDENT_RUNBOOKS.md`

These documents describe inherited behavior and will be classified, replaced,
or updated as their domains are reviewed. This is tracked baseline debt, not a
regression introduced by the fork.

### Dependency installation

Fresh `npm ci` installation succeeds for the backend and frontend. The backend
installation reports eight audit findings: one low, five moderate, and two
high. Dependency remediation is deferred to a dedicated audited upgrade change
so the fork baseline remains behaviorally comparable.

## Phase acceptance

- [x] Source working tree verified clean
- [x] Exact source commit recorded
- [x] Backend baseline tests passed
- [x] Frontend baseline build passed
- [x] Runner checks passed
- [x] Independent project directory created
- [x] Inherited remote detached
- [x] Fork baseline tagged
- [x] Documentation foundation created
- [x] Fresh dependency installation completed
- [x] Renamed baseline tests and build passed
- [ ] Inherited documentation metadata debt resolved
- [ ] Inherited dependency audit findings triaged
- [ ] Systems Arena remote configured

The remote remains intentionally unset until a dedicated repository exists.
