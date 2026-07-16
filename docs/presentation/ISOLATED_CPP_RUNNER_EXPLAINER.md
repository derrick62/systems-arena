# Isolated C++ Runner Explainer

This document helps explain and defend the isolated C++ runner during the final presentation. It focuses on why the runner exists, how it is built, how requests flow through it, what security boundaries it provides, and what tradeoffs remain.

## Short Explanation

The isolated C++ runner is a small service whose only job is to compile and run C++ submissions outside the main backend process.

It exists because user-submitted code is untrusted. If the main backend compiled and executed that code directly, a bad submission could get too close to application secrets, database credentials, Redis credentials, source code, and user data.

In the current deployment, the runner is also a practical alternative to relying on Piston. Piston remains a valid provider for teams that can self-host it or have authorized API access, but this project's free-tier Render setup does not self-host Piston and cannot assume free public Piston API access.

## Why It Was Created

The runner was created to solve three project-specific problems:

1. **Safety:** Keep untrusted C++ code away from the main API server.
2. **Deployment practicality:** Provide a C++ execution path that works in the current free-tier Render setup without depending on public Piston access.
3. **Control:** Keep the execution contract narrow, predictable, and tuned to LiveCode Arena's current C++-first product.

Use this phrasing with the panel:

> The runner is not meant to replace Piston as a general multi-language judge. It is a focused C++ execution service built for this project's current constraints. It gives the platform a practical, isolated execution boundary while keeping Piston available as an optional provider for environments that can self-host or access it.

## Where It Lives

Main files:

| File | Responsibility |
|------|----------------|
| `cpp-runner-service/src/server.js` | HTTP server, auth, validation, rate limiting, health routes, `/execute`. |
| `cpp-runner-service/src/runner/execute.js` | Main compile/run orchestration. |
| `cpp-runner-service/src/runner/compile.js` | Calls `g++` with timeout and sanitizes compiler errors. |
| `cpp-runner-service/src/runner/filesystem.js` | Creates and removes per-run temporary directories. |
| `cpp-runner-service/src/runner/harnessAdapter.js` | Builds executable C++ source for function-style or script-style problems. |
| `cpp-runner-service/src/runner/normalize.js` | Normalizes output and sanitizes error paths. |
| `shared/execution/cppFunctionHarness.js` | Shared helper that wraps user functions into executable C++ test harnesses. |
| `shared/execution/normalize.js` | Shared normalization and error-sanitization helpers. |
| `backend/execution_engine/providers/isolatedCppProvider.js` | Backend-side provider that sends execution requests to the runner. |
| `cpp-runner-service/Dockerfile` | Container image with Node, `g++`, non-root runner user, and health check. |

## High-Level Architecture

```text
Frontend submit / run
  -> Backend controller
  -> executionEngineService
  -> isolatedCppProvider
  -> HTTP POST /execute
  -> isolated C++ runner
  -> compile with g++
  -> run binary against test cases
  -> return normalized result
  -> backend returns or emits result
```

The runner does not talk to MySQL, Redis, Socket.io, or the frontend. The backend loads the problem and test cases, then sends only the source code, problem metadata, selected test cases, options, and a correlation ID.

## Request Flow In Detail

### 1. The Backend Chooses The Provider

The backend routes execution through `executionEngineService`.

Current default:

```env
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
```

The backend provider is `backend/execution_engine/providers/isolatedCppProvider.js`.

It does the following:

- rejects non-C++ requests
- loads the problem and test cases from the backend cache/database path
- separates visible and secret test cases
- sends a request to `${ISOLATED_CPP_RUNNER_URL}/execute`
- includes `x-runner-api-key` when `RUNNER_API_KEY` is configured
- applies backend timeout handling
- classifies runner errors into clear codes

### 2. The Runner Receives The Request

The runner exposes:

| Endpoint | Purpose |
|----------|---------|
| `GET /health/live` | Confirms the process is alive. |
| `GET /health/ready` | Confirms the runner is ready and shows whether auth is required. |
| `POST /execute` | Compiles and runs C++ submissions. |

For `POST /execute`, `server.js` checks:

- request method and path
- runner API key when `NODE_ENV=production` or `REQUIRE_RUNNER_API_KEY=true`
- request rate limit
- request body size
- required JSON fields
- language is `cpp`
- problem metadata exists
- test cases exist and do not exceed `MAX_TEST_CASES`

