# Contributing to LiveCode Arena

Thank you for contributing. This guide covers local setup, workflow, and quality expectations for the project.

LiveCode Arena is **C++-first**: competitive and practice submissions are graded through `backend/services/executionEngineService.js`, which routes to configured providers such as Piston, the isolated C++ runner, or the development-only native C++ runner.

---

## Code of conduct

Treat all participants with respect. Harassment, discrimination, and abusive behavior are not tolerated. Raise concerns through the project maintainers or GitHub issues.

---

## Getting started

### Prerequisites

| Tool | Purpose |
|------|---------|
| **Node.js** 18+ | Backend and frontend |
| **npm** 9+ | Dependencies |
| **MySQL** 8.0+ | Application database |
| **Docker Desktop** (or Docker Engine) | **Required** for local Piston, isolated runner, Redis, and MySQL parity |
| **Git** | Version control |

Start the default local dependency stack:

```bash
docker compose up -d --build mysql redis phpmyadmin isolated-cpp-runner
```

The Compose file sets the project name to `livecodearena`, so plain `docker compose` commands work from this repository even though the folder name ends with an underscore. Piston is optional; only start it when specifically testing the `piston` provider or provider fallback behavior.

### Development setup

```bash
# 1. Clone
git clone <repository-url>
cd livecode-arena

# 2. Database (Docker MySQL is published on host port 3307)
mysql -h localhost -P 3307 -u root -proot -e "CREATE DATABASE IF NOT EXISTS live_code;"
mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/livecode v6.sql"
mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/seed v7.sql"

# 3. Backend
cd backend
npm install
cp .env.example .env
# Edit .env: DB_*, JWT_SECRET, FRONTEND_URL. Local Docker uses DB_PORT=3307.

# 4. Frontend
cd ../frontend
npm install
```

Ensure Docker is running before testing C++ submissions:

```bash
docker info
curl http://localhost:4010/health/ready
```

See [README.md](./README.md) for full quick-start steps.

### Running development servers

Use two terminals (Docker must stay available for grading):

**Terminal 1 — backend**

```bash
cd backend
npm run dev
```

**Terminal 2 — frontend**

```bash
cd frontend
npm start
```

- API: `http://localhost:5000`
- App: `http://localhost:3000`

---

## Development workflow

### Branch strategy

- **main** — stable, release-ready code
- **develop** — integration branch (when used)
- **feature/** — new work (`feature/arena-timer`)
- **bugfix/** — fixes (`bugfix/submission-idempotency`)
- **hotfix/** — urgent production fixes

### Creating a feature

```bash
git checkout develop    # or main, per team practice
git pull
git checkout -b feature/my-feature

# ... changes ...

git add .
git commit -m "feat(arena): short description"
git push origin feature/my-feature
```

Open a pull request with a clear description, linked issues, and test notes.

### Commit messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

optional body
```

| Type | Use |
|------|-----|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `refactor` | Behavior-preserving code change |
| `perf` | Performance improvement |
| `test` | Tests |
| `chore` | Tooling, dependencies |

**Examples:**

```
feat(execution): reduce provider startup overhead for test runs
fix(submissions): block duplicate round submissions
docs: align README with execution-provider setup
test(submissions): add C++ wrong-answer case
```

---

## Code style

### JavaScript / Node.js

- Match existing patterns in the file you edit.
- Run the linter before opening a PR:

```bash
cd backend
npm run lint
npm run lint:fix
```

### React / frontend

- Functional components and hooks.
- PascalCase components; colocate styles with components where the project already does.

---

## Testing

### Backend

```bash
cd backend
npm test
npm run test:watch
npm run test:unit
```

### Frontend

```bash
cd frontend
npm test
```

### Expectations

- New features and bug fixes should include tests when practical.
- PRs must pass existing tests and meet coverage thresholds in `backend/jest.config.js`.
- For execution changes, verify C++ submit flows manually in practice or arena (Docker running).
- For identity, submission, Socket.io, admin, or operations changes, add regression tests for the trust boundary or health signal you touched.
- If a change affects user-visible navigation or editor loading, run `npm run build` in `frontend` and note any build warnings.

**Example (backend — submission grading):**

```javascript
describe("submissionService", () => {
  it("maps CORRECT execution result to game status", () => {
    // use mocks for roundModel / execution providers as appropriate
  });
});
```

---

## Documentation

Update docs when you change behavior developers or operators rely on:

| Change | Update |
|--------|--------|
| REST API | [docs/API.md](./docs/API.md) |
| Architecture | [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) |
| C++ execution providers | [docs/EXECUTION.md](./docs/EXECUTION.md) |
| Security or auth behavior | [docs/SECURITY.md](./docs/SECURITY.md) |
| Production posture | [docs/PRODUCTION_READINESS_REPORT.md](./docs/PRODUCTION_READINESS_REPORT.md) |
| System journey or major milestone | [docs/history/SYSTEM_EVOLUTION.md](./docs/history/SYSTEM_EVOLUTION.md) |
| User-facing setup | [README.md](./README.md) |

Use JSDoc on non-obvious functions. Example:

```javascript
/**
 * Grade C++ source against a problem's test cases.
 * @param {string} code - User source
 * @param {number} problemId - Problem ID
 * @returns {Promise<{status: string, results: Array}>}
 */
