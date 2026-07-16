# LiveCode Arena Execution Engine Guide

## Purpose

This guide defines how LiveCode Arena’s execution engine is designed, configured, deployed, tested, troubleshot, and maintained.

It combines the architectural intent with the practical runbook for daily use. The goal is to keep the system safe in production, flexible in development, and consistent across execution providers.

The execution engine exists to run user-submitted code. Because user-submitted code is untrusted, the backend must coordinate execution without directly running unsafe code in production.

---

## Guiding Principle

The execution system follows this rule:

```txt
The backend controls execution.
The provider routes execution.
The runner performs execution.
The sandbox contains execution.
```

In practical terms, the backend should not directly compile and run user C++ in production. It should send execution requests to isolated providers such as Piston or the isolated C++ runner.

---

## High-Level Architecture

The intended flow is:

```txt
Frontend
   ↓
Backend API
   ↓
ExecutionEngineService
   ↓
Execution Provider
   ↓
Execution Engine / Runner
   ↓
Result returned to Backend
   ↓
Result returned to Frontend and/or stored
```

The backend uses a provider-based execution router. This means the backend can choose between supported execution providers without hardcoding one permanent execution path.

Supported providers:

```txt
piston
isolated_cpp
native_cpp
```

---

## Provider Roles

### Piston

Piston is the general-purpose execution provider.

It can be used for production execution and future multi-language support when it is actually available to the deployment. It runs outside the backend, so it is safer than compiling and running code directly inside the backend process.

For the current LiveCode Arena deployment, Piston is optional rather than assumed. The public Piston API is not freely available, so production use requires either authorized API access or a self-hosted Piston service. The current free-tier Render deployment does not self-host Piston and therefore uses the isolated C++ runner as the active production path.

Recommended role:

```txt
Production provider when authorized or self-hosted
General-purpose execution engine
Useful fallback or primary provider depending on deployment shape
```

---

### isolated_cpp

`isolated_cpp` is the C++-focused execution provider.

The backend does not run C++ directly. Instead, `isolatedCppProvider` sends code, problem metadata, test cases, and execution options to the separate `livecode-cpp-runner` service.

Flow:

```txt
Backend
   ↓
isolatedCppProvider
   ↓ HTTP request
livecode-cpp-runner
   ↓
Compile and run C++ under limits
```

Recommended role:

```txt
Production-safe C++ provider
C++-optimized execution path
Useful direct test mode when debugging the runner
```

---

### native_cpp

`native_cpp` uses the backend’s direct local C++ runner.

This path compiles and runs code in the backend environment using local `g++`. It is useful for local development, but it is not the normal production path because it places untrusted code too close to the backend and its secrets.

Recommended role:

```txt
Development-only fallback
Local convenience mode
Blocked in production by default
```

Production should not use `native_cpp` unless a deliberate break-glass override is enabled.

---

## Why Isolation Matters

User-submitted code is untrusted code.

Unsafe production model:

```txt
Backend container
   ↓
Node.js process
   ↓
spawn g++
   ↓
run compiled user binary
```

This is risky because the user’s code runs too close to the application environment.

Safer model:

```txt
Backend
   ↓
Execution provider
   ↓
Separate runner service
   ↓
Restricted compile/run environment
```

The runner should not have database credentials, JWT secrets, Redis credentials, admin secrets, or frontend secrets. Its responsibility is narrow: receive execution requests, apply limits, compile and run code, and return structured results.

---

## Execution Modes

The backend supports these modes:

```txt
piston
isolated_cpp
native_cpp
auto
```

### piston

Always use Piston.

If Piston is unavailable, return a graceful execution-system error.

### isolated_cpp

Always use the isolated C++ runner.

This is the best mode for confirming the runner works independently.

### native_cpp

Always use the local native C++ runner.

This should be used only in development.

### auto

Try providers in configured order.

Example:

```env
EXECUTION_ENGINE=auto
EXECUTION_PROVIDER_ORDER=isolated_cpp,piston
```

Meaning:

```txt
Try isolated_cpp first.
If isolated_cpp is unavailable, try Piston.
If both are unavailable, fail gracefully.
```

Use this only when `PISTON_API_URL` points to an authorized public Piston API or a self-hosted Piston service.

Fallback only happens for provider availability failures.

Fallback must not happen for user-code failures.

---

## Safe Fallback Rules

Fallback is allowed when the provider itself is unavailable.

Allowed fallback cases:

