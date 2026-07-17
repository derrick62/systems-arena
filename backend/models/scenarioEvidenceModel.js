const db = require("../config/database");

const mapEvidence = (row) => ({
  evidenceId: Number(row.evidence_id), category: row.category, source: row.source,
  severity: row.severity, message: row.message, correlationId: row.correlation_id,
  metadata: typeof row.metadata === "string" ? JSON.parse(row.metadata) : row.metadata,
  occurredAt: row.occurred_at,
});

const append = async ({ runtimeId, category, source, severity = "info", message, correlationId = null, metadata = null }, connection = db) => {
  const [result] = await connection.query(
    `INSERT INTO scenario_runtime_evidence
     (scenario_runtime_id, category, source, severity, message, correlation_id, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [runtimeId, category, source, severity, String(message).slice(0, 1000), correlationId, metadata ? JSON.stringify(metadata) : null],
  );
  const [rows] = await connection.query("SELECT * FROM scenario_runtime_evidence WHERE evidence_id = ?", [result.insertId]);
  return mapEvidence(rows[0]);
};

const listForOwnedSession = async ({ publicId, userId, afterId = 0, category, source, severity, search, limit = 100 }) => {
  const conditions = ["incident.public_id = ?", "incident.user_id = ?", "evidence.evidence_id > ?"];
  const params = [publicId, userId, Number(afterId) || 0];
  if (category) { conditions.push("evidence.category = ?"); params.push(category); }
  if (source) { conditions.push("evidence.source = ?"); params.push(source); }
  if (severity) { conditions.push("evidence.severity = ?"); params.push(severity); }
  if (search) { conditions.push("(evidence.message LIKE ? OR evidence.correlation_id LIKE ?)"); params.push(`%${search}%`, `%${search}%`); }
  params.push(Math.min(Math.max(Number(limit) || 100, 1), 250));
  const [rows] = await db.query(
    `SELECT evidence.* FROM scenario_runtime_evidence evidence
     JOIN scenario_runtimes runtime ON runtime.scenario_runtime_id = evidence.scenario_runtime_id
     JOIN incident_sessions incident ON incident.incident_session_id = runtime.incident_session_id
     WHERE ${conditions.join(" AND ")} ORDER BY evidence.evidence_id ASC LIMIT ?`, params,
  );
  return rows.map(mapEvidence);
};

module.exports = { append, listForOwnedSession };