```

---

## Pull request checklist

Before requesting review:

1. Rebase or merge the target branch and resolve conflicts.
2. `npm test` and `npm run lint` in affected packages.
3. Manually smoke-test the feature (including a C++ submit if touching execution or submissions).
4. Update relevant `.md` files.

**PR description should include:**

- Summary of changes
- Type: bug fix / feature / docs / breaking change
- Related issues (`Closes #123`)
- How you tested

Reviews require at least one approval. Address feedback before merge.

---

## Working on C++ execution

Most execution work happens in `backend/services/executionEngineService.js`, `backend/execution_engine/providers/`, `backend/execution_engine/pistonService.js`, `backend/execution_engine/cppRunner.js`, `cpp-runner-service/`, and `shared/execution/`.

1. **Local requirements:** Docker running and the isolated runner started when testing the default `isolated_cpp` path. Start Piston and install `gcc=10.2.0` only when testing the `piston` provider.
2. **Routing:** Keep competitive and practice flows going through `executionEngineService.run(...)`.
3. **Limits:** Respect compile/run timeouts, output caps, request limits, and memory caps for the selected provider.
4. **Docs:** Update [docs/EXECUTION.md](./docs/EXECUTION.md) for setup or behavior changes.

---

## Performance and operations

- **Execution:** Keep competitive timeouts fair; discuss changes to limits in the PR.
- **Database:** Use indexed queries; avoid N+1 patterns in hot paths.
- **Frontend:** Avoid unnecessary re-renders on the arena and editor views.

Deployment notes: [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

---

## Debugging

### Backend

```bash
cd backend
npm run dev
```

Inspect logs in the terminal. For submission issues, trace `submissionService` -> `executionEngineService` -> selected provider and confirm configured providers can run:

```bash
docker ps
curl http://localhost:4010/health/ready
```

### C++ grading failures

| Check | Command / action |
|-------|------------------|
| Docker daemon | `docker info` |
| Isolated runner | `curl http://localhost:4010/health/ready` |
| Piston runtime, optional | `curl http://localhost:2000/api/v2/runtimes` |
| Disk space | Inspect logs, coverage output, Docker usage, backups, and `backend/temp/` only if the local fallback runner was used |
| Problem data | Test cases exist for the problem ID |

See [docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md) and [docs/reference/DEBUGGING.md](./docs/reference/DEBUGGING.md).

### Frontend

- Browser devtools (Network, Console)
- React DevTools

---

## Reporting issues

**Bugs:** reproduction steps, expected vs actual behavior, logs, OS, Node version, Docker version, browser.

**Features:** problem statement, proposed approach, alternatives, impact.

Use GitHub Issues when available.

---

## Releases

1. Bump version in `package.json` (backend/frontend as applicable).
2. Update [CHANGELOG.md](./CHANGELOG.md).
3. Tag and push per maintainer process.

---

## Getting help

- [README.md](./README.md) — setup and overview
- [docs/](./docs/) — detailed guides
- GitHub Issues — bugs and feature discussion

---

## License

By contributing, you agree that your contributions are licensed under the same license as the project (ISC).