```txt
Piston unavailable
Piston timeout
Piston connection refused
Piston service unreachable
isolated_cpp unavailable
isolated_cpp timeout
```

Fallback is not allowed for user-code results:

```txt
SYNTAX_ERROR
WRONG_ANSWER
RUNTIME_ERROR
TIME_LIMIT_EXCEEDED caused by submitted code
UNSUPPORTED_LANGUAGE
```

If the user submits broken code, the selected provider should return the result. The system should not try a different provider hoping for a better answer.

---

## Shared Judging Behavior

Piston and the isolated C++ runner must judge code consistently.

This matters because LiveCode Arena may support different problem formats:

```txt
script mode:
  user writes a full program with main(), reads stdin, prints stdout

function mode:
  user writes a function, and the system wraps it in a harness
```

Both providers should share or mirror the same logic for:

```txt
problem format detection
function signature handling
harness generation
input formatting
expected output normalization
visible/secret test handling
status mapping
error sanitization
result shape
```

A submission should not pass on Piston and fail on `isolated_cpp` simply because the engines wrap or normalize code differently.

---

## Result Contract

Providers should return the same general result shape.

Example:

```json
{
  "status": "CORRECT",
  "code": "OK",
  "engine": "isolated_cpp",
  "provider": "isolatedCppProvider",
  "results": [],
  "testsPassed": 5,
  "testsTotal": 5,
  "secretTestsPassed": 2,
  "secretTestsTotal": 2,
  "totalTime": 1.24,
  "timings": {
    "engine": "isolated_cpp",
    "provider": "isolatedCppProvider"
  },
  "correlationId": "..."
}
```

Common statuses:

```txt
CORRECT
WRONG_ANSWER
SYNTAX_ERROR
RUNTIME_ERROR
TIME_LIMIT_EXCEEDED
UNSUPPORTED_LANGUAGE
SYSTEM_ERROR
```

Common provider availability codes:

```txt
PISTON_UNAVAILABLE
PISTON_TIMEOUT
ISOLATED_CPP_UNAVAILABLE
ISOLATED_CPP_TIMEOUT
NO_EXECUTION_PROVIDER_AVAILABLE
```

---

# Environment Configuration

## Backend Production Configuration

Recommended production values:

```env
NODE_ENV=production
PORT=5000
LOG_LEVEL=info

EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
ALLOW_NATIVE_CPP_RUNNER=false
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false
SUPPORTED_LANGUAGES=cpp

ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
ISOLATED_CPP_RUNNER_TIMEOUT_MS=30000
RUNNER_API_KEY=<same-secret-as-runner>

FRONTEND_URL=https://live-code-arena.vercel.app
CORS_ORIGIN=https://live-code-arena.vercel.app

DB_HOST=<database-host>
DB_PORT=3307
DB_USER=<database-user>
DB_PASSWORD=<database-password>
DB_NAME=live_code

REDIS_HOST=<redis-host>
REDIS_PORT=6379
REDIS_PASSWORD=<redis-password-if-required>
SOCKET_REDIS_ADAPTER_ENABLED=false

JWT_SECRET=<strong-secret-at-least-32-characters>
```

Do not include `/execute`, `/health/live`, or `/health/ready` in `ISOLATED_CPP_RUNNER_URL`.

Correct:

```env
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
```

Wrong:

```env
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com/execute
```

The backend appends the required paths internally.

---

## Runner Production Configuration

Recommended runner values:

```env
NODE_ENV=production
PORT=4010

RUNNER_API_KEY=<same-secret-as-backend>

COMPILE_TIMEOUT_MS=10000
RUN_TIMEOUT_MS=3000
MAX_OUTPUT_BYTES=10240
MAX_PARALLEL_TESTS=5

MAX_REQUEST_BYTES=1048576
MAX_CODE_BYTES=262144
MAX_TEST_CASES=50

RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=30
```

The runner should not receive:

```txt
DB_HOST
DB_PASSWORD
DATABASE_URL
REDIS_URL
JWT_SECRET
PISTON_API_URL
ADMIN_SECRET
EMAIL_API_KEY
FRONTEND_URL
CORS_ORIGIN
```

The runner only needs execution settings and `RUNNER_API_KEY`.

---

## Generating RUNNER_API_KEY

Generate a strong shared key:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Use the same value on:

```txt
livecode-backend
livecode-cpp-runner
```

Do not commit the key to Git.

Do not expose it to the frontend.

Do not paste it into public screenshots or logs.

---

