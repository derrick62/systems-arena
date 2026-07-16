# Operations Guide

**Version**: 2.1.0
**Last Updated**: June 2026

Guidelines for running and maintaining LiveCode Arena in staging and controlled beta environments. The current system is C++-first, uses provider-based execution through Piston and/or the isolated C++ runner, uses Redis/BullMQ for competitive submission queueing, and uses `livecode v6.sql` plus `seed v7.sql` as the database reset baseline.

Current operations posture: the application exposes machine-readable health endpoints, an admin-facing Operations page, an admin audit log, baseline CI, and a baseline load-test runner. External monitoring, alerting, deployment automation, account/token hardening, full load-test evidence, and restore-drill proof are still required before public production.

---

## Pre-Deployment Checklist

### Week Before Launch

- [ ] **Infrastructure**: VMs provisioned and configured
- [ ] **DNS**: Domain configured, pointing to load balancer
- [ ] **SSL**: Certificate installed and tested
- [ ] **Database**: Backups configured and tested
- [ ] **Monitoring**: Alerts configured for critical metrics
- [ ] **Load testing**: Performed with expected peak load
- [ ] **Security audit**: Completed and issues resolved
- [x] **Admin audit logs**: Sensitive admin mutations captured and reviewable
- [ ] **Documentation**: Runbooks written and tested
- [ ] **Team**: On-call team assigned, trained on procedures
- [ ] **Communication**: Status page and incident channels configured

### Day Before Launch

- [ ] **Final code review**: Latest changes approved
- [ ] **Database**: Fresh backup taken
- [ ] **Test deployment**: Staging environment fully working
- [ ] **Alerts**: Verified all alerting channels active
- [ ] **Restore drill**: Latest backup restored into a fresh database and validated
- [ ] **Team**: On-call schedule confirmed
- [ ] **Communication**: Stakeholders briefed on launch plan

---

## Daily Operations

### Morning Checklist (Before business hours)

```bash
# 1. Check system health
ssh ops@production.example.com

# 2. View error logs from overnight
pm2 logs livecode-api --lines 100

# 3. Check database
mysql -e "SELECT COUNT(*) FROM sessions WHERE created_at > NOW() - INTERVAL 24 HOUR;"

# 4. Monitor memory/disk
free -h
df -h

# 5. View Admin > Operations
# Confirms database, Redis, execution providers, queue, worker, and uptime status.

# 6. View Admin > Audit Logs
# Confirms recent admin mutations are expected.

# 7. View external metrics dashboard
# Open: https://monitoring.example.com/dashboard
```

Also verify configured execution providers before any event or testing window:

```bash
curl http://localhost:2000/api/v2/runtimes
curl http://localhost:4010/health/ready
curl http://localhost:5000/health/ready
```

Confirm the Piston `gcc=10.2.0` runtime is present when Piston is configured, and confirm the isolated runner is `ready` when `isolated_cpp` is configured.

### Load Testing

Run the baseline load rehearsal against a running backend:

```bash
cd backend
npm run load:baseline
```

Default behavior:

- targets `http://localhost:5000`
- creates temporary load-test users directly in MySQL
- logs those users in through `/api/auth/login`
- exercises health, the consolidated Dashboard journey, lobby, and practice learning-path endpoints
- opens Socket.io lobby connections when `socket.io-client` is available
- cleans up temporary users afterward
- fails when configured error-rate, 429-rate, p95-latency, minimum-request, or Socket-connection thresholds are exceeded
- optionally writes a machine-readable JSON regression report

Useful environment variables:

| Variable | Default | Purpose |
|----------|---------|---------|
| `LOAD_BASE_URL` | `http://localhost:5000` | Backend target |
| `LOAD_USERS` | `6` | Virtual users |
| `LOAD_DURATION_SEC` | `30` | Test duration |
| `LOAD_USER_PAUSE_MS` | `350` | Per-user pause between requests |
| `LOAD_INCLUDE_SOCKET` | `true` | Connect users to Socket.io lobby presence |
| `LOAD_INCLUDE_EXECUTION` | `false` | Include execution-provider preview runs |
| `LOAD_MAX_ERROR_RATE_PCT` | `5` | Failure threshold |
| `LOAD_MAX_429_RATE_PCT` | `1` | Rate-limit threshold |
| `LOAD_MAX_P95_MS` | `2500` | Latency threshold |
| `LOAD_MIN_REQUESTS` | users × 3 | Minimum traffic validity threshold |
| `LOAD_REPORT_PATH` | empty | Optional JSON report path |
| `LOAD_CLEANUP` | `true` | Delete temporary users after the run |

