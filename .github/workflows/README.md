# GitHub Actions Workflows

> Current-state note: deployment workflows trigger for `test-deploy`, `main`, and `production` when relevant paths change. Execution is provider-based; current hosted environments should include the isolated C++ runner settings from [docs/DEPLOYMENT.md](../../docs/DEPLOYMENT.md), including `ISOLATED_CPP_RUNNER_URL` and `RUNNER_API_KEY`.

This directory contains automated CI/CD pipelines for LiveCode Arena deployment.

## Workflows Overview

### ci.yml

**Purpose:** Pull request and branch quality gate for backend, database, realtime, and frontend changes

**Trigger Events:**
- Pull requests
- Pushes to `main` and `develop`

**Pipeline Stages:**

1. **Backend quality and tests**
   - Install backend dependencies with Node 20
   - Validate the migration file plan
   - Run backend syntax checks and Jest tests
   - Run focused regression checks for account lifecycle, engagement analytics, and learner support

2. **Curriculum integrity**
   - Start MySQL 8.4
   - Create a missing disposable database and import the baseline schema plus required seed
   - Verify required tables, columns, settings, legal documents, curriculum counts, and relationships
   - Apply v28 from complete and deliberately partial upgrade fixtures
   - Apply v29 from a fixture containing deliberately inconsistent admin state
   - Prove a second migration run is a safe no-op
   - Require zero pending migrations and matching `schema_migrations` checksums
   - Run Phase 2 EXPLAIN checks against real MySQL
   - Run the curriculum audit

3. **Realtime Redis adapter smoke**
   - Start Redis 7
   - Install backend and frontend client dependencies
   - Prove Socket.io events cross the Redis adapter between local server instances

4. **Frontend tests and build**
   - Install frontend dependencies with Node 20
   - Run Jest tests
   - Run the Vite production build

5. **C++ runner and shared execution checks**
   - Validate the runner service and shared C++ harness/normalization sources

**Phase 1-5 coverage note:** CI now explicitly protects the activity/account lifecycle foundation, admin engagement analytics, learner support workflow, and learner-facing dashboard progress introduced by the maintainability phases. See [Phase 6 Product Polish and Trust](../../docs/planning/PHASE_6_PRODUCT_POLISH_TRUST.md) for the next implementation pass.

**Backend consistency rule:** migration files are checksum-tracked. If `npm run db:migrate -- status` reports a checksum mismatch, do not baseline or bypass it in CI. Resolve the ledger/data issue first, then add a new migration for new schema changes.

---

### deploy-backend.yml

**Purpose:** Automated testing, building, and deployment of backend to Render

**Trigger Events:**
- Push to `test-deploy`, `main`, or `production` branch (if backend/deploy paths change)
- Manual workflow dispatch from GitHub Actions tab

**Pipeline Stages:**

1. **Test** (~10 min)
   - Install dependencies with Node 20
   - Validate the migration file plan
   - Import the baseline schema into the CI MySQL database
   - Apply the current migration from a controlled upgrade fixture
   - Require zero pending migrations and matching `schema_migrations` checksums
   - Run Phase 2 EXPLAIN checks against real MySQL
   - Run the curriculum audit
   - Run syntax checks
   - Run unit tests against test database
   - Upload code coverage to Codecov
   - Status: ✓ Continue to next stage on pass

2. **Build** (~5 min)
   - Set up Docker buildx
   - Build multi-stage Docker image
   - Push to GitHub Container Registry (ghcr.io)
   - Cache layers for faster rebuilds
   - Status: ✓ Continue to next stage on success

3. **Deploy** (~5 min)
   - Trigger the exact Git commit through the Render deploy hook
   - Require configured deployment credentials and target URL
   - Refuse to report a skipped deployment as successful
   - Status: ✓ Deployment initiated only after Render accepts the request

4. **Smoke Tests** (~10 min, blocking)
   - Poll the configured backend URL until `/health/live` reports the expected commit SHA or timeout
   - Run production smoke tests
   - Verify database connectivity
   - Verify code execution capability
   - Strictly verify production migration status before smoke checks
   - Status: deployment fails when verification or smoke checks fail

**Artifacts:**
- Docker image pushed to: `ghcr.io/derrick62/livecode-arena_/backend:latest`
- Coverage report: uploaded to Codecov
- Logs: Available in GitHub Actions tab

**Environment Variables Used:**
- `RENDER_DEPLOY_KEY` — Render API authentication (GitHub Secret)
- `RENDER_SERVICE_ID` — Target service ID (GitHub Secret)
- `BACKEND_DEPLOYMENT_URL` — Deployed backend origin (GitHub repository variable)
- `FRONTEND_DEPLOYMENT_URL` — Allowed deployed frontend origin (GitHub repository variable)
- `ISOLATED_CPP_RUNNER_URL` — Hosted runner origin (GitHub repository variable)

**Failure Handling:**
- Tests fail → Pipeline stops (no deployment)
- Build fails → Pipeline stops (no deployment)
- Deploy configuration or trigger fails → Pipeline stops
- Smoke tests fail → Pipeline fails and the release is not accepted

