const db = require("../config/database");
const logger = require("../config/logger");

const MAX_EVENT_TYPE_LENGTH = 80;
const MAX_CONTEXT_LENGTH = 64;
const MAX_ENTITY_TYPE_LENGTH = 64;
const MAX_ENTITY_ID_LENGTH = 80;
const MAX_SOCKET_ID_LENGTH = 128;
const MAX_STATUS_LENGTH = 40;
const MAX_REASON_LENGTH = 120;
const MAX_METADATA_LENGTH = 8000;

const METRIC_EVENTS = {
  matchCreation: "match_creation",
  practiceSubmitApi: "practice_submit_api",
  socketEmit: "socket_emit",
  socketDeliveryAck: "socket_delivery_ack",
  socketDisconnect: "socket_disconnect",
  matchDisconnectGraceStarted: "match_disconnect_grace_started",
  matchDisconnectForfeit: "match_disconnect_forfeit",
};

const truncate = (value, maxLength) => {
  if (value === null || value === undefined || value === "") return null;
  return String(value).trim().slice(0, maxLength);
};

const normalizeInt = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
};

const normalizeDurationMs = (value) => {
  if (value === null || value === undefined) return null;
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return null;
  return Math.max(0, Math.min(number, 86400000));
};

const safeJson = (value) => {
  if (!value || typeof value !== "object") return null;
  const json = JSON.stringify(value);
  return json.length > MAX_METADATA_LENGTH
    ? JSON.stringify({ truncated: true })
    : json;
};

const recordMetric = async ({
  eventType,
  context = null,
  entityType = null,
  entityId = null,
  userId = null,
  sessionId = null,
  roundId = null,
  submissionId = null,
  socketId = null,
  durationMs = null,
  status = null,
  reason = null,
  metadata = null,
}) => {
  if (!eventType) return null;

  try {
    const queryResult = await db.query(
      `INSERT INTO system_event_metrics
       (event_type, context, entity_type, entity_id, user_id, session_id, round_id,
        submission_id, socket_id, duration_ms, status, reason, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        truncate(eventType, MAX_EVENT_TYPE_LENGTH) || "unknown",
        truncate(context, MAX_CONTEXT_LENGTH),
        truncate(entityType, MAX_ENTITY_TYPE_LENGTH),
        truncate(entityId, MAX_ENTITY_ID_LENGTH),
        normalizeInt(userId),
        normalizeInt(sessionId),
        normalizeInt(roundId),
        normalizeInt(submissionId),
        truncate(socketId, MAX_SOCKET_ID_LENGTH),
        normalizeDurationMs(durationMs),
        truncate(status, MAX_STATUS_LENGTH),
        truncate(reason, MAX_REASON_LENGTH),
        safeJson(metadata),
      ],
    );
    const result = Array.isArray(queryResult) ? queryResult[0] : queryResult;
    return result?.insertId || null;
  } catch (error) {
    logger.warn(
      { err: error, eventType },
      "Failed to record system event metric",
    );
    return null;
  }
};

const recordTiming = (metric) => recordMetric(metric);

const recordSocketEvent = (metric) =>
  recordMetric({
    context: "realtime",
    ...metric,
  });

const getMetricCounts = async (eventTypes = []) => {
  const normalizedEventTypes = eventTypes
    .map((eventType) => truncate(eventType, MAX_EVENT_TYPE_LENGTH))
    .filter(Boolean);

  if (normalizedEventTypes.length === 0) return {};

  try {
    const [rows] = await db.query(
      `SELECT event_type, COUNT(*) AS count
         FROM system_event_metrics
        WHERE event_type IN (?)
        GROUP BY event_type`,
      [normalizedEventTypes],
    );

    return rows.reduce((counts, row) => {
      counts[row.event_type] = Number(row.count || 0);
      return counts;
    }, {});
  } catch (error) {
    logger.warn({ err: error }, "Failed to load system metric counts");
    return {};
  }
};

const getRecentMetrics = async (eventTypes = [], limit = 1000) => {
  const normalizedEventTypes = eventTypes
    .map((eventType) => truncate(eventType, MAX_EVENT_TYPE_LENGTH))
    .filter(Boolean);

  if (normalizedEventTypes.length === 0) return [];

  const normalizedLimit = Math.max(1, Math.min(Number(limit) || 1000, 5000));

  try {
    const [rows] = await db.query(
      `SELECT metric_id, event_type, context, entity_type, entity_id, user_id,
              session_id, round_id, submission_id, socket_id, duration_ms,
              status, reason, metadata, created_at
         FROM system_event_metrics
        WHERE event_type IN (?)
        ORDER BY created_at DESC
        LIMIT ?`,
      [normalizedEventTypes, normalizedLimit],
    );

    return rows;
  } catch (error) {
    logger.warn({ err: error }, "Failed to load recent system metrics");
    return [];
  }
};

module.exports = {
  METRIC_EVENTS,
  getMetricCounts,
  getRecentMetrics,
  recordMetric,
  recordSocketEvent,
  recordTiming,
};
