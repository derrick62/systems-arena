# LiveCode Arena Execution Service Design

**Document type:** Product and engineering blueprint  
**Target system:** LiveCode Arena Execution Service  
**Primary languages:** C++ and Java  
**Status:** Design proposal / implementation guide  
**Prepared for:** LiveCode Arena, but written so future contributors can reuse or extend it  
**Date:** 2026-06-06

---

## How I Understand the Goal

LiveCode Arena currently has or is moving toward an isolated C++ runner. The next step is not simply to make that runner execute more languages. The goal is to turn it into a dedicated execution service: a separate product-grade component that can safely compile, run, judge, observe, and report code submissions for LiveCode Arena.

The intended system should feel closer to the role played by Judge0 or Piston, but narrower and more focused. It does not need to support dozens of languages at first. It should support C++ and Java well, with clear boundaries, documented behavior, predictable results, and strong isolation. It should be usable inside LiveCode Arena, but not so tightly coupled that another developer could not deploy or improve it later.

The important shift is this:

```text
Old mindset: A runner that executes code.
New mindset: A controlled execution platform for untrusted code.
```

A runner is mostly a script. An execution service is a system. It has a public API, a job model, sandboxes, language profiles, security rules, health checks, logs, metrics, queues, limits, failure handling, and operational procedures.

---

## What This Document Covers

This document explains how to design and implement a professional C++ and Java execution service. It covers architecture, API design, language handling, sandboxing, resource limits, security, judging, deployment, observability, testing, limitations, and a practical roadmap.

It is written for LiveCode Arena, but the design is intentionally reusable. A future developer should be able to read this document and understand what the service is, why it exists, how it works, what must be protected, and how to improve it.

---

## Core Product Definition

The LiveCode Arena Execution Service is a backend service responsible for safely compiling and running user-submitted code against provided test cases.

It should accept execution jobs from a trusted backend, run those jobs in isolated environments, enforce limits, collect outputs, compare results, and return structured execution results.

It should not own user authentication, problem authoring, classroom logic, match logic, scoring rules, or frontend behavior. Those belong to the main LiveCode Arena backend.

The execution service should focus on one thing:

```text
Given source code, language, input, expected behavior, and limits, return a safe, structured execution result.
```

---

## Why This Must Be Treated as a Product

Running untrusted code is one of the riskiest features a platform can offer. A normal backend accepts data. An execution service accepts instructions and runs them.

That changes the risk profile completely.

A normal bad request might cause a validation error. A bad code submission can try to consume all CPU, allocate all memory, spawn many processes, flood output, read files, access the network, exploit the compiler, abuse the runtime, or attempt to escape the sandbox.

That means the service must be designed with the assumption that some code will be malicious, even if most students are innocent.

A professional execution service should therefore be:

- isolated from the main backend;
- disposable if compromised;
- strict about time, memory, process, file, and output limits;
- observable through logs, metrics, and health checks;
- consistent in compiler/runtime versions;
- documented enough for future maintainers;
- tested with hostile submissions, not only normal submissions.

---

## Goals

The first goal is safe execution of C++ and Java submissions for LiveCode Arena. The service should compile and run submitted programs without exposing the main application server, database, Redis, secrets, source code, or other users' submissions.

The second goal is predictable judging. Given the same source code, input, compiler version, runtime version, and limits, the service should behave consistently.

The third goal is professional integration. The main backend should communicate with the execution service through a stable API or queue contract, not through ad-hoc scripts.

The fourth goal is future extensibility. C++ and Java should be implemented as language profiles. If Python, JavaScript, Go, or Rust are added later, the architecture should not need to be redesigned from scratch.

The fifth goal is maintainability. A future developer should be able to understand how the service works, reproduce it locally, test it, deploy it, and troubleshoot it.

---

## Non-Goals for the First Version

The first professional version should not attempt to become a full Judge0 clone.

It should not support dozens of languages. It should not support arbitrary multi-file projects unless LiveCode Arena truly needs them. It should not support internet access from submitted code. It should not support custom user-defined checkers at the beginning. It should not expose itself directly to the public frontend.

It should also not pretend that Docker alone makes execution safe. Containers are useful, but professional safety comes from layered controls.

---

## Recommended High-Level Architecture

The system should be split into separate responsibilities.

```text
Frontend
   |
   v
LiveCode Arena Backend
   |
   |  authenticated internal request or queue job
   v
Execution Service API / Job Receiver
   |
   v
Execution Queue
   |
   v
Execution Worker(s)
   |
   v
Sandbox Orchestrator
   |
   v
Language Runtime Image
   |
   v
Structured Result
   |
   v
LiveCode Arena Backend
   |
   v
Frontend / Socket.io / Admin Dashboard
```

The frontend should never call the execution service directly. The main backend should remain the trusted gatekeeper. It validates users, problems, sessions, rate limits, and authorization before sending jobs to the execution service.

The execution service should not need full user data. It only needs enough metadata to run and trace a job.

---

## Main Components

### LiveCode Arena Backend

The backend owns user authentication, problem data, test cases, session state, practice mode, competitive mode, admin rules, scoring, and persistence.

It should send execution jobs to the execution service. It should not compile or run user code locally.

### Execution Service API

The API receives jobs from the backend. It validates the request shape, checks service-level limits, assigns an execution ID, and either runs the job directly for small synchronous usage or places it into a queue.

For production, the queue-based model is preferred.

### Execution Queue