# Local Development

## Full Local Development Mode

Use this when working on execution behavior.

Example backend `.env`:

```env
NODE_ENV=development
EXECUTION_ENGINE=auto
EXECUTION_PROVIDER_ORDER=isolated_cpp,native_cpp
ALLOW_NATIVE_CPP_RUNNER=true
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false

ISOLATED_CPP_RUNNER_URL=http://localhost:4010
ISOLATED_CPP_RUNNER_TIMEOUT_MS=30000
RUNNER_API_KEY=local-dev-runner-secret

SUPPORTED_LANGUAGES=cpp

REDIS_HOST=localhost
REDIS_PORT=6379
```

Start services:

```powershell
docker compose up -d mysql redis phpmyadmin isolated-cpp-runner
```

Start backend:

```powershell
cd backend
npm run dev
```

Expected behavior:

```txt
Piston running:
  backend uses Piston

Piston stopped and isolated runner running:
  backend falls back to isolated_cpp

Piston stopped and isolated runner stopped:
  backend may fall back to native_cpp only because development explicitly allows it
```

---

## Testing the Runner Locally with Docker

Build the runner image:

```powershell
docker build -f cpp-runner-service/Dockerfile -t livecode-cpp-runner .
```

Run it in PowerShell:

```powershell
docker run --rm -p 4010:4010 -e NODE_ENV=production -e PORT=4010 -e RUNNER_API_KEY=local-dev-runner-secret -e COMPILE_TIMEOUT_MS=10000 -e RUN_TIMEOUT_MS=3000 -e MAX_OUTPUT_BYTES=10240 -e MAX_PARALLEL_TESTS=5 -e MAX_REQUEST_BYTES=1048576 -e MAX_CODE_BYTES=262144 -e MAX_TEST_CASES=50 -e RATE_LIMIT_WINDOW_MS=60000 -e RATE_LIMIT_MAX_REQUESTS=30 livecode-cpp-runner
```

In another terminal:

```powershell
curl http://localhost:4010/health/ready
```

Expected:

```json
{
  "status": "ready",
  "service": "livecode-cpp-runner"
}
```

PowerShell note: do not use Linux-style `\` for multi-line commands. Use one line or PowerShell backticks.

---

## Isolated C++ Direct Local Test

Use this to test only the isolated runner path:

```env
NODE_ENV=development
EXECUTION_ENGINE=isolated_cpp
ISOLATED_CPP_RUNNER_URL=http://localhost:4010
ISOLATED_CPP_RUNNER_TIMEOUT_MS=30000
RUNNER_API_KEY=local-dev-runner-secret
SUPPORTED_LANGUAGES=cpp
```

Then run a simple C++ problem.

Expected:

```txt
engine: isolated_cpp
provider: isolatedCppProvider
status: CORRECT
```

---

## Native C++ Local Mode

Use this only for lightweight local development:

```env
NODE_ENV=development
EXECUTION_ENGINE=native_cpp
ALLOW_NATIVE_CPP_RUNNER=true
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false
SUPPORTED_LANGUAGES=cpp
```

Requirements:

```txt
g++ installed locally
backend can access g++
```

This mode is convenient but not production-like.

---

# Render Deployment

## Current Free Public Runner Model

Because Render private services require a paid instance, the current cost-saving setup uses the runner as a free public web service protected by `RUNNER_API_KEY`. It does not depend on the public Piston API, and it does not self-host Piston.

Production shape:

```txt
Vercel Frontend
   ↓
Render Backend Web Service
   ↓
Render Public C++ Runner Web Service
   ↓ protected by RUNNER_API_KEY
```

This is acceptable for testing, staging, and early MVP use if the runner is protected properly.

For stronger production later, move the runner to a private service or another private network.

---

## Render Blueprint Shape

Backend service:

```yaml
- type: web
  name: livecode-backend
  runtime: node
  plan: free
  branch: main
```

Runner service:

```yaml
- type: web
  name: livecode-cpp-runner
  runtime: docker
  plan: free
  branch: main
  dockerfilePath: cpp-runner-service/Dockerfile
  dockerContext: .