Example staging run:

```bash
LOAD_BASE_URL=https://staging.example.com LOAD_USERS=25 LOAD_DURATION_SEC=120 npm run load:baseline
```

For event-day rehearsal, run the baseline once without execution preview, then run a second pass with `LOAD_INCLUDE_EXECUTION=true` after confirming Redis and the configured execution provider are healthy. Treat repeated 429s as a capacity or limiter-calibration signal, not as noise.

### Hourly Monitoring

**Automated via monitoring system** (set up in future):
- API error rate < 0.5%
- P95 latency < 1000ms
- Database connections < 80% of limit
- `/health/ready` returns HTTP 200
- Submission queue failed jobs = 0
- Submission queue backlog stays near normal event baseline
- Submission workers visible when jobs are pending
- configured execution providers remain available
- Memory usage < 80%
- Disk usage < 85%

If alerts trigger → See Incident Response section below.

### Daily Health Checks

Run these scripts daily:

```bash
#!/bin/bash
# health-check.sh

echo "=== System Health Check ==="
echo ""

# 1. API Health
echo "1. API Status:"
curl -s http://localhost:5000/health/live -w "HTTP %{http_code}\n" || echo "FAILED"
curl -s http://localhost:5000/health/ready -w "HTTP %{http_code}\n" || echo "FAILED"

# Admin-authenticated view for the dashboard:
# GET /api/admin/health

# 2. Database
echo "2. Database:"
mysql -e "SELECT COUNT(*) as active_sessions FROM sessions WHERE status='active';" || echo "FAILED"

# 3. Disk
echo "3. Disk Usage:"
df -h | grep "/$"

# 4. Memory
echo "4. Memory:"
free -h | grep Mem

# 5. Processes
echo "5. Core Processes:"
pm2 list

echo ""
echo "All checks complete."
```

---

## Database Maintenance

### Daily

**Backup before any changes**:
```bash
cd /var/www/livecode-arena/backend
npm run backup
```

### Weekly

**Optimize tables**:
```sql
OPTIMIZE TABLE sessions, rounds, submissions, problems;
ANALYZE TABLE users, user_stats;
```

**Check for corruption**:
```sql
CHECK TABLE sessions, rounds, submissions;
```

### Monthly

**Full backup to offsite**:
```bash
# Backup
npm run backup
gzip backups/live_code_*.sql

# Upload to S3
aws s3 cp monthly_backup_$(date +%Y%m).sql.gz s3://backups/livecode/
```

**Review slow queries**:
```sql
SELECT * FROM mysql.slow_log LIMIT 10;
TRUNCATE TABLE mysql.slow_log;
```

---

## Deployment Procedure

### Deploying New Code

**1. In development**:
- Test locally
- Run tests: `npm test`
- Check coverage

**2. In staging**:
- Deploy code
- Run smoke tests
- Verify all features working

**3. In production**:
```bash
# Get latest code
cd /var/www/livecode-arena
git pull origin main

# Install new dependencies (if any)
npm install --production

# Review and apply pending schema migrations when required.
cd backend
npm run db:migrate -- plan
npm run db:migrate -- dry-run
npm run db:migrate -- migrate
npm run db:migrate -- verify

# Stop old process gracefully
pm2 stop livecode-api

# Start new process
pm2 start server.js --name "livecode-api"

# Verify
curl http://localhost:5000/health/ready
```

For SQL or migration changes, also run the maintained MySQL 8.4 checks before calling the deployment healthy:

```bash
cd backend
npm run smoke:production
npm run e2e:arena
npm run curriculum:audit:v7
```

For performance-sensitive changes, run the route/query workflow before and after schema changes:

```bash
cd backend
node scripts/phase2ExplainQueries.js
npm run db:migrate -- plan
npm run db:migrate -- dry-run
```

