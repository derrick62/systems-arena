# Troubleshooting Guide

> **Current execution path:** C++ submissions run through `executionEngineService` and the configured provider: `piston`, `isolated_cpp`, `native_cpp`, or `auto`. Start with [EXECUTION.md](./EXECUTION.md) for execution failures, and use the v6 schema plus v7 seed for database reset testing.

**Version**: 2.1.0
**Last Updated**: June 2026

Quick solutions to common problems.

---

## Development Issues

### Backend Won't Start

**Error**: `npm run dev` fails with error message

**Solutions**:

1. **Check Node.js version**
   ```bash
   node --version  # Should be 18+
   ```

2. **Install dependencies**
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

3. **Check .env file**
   ```bash
   cat backend/.env
   # Verify DB_HOST, DB_USER, DB_PASSWORD are set
   ```

4. **Verify MySQL running**
   ```bash
   mysql -h localhost -P 3307 -u root -proot -e "SELECT 1"
   ```

5. **Check that the seed was imported into the same MySQL server the backend uses**
   ```bash
   # Default Docker-backed local app database
   mysql -h localhost -P 3307 -u root -proot live_code -e "SELECT COUNT(*) FROM concepts;"
   ```

   XAMPP usually runs on `localhost:3306` and often uses an empty root password. If you import `seed v7.sql` through XAMPP/phpMyAdmin but `backend/.env` still points to `DB_PORT=3307`, the app will not see the XAMPP data. Use one database target at a time: import the seed into the configured `3307` database, or switch `.env` to the XAMPP port/password and restart the backend.

6. **Check port 5000 available**
   ```bash
   lsof -i :5000
   # If in use, kill process or change PORT in .env
   ```

---

### Redis Refuses Connection on Startup

**Error**:

```text
AggregateError [ECONNREFUSED]
connect ECONNREFUSED ::1:6379
connect ECONNREFUSED 127.0.0.1:6379
```

**Cause**: The backend imports the BullMQ submission queue at startup. BullMQ uses Redis, so this error means no Redis server is listening on `localhost:6379` for the backend process. It is not a Piston problem and not an isolated C++ runner problem.

**Local XAMPP setup without Redis**:

