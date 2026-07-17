# Troubleshooting

## Backend unreachable

Confirm the API is running and that the frontend URL matches `VITE_API_URL`. `ERR_CONNECTION_REFUSED` means no process accepted the connection.

## Port 5000 already in use

```powershell
Get-NetTCPConnection -LocalPort 5000
Get-Process -Id <OwningProcess>
```

Stop the stale process or choose a different backend port and update the frontend configuration.

## Database startup failure

Check `.env`, MySQL container status, port mapping, database existence, and `/health/ready`. Run `npm run db:migrate -- verify` to validate migration files against the ledger.

## Realtime state not updating

Check the browser network panel for the Socket.IO connection, verify CORS origins, and confirm Redis only if the deployment expects the Redis adapter. Refreshing the incident state through REST should still show authoritative data.

## Scenario cannot publish

Run admin validation, resolve blocking findings, ensure review approval exists, and confirm the version has not already been superseded.
