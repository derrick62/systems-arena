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

const ACTIVE_STATUSES = ["briefing", "provisioning", "investigating", "mitigating", "verifying", "reporting", "evaluating"];

const createOrReuseSession = async ({ publicId, userId, scenarioId, versionId }) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    try {
      const [result] = await connection.query(
        `INSERT INTO incident_sessions
          (public_id, user_id, scenario_id, scenario_version_id, status, expires_at)
         VALUES (?, ?, ?, ?, 'briefing', DATE_ADD(NOW(), INTERVAL 4 HOUR))`,
        [publicId, userId, scenarioId, versionId],
      );
      await connection.query(
        `INSERT INTO incident_session_events
          (incident_session_id, event_type, to_status, actor_type, actor_user_id, reason)
         VALUES (?, 'session_created', 'briefing', 'learner', ?, 'Incident session created.')`,
        [result.insertId, userId],
      );
      await connection.commit();
      return { incidentSessionId: result.insertId, publicId, scenarioId, scenarioVersionId: versionId, status: "briefing", stateVersion: 1, reused: false };
    } catch (error) {
      if (error.code !== "ER_DUP_ENTRY") throw error;
      await connection.rollback();
      const [rows] = await connection.query(
        `SELECT incident_session_id, public_id, scenario_id, scenario_version_id, status, state_version
         FROM incident_sessions
         WHERE user_id = ? AND scenario_id = ? AND status IN (${ACTIVE_STATUSES.map(() => "?").join(",")})
         ORDER BY updated_at DESC LIMIT 1`,
        [userId, scenarioId, ...ACTIVE_STATUSES],
      );
      const active = rows[0];
      if (!active) throw error;
      return {
        incidentSessionId: active.incident_session_id,
        publicId: active.public_id,
        scenarioId: active.scenario_id,
        scenarioVersionId: active.scenario_version_id,
        status: active.status,
        stateVersion: active.state_version,
        reused: true,
      };
    }
  } finally {
    connection.release();
  }
};

const findSessionForUser = async ({ publicId, userId }) => {
  const [rows] = await db.query(
    `SELECT incident.incident_session_id, incident.public_id, incident.status,
            incident.state_version, incident.started_at, incident.completed_at,
            incident.abandoned_at, incident.expires_at, incident.created_at,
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
  const [events] = await db.query(
    `SELECT incident_event_id, event_type, from_status, to_status, actor_type,
            actor_user_id, idempotency_key, reason, metadata, created_at
     FROM incident_session_events
     WHERE incident_session_id = ?
     ORDER BY created_at, incident_event_id`,
    [rows[0].incident_session_id],
  );
  return {
    incidentSessionId: rows[0].incident_session_id,
    publicId: rows[0].public_id,
    sessionStatus: rows[0].status,
    stateVersion: rows[0].state_version,
    startedAt: rows[0].started_at,
    completedAt: rows[0].completed_at,
    abandonedAt: rows[0].abandoned_at,
    expiresAt: rows[0].expires_at,
    createdAt: rows[0].created_at,
    timeline: events.map((event) => ({
      eventId: event.incident_event_id,
      eventType: event.event_type,
      fromStatus: event.from_status,
      toStatus: event.to_status,
      actorType: event.actor_type,
      actorUserId: event.actor_user_id,
      idempotencyKey: event.idempotency_key,
      reason: event.reason,
      metadata: parseJson(event.metadata, null),
      createdAt: event.created_at,
    })),
    scenario: await loadRelated(mapScenario(rows[0])),
  };
};

const listActiveForUser = async (userId) => {
  const [rows] = await db.query(
    `SELECT public_id FROM incident_sessions
     WHERE user_id = ? AND status IN (${ACTIVE_STATUSES.map(() => "?").join(",")})
     ORDER BY updated_at DESC`,
    [userId, ...ACTIVE_STATUSES],
  );
  return Promise.all(rows.map((row) => findSessionForUser({ publicId: row.public_id, userId })));
};

const findEventByIdempotencyKey = async ({ incidentSessionId, idempotencyKey }) => {
  if (!idempotencyKey) return null;
  const [rows] = await db.query(
    `SELECT incident_event_id, to_status FROM incident_session_events
     WHERE incident_session_id = ? AND idempotency_key = ? LIMIT 1`,
    [incidentSessionId, idempotencyKey],
  );
  return rows[0] || null;
};

const transitionSession = async ({ session, toStatus, actorType, actorUserId, reason, idempotencyKey }) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const completedAt = ["evaluated", "expired", "provision_failed"].includes(toStatus) ? "NOW()" : "completed_at";
    const abandonedAt = toStatus === "abandoned" ? "NOW()" : "abandoned_at";
    const startedAt = toStatus === "investigating" ? "COALESCE(started_at, NOW())" : "started_at";
    const [result] = await connection.query(
      `UPDATE incident_sessions
       SET status = ?, state_version = state_version + 1,
           last_transition_at = NOW(), started_at = ${startedAt},
           completed_at = ${completedAt}, abandoned_at = ${abandonedAt}
       WHERE incident_session_id = ? AND user_id = ? AND state_version = ?`,
      [toStatus, session.incidentSessionId, actorUserId, session.stateVersion],
    );
    if (result.affectedRows !== 1) {
      await connection.rollback();
      return false;
    }
    await connection.query(
      `INSERT INTO incident_session_events
        (incident_session_id, event_type, from_status, to_status, actor_type,
         actor_user_id, idempotency_key, reason)
       VALUES (?, 'status_transition', ?, ?, ?, ?, ?, ?)`,
      [session.incidentSessionId, session.sessionStatus, toStatus, actorType, actorUserId, idempotencyKey || null, reason || null],
    );
    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    if (error.code === "ER_DUP_ENTRY" && idempotencyKey) return true;
    throw error;
  } finally {
    connection.release();
  }
};

module.exports = {
  ACTIVE_STATUSES,
  listPublished,
  findPublishedBySlug,
  createOrReuseSession,
  findSessionForUser,
  listActiveForUser,
  findEventByIdempotencyKey,
  transitionSession,
};