XAMPP supplies MySQL but does not supply Redis. A single-process development
server can use the in-process submission driver instead:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=live_code
DB_SSL_ENABLED=false
SUBMISSION_QUEUE_DRIVER=inline
SOCKET_REDIS_ADAPTER_ENABLED=false
```

Start MySQL from the XAMPP control panel, initialize/migrate the configured
database, and then start the backend. Inline jobs are asynchronous and emit the
same Arena events, but they are held in API-process memory. A backend stop loses
pending jobs, and the mode cannot coordinate multiple API processes. Environment
validation therefore rejects `SUBMISSION_QUEUE_DRIVER=inline` in production.

Use `SUBMISSION_QUEUE_DRIVER=redis` for staging, production, multi-process use,
Redis-backed E2E, and durability/restart testing.

**Fix for the default local Docker setup**:

```powershell
# From the repository root
$env:Path += ";C:\Program Files\Docker\Docker\resources\bin"
docker compose up -d redis
docker compose ps redis
```

Then restart the backend:

```powershell
cd backend
npm run dev
```

If you want to start the full local dependency stack at once:

```powershell
docker compose up -d --build mysql redis phpmyadmin isolated-cpp-runner
```

**Expected backend Redis environment**:

```env
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
```

If Redis is running in a different location, update those values in `backend/.env`.

---

### MySQL Reports `user_stats` Missing

**Error**:

```text
Database connected successfully
Database initialization failed
Table 'live_code.user_stats' doesn't exist in engine
```

**Cause**: MySQL is reachable, but the `live_code` database is not in the expected v6/v7 schema state. This usually happens when an old Docker volume or local MySQL database exists from an earlier schema, or when the database was partially imported.

For local development, the cleanest repair is to recreate the local Docker database volume. This deletes local development data, so use it only when you do not need the current local MySQL contents.

```powershell
# From the repository root
$env:Path += ";C:\Program Files\Docker\Docker\resources\bin"
docker compose down
docker volume rm livecodearena_mysql_data
docker compose up -d mysql redis phpmyadmin isolated-cpp-runner
```

After MySQL is healthy, load the baseline and seed:

```powershell
cd backend
npm run db:init
npm run db:migrate -- migrate
npm run db:migrate -- verify
npm run db:verify
```

If you are not using the Docker MySQL service, make sure `backend/.env` matches your real local MySQL credentials. The Docker Compose default is:

```env
DB_HOST=localhost
DB_PORT=3307
DB_USER=root
DB_PASSWORD=root
DB_NAME=live_code
```

---

### Database Connection Failed

**Error**: `Error: connect ECONNREFUSED 127.0.0.1:3307`

**Solutions**:

1. **Start MySQL**
   ```bash
   # macOS
   brew services start mysql

   # Ubuntu/Linux
   sudo systemctl start mysql

   # Docker
   docker run -d -e MYSQL_ROOT_PASSWORD=root mysql:8.0
   ```

2. **Verify credentials**
   ```bash
   mysql -h localhost -P 3307 -u root -proot
   # Try password in .env
   ```

3. **Create database**
   ```bash
   mysql -h localhost -P 3307 -u root -proot -e "CREATE DATABASE IF NOT EXISTS live_code;"
   mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/livecode v6.sql"
   mysql -h localhost -P 3307 -u root -proot live_code < "backend/config/db_versions/working_version/seed v7.sql"
   ```

   For existing databases, run `npm run db:migrate -- status` from `backend/` to confirm migration state.

4. **Check connection pooling**
   - Edit `backend/config/database.js`
   - Ensure `connectionLimit: 10` (adjust if needed)

---

### C++ Code Execution Fails

**Error**: submissions stay queued, return `SYSTEM_ERROR`, or fail before visible tests run

**Solutions**:

1. **Check configured provider mode**
   ```bash
   # Backend environment
   EXECUTION_ENGINE=isolated_cpp
   EXECUTION_PROVIDER_ORDER=isolated_cpp
   ```

2. **Verify Piston if configured**
   ```bash
   curl http://localhost:2000/api/v2/runtimes
   ```

3. **Confirm the C++ runtime is installed for Piston**
   ```bash
   node piston/cli/index.js -u http://localhost:2000 ppman install gcc=10.2.0
   ```

4. **Verify isolated runner if configured**
   ```bash
   curl http://localhost:4010/health/live
   curl http://localhost:4010/health/ready
   ```

5. **Check backend execution configuration**
   - `EXECUTION_ENGINE=isolated_cpp`
   - `EXECUTION_PROVIDER_ORDER=isolated_cpp`
   - `SUPPORTED_LANGUAGES=cpp`
   - `ISOLATED_CPP_RUNNER_URL=http://localhost:4010`
   - `RUNNER_API_KEY` matches the runner value
   - If Piston is intentionally configured, `PISTON_API_URL` points to an authorized or self-hosted Piston API.

6. **Trace the current execution path**
   - Competition: `submissionService` -> queue worker -> `executionEngineService` -> selected provider
   - Practice: `practiceController` -> `executionEngineService` -> selected provider
   - Use the correlation ID in backend logs to follow a submission across test cases.

---

### Socket.io Not Connecting

**Error**: Real-time events not working, console shows `WebSocket connection failed`

**Solutions**:

1. **Check Socket.io is running**
   ```bash
   curl -i http://localhost:5000/socket.io/?EIO=4
   # Should return 200 OK
   ```

2. **Verify CORS settings**
   - Backend: `FRONTEND_URL=http://localhost:3000`
   - Frontend: `http://localhost:5000` (no /api suffix for Socket.io)

3. **Verify Socket.io authentication**
   - The frontend must send the current JWT in the Socket.io handshake `auth.token` payload.
   - Expired or missing tokens are rejected before lobby and match events can run.
   - If login works but realtime does not, clear local auth state, log in again, and inspect the Socket.io handshake in DevTools.

4. **Check nginx proxy** (if deployed)
   ```nginx
   # Must include these headers
   proxy_set_header Upgrade $http_upgrade;
   proxy_set_header Connection "upgrade";
   ```

5. **Network issues**
   - Open browser DevTools → Network tab
   - Look for Socket.io connection attempts
   - Check for CORS errors

---

### Frontend Not Loading

**Error**: Page blank, errors in browser console

**Solutions**:

1. **Check frontend is running**
   ```bash
   curl http://localhost:3000
   # Should return HTML
   ```

2. **Clear cache and rebuild**
   ```bash
   cd frontend
   rm -rf node_modules .cache build
   npm install
   npm start
   ```

3. **Check Vite proxy settings**
   - Ensure `frontend/vite.config.js` proxies `/api` and `/socket.io` to `http://localhost:5000`.
   - The old CRA `package.json` proxy field is no longer used.

4. **Check API endpoint**
   - Services should use relative URLs: `/api/...`
   - Not `http://localhost:5000/...`

5. **Browser console errors**
   - Open DevTools (F12)
   - Check Console tab for JavaScript errors
   - Check Network tab for failed API calls

---

### Test Coverage Too Low

**Error**: `Jest error: Coverage thresholds not met`

**Solution**: Add more tests (see Contributing guide)

---

## Production Issues

### Server Stops Responding

**Error**: All requests timeout, no response

**Root causes**:

1. **Database connection pool exhausted**
   - Check number of concurrent requests
   - May need to increase `connectionLimit`
   - Or reduce concurrent operations

   **Diagnosis**:
   ```bash
   # Check connections
   mysql -h localhost -P 3307 -u root -proot -e "SHOW PROCESSLIST;"
   ```

2. **Code execution timeout**
   - User code is stuck in an infinite loop
   - configured execution provider is unavailable or the submission worker is not processing jobs

   **Fix**: Confirm provider health, check worker logs, and verify provider timeout settings.

3. **Memory leak**
   - Node.js running out of memory
   - Check with: `ps aux | grep node`

   **Fix**: Restart process (use PM2)
   ```bash
   pm2 restart all
   ```

4. **Disk full**
   - Old logs, coverage output, database files, Docker volumes, or local fallback temp files are growing

   **Fix**: Manual cleanup
   ```bash
   # Inspect before deleting; do not remove database files without a backup.
   du -sh backend/logs backend/coverage backend/temp
   ```

**Immediate response**:
```bash
# Check if backend process is running
ps aux | grep "node server.js"

# View recent logs
pm2 logs livecode-api --lines 50

# Restart
pm2 restart livecode-api

# Monitor
pm2 monit
```

---

### High Error Rate

**Error**: 50%+ of API requests returning 500

**Investigation**:

```bash
# Check logs
tail -f /var/log/syslog | grep livecode

# Check database
mysql -e "SHOW PROCESSLIST;"

# Check disk space
df -h

# Check memory
free -h

# Check execution provider availability
curl http://localhost:2000/api/v2/runtimes
curl http://localhost:4010/health/ready
```

**Common causes**:

1. **Database unreachable** → Check MySQL is running
2. **Out of memory** → Restart backend
3. **Disk full** → Inspect logs, coverage output, Docker volumes, and backups
4. **Execution provider unavailable** → Start Piston and/or isolated runner based on `EXECUTION_ENGINE`
5. **Permission denied** → Check file permissions

---

### Slow Requests

**Error**: API responses taking >5 seconds

**Investigation**:

```bash
# Check slow MySQL queries
mysql -e "SET GLOBAL slow_query_log = 'ON'; SET GLOBAL long_query_time = 1;"

# View slow log
tail -f /var/log/mysql/slow.log

# Check network latency
ping localhost  # Should be <1ms
```

**Optimization**:

1. **Add database index**
   ```sql
   CREATE INDEX idx_user_id ON sessions(player1_id);
   ```

2. **Enable query caching** (in MySQL config)
   ```ini
   query_cache_type = 1
   query_cache_size = 256M
   ```

3. **Reduce concurrent requests**
   - Add rate limiting per IP

4. **Profile Node.js**
   ```bash
   # Use flamegraph or clinic.js
   npm install -g clinic
   clinic doctor -- node server.js
   ```

---

### Database Getting Corrupted

**Error**: `SQL syntax error`, `InnoDB: corruption detected`

**Recovery**:

1. **Restore from backup**
   ```bash
   mysql < backup_20260507.sql
   ```

2. **If no backup, repair tables**
   ```sql
   REPAIR TABLE sessions, rounds, problems;
   CHECK TABLE *;
   ```

3. **Dump data for analysis**
   ```bash
   mysqldump live_code > dump.sql
   ```