**Performance Optimization:**
- Uses `cache: npm` action for faster dependency installation
- Docker layer caching for faster image builds
- Parallel job execution where possible
- Codecov upload is non-blocking

---

### deploy-frontend.yml

**Purpose:** Automated testing, building, and deployment of frontend to Vercel

**Trigger Events:**
- Push to `main` or `production` branch (if `frontend/**` changes)
- Manual workflow dispatch from GitHub Actions tab

**Pipeline Stages:**

1. **Test** (~10 min)
   - Install dependencies
   - Run unit tests (Jest)
   - Upload coverage to Codecov
   - Status: ✓ Continue on pass

2. **Build** (~8 min)
   - Install dependencies (fresh cache)
   - Run Vite build
   - Generate static bundle in `build/` directory
   - Verify build size
   - Status: ✓ Continue on success

3. **Deploy** (~5 min)
   - Download build artifacts
   - Deploy to Vercel using amondnet/vercel-action
   - Assign deployment URL
   - Trigger production rebuild if on `production` branch
   - Status: ✓ Live immediately

4. **Frontend Smoke** (~10 min)
   - Wait for Vercel deployment to be live
   - Run browser smoke against the resolved deployment URL
   - Check public auth pages on desktop and mobile
   - Optionally check login, player routes, and admin routes when smoke credentials are configured
   - Status: ✓ Deployment verification gate

5. **E2E Tests** (~10 min, blocking)
   - Wait for Vercel deployment to be live
   - Run end-to-end arena tests
   - Archive results in GitHub
   - Status: ✓ Deployment verification gate

**Artifacts:**
- Production deployment: `https://livecode-arena.vercel.app`
- Preview deployment: `https://livecode-arena-<branch>.vercel.app`
- Frontend smoke failure screenshots: stored for 14 days
- E2E test results: stored for 30 days

**Environment Variables Used:**
- `VERCEL_TOKEN` — Vercel API token (GitHub Secret)
- `VERCEL_ORG_ID` — Organization ID (GitHub Secret)
- `VERCEL_PROJECT_ID` — Project ID (GitHub Secret)
- Frontend service receives: All vars from `frontend/.env.production`

**Failure Handling:**
- Tests fail → Pipeline stops (no deployment)
- Build fails → Pipeline stops (no deployment)
- Deploy fails → Check Vercel dashboard
- Frontend smoke fails → Pipeline stops before E2E
- E2E tests fail → Pipeline fails

**Performance Optimization:**
- Uses cached dependencies
- Parallel build processes
- Artifact caching
- Smart deployment (only deploy if build changes)

---

## Branch Strategy

| Branch | Environment | Auto-Deploy | Behavior |
|--------|-------------|-------------|----------|
| `main` | Staging | ✓ Yes | Deploy to preview, run smoke tests |
| `production` | Production | ✓ Yes | Deploy to production, run all tests |
| Other | N/A | ✗ No | Tests run, no deployment |

## Manual Deployment

To manually trigger a deployment:

1. Go to GitHub → Actions tab
2. Select workflow (deploy-backend or deploy-frontend)
3. Click "Run workflow" dropdown
4. Select branch and environment
5. Click "Run workflow"

Alternatively, via GitHub CLI:
```bash
gh workflow run deploy-backend.yml --ref main
gh workflow run deploy-frontend.yml --ref main
```

## Monitoring Deployments

### In GitHub Actions

```bash
# View specific workflow run
GitHub → Actions → [Workflow Name] → [Run]

# View logs for debugging
Click job → Expand any failed step
```

### In Render (Backend)

```
Render Dashboard → Services → livecode-backend → Deployments
- See deployment history
- View deployment logs
- View service logs
```

### In Vercel (Frontend)

```
Vercel Dashboard → Project → Deployments
- See deployment history
- View build logs
- See deployment status
```

## Security & Secrets

GitHub Secrets used by workflows:

```
RENDER_DEPLOY_KEY    - Render API key (sensitive)
RENDER_SERVICE_ID    - Backend service ID
VERCEL_TOKEN         - Vercel API token (sensitive)
VERCEL_ORG_ID        - Vercel organization ID
VERCEL_PROJECT_ID    - Vercel project ID
FRONTEND_SMOKE_EMAIL - Optional browser-smoke login user
FRONTEND_SMOKE_PASSWORD - Optional browser-smoke login password
FRONTEND_SMOKE_EXPECT_ADMIN - Optional, set true for admin smoke user
FRONTEND_SMOKE_PRACTICE_PATH - Optional seeded practice route for Monaco smoke
JWT_SECRET           - Encryption key (sensitive)
RUNNER_API_KEY       - Shared backend/runner authentication secret
RENDER_DB_*          - Database credentials (sensitive)
RENDER_REDIS_*       - Redis credentials (sensitive)
```

GitHub repository variables used by deployment workflows:

```text
BACKEND_DEPLOYMENT_URL  - Render backend origin
FRONTEND_DEPLOYMENT_URL - Vercel frontend origin
ISOLATED_CPP_RUNNER_URL - Render C++ runner origin
```

