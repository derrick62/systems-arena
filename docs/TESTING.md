# Testing

Backend verification:

```powershell
cd backend
npm run lint
npm test -- --runInBand --coverage=false
npm run smoke:learner
npm run smoke:scenario-admin
npm run db:migrations:check-files
```

Frontend verification:

```powershell
cd frontend
npm run test:ci
npm run build
```

For a release candidate, also initialize an empty test database, apply all migrations, run the full learner incident path, exercise scenario publication, confirm role boundaries, and test liveness/readiness with Redis both enabled and unavailable.
