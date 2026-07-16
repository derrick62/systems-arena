# Language Support

LiveCode Arena is intentionally **C++-first** in the current v6/v7 baseline.

The active execution path is:

```text
frontend submission
  -> backend services/executionEngineService.js
  -> configured provider
  -> Piston or isolated C++ runner
  -> C++ compile/run boundary
```

## Supported Language

| Language | Status | Runtime |
|----------|--------|---------|
| C++ | Production-supported | Piston `gcc=10.2.0` and/or isolated C++ runner |

`SUPPORTED_LANGUAGES=cpp` should remain the production default until the platform has full content, harness, UI, and judging coverage for another language.

## Execution Providers

The backend supports these provider names:

| Provider | Use |
|----------|-----|
| `piston` | General-purpose Piston execution |
| `isolated_cpp` | C++-specific isolated runner service |
| `native_cpp` | Development-only local fallback |
| `auto` | Tries providers in `EXECUTION_PROVIDER_ORDER` |

## Local C++ Setup

The default local setup uses the isolated C++ runner. Piston is optional and only needed when testing the `piston` provider.

```bash
docker compose up -d --build mysql redis phpmyadmin isolated-cpp-runner
```

Backend environment:

```env
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=http://localhost:4010
RUNNER_API_KEY=local-dev-runner-secret
```

Verify readiness through the API:

```bash
curl http://localhost:5000/health/ready
```

The readiness check confirms database access, Redis/queue availability, configured execution providers, and worker visibility.

## Problem Format

Problems can be authored as either:

| Format | Use When |
|--------|----------|
| `script` | The learner writes a full `main()` program and reads from stdin |
| `function` | The learner implements a function and the platform harness calls it |

Every production-quality problem should include:

- Visible test cases for learner feedback
- Secret test cases for judging credibility
- Tags for filtering and analytics
- A learning goal
- A hint
- An explanation
- Appropriate difficulty, XP, points, and estimated time

## Adding Another Language Later

Do not simply expose a new language in the UI. A language is ready only when all of these are done:

- Execution provider installed/configured and verified in `/health/ready`
- Harnesses added under `backend/execution_engine/harnesses/<language>/`
- Provider mapping translates the language to the correct runtime or runner behavior
- Admin problem tooling supports authoring and previewing the language
- Practice and Arena editors select the right Monaco language mode
- Seed data includes real problems and tests in the new language
- End-to-end tests cover practice and competition submissions

Until then, C++ remains the only supported production language.
