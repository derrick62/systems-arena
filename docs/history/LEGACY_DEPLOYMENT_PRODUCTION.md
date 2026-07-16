# Production Deployment Guide

> Historical/reference note: this guide predates the current canonical deployment guide. Use [DEPLOYMENT.md](../DEPLOYMENT.md) for current production instructions. In particular, execution is now provider-based and the current Render blueprint includes a separate `livecode-cpp-runner` service protected by `RUNNER_API_KEY`.

**Last Updated:** June 2026  
**System:** LiveCode Arena  
**Deployment Platform:** Render (Backend) + Vercel (Frontend)  
**Cost:** Free tier  

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Pre-Deployment Checklist](#pre-deployment-checklist)
3. [Step-by-Step Deployment](#step-by-step-deployment)
4. [Post-Deployment Validation](#post-deployment-validation)
5. [Monitoring & Maintenance](#monitoring--maintenance)
6. [Troubleshooting](#troubleshooting)
7. [CI/CD Pipeline Configuration](#cicd-pipeline-configuration)

---

## Architecture Overview

The deployed system uses:

```
┌─────────────────────────────────────────────────────────────────┐
│ Users                                                             │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTPS
                           ▼
         ┌─────────────────────────────────────┐
         │  Vercel (Frontend SPA)              │
         │  livecode-arena.vercel.app          │
         └─────────────────────────────────────┘
                           │ REST + WebSocket
                           ▼
         ┌─────────────────────────────────────┐
         │  Render (Node.js Backend)           │
         │  livecode-backend.onrender.com      │
         ├─────────────────────────────────────┤
         │  - Express API                      │
         │  - Socket.io                        │
         │  - JWT Auth                         │
         └──┬──────────────┬────────────────┬──┘
            │              │                │
            ▼              ▼                ▼
    ┌────────────┐ ┌──────────────┐ ┌────────────────┐
    │   MySQL    │ │    Redis     │ │     Piston     │
    │  (Render)  │ │  (Render)    │ │   (Render)     │
    └────────────┘ └──────────────┘ └────────────────┘
                                      Code Execution
```

---

## Pre-Deployment Checklist

### Required Accounts & Tools

- [ ] GitHub account with repository access
- [ ] Render.com account (sign up free)
- [ ] Vercel account (sign up free)
- [ ] Domain name (optional; use provided *.render.com and *.vercel.app URLs)
- [ ] `openssl` or password generator for JWT secret

### Code Preparation

- [ ] All changes committed and pushed to GitHub main branch
- [ ] `.env.production` template reviewed
- [ ] Database schema verified (backend/config/db_versions/working_version/livecode\ v6.sql)
- [ ] No hardcoded secrets in code

### GitHub Secrets Setup

1. Go to GitHub repo → Settings → Secrets and variables → Actions
2. Add these secrets:

| Secret | Value | Notes |
|--------|-------|-------|
| `RENDER_DEPLOY_KEY` | From Render account settings | Used for automated deployments |
| `RENDER_SERVICE_ID` | From Render service details | Backend service ID |
| `VERCEL_TOKEN` | From Vercel account settings | Personal access token |
| `VERCEL_ORG_ID` | From Vercel team settings | Organization ID |
| `VERCEL_PROJECT_ID` | From Vercel project settings | Project ID |
| `JWT_SECRET` | `openssl rand -hex 32` output | Keep secure! |
| `DB_HOST` | From Render MySQL dashboard | Backend database host |
| `DB_USER` | MySQL user (usually `root`) | Backend database user |
| `DB_PASSWORD` | MySQL password | Backend database password |
| `DB_NAME` | Database name (`live_code`) | Backend database name |
| `RENDER_REDIS_HOST` | From Render Redis dashboard | For smoke tests |
| `RENDER_REDIS_PORT` | Redis port (usually `6379`) | For smoke tests |

---

## Step-by-Step Deployment

### Phase 1: Render Backend Setup (20 minutes)

#### 1.1 Create Render Account & Link GitHub

```bash
1. Go to https://render.com and sign up
2. Click "New +" button
3. Select "Web Service"
4. Authorize GitHub access
5. Select livecode-arena_ repository
```

#### 1.2 Configure Backend Web Service

**Settings:**

| Field | Value |
|-------|-------|
| Name | `livecode-backend` |
| Environment | `Node` |
| Build Command | `cd backend && npm install` |
| Start Command | `npm start` |
| Region | Choose closest to users |
| Plan | Free |

**Build Settings:**

```
Branch: test-deploy
Auto-deploy: On
Health check path: /health/live
```

#### 1.3 Create MySQL Database

```bash
# In Render dashboard:
1. Click "New +"
2. Select "MySQL"
3. Configure:
   - Name: livecode-mysql
   - Plan: Free tier
   - Region: Same as backend service
4. Copy connection credentials
```

#### 1.4 Create Redis Service

```bash
# In Render dashboard:
1. Click "New +"
2. Select "Redis"
3. Configure:
   - Name: livecode-redis
   - Plan: Free
   - Region: Same as backend
4. Copy connection URL
```

#### 1.5 Create Piston Private Service

```bash
# In Render dashboard:
1. Click "New +"
2. Select "Private Service"
3. Configure:
   - Name: livecode-piston
   - Environment: Docker
   - Image: ghcr.io/engineer-man/piston:latest
   - Exposed port: 2000
   - Plan: Free
   - Region: Same as backend
4. Note the internal hostname (livecode-piston.onrender.com)
```

#### 1.6 Set Environment Variables

In Render backend service dashboard → Environment:

```bash
# Core
NODE_ENV=production
PORT=5000

# Database (from MySQL service)
DB_HOST=<from-mysql-dashboard>
DB_PORT=3306
DB_USER=root
DB_PASSWORD=<from-mysql-dashboard>
DB_NAME=live_code

# Redis (from Redis service)
REDIS_HOST=<from-redis-dashboard>
REDIS_PORT=6379
REDIS_PASSWORD=<from-redis-dashboard>

# Security
JWT_SECRET=<use-openssl-rand-hex-32>
CORS_ORIGIN=https://livecode-arena.vercel.app

# Services
PISTON_API_URL=https://livecode-piston.onrender.com/api/v2
FRONTEND_URL=https://livecode-arena.vercel.app
EXECUTION_ENGINE=piston
SUPPORTED_LANGUAGES=cpp

# Logging
LOG_LEVEL=info

# Rate limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

#### 1.7 Initialize Database

Once backend is deployed and MySQL is accessible:

```bash
# Via Render web console or SSH:
mysql -h <mysql-host> -u root -p<password> live_code \
  < backend/config/db_versions/working_version/livecode\ v6.sql

# Or run initialization script:
npm run deploy:init
```

**Expected Output:**
```
✓ Environment variables verified
✓ Database connected
✓ Database schema initialized
✓ Database migrations completed
✓ Admin user created (change password!)
✓ Service health verified
```

### Phase 2: Vercel Frontend Setup (10 minutes)

#### 2.1 Create Vercel Account & Link GitHub

```bash
1. Go to https://vercel.com and sign up
2. Click "Add New..." → "Project"
3. Import repository from GitHub
```

#### 2.2 Configure Frontend Project

**Settings:**

| Field | Value |
|-------|-------|
| Project Name | `livecode-arena` |
| Framework | Vite |
| Root Directory | `frontend` |
| Build Command | `npm run build` |
| Output Directory | `build` |
| Install Command | `npm install` |

#### 2.3 Set Environment Variables

In Vercel project settings → Environment Variables:

```bash
VITE_API_URL=https://livecode-backend.onrender.com
VITE_SOCKET_URL=https://livecode-backend.onrender.com
REACT_APP_API_URL=https://livecode-backend.onrender.com
REACT_APP_SOCKET_URL=https://livecode-backend.onrender.com
VITE_IDLE_LOGOUT_MINUTES=60
VITE_IDLE_WARNING_SECONDS=300
```

#### 2.4 Deploy

```bash
# Vercel automatically detects push to main
# Or manually click "Deploy" in dashboard
```

**Expected Output:**
```
✓ Build successful
✓ Deployment complete
URL: https://livecode-arena.vercel.app
```

---

## Post-Deployment Validation

### 3.1 Health Checks

```bash
# Check backend health
curl https://livecode-backend.onrender.com/health/live
curl https://livecode-backend.onrender.com/health/ready

# Expected: 200 OK with service status
{
  "status": "healthy",
  "checks": {
    "database": { "healthy": true },
    "redis": { "healthy": true },
    "piston": { "healthy": true }
  }
}
```

### 3.2 Access Frontend

```
Open: https://livecode-arena.vercel.app
Expected: Landing page loads, no console errors
```

### 3.3 Test Authentication

```bash
1. Sign up with test account
2. Check email verification (if configured)
3. Login successfully
4. Profile loads correctly
```

### 3.4 Test Code Execution

```bash
1. Navigate to /practice
2. Start a practice problem
3. Write C++ code in editor
4. Click "Run Tests"
5. Expected: Test results within 10 seconds
```

### 3.5 Test Real-time Features

```bash
1. Open /lobby in two browser tabs
2. Create a match in one tab
3. Other tab should show new match
4. Click "Join" → should enter arena
5. Submit code → should execute and show results
```

### 3.6 Run Smoke Tests

```bash
cd backend
npm run smoke:production
```

**Expected Output:**
```
✓ Environment verified
✓ Database connectivity confirmed
✓ Redis connectivity confirmed
✓ Piston connectivity confirmed
✓ Content readiness verified
✓ All checks passed
```

---

## Monitoring & Maintenance

### 4.1 Set Up Monitoring

**Render Dashboard:**
- Monitor backend CPU, memory, network
- Check MySQL query performance
- Monitor Redis memory usage

**Logs:**
```bash
# View backend logs
Render dashboard → Service → Logs

# Filter by level
NODE_ENV=production npm run logs:production
```

**Alerts:**
- Set up Render alerts for service failures
- Monitor error rates in logs

### 4.2 Regular Maintenance

| Task | Frequency | Notes |
|------|-----------|-------|
| Database backups | Daily | Configure via Render or manual exports |
| Security updates | Weekly | Patch Node.js, dependencies |
| Performance review | Weekly | Check slow queries, optimize |
| User feedback | As needed | Monitor support channels |
| Cost review | Monthly | Monitor Render free tier usage |

### 4.3 Backup & Recovery

```bash
# Export MySQL database
mysqldump -h <host> -u root -p live_code > backup.sql

# Restore database
mysql -h <host> -u root -p live_code < backup.sql

# Redis backup (via Render dashboard)
Render → Services → livecode-redis → Export data
```

---

## Troubleshooting

### Issue: Backend service crashes after deploy

**Symptoms:** 502 Bad Gateway, service in "crashed" state

**Diagnosis:**
```bash
# Check logs
Render Dashboard → Backend Service → Logs

# Look for:
- DB_HOST unreachable
- PORT already in use
- Out of memory
```

**Solutions:**
```bash
# 1. Verify environment variables
Render Dashboard → Environment tab

# 2. Check database connectivity
mysql -h <host> -u root -p -e "SELECT 1"

# 3. Restart service
Render Dashboard → Service → Restart

# 4. Manual redeploy
git push origin test-deploy  # Triggers CI/CD
```

### Issue: WebSocket connection fails

**Symptoms:** Real-time features don't work, console errors about Socket.io

**Diagnosis:**
```bash
# Check if backend is running
curl https://livecode-backend.onrender.com/health/live

# Check CORS headers
curl -H "Origin: https://livecode-arena.vercel.app" \
     https://livecode-backend.onrender.com
```

**Solutions:**
```bash
# 1. Verify CORS_ORIGIN in environment
CORS_ORIGIN=https://livecode-arena.vercel.app

# 2. Check Socket.io configuration in server.js
grep -A 5 "cors:" backend/server.js

# 3. Rebuild to pick up new environment
git push origin test-deploy
```

### Issue: Code execution times out

**Symptoms:** Piston API calls timeout, code never executes

**Diagnosis:**
```bash
# Test Piston connectivity
curl https://livecode-piston.onrender.com/api/v2/info

# Check Piston logs
Render Dashboard → livecode-piston Service → Logs
```

**Solutions:**
```bash
# 1. Restart Piston service
Render Dashboard → livecode-piston → Restart

# 2. Verify C++ runtime is installed
# (may need manual SSH or Render console)

# 3. Increase timeout in executionEngineService
backend/services/executionEngineService.js:
// Increase from 15s to 30s
timeout: 30000
```

### Issue: Database quota exceeded

**Symptoms:** "Disk quota exceeded" errors, table operations fail

**Diagnosis:**
```bash
# Check database size
SELECT SUM(data_length + index_length) 
FROM information_schema.tables 
WHERE table_schema = 'live_code';
```

**Solutions:**
```bash
# 1. Upgrade Render MySQL plan
Render Dashboard → livecode-mysql → Change Plan

# 2. Archive old data
DELETE FROM submissions WHERE created_at < DATE_SUB(NOW(), INTERVAL 6 MONTH);

# 3. Optimize tables
OPTIMIZE TABLE problems, test_cases, users;
```

---

## CI/CD Pipeline Configuration

### 5.1 Automated Deployments

Configured workflows in `.github/workflows/`:

**On push to `main`:**
1. Run tests (backend + frontend)
2. Build Docker image (backend)
3. Deploy to Render (backend)
4. Deploy to Vercel (frontend)
5. Run smoke tests & E2E tests
6. Post deployment summary to GitHub

**On push to `production`:**
- Same as above, plus extra validations

### 5.2 Manual Deployments

```bash
# Trigger deployment via GitHub
git push origin test-deploy

# Or manually in Render/Vercel dashboard
Render → Backend → Manual Deploy
Vercel → Project → Redeploy

# Or via Render API
curl -X POST "https://api.render.com/deploy/srv-<service-id>" \
  -H "Authorization: Bearer <deploy-key>"
```

### 5.3 Monitoring CI/CD

**GitHub Actions:**
```bash
# View workflow runs
GitHub → Actions → select workflow → view runs

# Check logs for failures
Click run → view logs
```

**Render Deployments:**
```bash
Render → Services → service → Deployments tab
```

---

## Deployment Checklist (Summary)

**Before First Deploy:**
- [ ] All code committed and pushed
- [ ] Environment files created from templates
- [ ] GitHub secrets configured
- [ ] External services accounts created (Render, Vercel)

**After First Deploy:**
- [ ] Backend service running (check logs)
- [ ] Database initialized with schema
- [ ] Admin user created
- [ ] Frontend loads at Vercel URL
- [ ] Health checks pass
- [ ] Authentication works
- [ ] Code execution works
- [ ] Real-time features work

**Ongoing:**
- [ ] Monitor error logs daily
- [ ] Review performance metrics weekly
- [ ] Apply security updates promptly
- [ ] Backup database weekly
- [ ] Test disaster recovery quarterly

---

## Quick Reference

| Component | URL | Notes |
|-----------|-----|-------|
| Frontend | https://livecode-arena.vercel.app | User-facing app |
| Backend API | https://livecode-backend.onrender.com | REST endpoints |
| Backend Health | https://livecode-backend.onrender.com/health/live | Liveness probe |
| MySQL | <host>.onrender.com:3306 | Only accessible from Render |
| Redis | <host>.onrender.com:6379 | Only accessible from Render |
| Piston API | https://livecode-piston.onrender.com/api/v2 | Code execution |
| GitHub Actions | github.com/derrick62/livecode-arena_/actions | CI/CD logs |
| Render Dashboard | render.com | Service management |
| Vercel Dashboard | vercel.com | Frontend management |

---

## Support & Escalation

**First Deploy Issues:**
1. Check GitHub Actions logs for build failures
2. Check Render service logs for runtime errors
3. Verify all environment variables are set
4. Check database schema was initialized

**Production Issues:**
1. Check health endpoint: `GET /health/live`
2. Review recent logs
3. Verify external service connectivity
4. Restart affected services
5. Check Render status page for platform issues

**Getting Help:**
- Render documentation: https://render.com/docs
- Vercel documentation: https://vercel.com/docs
- GitHub Actions: https://docs.github.com/en/actions
- LiveCode Arena docs: `docs/` folder

---

**Last deployment:** [Date]  
**Last health check:** [Date]  
**Deployment contacts:** [@derrick62 on GitHub]
> **Historical record — do not deploy from these instructions.** Use [Deployment](../DEPLOYMENT.md) and [Operations](../OPERATIONS.md).