The queue protects the worker from being overwhelmed. It allows concurrency control, retries for infrastructure errors, cancellation, and better scaling.

Redis-backed queues are suitable for the early version because LiveCode Arena already uses Redis.

### Execution Worker

The worker performs the actual compile and run lifecycle. It should be stateless except for temporary workspaces. If a worker dies, jobs should either fail safely or be retried according to strict rules.

### Sandbox Orchestrator

This is the part that creates and destroys isolated environments. In the first version, this can be Docker with hardened settings. Later versions can use gVisor, Firecracker, Kubernetes RuntimeClass, or a dedicated sandboxing system.

### Language Runtime Images

Each language should have a versioned image. For example:

```text
livecode/cpp-gcc:13
livecode/java-openjdk:21
```

Images should be built ahead of time. The service should not install compilers during job execution.

### Result Store

The main backend can store final submission results. The execution service may also keep short-lived execution records for operations and debugging, but it should avoid storing user code longer than necessary unless there is a deliberate audit or moderation reason.

### Observability Layer

The service should expose logs, metrics, health checks, and execution traces. A professional service must be diagnosable when something fails.

---

## Recommended Deployment Topology

The safest topology is to keep the execution service separate from the main backend.

```text
Vercel Frontend
     |
     v
Render / App Backend
     |
     v
Private Execution API or Redis Queue
     |
     v
Dedicated Runner Host / VM / Kubernetes Node
```

The runner host should be treated as a dangerous zone. It should not contain production database credentials. It should not contain frontend build secrets. It should not run the main backend. It should not mount application source code. It should not expose Docker control to untrusted containers.

The ideal runner host is disposable. If it becomes suspicious, it should be possible to destroy and recreate it without losing important application data.

---

## Why the Runner Should Not Live Inside the Main Backend

The main backend handles trusted application logic. The execution service handles untrusted code. Mixing those two increases blast radius.

If code execution happens inside the backend service and something goes wrong, the same process or host may expose application secrets, database credentials, JWT secrets, Redis credentials, source code, logs, and user data.

A professional architecture separates these concerns.

The backend should say:

```text
Please execute this job under these limits and return the result.
```

The execution service should say:

```text
I executed the job inside a controlled sandbox and here is the structured result.
```

---

## Execution Lifecycle

A complete execution flow should look like this:

```text
Receive job
Validate job shape
Normalize language and limits
Create execution ID
Create temporary workspace
Compile source in compile sandbox
If compile fails, return compilation_error
For each test case:
    Create fresh run sandbox
    Provide stdin
    Execute program with limits
    Capture stdout and stderr
    Enforce output limit while streaming
    Enforce wall time, CPU, memory, process, and file limits
    Destroy run sandbox
    Compare output with expected output
Aggregate test results
Delete temporary workspace
Return structured result
Log execution metadata
Emit metrics
```

The compile sandbox and run sandbox should be separate because compilation is also attackable. Template-heavy C++ code can abuse compile time and memory. Java compilation can also consume resources.

For stronger isolation, each test case should run in a fresh sandbox. This prevents one test from contaminating another through files or process state.

---

## API Design

### Internal Authentication

The execution service should not be public. The main backend should authenticate to it using an internal API key, mTLS, private networking, or signed job tokens.

At minimum, require an internal header:

```http
X-Execution-Service-Key: <secret>
```

This secret should not be exposed to the frontend.

### Submit Execution Job

```http
POST /v1/executions
Content-Type: application/json
Authorization: Bearer <internal-token>
```

Example request:

```json
{
  "request_id": "req_01JZ...",
  "submission_id": "sub_123",
  "problem_id": "prob_456",
  "language": "cpp",
  "source": "#include <iostream>\nint main(){ std::cout << \"Hello\"; }",
  "entrypoint": "main",
  "tests": [
    {
      "test_id": "t1",
      "stdin": "",
      "expected_stdout": "Hello",
      "visibility": "sample"
    }
  ],
  "limits": {
    "compile_timeout_ms": 8000,
    "run_timeout_ms": 2000,
    "memory_mb": 128,
    "stdout_kb": 64,
    "stderr_kb": 32,
    "process_limit": 64
  },
  "judge": {
    "mode": "trim_trailing_whitespace"
  }
}
```

Example response for synchronous mode:

```json
{
  "execution_id": "exec_01JZ...",
  "status": "accepted",
  "language": "cpp",
  "compile": {
    "status": "success",
    "time_ms": 421,
    "stderr": ""
  },
  "summary": {
    "passed": 1,
    "failed": 0,
    "total": 1
  },
  "tests": [
    {
      "test_id": "t1",
      "status": "passed",
      "stdout": "Hello",
      "stderr": "",
      "exit_code": 0,
      "time_ms": 18,
      "memory_kb": 2400
    }
  ]
}
```

For asynchronous mode, the initial response can be:

```json
{
  "execution_id": "exec_01JZ...",
  "status": "queued"
}
```

Then the backend can poll or receive a worker callback.

### Get Execution Result

```http
GET /v1/executions/:execution_id
```

This endpoint should only be accessible to trusted backend services, not ordinary frontend users.

### Cancel Execution

```http
POST /v1/executions/:execution_id/cancel
```

Cancellation is useful for competitive mode when a match ends, a user disconnects, or a submission becomes irrelevant.

### Health Endpoints

```http
GET /health/live
GET /health/ready
GET /health/deep
```

`/health/live` should answer whether the service process is alive.