**Prevention**:

- Enable binary logging
- Set up automated backups
- Use innodb_file_per_table
- Monitor data corruption alerts

---

### Memory Leak

**Symptoms**: Memory usage grows over time, process slows down

**Investigation**:

```bash
# Monitor memory
watch -n 1 'ps aux | grep node | grep -v grep'

# Create heap snapshot (Node.js 10+)
node --expose-gc server.js

# Check for unclosed connections
grep -r "connection" backend/ | grep -v close
```

**Common causes**:

1. **Unclosed database connections** → Add connection.release()
2. **Event listeners not removed** → Add removeListener()
3. **Timers not cleared** → Use clearTimeout/clearInterval
4. **Large objects in closure** → Watch scope

---

### Disk Space Running Out

**Error**: `ENOSPC: no space left on device`

**Quick fix**:

```bash
# Find large files
du -sh backend/logs backend/coverage backend/temp

# Delete old temp files only when using the local fallback runner
find backend/temp -mtime +7 -delete

# Check what's using space
df -h
du -sh /var/lib/mysql  # Usually the biggest

# Compress old logs
gzip /var/log/mysql/slow.log
```

**Long-term**:

- Set up automated temp cleanup (cron job)
- Monitor disk usage with alerts
- Add more storage

---

### SSL/Certificate Issues

**Error**: HTTPS connections failing

**Check certificate**:

```bash
# Verify certificate
openssl x509 -in /etc/letsencrypt/live/domain.com/cert.pem -text -noout

# Test SSL
openssl s_client -connect domain.com:443

# Check expiration
echo | openssl s_client -servername domain.com -connect domain.com:443 2>/dev/null | openssl x509 -noout -dates
```

**Renew if expired**:

```bash
# Auto-renewal (Let's Encrypt)
certbot renew --quiet

# Manual renewal
certbot certonly --force-renewal -d domain.com
```

---

### WebSocket Connection Issues

**Error**: Socket.io clients disconnecting frequently

**Check connection**:

```bash
# Monitor connections
netstat -an | grep 5000 | wc -l

# Check for connection limits
ulimit -n

# Increase if needed
ulimit -n 65536
```

**nginx proxy issues**:

```nginx
# Verify headers are set
location /socket.io {
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_buffering off;
    proxy_read_timeout 86400;
}
```

---

## Debugging Tools

### Browser DevTools

**Console** (`F12`):
- JavaScript errors
- API response preview
- Network timing

**Network tab**:
- API requests/responses
- WebSocket frames
- Performance waterfall

**Storage**:
- JWT token in localStorage
- Session cookies

### Backend Logging

**Enable debug mode**:
```bash
DEBUG=* npm run dev
```

**View specific logs**:
```bash
grep "ERROR" /var/log/syslog | tail -50
```

### Database

**Check connections**:
```sql
SHOW PROCESSLIST;
SHOW STATUS LIKE 'Threads%';
SHOW VARIABLES LIKE 'max_connections';
```

**Analyze query**:
```sql
EXPLAIN SELECT * FROM submissions WHERE user_id = 5;
```

---

## Health Checks

Run these regularly:

```bash
# Backend
curl http://localhost:5000/health/live -i
curl http://localhost:5000/health/ready -i

# Database
mysql -e "SELECT 1"

# Frontend
curl http://localhost:3000 -i | head -1

# Piston
curl http://localhost:2000/api/v2/runtimes

# Isolated C++ runner
curl http://localhost:4010/health/ready

# Disk space
df -h | grep -E "^/dev|Use%"

# Memory
free -h

# Connections
netstat -an | grep ESTABLISHED | wc -l
```

---

## Getting Help

If issue persists:

1. **Check logs**
   ```bash
   tail -f /var/log/syslog
   pm2 logs
   curl http://localhost:5000/debug (if enabled)
   ```

2. **Collect diagnostics**
   ```bash
   node --version
   mysql --version
   docker --version
   curl http://localhost:2000/api/v2/runtimes
   ```

3. **Create minimal reproduction**
   - Document exact steps
   - Include error message
   - Include environment (dev/staging/prod)

4. **Search known issues**
   - PRODUCTION_READINESS_REPORT.md
   - docs/planning/PRACTICE_EDGE_CASES.md
   - GitHub issues

