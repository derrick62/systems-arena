# LiveCode C++ Runner Service

Standalone C++ execution service for LiveCode Arena.

The backend sends source code, problem metadata, and test cases to this service.
The service compiles once, runs the compiled binary against each test case, and
returns the same judge result shape expected by the backend.

Endpoints:

- `GET /health/live`
- `GET /health/ready`
- `POST /execute`

Authentication:

- `POST /execute` requires `x-runner-api-key` when `NODE_ENV=production` or `REQUIRE_RUNNER_API_KEY=true`.
- Set `RUNNER_API_KEY` on both the backend and this service to the same value.
- Local Docker Compose uses `local-dev-runner-secret` to match `backend/.env.example`.

Important runtime boundaries:

- no database credentials
- no JWT secrets
- no Redis credentials
- non-root Docker user
- temporary per-run directories
- compile timeout
- run timeout
- output size limit
- bounded parallel test execution with `MAX_PARALLEL_TESTS`

Docker isolation should be strengthened further in production with compose or
orchestrator settings such as `cap_drop`, `read_only`, `pids_limit`, memory
limits, CPU limits, and network restrictions.