`/health/ready` should answer whether the service can accept jobs.

`/health/deep` can compile and run a tiny known-safe program to prove the sandbox, compiler, and runtime are functional. This endpoint should be protected or rate-limited because it performs actual work.

---

## Standard Result Statuses

Use consistent statuses across languages.

```text
queued
running
accepted
wrong_answer
compilation_error
runtime_error
time_limit_exceeded
memory_limit_exceeded
output_limit_exceeded
security_violation
internal_error
cancelled
```

`accepted` means all required tests passed.

`wrong_answer` means the program ran successfully but output comparison failed.

`compilation_error` means the source failed to compile.

`runtime_error` means the program crashed, exited with a non-zero code, or failed during execution.

`time_limit_exceeded` means the process exceeded allowed execution time.

`memory_limit_exceeded` means the process exceeded memory limits.

`output_limit_exceeded` means stdout or stderr grew beyond allowed limits.

`security_violation` means the sandbox blocked behavior that violates policy.

`internal_error` means the execution service failed, not necessarily the submitted code.

---

## Language Profile Model

C++ and Java should not be hard-coded through scattered conditionals. Each language should have a profile.

A language profile defines:

```text
language ID
display name
version
source file naming rule
compile command
run command
default limits
allowed judge modes
container image
workspace layout
output handling rules
runtime-specific security notes
```

Example conceptual profile:

```json
{
  "id": "cpp",
  "display_name": "C++",
  "version": "GCC 13 / C++17",
  "image": "livecode/cpp-gcc:13",
  "source_file": "main.cpp",
  "binary_file": "main",
  "compile": ["g++", "main.cpp", "-std=c++17", "-O2", "-pipe", "-o", "main"],
  "run": ["./main"],
  "limits": {
    "compile_timeout_ms": 8000,
    "run_timeout_ms": 2000,
    "memory_mb": 128
  }
}
```

Example Java profile:

```json
{
  "id": "java",
  "display_name": "Java",
  "version": "OpenJDK 21",
  "image": "livecode/java-openjdk:21",
  "source_file": "Main.java",
  "compile": ["javac", "Main.java"],
  "run": ["java", "-Xmx128m", "-XX:ActiveProcessorCount=1", "Main"],
  "limits": {
    "compile_timeout_ms": 10000,
    "run_timeout_ms": 3000,
    "memory_mb": 256
  }
}
```

---

# C++ Handling

## C++ Source Expectations

For the first version, require a single source file:

```text
main.cpp
```

Require that the submitted program contains `int main()`.

Input should come from `stdin`. Output should go to `stdout`. Error output should go to `stderr`.

Avoid supporting arbitrary file input/output in the first version unless a problem explicitly needs it.

## Compiler Version

Pick one official compiler version and document it. For example:

```text
GCC 13 with C++17
```

or:

```text
GCC 14 with C++20
```

The exact choice matters less than consistency. Students should know which standard they are coding against.

## Compiler Command

A reasonable first command is:

```bash
g++ main.cpp -std=c++17 -O2 -pipe -Wall -Wextra -o main
```

For beginner-facing practice, warnings should not necessarily fail compilation. If you want warnings to fail in certain challenges, that should be a problem-level option.

Be careful with `-static`. Static linking can make binaries larger and may increase compilation time. It can be useful for portability in some judge systems, but if the binary runs inside the same controlled image where it was compiled, dynamic linking is acceptable.

## C++ Compile Risks

C++ compilation can be abused. Template metaprogramming and huge generated code can consume CPU and memory during compilation.

Therefore, compilation must have:

```text
compile timeout
compile memory limit
compiler stderr cap
source size limit
workspace size limit
```

Do not assume only runtime needs limits.

## C++ Runtime Risks

A submitted C++ program can attempt to:

- run forever;
- allocate memory endlessly;
- write huge output;
- create files;
- spawn processes;
- call `system()`;
- read container files;
- attempt network activity;
- exploit native syscalls;
- crash intentionally;
- trigger undefined behavior.

These should not be handled by trying to scan the source code for forbidden words. Source scanning is easy to bypass and causes false positives. The sandbox must enforce the rules at runtime.

## Recommended C++ Limits

Initial default values:

```text
source size: 64 KB
compile timeout: 8 seconds
run timeout per test: 2 seconds
memory: 128 MB
stdout: 64 KB
stderr: 32 KB
process limit: 32 or 64
network: disabled
filesystem: temporary only
```

These values can be adjusted per problem, but the platform should have absolute maximums.

## C++ Workspace Layout

Each job should use a temporary workspace:

```text
/workspace
  main.cpp
  main
/tmp
```

The workspace should be deleted after execution.

The compiled binary should never be reused across users unless there is a carefully designed cache. Avoid caching in the first version.

---

# Java Handling

## Java Source Expectations

For the first version, require a single source file:

```text
Main.java
```

Require a public class named:

```java
public class Main
```

The entry point should be:

```java
public static void main(String[] args)
```

Input should come from `System.in`. Output should go to `System.out`. Error output should go to `System.err`.

This keeps the student experience simple and avoids classpath/project complexity at the beginning.

## Java Version

Pick one JDK version and document it. A practical choice is:

```text
OpenJDK 21
```

Java 21 is a long-term support release and is a good professional default.

## Java Compile Command

```bash
javac Main.java
```

Compilation should happen inside a sandbox with its own timeout and memory limit.

## Java Run Command

