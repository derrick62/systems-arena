# Deployment

Deploy the frontend as static assets and the backend as a Node.js web service. Provide managed MySQL. Provide Redis when running more than one API instance or when durable cross-instance Socket.IO fan-out is required.

Required production configuration includes database credentials, strong access/refresh token secrets, allowed frontend origins, public API URL, email settings where account email flows are enabled, and owner bootstrap controls. Run migrations as a release step before accepting traffic.

Release order:

1. Back up the database and verify restore metadata.
2. Deploy configuration and run migrations once.
3. Deploy the API and confirm liveness/readiness.
4. Deploy the frontend with its API and Socket.IO URLs.
5. Run authenticated learner and admin smoke tests.
6. Observe error rates, database connections, realtime delivery, and incident actions.

Do not expose database credentials or enable arbitrary learner command execution.