**Best Practices:**
- ✓ Secrets are encrypted at GitHub
- ✓ Secrets not printed in logs (masked automatically)
- ✓ Secrets only available during job execution
- ✓ Use branch protection rules to prevent accidental deployments
- ✓ Review workflow changes in PRs before merging

## Environment Variables

### Backend Environment

Set in Render dashboard → backend service → Environment:

```
NODE_ENV=production
PORT=5000
DB_HOST=...
DB_USER=...
DB_PASSWORD=...
DB_NAME=live_code
REDIS_HOST=...
REDIS_PORT=6379
REDIS_PASSWORD=...
JWT_SECRET=(from GitHub Secrets)
FRONTEND_URL=https://livecode-arena.vercel.app
EXECUTION_ENGINE=isolated_cpp
EXECUTION_PROVIDER_ORDER=isolated_cpp
SUPPORTED_LANGUAGES=cpp
ISOLATED_CPP_RUNNER_URL=https://livecode-cpp-runner.onrender.com
RUNNER_API_KEY=(same value as runner service)
LOG_LEVEL=info
```

### Frontend Environment

Set in Vercel dashboard → Project → Settings → Environment Variables:

```
VITE_API_URL=https://livecode-backend.onrender.com
VITE_SOCKET_URL=https://livecode-backend.onrender.com
REACT_APP_API_URL=https://livecode-backend.onrender.com
REACT_APP_SOCKET_URL=https://livecode-backend.onrender.com
VITE_IDLE_LOGOUT_MINUTES=60
VITE_IDLE_WARNING_SECONDS=300
```

## Troubleshooting

### Workflow Fails at "Test" Stage

**Symptoms:** Tests fail, no deployment

**Debug:**
```bash
# View logs in GitHub Actions
Click failing job → view step logs

# Common issues:
- Missing environment variables
- Database connection failed
- Node modules not installed
- Test database not ready
```

**Solution:**
- Fix code and push again
- Check environment variables
- Run tests locally: `npm test`

### Workflow Fails at "Build" Stage

**Symptoms:** Docker build fails or Vite build fails

**Debug:**
```bash
# View build logs in GitHub Actions
Common issues:
- Syntax errors in code
- Missing dependencies
- Environment variables not set
- Build size too large
```

**Solution:**
- Fix code and push
- Run build locally: `npm run build`
- Check for TypeScript errors

### Workflow Fails at "Deploy" Stage

**Symptoms:** Deployment initiated but service doesn't come online

**Debug:**
```bash
# Check Render logs
Render Dashboard → Service → Logs

# Check Vercel logs
Vercel Dashboard → Project → Deployments → [Deployment]

# Common issues:
- Service startup failed
- Environment variables missing
- Database migration failed
- Port binding failed
```

**Solution:**
- Check service logs for errors
- Verify environment variables
- Manually restart service
- Check database connectivity

### Smoke Tests or E2E Tests Fail

**Symptoms:** Deployment succeeds but tests fail

**Debug:**
```bash
# Frontend smoke, E2E, backend release verification, and backend smoke are blocking.

Check:
- Health endpoints: /health/live and /health/ready
- API connectivity
- Database state
- Service logs
- Frontend smoke artifacts for screenshots
- Vercel deployment URL from the workflow summary
```

**Solution:**
- Investigate error messages
- Manual testing
- Check service health
- Review logs

## Performance Tips

1. **Faster Builds:**
   - Use branch protection to prevent invalid merges
   - Run tests locally before pushing
   - Keep commits atomic (one feature per commit)

2. **Faster Deployments:**
   - Reduce artifact size
   - Cache dependencies
   - Parallelize jobs
   - Optimize Docker layers

3. **Better Debugging:**
   - Add descriptive commit messages
   - Use meaningful branch names
   - Review workflow logs regularly
   - Archive test artifacts

## Integration with Development

### Local Development

```bash
# Test before pushing
npm test              # Run unit tests
npm run build         # Build locally
FRONTEND_SMOKE_URL=https://live-code-arena.vercel.app npm run smoke:production

# Then push
git push origin main  # Triggers CI/CD
```

### Pre-commit Hooks (Optional)

```bash
# Create .git/hooks/pre-push to prevent bad deploys
```

### Code Review

```bash
# Require reviews before merge to main/production
GitHub Settings → Branches → Branch Protection Rules
- Require pull request reviews
- Require status checks to pass
- Require branches to be up to date
```

---

## Reference

**GitHub Actions Docs:** https://docs.github.com/en/actions  
**Render Deployment API:** https://render.com/docs/api  
**Vercel Deployment:** https://vercel.com/docs/deployments

**Workflows in This Repo:**
- `.github/workflows/ci.yml`
- `.github/workflows/deploy-backend.yml`
- `.github/workflows/deploy-frontend.yml`

**Related Files:**
- `DEPLOYMENT_QUICKSTART.md` - Quick start guide
- `docs/history/LEGACY_DEPLOYMENT_PRODUCTION.md` - Historical detailed guide
- `backend/scripts/deploymentInit.js` - Initialization
- `backend/scripts/pistonSetup.js` - Runtime setup