A reasonable first command is:

```bash
java -Xmx128m -XX:ActiveProcessorCount=1 Main
```

The `-Xmx` value should align with the memory limit given to the container. Leave enough room for JVM overhead. If the container memory is 256 MB, the heap might be 128 MB or 160 MB, not the full 256 MB.

## Java Security Model

Do not rely on Java's old Security Manager as the main sandbox. OpenJDK JEP 411 deprecated the Security Manager for removal. The correct professional direction is to isolate Java code outside the JVM using containers, hardened runtimes, microVMs, cgroups, seccomp, and host-level policies.

This means Java should be treated like C++ from a security perspective:

```text
Untrusted code must be isolated by the operating environment, not trusted because it runs inside a managed runtime.
```

## Java Runtime Risks

Java submissions can attempt to:

- run forever;
- allocate heap memory endlessly;
- create many threads;
- use reflection;
- spawn processes through `ProcessBuilder` or `Runtime.exec`;
- write huge output;
- read files;
- attempt network access;
- call `System.exit`;
- consume CPU through recursion or tight loops.

The service should handle these through container/runtime limits, not through source scanning.

## Java-Specific Limits

Java may need slightly higher memory and time defaults than C++ because JVM startup and runtime overhead are higher.

Initial defaults:

```text
source size: 64 KB
compile timeout: 10 seconds
run timeout per test: 3 seconds
container memory: 256 MB
JVM heap: 128 MB
stdout: 64 KB
stderr: 32 KB
process/thread control: enforced by container and runtime limits
network: disabled
filesystem: temporary only
```

## Java Workspace Layout

```text
/workspace
  Main.java
  Main.class
/tmp
```

If later you support multiple classes, you can allow additional `.java` files, but the first version should remain single-file.

---

# Sandboxing and Security

## Threat Model

The execution service must assume that submitted code may be malicious.

The attacker may try to:

```text
consume CPU
consume memory
fill disk
create many processes or threads
produce infinite output
read files
access network
escape the container
access environment variables
access cloud metadata endpoints
access Redis or database credentials
interfere with other submissions
exploit compiler/runtime vulnerabilities
cause denial of service
hide malicious behavior in normal-looking code
```

The system must also assume that some failures will be accidental. A beginner may write an infinite loop without meaning harm. The service should handle both accidental and deliberate misuse the same way: safely.

## Core Security Principle

Security should be layered.

No single mechanism is enough. Docker alone is not enough. Source scanning is not enough. Timeouts alone are not enough. A professional execution service combines multiple protections.

The baseline layers should be:

```text
separate runner host
short-lived sandbox per execution
non-root user
no network
read-only filesystem
temporary writable workspace
resource limits
process limits
output limits
seccomp
capability dropping
no Docker socket exposure
no secrets in runtime containers
queue-based concurrency control
structured logs and alerts
```

## Container Hardening Baseline

A conceptual Docker run command for execution should look like this:

```bash
docker run --rm \
  --network none \
  --memory 128m \
  --memory-swap 128m \
  --cpus 0.5 \
  --pids-limit 64 \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,size=64m \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --security-opt seccomp=default \
  --user 1000:1000 \
  --workdir /workspace \
  livecode/cpp-gcc:13
```

This is a starting point, not the final security story.

## Important Docker Rules

Never run user code in a privileged container.

Never mount the Docker socket into a container that handles untrusted code.

Never put production secrets into the execution container.

Never run submitted code as root.

Never give the sandbox access to the host filesystem.

Never allow unlimited CPU, memory, disk, processes, or output.

Never depend on frontend-side validation for execution safety.

## Network Isolation

The default policy should be:

```text
No network access for submitted code.
```

This prevents code from contacting external services, scanning private networks, attacking your infrastructure, leaking data, or abusing your host as a network proxy.

If networked problems are ever needed, they should run in a separate product mode with stronger controls and very careful design.

## Filesystem Isolation

The runtime filesystem should be as small as possible.

The submitted program should only see:

```text
/workspace
/tmp
```

The base filesystem should be read-only where possible. Writable space should be limited through tmpfs or controlled mounts.

The workspace should be unique per execution and deleted after use.

## Secrets Isolation

Execution containers should not receive:

```text
database URLs
Redis URLs
JWT secrets
API keys
cloud provider credentials
GitHub tokens
Render/Vercel tokens
.env files
production source code
```

Even environment variables should be minimal and non-sensitive.

## Process and Thread Limits

C++ can attempt fork bombs. Java can attempt thread explosions.

Use process limits and container-level controls. For Docker, use `--pids-limit`. On Linux, also consider cgroups and `ulimit` where appropriate.

## Output Limits

Output must be capped while streaming. Do not wait for the program to finish before checking output size.

If stdout exceeds the allowed limit, stop the execution and return:

```text
output_limit_exceeded
```

Do the same for stderr.

## Time Limits

Use wall-clock timeouts from outside the process. Do not depend on the submitted program to cooperate.

Each stage needs its own timeout:

```text
queue timeout
compile timeout
run timeout per test
overall job timeout
cleanup timeout
```

## Memory Limits

Use container memory limits and runtime-specific limits.

For C++, container memory may be the main limit.

For Java, use both container memory and JVM heap limits:

```bash
java -Xmx128m -XX:ActiveProcessorCount=1 Main
```

The JVM heap should be lower than the container limit to leave room for JVM overhead.

## Seccomp, AppArmor, SELinux, and Capabilities

