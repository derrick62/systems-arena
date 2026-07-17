# Systems Arena

Systems Arena is a hands-on training platform for software engineers learning to diagnose, stabilize, and explain failures in realistic systems. Learners work through incidents by inspecting evidence, forming hypotheses, taking controlled actions, verifying recovery, and submitting a root-cause report.

## Current capabilities

- Versioned incident scenarios with admin validation, review, preview, publishing, and analytics
- Stateful incident sessions and a guided investigation lifecycle
- Runtime logs, service health, queue metrics, system events, filters, and live updates
- Safe configuration changes, allowlisted commands, database queries, service restarts, and complete action auditing
- Persistent notes, hypotheses, evidence collection, and investigation timeline
- Recovery checks for connectivity, queue drainage, exactly-once completion, and stability
- Root-cause report evaluation, feedback, incident completion, competency evidence, and learner history

## Local development

Requirements: Node.js 20+, MySQL 8+, and optionally Redis for multi-instance realtime delivery.

```powershell
docker compose up -d mysql redis
cd backend
Copy-Item .env.example .env
npm install
npm run db:init
npm run db:migrate
npm start
```

In a second terminal:

```powershell
cd frontend
npm install
npm start
```

Open `http://localhost:5173`. The API runs at `http://localhost:5000`.

## Documentation

- [Documentation index](./docs/README.md)
- [Product vision](./docs/PRODUCT_VISION.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Getting started](./docs/GETTING_STARTED.md)
- [API reference](./docs/API.md)
- [Roadmap and phase status](./docs/product/ROADMAP.md)
- [Testing](./docs/TESTING.md)
- [Operations](./docs/OPERATIONS.md)
- [Security](./docs/SECURITY.md)

## Repository policy

Generated dependencies, build output, logs, coverage, local environment files, and database data are ignored. Secrets must never be committed. Git staging, commits, and pushes remain deliberate user actions.