```

Important variables marked `sync: false` must be filled in through Render:

```txt
PISTON_API_URL
ISOLATED_CPP_RUNNER_URL
RUNNER_API_KEY
DB_HOST
DB_USER
DB_PASSWORD
REDIS_HOST
REDIS_PASSWORD
JWT_SECRET
```

For the runner, `RUNNER_API_KEY` must also be filled in and must match the backend value.

---

## Render Deployment Order

Use this order:

```txt
1. Replace/update local files.
2. Generate RUNNER_API_KEY.
3. Commit and push to the deployment branch.
4. Sync/apply the Render Blueprint.
5. Fill backend sync:false variables.
6. Fill runner sync:false variables.
7. Deploy runner.
8. Confirm runner /health/ready.
9. Set backend ISOLATED_CPP_RUNNER_URL to the runner base URL.
10. Deploy backend.
11. Test EXECUTION_ENGINE=isolated_cpp directly.
12. Switch backend back to the intended production value, usually EXECUTION_ENGINE=isolated_cpp.
13. Test normal execution and fallback behavior.
```

---

## Runner URL on Render

If the runner service is named:

```txt
livecode-cpp-runner
```

its public URL is usually:

```txt
https://livecode-cpp-runner.onrender.com
```

Confirm the exact URL in Render.

Backend value:

```env
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
```

Do not add `/execute`.

---

## Testing Render Runner

Liveness:

```powershell
curl https://livecode-cpp-runner.onrender.com/health/live
```

Expected:

```json
{
  "status": "alive",
  "service": "livecode-cpp-runner"
}
```

Readiness:

```powershell
curl https://livecode-cpp-runner.onrender.com/health/ready
```

Expected:

```json
{
  "status": "ready",
  "service": "livecode-cpp-runner"
}
```

Public execution should be blocked without the key:

```powershell
curl -X POST https://livecode-cpp-runner.onrender.com/execute
```

Expected:

```json
{
  "status": "SYSTEM_ERROR",
  "code": "RUNNER_UNAUTHORIZED",
  "error": "Unauthorized runner request."
}
```

That is good. It means the public runner is not openly executable.

---

## Testing Backend Integration

Temporarily set backend:

```env
EXECUTION_ENGINE=isolated_cpp
```

Redeploy backend and run a simple C++ problem.

Expected:

```txt
status: CORRECT
engine: isolated_cpp
provider: isolatedCppProvider
```

Then restore normal production mode:

```env
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
```

Only add `piston` to `EXECUTION_PROVIDER_ORDER` when `PISTON_API_URL` points to an authorized public Piston API or a self-hosted Piston service.

---

## Optional Future Private Runner Model

When budget allows, the runner should move from:

```yaml
type: web
plan: free
```

to:

```yaml
type: pserv
plan: starter
```

Then backend uses the Render private/internal address:

```env
ISOLATED_CPP_RUNNER_URL=http://<private-runner-host>:4010
```

Keep `RUNNER_API_KEY` even in the private model as defense-in-depth.

---

# Health Checks

## Runner Health

Runner endpoints:

```txt
GET /health/live
GET /health/ready
POST /execute
```

`/health/live` and `/health/ready` are public.

`/execute` requires:

```txt
x-runner-api-key: <RUNNER_API_KEY>
```

The backend health service checks:

```txt
ISOLATED_CPP_RUNNER_URL + /health/ready
```

So if `/health/live` works but the backend says the runner is unavailable, test `/health/ready` too.

---

## Backend Health

Render is commonly configured to check:

```txt
/health/live
```

Backend readiness may be exposed at:

```txt
/health/ready
```

or possibly mounted under:

```txt
/api/health/ready
```

If `/health/ready` returns not found, try:

```txt
/health/live
/health/ready
/api/health/live
/api/health/ready
```

Then confirm the backend route mounting.

---

# Troubleshooting

## Render asks for payment information

Cause:

```yaml
type: pserv
plan: starter
```

Private services require paid plans.

Fix for free setup:

```yaml
type: web
plan: free
```

---

## `pre-deploy command is not supported for free tier services`

Cause:

```yaml
preDeployCommand: ...
```

on a free service.

Fix:

Remove `preDeployCommand` from free services and rely on normal build/start commands.

---

## Docker error: `invalid reference format`

Cause:

Linux-style `\` line continuation was used in PowerShell.

Fix:

Use one-line commands or PowerShell backticks.

---

## `curl localhost:4010` fails locally

Possible causes:

```txt
runner container is not running
container crashed
wrong port mapping
server is not listening on 0.0.0.0
```

Fix:

```powershell
docker ps
docker logs <container-id>
```

Confirm server uses:

```js
server.listen(PORT, "0.0.0.0", ...)
```

---

## Runner `/health/live` works but backend does not pick it up

Cause:

The backend checks `/health/ready`, not `/health/live`.

Fix:

```powershell
curl https://livecode-cpp-runner.onrender.com/health/ready
```

Also confirm:

```env
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
```

No path should be included.

---

## Backend says isolated_cpp is unavailable

Possible causes:

```txt
wrong ISOLATED_CPP_RUNNER_URL
runner still waking up
runner /health/ready failing
backend timeout too short
missing protocol in URL
URL includes /execute or /health incorrectly
runner deployment failed
```

Fix:

```powershell
curl https://livecode-cpp-runner.onrender.com/health/ready
```

Confirm:

```env
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
ISOLATED_CPP_RUNNER_TIMEOUT_MS=30000
```

Redeploy backend after env changes.

---

## Runner returns `RUNNER_UNAUTHORIZED`

Cause:

The backend reached `/execute`, but the key was missing or mismatched.

Fix:

Set the same key on both services:

```env
RUNNER_API_KEY=<same-secret>
```

Redeploy both backend and runner.

---

## Health works but execution fails

Possible causes:

```txt
RUNNER_API_KEY mismatch
backend provider is not sending x-runner-api-key
runner validation rejected payload
problem/testCases payload shape mismatch
compile error
runtime error
execution timeout
```

Fix:

Check backend logs for:

```txt
RUNNER_UNAUTHORIZED
INVALID_RUNNER_REQUEST
ISOLATED_CPP_UNAVAILABLE
ISOLATED_CPP_TIMEOUT
```

Set:

```env
EXECUTION_ENGINE=isolated_cpp
```

and test directly.

---

## Auto mode does not use isolated_cpp

This may be correct.

In auto mode:

```env
EXECUTION_PROVIDER_ORDER=isolated_cpp,piston
```

The first healthy provider in the configured order is used. Only include `piston` here when an authorized or self-hosted Piston API is configured.

To force isolated C++ testing:

```env
EXECUTION_ENGINE=isolated_cpp
```

After testing, switch back to:

```env
EXECUTION_ENGINE=auto
```

---

## Fallback happens when user code is wrong

This is a bug.

Fallback should happen only for provider availability failures.

Check that only these trigger fallback:

```txt
PISTON_UNAVAILABLE
PISTON_TIMEOUT
ISOLATED_CPP_UNAVAILABLE
ISOLATED_CPP_TIMEOUT
```

These should not trigger fallback:

```txt
SYNTAX_ERROR
WRONG_ANSWER
RUNTIME_ERROR
TIME_LIMIT_EXCEEDED
```

---

## Redis `ECONNREFUSED 127.0.0.1:6379`

Cause:

The backend is trying to connect to Redis locally, but Redis is not running there.

Local fix:

```powershell
docker run --name livecode-redis -p 6379:6379 -d redis:7
```

Production fix:

Set the correct Redis host/password from Render or your Redis provider.

Do not use `localhost` in production unless Redis is actually in the same runtime.

---

## Piston unavailable

Cause:

Backend cannot reach Piston.

Fix:

Confirm:

```env
PISTON_API_URL=<correct-piston-url>/api/v2
```

Test:

```powershell
curl <PISTON_API_URL>/runtimes
```

In auto mode, isolated_cpp should be tried if Piston is unavailable.

---

## Backend `/health/ready` not found

Cause:

The readiness route may not be mounted at that path.

Fix:

Try:

```txt
/health/live
/health/ready
/api/health/live
/api/health/ready
```

If needed, inspect backend route mounting.

---

## Free Render runner sleeps

Cause:

Free Render web services may spin down after inactivity.

Symptoms:

```txt
first request is slow
health check takes time
backend may temporarily see isolated_cpp as unavailable
```

Fix:

```txt
accept cold starts during MVP/testing
wait and retry
move to paid/private runner later
```

---

# Security Rules

## Do Not Expose RUNNER_API_KEY

The key must only exist in:

```txt
backend environment variables
runner environment variables
local development .env
```

It must not exist in:

```txt
frontend code
GitHub
public docs
screenshots
logs
browser storage
```

---

## Do Not Let Frontend Call the Runner

Frontend should call:

```txt
Backend API
```

Frontend should never call:

```txt
livecode-cpp-runner.onrender.com
```

---

## Keep Native C++ Disabled in Production

Production:

```env
ALLOW_NATIVE_CPP_RUNNER=false
ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=false
```

This prevents unsafe direct C++ execution inside the backend.

---

## Keep Runner Secrets Minimal

The runner should only have:

```txt
RUNNER_API_KEY
execution limits
port/config
```

It should not have backend secrets.

---

## Keep Limits Enabled

Recommended runner limits:

```env
MAX_REQUEST_BYTES=1048576
MAX_CODE_BYTES=262144
MAX_TEST_CASES=50
COMPILE_TIMEOUT_MS=10000
RUN_TIMEOUT_MS=3000
MAX_OUTPUT_BYTES=10240
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=30
```

These reduce abuse risk and protect the service.

---

# Maintenance

## After Every Deployment

Check:

```txt
runner deploy succeeded
backend deploy succeeded
runner /health/ready works
backend /health/live works
Run Code works
Submit Code works
logs show expected provider behavior
```

---

## Regular Test Matrix

Test these regularly:

```txt
correct C++ solution
syntax error
wrong answer
runtime error
infinite loop
Piston unavailable fallback
runner unauthorized protection
```

Expected:

```txt
Correct solution:
  CORRECT