### 3. The Runner Creates A Temporary Run Directory

`filesystem.js` creates a unique directory under the OS temp folder:

```text
livecode_cpp_<uuid>
```

This gives each submission its own working directory and reduces accidental collisions between concurrent runs.

After execution, the directory is removed in a `finally` block.

### 4. The Runner Builds Executable C++ Source

The runner supports two problem formats:

| Format | Meaning |
|--------|---------|
| `function` | User submits a function; the system wraps it in a generated `main`. |
| `script` | User submits a full program; input is passed through stdin. |

For function-style problems, the runner uses `shared/execution/cppFunctionHarness.js` to generate a C++ harness.

Example conceptually:

```cpp
// user code
int add(int a, int b) {
  return a + b;
}

// generated main
int main(int argc, char** argv) {
  int caseIndex = argc > 1 ? atoi(argv[1]) : 0;
  switch (caseIndex) {
    case 0: {
      auto result = add(1, 2);
      printResult(result);
      return 0;
    }
  }
}
```

This lets the runner compile once, then run the binary for each test case by passing the case index.

### 5. The Runner Compiles With `g++`

`compile.js` calls:

```text
g++ solution.cpp -o solution -std=c++17 -O2 -Wall
```

Limits:

- compile timeout defaults to `10000ms`
- compiler errors are sanitized so internal temp paths are not exposed
- failed compilation returns `SYNTAX_ERROR`

### 6. The Runner Executes Test Cases

`execute.js` runs the compiled binary against test cases.

For function-style problems:

```text
./solution 0
./solution 1
./solution 2
```

For script-style problems:

```text
input_data -> stdin -> ./solution
```

Execution controls:

- run timeout defaults to `3000ms`
- output size limit defaults to `10240` bytes
- max test cases defaults to `50`
- max parallel tests is configurable
- environment passed to the child process is empty
- visible tests are run first
- secret tests may be skipped when visible tests fail, depending on options

### 7. The Runner Normalizes Results

The runner returns application-level statuses:

| Runner Status | Meaning |
|---------------|---------|
| `CORRECT` | All judged tests passed. |
| `WRONG_ANSWER` | At least one judged test failed. |
| `SYNTAX_ERROR` | Compilation failed. |
| `RUNTIME_ERROR` | Program crashed or exited incorrectly. |
| `TIME_LIMIT_EXCEEDED` | Program exceeded the run timeout. |
| `SYSTEM_ERROR` | Runner/platform failure. |

Visible test results are returned to the frontend. Secret test counts are included, but secret test details are not exposed.

## Security Boundaries

The runner improves security by separating untrusted execution from the main application.

### Boundary 1: Separate Service

The runner is a separate process/service from the backend. It does not need:

- database credentials
- Redis credentials
- JWT secrets
- email provider keys
- frontend secrets
- admin secrets

This reduces the damage if a submission behaves badly.

### Boundary 2: API Key Protection

In production mode, `POST /execute` requires:

```http
x-runner-api-key: <RUNNER_API_KEY>
```

The backend and runner share this secret. Direct public requests without the key are rejected.

### Boundary 3: Request Limits

The runner enforces:

- max request body size
- max code size
- max test case count
- per-client rate limit

This protects against oversized requests and repeated abuse.

### Boundary 4: Compile And Run Limits

The runner enforces:

- compile timeout
- run timeout
- output size limit
- bounded parallelism

This prevents many infinite-loop and output-flood cases from tying up the runner indefinitely.

### Boundary 5: Container Boundary

The Docker image:

- uses `node:18-bookworm-slim`
- installs only needed compiler tooling
- runs as a non-root `runner` user
- uses `dumb-init`
- exposes only port `4010`

The local Compose setup strengthens this with:

- dropped Linux capabilities
- `no-new-privileges`
- PID limit
- memory limit
- CPU limit
- read-only filesystem
- executable tmpfs for temporary compile/run workspace

## What The Runner Does Not Guarantee

Be honest about this.

The runner is an improvement, not a perfect sandbox.

It does not by itself provide:

- full microVM-level isolation
- complete syscall filtering
- perfect protection against every kernel/container escape
- multi-language execution
- Piston-level package/runtime management
- private networking on the current free-tier public runner model

Use this phrasing:

> The runner reduces risk by isolating execution away from the main backend and limiting requests, runtime, output, and container privileges. It is appropriate for this project's controlled-beta scope, but stronger public production would require private networking, stronger sandboxing such as seccomp/cgroups/microVMs, deeper monitoring, and more load testing.

## Why Not Just Use The Backend To Run C++?

Because the backend holds sensitive application responsibilities:

- authentication
- database access
- user/session data
- admin operations
- Redis/queue connection
- Socket.io state
- application secrets

Running untrusted C++ inside that same process or host increases risk. A separate runner narrows the blast radius.

## Why Not Just Use Piston?

Piston is a valid and respected execution engine, but the current project constraints matter.

The public Piston API is not freely available. Production use requires either:

- authorized public API access, or
- self-hosting Piston.

This project's current free-tier Render deployment does not self-host Piston. The isolated C++ runner is a practical C++-specific solution that fits the project's deployment constraints.

Use this answer:

> Piston remains supported as an optional provider. The isolated runner exists because this project needed a production path that works under current hosting constraints without depending on public Piston access.

## Tradeoffs

| Decision | Benefit | Tradeoff |
|----------|---------|----------|
| Build focused C++ runner | Fits project needs and deployment constraints | Not a full multi-language engine |
| Separate runner service | Keeps untrusted code away from backend secrets | Adds another deployed service |
| Public Render runner protected by key | Works on constrained/free hosting | Private networking would be stronger |
| Compile once, run many cases | More efficient than compiling per test | Requires generated harness logic |
| Visible-first execution | Faster feedback and avoids exposing secret tests unnecessarily | Secret tests may be skipped after visible failure |
| Docker container | Practical isolation boundary | Not as strong as microVM/specialized sandboxing |

## How To Explain It In The Presentation

A simple 60-second explanation:

> The isolated C++ runner is a separate service responsible only for C++ execution. The backend loads the problem and test cases, sends code to the runner with a shared API key, and the runner compiles the code with `g++`, runs it against visible and secret tests under time and output limits, then returns a normalized result. This design keeps untrusted code away from the main backend, database, Redis, JWT secrets, and admin logic. It was created because Piston is only practical when self-hosted or authorized, while this project needed a deployable C++ execution path on the current free-tier setup.

## Likely Panel Questions

### Is the isolated runner original work?

Answer:

> The general idea of isolated code execution is not original; it is a common online judge pattern. What is mine is the project-specific runner service, backend provider integration, request contract, harness adaptation, result normalization, and deployment configuration for LiveCode Arena.

### Is it as powerful as Piston?

Answer:

> No. Piston is broader and supports many languages and runtime management. This runner is intentionally narrower: C++ only, built for this project's current requirements.

### Is it secure enough?

Answer:

> It is safer than running submissions inside the backend and suitable for controlled beta. It separates secrets, uses a non-root Docker container, requires an API key, applies request/time/output limits, and restricts container privileges. For large public production, I would add stronger sandboxing, private networking, monitoring, and more load testing.

### Why does it need `RUNNER_API_KEY`?

Answer:

> The runner can be publicly reachable on free hosting. The shared key ensures only the backend can call `/execute`. Health endpoints can remain public for monitoring, but actual execution requires authentication.

### What happens if code has an infinite loop?

Answer:

> Each run has a timeout. If the program exceeds the configured limit, the child process is killed and the result becomes `TIME_LIMIT_EXCEEDED`.

### What happens if the code prints too much output?

Answer:

> The runner tracks output size. If output exceeds the configured byte limit, the process is killed and the result is treated as an execution failure.

### What happens to secret tests?

Answer:

> The backend sends visible and secret tests, but the runner only returns visible test details. Secret test counts are reported without exposing secret inputs or expected outputs.

### What would you improve later?

Answer:

> I would move the runner to private networking, add stronger OS-level sandboxing, expand observability, add more execution metrics, and consider self-hosted Piston if multi-language support becomes a priority.

## Final Defense Statement

Use this if asked to justify the runner:

> The isolated C++ runner was created because the project needed a safe and deployable C++ execution path under real hosting constraints. It does not claim to be a universal judge like Piston. It is a focused service that separates untrusted execution from the main application, applies practical limits, protects the execution endpoint with a shared key, and returns normalized results that fit LiveCode Arena's practice and arena workflows.