Use [Performance Budgets](./planning/PHASE_2_PERFORMANCE_BUDGETS.md) as the target list. Do not bypass `schema_migrations`; if migration verification reports a checksum mismatch, resolve that ledger issue before applying new indexes. Inspect `schema_migration_runs` for the run status, failing migration, applied count, error summary, and timestamps.

Run `npm run progress:audit` after grading/reward deployments or when Growth Record values are questioned. It compares competitive records and ELO with completed session history, XP totals with the reward ledger, finalization markers, and stored correct-submission scores. It is read-only and exits non-zero when drift is found.

Keep `DB_TIMEZONE=Z` set for the backend so MySQL round timestamps are parsed consistently by Node.

### User-Data Normalization Operations

The current database includes split user-domain tables for preferences, account security, lifecycle metadata, activity summary, and progress summary. Existing databases should apply the checked migration sequence through `npm run db:migrate`; fresh resets already include these tables in `livecode v6.sql`.

High-risk auth fields remain on `users` and should not be moved casually:

- `password`
- `auth_version`
- `is_admin`
- `admin_role`
- `disabled_at`

The normalization closeout migration removes the old duplicated user-domain columns from `users` after the split tables have been created and backfilled. Do not manually re-add or drop these columns outside the migration flow; schema ownership now belongs to the baseline SQL and numbered migrations.

### Rollback Procedure

If deployment causes issues:

```bash
# 1. Stop the new version
pm2 stop livecode-api

# 2. Revert code
git revert HEAD

# 3. Reinstall dependencies
npm install --production

# 4. Restart
pm2 start server.js --name "livecode-api"

# 5. Verify
curl http://localhost:5000/health/ready

# 6. Notify team
# Post to incident channel
```

---

## Incident Response

### Critical Alert: Readiness Not Ready

**Immediate Actions** (< 2 minutes):

1. **Open Admin > Operations**
   - Identify which dependency is failed or degraded.
   - Check queue `waiting`, `active`, and `failed` counts.
   - Confirm whether a submission worker is visible.

2. **Check the machine-readable endpoint**
   ```bash
   curl -s http://localhost:5000/health/ready
   ```

3. **Act based on failed check**
   - `database`: verify MySQL service, credentials, disk, and connection count.
   - `redis`: verify Redis service and network access.
   - `execution`: verify Piston and/or the isolated C++ runner based on `EXECUTION_ENGINE` and `EXECUTION_PROVIDER_ORDER`.
   - `piston`: verify Piston is running and `gcc=10.2.0` is installed.
   - `isolated_cpp`: verify the runner `/health/ready`, base URL, and matching `RUNNER_API_KEY`.
   - `queue`: inspect failed jobs and Redis availability.
   - `worker`: restart the worker or API process if `RUN_SUBMISSION_WORKER_IN_API=true`.

4. **After recovery**
   - Refresh the admin operations panel.
   - Confirm `/health/ready` returns HTTP 200.
   - Record the failed dependency and resolution in the incident notes.

### Critical Alert: API Error Rate > 10%

**Immediate Actions** (< 2 minutes):

1. **Confirm the alert**
   ```bash
   pm2 logs livecode-api | grep ERROR | tail -20
   ```

2. **Check common issues**
   ```bash
   # Database connection?
   mysql -e "SELECT COUNT(*) FROM information_schema.PROCESSLIST;"
   
   # Memory?
   free -h
   
   # Disk?
   df -h
   ```

3. **Quick fixes**
   - Restart backend: `pm2 restart livecode-api`
   - Restart database: `systemctl restart mysql`
   - Inspect disk usage before cleanup; only clear `backend/temp` when the local fallback runner has been used

4. **If issue persists** (> 10 minutes)
   - Rollback last deployment
   - Notify on-call architect

### Critical Alert: Database Unavailable

**Immediate Actions**:

```bash
# 1. Check if MySQL running
systemctl status mysql

# 2. Try to connect
mysql -u livecode -p

# 3. Check disk space
df -h

# 4. If corrupted, restore backup
mysql < backup_20260507_120000.sql

# 5. If still down, restart MySQL
systemctl restart mysql

# 6. Verify backend can reconnect
pm2 logs livecode-api
```

### Critical Alert: Disk Full

**Immediate Actions**:

```bash
# 1. Find what's using space
du -sh /var/lib/mysql  # Usually the database
du -sh /var/www/livecode-arena/backend/temp
docker system df

# 2. Clean up
# Only for local fallback runner artifacts, after confirming the path:
find /var/www/livecode-arena/backend/temp -mindepth 1 -maxdepth 1 -type d -name "run_*" -mtime +1 -print

# 3. Check database size
mysql -e "SELECT table_name, (data_length + index_length) / 1024 / 1024 as size_mb FROM information_schema.tables WHERE table_schema = 'live_code' ORDER BY size_mb DESC;"

# 4. Archive old data if needed
mysql -e "DELETE FROM submissions WHERE created_at < NOW() - INTERVAL 90 DAY;"
OPTIMIZE TABLE submissions;
```

### Process Restart Procedure

If backend crashes repeatedly:

```bash
# 1. Stop the process
pm2 stop livecode-api

# 2. Check logs for error pattern
pm2 logs livecode-api

# 3. Increase Node.js memory if needed
pm2 start server.js --name "livecode-api" --max-memory-restart 500M

# 4. Enable watch mode to auto-restart on crash
pm2 restart livecode-api --watch

# 5. Monitor for 1 hour
pm2 monit
```

---

## Scaling Operations

### Monitoring Capacity

**Watch these metrics**:

```sql
-- Current connections vs max
SHOW VARIABLES LIKE 'max_connections';
SHOW STATUS LIKE 'Threads_connected';

-- Memory per query
SHOW ENGINE INNODB STATUS\G

-- Query throughput
SHOW STATUS LIKE 'Questions';
```

### Increasing Capacity

**Database connection pool** (when hitting limits):
```bash
# Edit backend/config/database.js
// Before: connectionLimit: 10
// After: connectionLimit: 20

# Then restart
pm2 restart livecode-api
```

**MySQL max connections**:
```ini
# In /etc/mysql/mysql.conf.d/mysqld.cnf
max_connections=1000
```

**Node.js process scaling**:

Single-process API deployment remains the default controlled-beta shape. The codebase now includes optional Socket.io Redis adapter support. Before using PM2 cluster mode, multiple API processes, or multiple hosts:

1. Set `SOCKET_REDIS_ADAPTER_ENABLED=true`.
2. Confirm Redis is reachable by every API instance.
3. Run `npm run smoke:socket:redis` from `backend` against the target Redis service.
4. Start at least two API instances.
5. Verify lobby presence, challenges, match rooms, reconnect, forfeit, and submission-result events across instances.

The Redis adapter smoke starts two temporary Socket.io servers and proves lobby, user, and session room events cross the adapter boundary. Passing the smoke does not replace live staging rehearsal; it proves the adapter and Redis path are working before real app instances are scaled.

---

## Reporting

### Daily Reports

**Template for ops team**:

```
## LiveCode Arena Daily Report
**Date**: May 8, 2026

### Metrics
- Uptime: 99.95%
- API Errors: 23 (0.001%)
- Avg Latency: 245ms (p95: 850ms)
- Peak Concurrent Users: 342
- Database CPU: 35%
- Disk Used: 62%

### Incidents
- None

### Changes Made
- None

### Next 24h Actions
- Weekly optimization (1h)
```

### Metrics Dashboard

Key metrics to track:

| Metric | Target | Alert At |
|--------|--------|----------|
| **Uptime** | 99.9% | < 99.5% |
| **Error Rate** | < 0.1% | > 0.5% |
| **P95 Latency** | < 500ms | > 1000ms |
| **DB Connections** | < 50% of max | > 80% |
| **Memory** | < 60% | > 80% |
| **Disk** | < 70% | > 85% |

---

## Maintenance Windows

### Weekly (Sunday 2am UTC, 2-hour window)

```
- Database optimization
- Log rotation & cleanup
- Backup verification
- Security patches (if any)
```

**Announce to users 48 hours before**.

### Monthly (First Sunday, 1-hour window)

```
- MySQL maintenance
- Hardware updates
- Full backup restoration test
- Disaster recovery drill
```

---

## On-Call Procedures

### On-Call Schedule

- 24/7 coverage required
- Each person: 1 week on, 2 weeks off
- Overlap: 1 day handover
- Escalation: Alert → 10 min response target