Syntax error:
  SYNTAX_ERROR, no fallback

Wrong answer:
  WRONG_ANSWER, no fallback

Runtime error:
  RUNTIME_ERROR, no fallback

Infinite loop:
  TIME_LIMIT_EXCEEDED, no fallback

Piston unavailable:
  isolated_cpp fallback if runner is healthy

Direct public /execute without key:
  RUNNER_UNAUTHORIZED
```

---

## Rotating RUNNER_API_KEY

Use this order:

```txt
1. Generate a new key.
2. Update runner RUNNER_API_KEY.
3. Update backend RUNNER_API_KEY.
4. Redeploy runner.
5. Redeploy backend.
6. Test public /execute without key.
7. Test backend execution.
```

Update both services close together to avoid temporary authorization failures.

---

## Changing Runner URL

When the runner URL changes, update only the backend:

```env
ISOLATED_CPP_RUNNER_URL=<new-base-url>
```

Then redeploy backend.

Do not change the frontend.

---

## Moving to a Private Runner Later

When ready for a stronger production setup:

```txt
1. Change runner service to a private service.
2. Use the private/internal runner URL in backend.
3. Keep RUNNER_API_KEY as defense-in-depth.
4. Keep native_cpp disabled in production.
```

---

# Quick Diagnosis Flow

When execution fails, check in this order:

```txt
1. Is the backend alive?
   Check backend /health/live.