Use Linux security mechanisms where available.

Docker's default seccomp profile is a useful baseline. Later, create a custom seccomp profile for the execution workload.

Drop all unnecessary capabilities.

Use AppArmor or SELinux profiles on hosts that support them.

## Stronger Isolation Options

Docker is the practical first step, but for public multi-user untrusted execution, consider stronger isolation over time.

| Option | Strength | Complexity | Suggested Use |
|---|---:|---:|---|
| Hardened Docker | Medium | Low/Medium | MVP and controlled early production |
| Docker + gVisor | Higher | Medium | Stronger container isolation for untrusted code |
| Firecracker microVMs | Very high | High | Serious multi-tenant execution at scale |
| Kubernetes + RuntimeClass | Medium/High | High | Larger deployments with orchestration |
| nsjail/isolate-style sandboxes | Medium/High | Medium/High | Competitive programming style isolation |

For LiveCode Arena, the recommended path is:

```text
Start with hardened Docker.
Move to gVisor when the service becomes public or more heavily used.
Consider Firecracker only when scale and risk justify the operational complexity.
```

---

# Judging and Output Comparison

## Judge Modes

The first version should support simple judge modes.

```text
exact
trim_trailing_whitespace
ignore_extra_whitespace
floating_point_tolerance
```

Start with `exact` and `trim_trailing_whitespace`. Add more only when needed.

## Exact Match

The output must match expected output exactly.

This is strict but predictable.

## Trim Trailing Whitespace

This mode ignores trailing spaces and trailing newlines.

It is friendlier for beginners.

## Ignore Extra Whitespace

This mode treats consecutive whitespace as equivalent.

Useful for problems where spacing is not important.

## Floating Point Tolerance

This mode compares numeric output within an allowed tolerance.

Example:

```json
{
  "mode": "floating_point_tolerance",
  "absolute_tolerance": 0.000001,
  "relative_tolerance": 0.000001
}
```

## Custom Checkers

Custom checkers are powerful but should not be part of the first version. A custom checker is itself code that must be executed safely. That creates another sandbox problem.

Add custom checkers only after the core engine is stable.

---

# Test Case Handling

## Public and Hidden Tests

LiveCode Arena can support both public sample tests and hidden judge tests.

The execution service does not need to know the educational meaning of each test. It only needs visibility metadata so the backend knows what can be shown to the user.

Example:

```json
{
  "test_id": "hidden_3",
  "stdin": "10\n",
  "expected_stdout": "55\n",
  "visibility": "hidden"
}
```

The execution result can include full details for backend/admin, while the frontend only displays what the user is allowed to see.

## Test Isolation

Each test case should ideally run in a fresh sandbox.

This prevents code from passing or failing because of leftover files or state from earlier tests.

## Stop-on-First-Failure vs Run-All

Support both policies.

```text
stop_on_first_failure: true
```

is faster and suitable for competitive mode.

```text
stop_on_first_failure: false
```

is better for learning mode because students get more feedback.

---

# Queue and Worker Design

## Why Use a Queue

Without a queue, many submissions can overload the execution host at the same time.

A queue allows the service to control concurrency.

Example policy:

```text
maximum queued jobs: 100
maximum active compile jobs: 2
maximum active run jobs: 4
maximum jobs per user per minute: controlled by backend
```

## Job States

```text
created
queued
running_compile
compile_failed
running_tests
completed
failed_internal
cancelled
expired
```

## Retries

Do not retry normal user-code failures.

Retry only infrastructure failures, such as:

```text
worker crashed before starting job
container engine temporarily unavailable
result callback failed
```

Do not retry:

```text
wrong answer
compilation error
time limit exceeded
memory limit exceeded
runtime error
```

## Idempotency

Every job should have an idempotency key, usually based on submission ID and attempt number.

This prevents duplicate execution if the backend retries a request.

## Cancellation

The worker should support cancelling queued or running jobs.

This matters for competitive mode when a match ends or a newer submission replaces an older one.

---

# Observability and Operations

## Structured Logs

Every execution should produce structured logs.

Example fields:

```json
{
  "level": "info",
  "event": "execution_completed",
  "execution_id": "exec_123",
  "submission_id": "sub_456",
  "language": "cpp",
  "status": "accepted",
  "compile_time_ms": 421,
  "total_run_time_ms": 38,
  "tests_total": 5,
  "tests_passed": 5,
  "worker_id": "worker-a",
  "timestamp": "2026-06-06T09:00:00Z"
}
```

Do not log full source code by default.

## Metrics

Track at least:

```text
jobs received
jobs queued
jobs running
jobs completed
jobs failed internally
average compile time
average run time
p95 execution time
compilation error rate
runtime error rate
timeout rate
memory limit rate
queue length
worker availability
container startup failures
sandbox cleanup failures
```

## Health Checks

Use three levels.

```text
/health/live
```

The service process is alive.

```text
/health/ready
```

The service can accept jobs. It has required dependencies and workers available.

```text
/health/deep
```

The service can compile and run a tiny program inside the sandbox.

## Admin Dashboard

LiveCode Arena's admin operations page should eventually show:

```text
execution service status
worker count
queue depth
recent failure rate
P95 execution time
compiler/runtime versions
last deep health check
recent internal errors
language availability
```

This makes the execution engine visible as a real subsystem, not a black box.

---

# Data Model Suggestions

The main backend can store submission data. The execution service can store operational execution data, or return it to the backend to store.

