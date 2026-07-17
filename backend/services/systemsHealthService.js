const config = require("../config/env");
const db = require("../config/database");

const startedAt = new Date();

const liveness = () => ({
  status: "alive",
  release: process.env.RENDER_GIT_COMMIT || process.env.RELEASE_SHA || process.env.GITHUB_SHA || null,
  startedAt: startedAt.toISOString(),
  uptimeSeconds: Math.round(process.uptime()),
  memory: process.memoryUsage(),
  environment: config.nodeEnv,
  timestamp: new Date().toISOString(),
});

const readiness = async () => {
  const database = await db.healthCheck();
  return {
    status: database.healthy ? "ready" : "not_ready",
    checks: { database },
    timestamp: new Date().toISOString(),
  };
};

module.exports = { liveness, readiness };
