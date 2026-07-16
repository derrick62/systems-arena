const db = require("../config/database");

const parseJson = (value, fallback = []) => {
  if (value == null) return fallback;
  if (Array.isArray(value) || typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
};

const mapScenario = (row) => ({
  scenarioId: row.scenario_id,
  slug: row.slug,
  title: row.title,
  summary: row.summary,
  status: row.status,
  versionId: row.scenario_version_id,
  version: row.version_number,
  difficulty: row.difficulty,
  severity: row.severity,
  estimatedMinutes: Number(row.estimated_minutes || 0),
  impact: row.impact,
  alert: row.initial_alert,
  objectives: parseJson(row.objectives),
  stack: parseJson(row.stack),
  runtimeKey: row.runtime_key,
  publishedAt: row.published_at,
});

const baseSelect = `SELECT s.scenario_id, s.slug, s.title, s.summary, s.status,
  sv.scenario_version_id, sv.version_number, sv.difficulty, sv.severity,
  sv.estimated_minutes, sv.impact, sv.initial_alert, sv.objectives, sv.stack,
  sv.runtime_key, sv.published_at
 FROM scenarios s
 JOIN scenario_versions sv ON sv.scenario_version_id = s.current_version_id`;

const loadRelated = async (scenario) => {
  if (!scenario) return null;
  const [[competencies], [services]] = await Promise.all([
    db.query(
      `SELECT c.competency_key, c.name, c.description
       FROM scenario_version_competencies svc
       JOIN competencies c ON c.competency_id = svc.competency_id
       WHERE svc.scenario_version_id = ?
       ORDER BY svc.display_order, c.competency_id`,
      [scenario.versionId],
    ),
    db.query(
      `SELECT service_key, display_name, service_type
       FROM scenario_services
       WHERE scenario_version_id = ?
       ORDER BY display_order, scenario_service_id`,
      [scenario.versionId],
    ),
  ]);
  return {
    ...scenario,
    competencies: competencies.map((row) => ({
      key: row.competency_key,
      name: row.name,
      description: row.description,
    })),
    services: services.map((row) => ({
      key: row.service_key,
      name: row.display_name,
      type: row.service_type,
    })),
  };
};

const listPublished = async () => {
  const [rows] = await db.query(`${baseSelect} WHERE s.status = 'published' ORDER BY s.title, s.scenario_id`);
  return Promise.all(rows.map((row) => loadRelated(mapScenario(row))));
};

const findPublishedBySlug = async (slug) => {
  const [rows] = await db.query(`${baseSelect} WHERE s.slug = ? AND s.status = 'published' LIMIT 1`, [slug]);
  return loadRelated(rows[0] ? mapScenario(rows[0]) : null);
};

const createSession = async ({ publicId, userId, scenarioId, versionId }) => {
  const [result] = await db.query(
    `INSERT INTO incident_sessions
      (public_id, user_id, scenario_id, scenario_version_id, status)
     VALUES (?, ?, ?, ?, 'briefing')`,
    [publicId, userId, scenarioId, versionId],
  );
  return {
    incidentSessionId: result.insertId,
    publicId,
    scenarioId,
    scenarioVersionId: versionId,
    status: "briefing",
  };
};

const findSessionForUser = async ({ publicId, userId }) => {
  const [rows] = await db.query(
    `SELECT incident.public_id, incident.status, incident.created_at,
            s.scenario_id, s.slug, s.title, s.summary,
            sv.scenario_version_id, sv.version_number, sv.difficulty, sv.severity,
            sv.estimated_minutes, sv.impact, sv.initial_alert, sv.objectives,
            sv.stack, sv.runtime_key, sv.published_at
     FROM incident_sessions incident
     JOIN scenarios s ON s.scenario_id = incident.scenario_id
     JOIN scenario_versions sv ON sv.scenario_version_id = incident.scenario_version_id
     WHERE incident.public_id = ? AND incident.user_id = ?
     LIMIT 1`,
    [publicId, userId],
  );
  if (!rows[0]) return null;
  return {
    publicId: rows[0].public_id,
    sessionStatus: rows[0].status,
    createdAt: rows[0].created_at,
    scenario: await loadRelated(mapScenario(rows[0])),
  };
};

module.exports = { listPublished, findPublishedBySlug, createSession, findSessionForUser };