## ExecutionJob

```text
id
request_id
submission_id
problem_id
language
source_hash
limits
judge_mode
status
created_at
started_at
completed_at
```

## ExecutionAttempt

```text
id
execution_job_id
worker_id
sandbox_id
compile_status
run_status
internal_error
created_at
completed_at
```

## TestCaseResult

```text
id
execution_job_id
test_id
status
stdout_preview
stderr_preview
exit_code
time_ms
memory_kb
output_truncated
visibility
created_at
```

## LanguageRuntime

```text
id
language
display_name
version
image
compiler_command
run_command
default_limits
enabled
created_at
updated_at
```

---

# Language Runtime Images

## C++ Image

Example Dockerfile:

```dockerfile
FROM gcc:13-bookworm

RUN useradd -m -u 1000 runner
WORKDIR /workspace
USER runner
```

The real production image should be pinned carefully and rebuilt through CI.

## Java Image

Example Dockerfile:

```dockerfile
FROM eclipse-temurin:21-jdk

RUN useradd -m -u 1000 runner
WORKDIR /workspace
USER runner
```

## Image Versioning

Do not use floating tags like `latest` in production.

Use explicit runtime versions:

```text
livecode/cpp-gcc:13.2
livecode/java-openjdk:21.0
```

Track which runtime version was used for each submission.

## Image Security

Images should be scanned during CI. They should not include unnecessary tools. They should not include secrets. They should be rebuilt when base images receive security updates.

---

# Source Validation

Source validation should protect service resources, not pretend to be a security boundary.

Validate:

```text
source is present
source is valid text
source size is within limit
language is supported
number of test cases is within limit
stdin size is within limit
expected output size is within limit
limits do not exceed platform maximums
```

Avoid relying on forbidden keyword checks like:

```text
ban system
ban fork
ban Runtime.exec
```

Such checks are easy to bypass and can block legitimate learning examples. The sandbox should enforce behavior.

---

# Rate Limiting and Abuse Control

The main backend should handle user-level rate limits.

The execution service should handle service-level limits.

Backend examples:

```text
submissions per user per minute
submissions per match per minute
submissions per IP per minute
maximum concurrent submissions per user
```

Execution service examples:

```text
maximum queued jobs
maximum active jobs
maximum job payload size
maximum tests per job
maximum source size
maximum total stdin size
```

---

# Error Handling

## User-Code Errors vs Service Errors

Keep these separate.

A compilation error is not a service failure. A wrong answer is not a service failure. A time limit exceeded result is not a service failure.

A service failure is when the engine itself cannot perform its job.

Examples of service failures:

```text
container engine unavailable
sandbox creation failed
worker crashed
runtime image missing
cleanup failed
internal timeout before code started
queue unavailable
```

These should return `internal_error` and be visible in operations logs.

## Error Output Truncation

Compiler errors and runtime stderr should be truncated.

Recommended caps:

```text
compiler stderr: 16 KB
runtime stderr: 32 KB
stdout: 64 KB
```

The response should include:

```json
{
  "stderr_truncated": true
}
```

when truncation occurs.

---

# Professional Testing Strategy

## Normal Functional Tests

Test that simple valid programs work.

C++ hello world:

```cpp
#include <iostream>
int main() {
    std::cout << "Hello";
}
```

Java hello world:

```java
public class Main {
    public static void main(String[] args) {
        System.out.print("Hello");
    }
}
```

## Compilation Error Tests

C++ syntax error should return `compilation_error`.

Java syntax error should return `compilation_error`.

## Wrong Answer Tests

A program that runs successfully but prints wrong output should return `wrong_answer`.

## Timeout Tests

C++:

```cpp
int main() {
    while (true) {}
}
```

Java:

```java
public class Main {
    public static void main(String[] args) {
        while (true) {}
    }
}
```

Expected:

```text
time_limit_exceeded
```

## Memory Abuse Tests

C++:

```cpp
#include <vector>
int main() {
    std::vector<int> v;
    while (true) v.resize(v.size() + 1000000);
}
```

Java:

```java
import java.util.*;
public class Main {
    public static void main(String[] args) {
        ArrayList<byte[]> list = new ArrayList<>();
        while (true) list.add(new byte[1024 * 1024]);
    }
}
```

Expected:

```text
memory_limit_exceeded
```

## Output Flood Tests

C++:

```cpp
#include <iostream>
int main() {
    while (true) std::cout << "x";
}
```

Java:

```java
public class Main {
    public static void main(String[] args) {
        while (true) System.out.print("x");
    }
}
```

Expected:

```text
output_limit_exceeded
```

## Process Abuse Tests

C++ process-spawning attempts should be blocked or limited.

Java `ProcessBuilder` attempts should fail because the sandbox has no useful network/tools and process creation is limited.

## Network Abuse Tests

Programs attempting to connect to external services should fail.

Expected:

```text
runtime_error
```

or:

```text
security_violation
```

The exact result depends on how the sandbox reports the failure.

## Filesystem Tests

Programs should not be able to read host files or write outside allowed temporary directories.

## Cleanup Tests

After execution, the workspace and containers should be gone.

No submission should leave files that affect later submissions.

---

# CI/CD Requirements

The execution service should have its own repository or clearly separated directory.

CI should run:

```text
unit tests
API contract tests
language profile tests
sandbox policy tests
malicious submission tests
Docker image build tests
linting
security scanning
```

Do not deploy a new runtime image without running the engine test suite.

