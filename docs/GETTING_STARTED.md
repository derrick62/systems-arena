# Getting started

## Prerequisites

- Node.js 20 or newer
- MySQL 8 or newer
- Docker Desktop is recommended for local MySQL and Redis

## Start dependencies

```powershell
docker compose up -d mysql redis
```

## Start the API

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run db:init
npm run db:migrate
npm start
```

Check `http://localhost:5000/health/live` and `http://localhost:5000/health/ready`.

If port 5000 is already in use, identify the owner with `Get-NetTCPConnection -LocalPort 5000` and stop the stale process, or set another `PORT` and update `VITE_API_URL`.

## Start the web app

```powershell
cd frontend
npm install
npm start
```

Open `http://localhost:5173`, register, choose a published scenario, and start an incident.
