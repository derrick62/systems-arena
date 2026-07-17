const crypto = require("crypto");
const db = require("../config/database");
const evidenceModel = require("./scenarioEvidenceModel");

const SERVICE_FIXTURE = [
  ["orders-api", "api", "healthy", { acceptingTraffic: true }],
  ["order-worker", "worker", "critical", { connected: false, configuredRedisPort: 6380 }],
  ["redis-primary", "queue", "healthy", { port: 6379 }],
  ["mysql", "database", "healthy", { acceptingConnections: true }],
];

const faultConfig = () => ({ expectedRedisPort: 6379, configuredRedisPort: 6380, queueName: "order-processing" });
const healthSnapshot = (queuedJobs = 25) => ({ api: "healthy", worker: "critical", redis: "healthy", database: "healthy", queuedJobs });

const seedRuntime = async (connection, runtimeId, generation) => {
  await connection.query("DELETE FROM scenario_runtime_services WHERE scenario_runtime_id = ?", [runtimeId]);
  await connection.query("DELETE FROM scenario_runtime_jobs WHERE scenario_runtime_id = ?", [runtimeId]);
  for (const [key, type, health, details] of SERVICE_FIXTURE) {
    await connection.query(
      `INSERT INTO scenario_runtime_services (scenario_runtime_id, service_key, service_type, health, details)
       VALUES (?, ?, ?, ?, ?)`,
      [runtimeId, key, type, health, JSON.stringify(details)],
    );
  }
  for (let index = 1; index <= 25; index += 1) {
    await connection.query(
      `INSERT INTO scenario_runtime_jobs (scenario_runtime_id, correlation_id, job_type, status, payload)
       VALUES (?, ?, 'fulfill-order', 'queued', ?)`,
      [runtimeId, `g${generation}-order-${String(index).padStart(3, "0")}`, JSON.stringify({ orderId: 1800 + index })],
    );
  }
  const generationId = `runtime-generation-${generation}`;
  await evidenceModel.append({ runtimeId, category: "deployment", source: "platform", severity: "info", message: `Worker Queue Outage generation ${generation} deployed.`, correlationId: generationId, metadata: { generation } }, connection);
  await evidenceModel.append({ runtimeId, category: "configuration", source: "order-worker", severity: "warning", message: "Worker environment updated: QUEUE_REDIS_PORT=6380", correlationId: generationId, metadata: { key: "QUEUE_REDIS_PORT", value: "6380" } }, connection);
  await evidenceModel.append({ runtimeId, category: "log", source: "orders-api", severity: "info", message: "POST /orders 201; fulfillment job enqueued.", correlationId: `g${generation}-order-001`, metadata: { statusCode: 201, orderId: 1801 } }, connection);
  await evidenceModel.append({ runtimeId, category: "log", source: "order-worker", severity: "error", message: "Redis connection refused at redis-primary:6380.", correlationId: generationId, metadata: { host: "redis-primary", port: 6380, attempt: 1 } }, connection);
  await evidenceModel.append({ runtimeId, category: "metric", source: "order-processing", severity: "warning", message: "Queue backlog contains 25 pending jobs.", correlationId: generationId, metadata: { queuedJobs: 25, oldestJobSeconds: 720 } }, connection);
  await evidenceModel.append({ runtimeId, category: "health", source: "order-worker", severity: "critical", message: "Worker is disconnected while API, Redis, and MySQL remain healthy.", correlationId: generationId, metadata: { worker: "critical" } }, connection);
};

const findBySessionId = async (incidentSessionId) => {
  const [rows] = await db.query("SELECT * FROM scenario_runtimes WHERE incident_session_id = ? LIMIT 1", [incidentSessionId]);
  return rows[0] || null;
};

const provisionEmbedded = async ({ incidentSessionId }) => db.withTransaction(async (connection) => {
  const [existingRows] = await connection.query("SELECT * FROM scenario_runtimes WHERE incident_session_id = ? FOR UPDATE", [incidentSessionId]);
  if (existingRows[0] && existingRows[0].status === "running") return existingRows[0];
  let runtimeId;
  let generation = 1;
  if (existingRows[0]) {
    runtimeId = existingRows[0].scenario_runtime_id;
    generation = existingRows[0].status === "destroyed"
      ? Number(existingRows[0].generation) + 1
      : Number(existingRows[0].generation);
    await connection.query(
      `UPDATE scenario_runtimes SET runtime_identity = ?, status = 'provisioning', generation = ?,
       fault_config = ?, failure_reason = NULL, teardown_at = NULL WHERE scenario_runtime_id = ?`,
      [crypto.randomUUID(), generation, JSON.stringify(faultConfig()), runtimeId],
    );
  } else {
    const [result] = await connection.query(
      `INSERT INTO scenario_runtimes
       (incident_session_id, runtime_identity, provider, status, fault_key, fault_config)
       VALUES (?, ?, 'embedded', 'provisioning', 'worker-redis-port-mismatch', ?)`,
      [incidentSessionId, crypto.randomUUID(), JSON.stringify(faultConfig())],
    );
    runtimeId = result.insertId;
  }
  await seedRuntime(connection, runtimeId, generation);
  await connection.query(
    `UPDATE scenario_runtimes SET status = 'running', health_snapshot = ?, provisioned_at = NOW(),
     last_heartbeat_at = NOW() WHERE scenario_runtime_id = ?`,
    [JSON.stringify(healthSnapshot()), runtimeId],
  );
  const [rows] = await connection.query("SELECT * FROM scenario_runtimes WHERE scenario_runtime_id = ?", [runtimeId]);
  return rows[0];
});