### Escalation Path

1. **Level 1 (Immediate)**: Backend error rate spike
   - Response: < 10 minutes
   - Action: Restart, check logs, escalate if needed

2. **Level 2 (Urgent)**: Database unavailable
   - Response: < 5 minutes
   - Action: Attempt restore, escalate

3. **Level 3 (Critical)**: Complete outage
   - Response: < 2 minutes
   - Action: Page all ops team, begin incident response

### Tools Needed

- SSH access to production
- MySQL client
- PM2 access
- Monitoring dashboard login
- Incident tracker (Jira/GitHub)
- Communication (Slack/PagerDuty)

---

## Communication

### Status Page

When incidents occur:

```
INVESTIGATING - API Errors Elevated
We're experiencing higher error rates on code submissions.
Our team is investigating.
Last update: 2026-05-08 14:35 UTC
```

Update every 15 minutes.

### Incident Report Template

```markdown
## Incident Report: [Title]

**Date/Time**: 2026-05-08 14:30-14:45 UTC (15 minutes)
**Severity**: Medium
**Impact**: Code submissions failing for 20% of users

### Root Cause
Database connection pool exhausted due to slow query in practice mode.

### Resolution
Restarted database, added index to user_practice_progress table.

### Prevention
- Add alert for connection pool usage
- Review practice mode queries
- Add more connection pool capacity

### Timeline
- 14:30: Error rate spike detected
- 14:32: Ops team paged
- 14:35: Database restart began
- 14:40: Service restored
- 14:45: All connections normal
```

---

## Runbooks

### Runbook: Database Connection Pool Exhausted

```
1. Confirm issue:
   mysql -e "SHOW PROCESSLIST;" | wc -l
   # If > 15, likely exhausted

2. Identify slow queries:
   mysql -e "SHOW FULL PROCESSLIST;" | grep Sleep

3. Kill slow connections:
   mysql -e "KILL <connection_id>;"

4. Restart backend:
   pm2 restart livecode-api

5. Monitor:
   pm2 monit

6. If persists, increase pool size
```

### Runbook: High Memory Usage

```
1. Check memory:
   free -h
   pm2 list  # Shows memory per process

2. Identify memory leak:
   ps aux --sort=-%mem | head -5

3. Restart process:
   pm2 restart livecode-api

4. Enable max memory restart:
   pm2 restart livecode-api --max-memory-restart 500M

5. Monitor over 1 hour
```

---

## Security Maintenance

### Monthly Security Review

```bash
# 1. Check for outdated packages
npm outdated

# 2. Audit for vulnerabilities
npm audit

# 3. Review user access logs
tail -f /var/log/auth.log | grep sudo

# 4. Check firewall rules
sudo ufw status

# 5. Review database permissions
mysql -e "SELECT user, host FROM mysql.user;"
```

### Regular Tasks

- Rotate SSH keys (quarterly)
- Update server packages (monthly)
- Verify SSL certificates (quarterly)
- Penetration test (annually)

---

## Disaster Recovery

### Full System Restore

If everything goes down:

```bash
# 1. Boot new VM from same image
# 2. Restore code from git
git clone https://github.com/derrick62/livecode-arena_.git

# 3. Restore database backup
mysql < /backup/monthly_backup_202605.sql

# 4. Restart services
systemctl start mysql
systemctl start nginx
pm2 start server.js --name livecode-api

# 5. Verify
curl http://localhost/health
```

### Recovery Time Objectives (RTO/RPO)

- **RTO** (Recovery Time): Target 30 minutes to restore service
- **RPO** (Recovery Point): Daily backups, max 1 day of data loss

---

## Documentation

Keep these files updated:

- [ ] Architecture doc
- [ ] This operations guide
- [ ] Runbooks (add new ones as issues arise)
- [ ] Contact list (on-call, escalation)
- [ ] Access log (who has what permissions)

---

## Training

### New Ops Team Member

1. **Week 1**
   - Read ARCHITECTURE.md
   - Shadow on-call engineer
   - Practice rollback procedure in staging

2. **Week 2**
   - Do first deployment (supervised)
   - Respond to 1 incident (assisted)
   - Review run books

3. **Week 3**
   - First solo on-call shift
   - Pair with experienced team member

---