2. Is the runner alive?
   Check runner /health/live.

3. Is the runner ready?
   Check runner /health/ready.

4. Is the backend using the correct base runner URL?
   It should not include /execute or /health.

5. Do backend and runner share the same RUNNER_API_KEY?

6. Is EXECUTION_ENGINE set correctly?
   Use isolated_cpp to test the runner directly.
   Use auto for normal production.

7. Is Piston healthy?
   If yes, auto mode may use Piston first.

8. What do backend logs say?
   Look for:
   ISOLATED_CPP_UNAVAILABLE
   ISOLATED_CPP_TIMEOUT
   RUNNER_UNAUTHORIZED
   INVALID_RUNNER_REQUEST

9. What do runner logs say?
   Look for:
   unauthorized
   invalid request
   compile error
   runtime error
   timeout

10. Is the issue provider availability or user code?
    Provider availability may trigger fallback.
    User-code results should not trigger fallback.
```

---

# Final Recommended State

For the current free Render setup:

```txt
Backend:
  public Render web service
  EXECUTION_ENGINE=isolated_cpp
  EXECUTION_PROVIDER_ORDER=isolated_cpp
  native_cpp disabled
  RUNNER_API_KEY set
  ISOLATED_CPP_RUNNER_URL points to runner base URL

Runner:
  public Render web service
  /health/live public
  /health/ready public
  /execute protected by RUNNER_API_KEY
  request/code/test/rate limits enabled
  no backend secrets

Piston:
  optional provider only when authorized API access or self-hosting is available

Native C++:
  development-only
```

Future stronger setup:

```txt
Move runner to private service or private network.
Keep the same provider architecture.
Keep RUNNER_API_KEY.
Keep native_cpp disabled in production.
```

The execution layer is successful when:

```txt
Backend does not directly run untrusted C++ in production.
Piston and isolated_cpp are provider-based.
Auto fallback only happens for provider availability failures.
User-code failures do not trigger fallback.
The runner is protected and has no backend secrets.
Development remains flexible.
Production remains controlled and predictable.
```