const resetEmbedded = async (runtimeId) => db.withTransaction(async (connection) => {
  const [rows] = await connection.query("SELECT * FROM scenario_runtimes WHERE scenario_runtime_id = ? FOR UPDATE", [runtimeId]);
  if (!rows[0] || rows[0].status === "destroyed") return null;
  const generation = Number(rows[0].generation) + 1;
  await connection.query("UPDATE scenario_runtimes SET status = 'resetting', generation = ? WHERE scenario_runtime_id = ?", [generation, runtimeId]);
  await seedRuntime(connection, runtimeId, generation);
  await connection.query(
    `UPDATE scenario_runtimes SET status = 'running', fault_config = ?, health_snapshot = ?,
     last_heartbeat_at = NOW(), failure_reason = NULL WHERE scenario_runtime_id = ?`,
    [JSON.stringify(faultConfig()), JSON.stringify(healthSnapshot()), runtimeId],
  );
  return true;
});

const teardown = async (runtimeId) => db.withTransaction(async (connection) => {
  const [result] = await connection.query(
    `UPDATE scenario_runtimes SET status = 'destroyed', health_snapshot = NULL, teardown_at = NOW()
     WHERE scenario_runtime_id = ? AND status <> 'destroyed'`, [runtimeId],
  );
  if (!result.affectedRows) return false;
  await connection.query("DELETE FROM scenario_runtime_jobs WHERE scenario_runtime_id = ?", [runtimeId]);
  await connection.query("UPDATE scenario_runtime_services SET health = 'stopped' WHERE scenario_runtime_id = ?", [runtimeId]);
  return true;
});

const readSnapshot = async (runtimeId) => {
  const [[runtimes], [services], [counts]] = await Promise.all([
    db.query("SELECT * FROM scenario_runtimes WHERE scenario_runtime_id = ? LIMIT 1", [runtimeId]),
    db.query("SELECT service_key, service_type, health, details, updated_at FROM scenario_runtime_services WHERE scenario_runtime_id = ? ORDER BY runtime_service_id", [runtimeId]),
    db.query("SELECT status, COUNT(*) AS count FROM scenario_runtime_jobs WHERE scenario_runtime_id = ? GROUP BY status", [runtimeId]),
  ]);
  if (!runtimes[0]) return null;
  const parse = (value) => typeof value === "string" ? JSON.parse(value) : value;
  return {
    runtimeId: runtimes[0].scenario_runtime_id,
    runtimeIdentity: runtimes[0].runtime_identity,
    provider: runtimes[0].provider,
    status: runtimes[0].status,
    generation: runtimes[0].generation,
    faultKey: runtimes[0].fault_key,
    health: parse(runtimes[0].health_snapshot),
    provisionedAt: runtimes[0].provisioned_at,
    lastHeartbeatAt: runtimes[0].last_heartbeat_at,
    services: services.map((row) => ({ key: row.service_key, type: row.service_type, health: row.health, details: parse(row.details), updatedAt: row.updated_at })),
    queue: counts.reduce((result, row) => ({ ...result, [row.status]: Number(row.count) }), { queued: 0, processing: 0, completed: 0, failed: 0 }),
  };
};

const listCleanupCandidates = async () => {
  const [rows] = await db.query(
    `SELECT runtime.scenario_runtime_id FROM scenario_runtimes runtime
     JOIN incident_sessions incident ON incident.incident_session_id = runtime.incident_session_id
     WHERE runtime.status <> 'destroyed' AND (incident.status IN ('abandoned','expired','provision_failed') OR incident.expires_at <= NOW())`,
  );
  return rows.map((row) => row.scenario_runtime_id);
};

module.exports = { findBySessionId, provisionEmbedded, resetEmbedded, teardown, readSnapshot, listCleanupCandidates };
