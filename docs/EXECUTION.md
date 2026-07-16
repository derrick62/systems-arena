# Execution

> For the authoritative submission-stage, capacity, and latency contract, see [Execution Pipeline](./architecture/EXECUTION_PIPELINE.md). For competitive recovery and state, see [Arena Lifecycle](./architecture/ARENA_LIFECYCLE.md).

LiveCode Arena is C++-first. User code is untrusted, so production execution must happen outside the Node API process.

## Current Model

The backend uses a provider router:

```text
frontend
  -> backend API
  -> executionEngineService.run(...)
  -> selected provider
  -> external execution service
  -> normalized result
```

Supported backend provider names:

| Provider | Role |
|----------|------|
| `piston` | General-purpose Piston execution provider for environments with authorized public API access or a self-hosted Piston service |
| `isolated_cpp` | C++-specific isolated runner service |
| `native_cpp` | Local native C++ runner for development only |

`local_cpp` is accepted as a legacy alias and normalizes to `native_cpp`.

The previous direct Python subprocess execution stack is no longer part of the active backend. Historical notes may still mention it, but current execution flows only through the provider router above.

## Configuration

| Variable | Purpose |
|----------|---------|
| `EXECUTION_ENGINE` | `piston`, `isolated_cpp`, `native_cpp`, or `auto` |
| `EXECUTION_PROVIDER_ORDER` | Comma-separated fallback order used only when `EXECUTION_ENGINE=auto` |
| `SUPPORTED_LANGUAGES` | Production-supported languages; currently `cpp` |
| `PISTON_API_URL` | Piston API base URL, including `/api/v2` |
| `ISOLATED_CPP_RUNNER_URL` | Isolated runner base URL, without `/execute` or `/health/*` |
| `ISOLATED_CPP_RUNNER_TIMEOUT_MS` | Backend timeout for runner calls |
| `RUNNER_API_KEY` | Shared secret sent from backend to runner |
| `ALLOW_NATIVE_CPP_RUNNER` | Allows native local runner in development |
| `ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION` | Explicit break-glass override for production native runner |

Recommended local development:

```env
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=http://localhost:4010
RUNNER_API_KEY=local-dev-runner-secret
ALLOW_NATIVE_CPP_RUNNER=true
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false
```

Recommended production:

```env
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
ISOLATED_CPP_RUNNER_TIMEOUT_MS=30000
RUNNER_API_KEY=<strong-shared-secret>
ALLOW_NATIVE_CPP_RUNNER=false
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false
```

`render.yaml` currently configures the backend for the isolated C++ runner only. Add Piston to `EXECUTION_PROVIDER_ORDER` only when `PISTON_API_URL` points to an authorized public Piston API or a self-hosted Piston service.

## Provider Behavior

Fallback is allowed only for provider availability failures, such as:

- Piston unavailable
- Piston timeout
- isolated runner unavailable
- isolated runner timeout

Fallback must not happen for user-code results:

- syntax error
- wrong answer
- runtime error
- time limit exceeded caused by submitted code
- unsupported language

This keeps judging deterministic. A broken submission should not be retried against another provider in search of a better result.

## Piston

Piston remains a valid provider, but it is optional for this project's current deployment.

The official Piston README states that the public Piston API is no longer freely available to the public as of February 15, 2026, and that users without API authorization can run their own open-source Piston instance. In this project, the current free-tier Render deployment does not rely on authorized public Piston access or a self-hosted Piston service. The isolated C++ runner is therefore the practical production path for now.

Use Piston when you can self-host it in development or production, or when you have authorized API access. In that case, set `PISTON_API_URL` and choose either `EXECUTION_ENGINE=piston` or `EXECUTION_ENGINE=auto` with `EXECUTION_PROVIDER_ORDER=isolated_cpp,piston` or `piston,isolated_cpp`, depending on the intended priority.

Start local Piston:

```bash
docker compose up -d piston
```

Install the C++ runtime:

```bash
node piston/cli/index.js -u http://localhost:2000 ppman install gcc=10.2.0
```

Verify:

```bash
curl http://localhost:2000/api/v2/runtimes
```

The runtimes response should include C++ through `gcc=10.2.0`.

## Isolated C++ Runner

The isolated runner lives in `cpp-runner-service/`. It exposes:

| Endpoint | Access |
|----------|--------|
| `GET /health/live` | Public liveness |
| `GET /health/ready` | Public readiness |
| `POST /execute` | Requires `x-runner-api-key` |

Start with Docker Compose:

```bash
docker compose up -d --build isolated-cpp-runner
curl http://localhost:4010/health/ready
```

Run syntax checks:

```bash
cd cpp-runner-service
npm run check
```

The runner should receive only runner-specific environment variables. Do not give it database credentials, JWT secrets, Redis credentials, frontend secrets, or email/API provider keys.

The compatible production image runs both the Node service and submitted
binaries under the same non-root `runner` identity. The Node supervisor bounds
wall time and stdout, while Docker Compose can bound the container's processes,
memory, CPU, capabilities, and writable filesystem. These controls are useful
for controlled academic use but do not form a robust hostile-code sandbox.

Keep the service controlled/private until the hosting layer denies outbound
network access and provides stronger per-submission isolation, such as a
disposable container or microVM.

## Native C++ Runner

`native_cpp` compiles and executes C++ from the backend environment. It is convenient for local development but unsafe as a normal production model because user code runs too close to application secrets.

Production blocks `native_cpp` unless `ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=true` is deliberately set.

## Result Contract

Providers normalize their output into application statuses such as:

| Status | Meaning |
|--------|---------|
| `CORRECT` | All judged tests passed |
| `WRONG_ANSWER` | At least one judged test failed |
| `SYNTAX_ERROR` | Compile failure |
| `RUNTIME_ERROR` | Runtime failure |
| `TIME_LIMIT_EXCEEDED` | Execution exceeded time limit |
| `UNSUPPORTED_LANGUAGE` | Language is not enabled |
| `SYSTEM_ERROR` | Provider or platform failure |

Provider result metadata should include the engine/provider and correlation details where available so production logs can be traced.

## Regular Execution Test Matrix

Run these after provider, harness, runner, or deployment changes:

| Case | Expected Result |
|------|-----------------|
| Correct C++ solution | `CORRECT` |
| Syntax error | `SYNTAX_ERROR`, no fallback |
| Wrong answer | `WRONG_ANSWER`, no fallback |
| Runtime error | `RUNTIME_ERROR`, no fallback |
| Infinite loop | `TIME_LIMIT_EXCEEDED`, no fallback |
| Piston unavailable in auto mode | fallback to `isolated_cpp` if configured and ready |
| Direct public runner `/execute` without key | `RUNNER_UNAUTHORIZED` |

## Related Files

| File | Purpose |
|------|---------|
| `backend/config/env.js` | Execution environment validation and defaults |
| `backend/services/executionEngineService.js` | Provider selection and fallback logic |
| `backend/execution_engine/providers/` | Provider implementations |
| `backend/execution_engine/pistonService.js` | Piston execution implementation |
| `backend/execution_engine/cppRunner.js` | Native local C++ fallback |
| `cpp-runner-service/` | Isolated C++ runner |
| `shared/execution/` | Shared harness and normalization helpers |
| `render.yaml` | Current hosted execution topology |