---

# Deployment Environments

## Local Development

Local development can use Docker directly.

Developers should be able to run:

```bash
npm run dev
npm run test
npm run build:images
npm run health:deep
```

or equivalent commands depending on the chosen language/framework.

## Staging

Staging should mirror production as closely as possible.

Use staging runtime images, staging API keys, and staging queues.

Run deep health checks and malicious test submissions before production deployment.

## Production

Production should run on a dedicated host or cluster that supports the required isolation features.

Avoid platforms that do not allow proper sandbox control. Many simple PaaS providers are good for normal web apps but awkward for secure nested code execution.

The production runner should be:

```text
isolated from main backend
restricted by firewall/private networking
monitored
rebuildable
patched regularly
configured with least privilege
```

---

# Hosting Limitations to Understand

This is one of the most important practical realities.

Many managed platforms do not allow secure nested container execution. Some do not allow Docker-in-Docker. Some do not allow custom kernel features. Some do not allow gVisor or Firecracker. Some make it difficult to enforce low-level limits.

For a serious execution service, you may eventually need:

```text
a dedicated VM
a VPS with Docker and cgroups
a Kubernetes node pool configured for sandbox workloads
a cloud environment that supports gVisor or Firecracker-style isolation
```

The main LiveCode Arena backend can remain on Render or a similar platform, but the execution service may need different infrastructure.

---

# Recommended Implementation Roadmap

## Phase 0: Design Lock-In

Before coding, decide:

```text
API contract
result statuses
C++ version
Java version
default limits
synchronous vs asynchronous mode
Docker vs gVisor target
deployment host
logging format
```

This phase prevents messy rewrites later.

## Phase 1: C++ Professional Baseline

Upgrade the current C++ runner into a service.

Implement:

```text
POST /v1/executions
C++ language profile
compile sandbox
run sandbox
strict limits
no network
non-root user
read-only filesystem where possible
stdout/stderr caps
structured result model
basic health endpoints
malicious test suite
```

This phase proves the architecture.

## Phase 2: Java Support

Add Java as a second language profile.

Implement:

```text
Main.java single-file model
OpenJDK image
javac compile step
java run step with -Xmx
Java-specific timeout/memory defaults
Java malicious tests
```

Do not rely on Java Security Manager. Use external isolation.

## Phase 3: Queue and Worker Model

Add asynchronous execution.

Implement:

```text
Redis queue
worker concurrency limits
job states
idempotency keys
cancellation
retry policy for infrastructure failures
backend polling or callback
```

This phase makes the service reliable under load.

## Phase 4: Observability and Admin Integration

Implement:

```text
structured logs
metrics
queue depth
worker status
runtime version reporting
admin operations dashboard data
health/deep endpoint
failure summaries
```

This phase makes the service maintainable.

## Phase 5: Security Hardening

Add:

```text
custom seccomp profile
AppArmor or SELinux where available
image scanning
dependency scanning
host patching procedure
sandbox escape monitoring
private networking
runner host lockdown
```

## Phase 6: Stronger Isolation

Evaluate gVisor or Firecracker.

Move from hardened Docker to stronger isolation when:

```text
the platform has real public users
usage increases
competitive mode becomes active
risk tolerance decreases
institutional use begins
```

---

# Suggested Repository Structure

```text
execution-service/
  README.md
  docs/
    architecture.md
    security-model.md
    api-contract.md
    language-profiles.md
    operations.md
  src/
    api/
    queue/
    workers/
    sandbox/
    languages/
      cpp/
      java/
    judging/
    observability/
    config/
  images/
    cpp-gcc/
      Dockerfile
    java-openjdk/
      Dockerfile
  tests/
    unit/
    integration/
    malicious/
    fixtures/
  scripts/
    build-images.sh
    run-deep-health.sh
    cleanup-sandboxes.sh
  docker-compose.yml
  .env.example
```

---

# Configuration Model

Use environment variables for deployment-level settings.

Example:

```env
EXECUTION_SERVICE_PORT=8080
EXECUTION_INTERNAL_API_KEY=change-me
EXECUTION_QUEUE_URL=redis://localhost:6379
EXECUTION_MAX_ACTIVE_JOBS=4
EXECUTION_MAX_QUEUE_SIZE=100
CPP_IMAGE=livecode/cpp-gcc:13
JAVA_IMAGE=livecode/java-openjdk:21
DEFAULT_CPP_MEMORY_MB=128
DEFAULT_JAVA_MEMORY_MB=256
DEFAULT_CPP_TIMEOUT_MS=2000
DEFAULT_JAVA_TIMEOUT_MS=3000
ENABLE_DEEP_HEALTH=true
```

Do not put production database credentials in this service unless absolutely necessary.

---

# Versioning Strategy

The execution service should have its own version.

Example:

```text
livecode-execution-service v0.1.0
```

Language runtimes should also be versioned.

Example:

```text
cpp-gcc-13.2-cpp17
java-openjdk-21.0
```

Every execution result should include runtime metadata:

```json
{
  "language": "cpp",
  "runtime": {
    "compiler": "gcc",
    "version": "13.2",
    "standard": "c++17",
    "image": "livecode/cpp-gcc:13.2"
  }
}
```

This helps debug old submissions after runtime upgrades.

---

# Limitations and Honest Tradeoffs

## Docker Is Not Perfect Isolation

Docker is useful, but it shares the host kernel. A container escape vulnerability could be serious. This is why production-grade systems often add seccomp, AppArmor/SELinux, gVisor, microVMs, or dedicated runner hosts.

## Java Has Higher Runtime Overhead

Java startup time and memory overhead are higher than C++. Limits should reflect that.

## Sandboxing Increases Complexity

A secure engine is more complex than a normal backend. It needs host-level knowledge, operations discipline, and security testing.

## Free Hosting May Not Be Enough

Free tiers are usually not designed for safe untrusted code execution. They may lack memory, CPU, Docker control, persistent runtime support, custom security profiles, or reliable performance.

## Security Is Never Finished

A professional execution engine requires maintenance. Runtime images need updates. Host systems need patches. Sandbox policies need review. Logs and metrics need monitoring.

---

# Clarifying Decisions Needed Before Implementation

These are not blockers for understanding the design, but they should be decided before serious coding begins.

## Product Decisions

Should the first public version support only LiveCode Arena backend calls, or should it expose a documented public API for other users later?

Should execution results be synchronous for practice mode, asynchronous for competitive mode, or asynchronous everywhere?

Should students see all test results, only sample tests, or a summarized hidden-test result?

Should the engine stop on the first failed hidden test or run all tests?

## Language Decisions

Which C++ standard should be the official default: C++17, C++20, or C++23?

Which Java version should be the official default: Java 17 or Java 21?

Should the first Java version allow only `Main.java`, or should it support multiple classes from the start?

## Infrastructure Decisions

Where will the execution service run?

Is Docker available on that host?

Can the host support gVisor later?

Can the system use private networking between backend and execution service?

What budget is available for a dedicated runner VM?

## Limits Decisions

What should the default timeout be for beginner problems?

What should the maximum timeout be for any problem?

What memory limit should C++ get?

What memory limit should Java get?

How many concurrent jobs should one runner host allow?

## Operations Decisions

Who can access execution logs?

How long should execution results be retained?

Should submitted source code be stored for debugging, or only source hashes and results?

What should trigger an admin alert?

---

# Recommended Decisions for LiveCode Arena

For the first serious implementation, use these defaults:

```text
C++: GCC 13, C++17
Java: OpenJDK 21, single-file Main.java
Isolation: hardened Docker
Network: disabled
Execution model: asynchronous internally, with optional synchronous wrapper for practice mode
Queue: Redis-backed
C++ memory: 128 MB
Java memory: 256 MB container, 128 MB heap
C++ run timeout: 2 seconds per test
Java run timeout: 3 seconds per test
Compile timeout: 8 seconds for C++, 10 seconds for Java
Output limit: 64 KB stdout, 32 KB stderr
Test isolation: fresh sandbox per test case
Judge mode: trim trailing whitespace by default
Deployment: dedicated runner host separate from backend
```

These choices are strict enough to be safe but simple enough to implement.

---

# Professional Definition of Done

The execution service should not be considered production-ready until the following are true:

```text
C++ and Java compile/run through language profiles
all execution happens outside the main backend
each run is isolated
network is disabled
resource limits are enforced
stdout/stderr are capped
compile and runtime are separately limited
malicious tests pass safely
results are structured and stable
health endpoints exist
logs and metrics exist
workers can be restarted safely
temporary files are cleaned up
runtime images are versioned
secrets are not exposed to sandboxes
admin can see service health
deployment steps are documented
known limitations are documented
```

---

# How to Proceed From Here

The best next step is not to add Java immediately. The best next step is to harden C++ into the final service shape first.

Build the execution service with C++ only, but design it with language profiles from day one. Once the C++ lifecycle is professional, Java becomes a second profile, not a redesign.

The recommended order is:

```text
Define API contract
Define result statuses
Create C++ language profile
Implement Docker sandbox lifecycle
Add resource and output limits
Add malicious tests
Add structured logs and health checks
Integrate backend with service
Add queue and worker model
Add Java profile
Add admin/operations visibility
Harden with gVisor or stronger runtime later
```

This avoids the trap of building many features on top of a weak foundation.

---

# References

These sources informed the security and architecture recommendations in this document.

- Piston GitHub repository: https://github.com/engineer-man/piston
- Judge0 CE API documentation: https://ce.judge0.com/
- Judge0 official site: https://judge0.com/
- Docker resource constraints: https://docs.docker.com/engine/containers/resource_constraints/
- Docker seccomp security profiles: https://docs.docker.com/engine/security/seccomp/
- Docker security documentation: https://docs.docker.com/engine/security/
- OWASP Docker Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Docker_Security_Cheat_Sheet.html
- OpenJDK JEP 411, Deprecate the Security Manager for Removal: https://openjdk.org/jeps/411
- gVisor introduction: https://gvisor.dev/docs/architecture_guide/intro/
- gVisor official site: https://gvisor.dev/
- Firecracker official site: https://firecracker-microvm.github.io/
- Firecracker GitHub repository: https://github.com/firecracker-microvm/firecracker

---

# Final Note

The most important thing to remember is that the execution service is not mainly about compiling C++ or Java. That part is straightforward.

The real product is controlled trust.

LiveCode Arena will be allowing users to hand the system code and say, "run this." The execution service exists to make that possible without gambling with the rest of the platform.

Build it small. Build it strict. Build it observable. Then expand.
> **Historical design record.** Use [Execution](../EXECUTION.md) and [Execution Pipeline](../architecture/EXECUTION_PIPELINE.md) for current provider and performance behavior.
