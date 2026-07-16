const db = require("../config/database");
const logger = require("../config/logger");
const userActivitySummaryModel = require("../models/userActivitySummaryModel");

const MAX_EVENT_TYPE_LENGTH = 64;
const MAX_CONTEXT_LENGTH = 64;
const MAX_METADATA_LENGTH = 4000;

const safeJson = (value) => {
  if (!value || typeof value !== "object") return null;
  const json = JSON.stringify(value);
  return json.length > MAX_METADATA_LENGTH
    ? JSON.stringify({ truncated: true })
    : json;
};

const normalizeEventType = (eventType) =>
  String(eventType || "unknown").trim().slice(0, MAX_EVENT_TYPE_LENGTH);

const normalizeContext = (context) =>
  context ? String(context).trim().slice(0, MAX_CONTEXT_LENGTH) : null;

const getIpAddress = (req) =>
  req?.headers?.["x-forwarded-for"]?.split(",")[0]?.trim()?.slice(0, 45) ||
  req?.ip ||
  req?.socket?.remoteAddress ||
  null;

const getUserAgent = (req) =>
  String(req?.headers?.["user-agent"] || "").slice(0, 255) || null;

const recordEvent = async ({
  req = null,
  userId,
  eventType,
  context = null,
  entityType = null,
  entityId = null,
  durationSeconds = null,
  metadata = null,
}) => {
  if (!userId) return null;

  const normalizedDuration =
    durationSeconds === null || durationSeconds === undefined
      ? null
      : Math.max(0, Math.min(Number(durationSeconds) || 0, 86400));

  try {
    const queryResult = await db.query(
      `INSERT INTO user_activity_events
       (user_id, event_type, context, entity_type, entity_id, duration_seconds, metadata, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        normalizeEventType(eventType),
        normalizeContext(context),
        entityType ? String(entityType).slice(0, 64) : null,
        entityId === null || entityId === undefined ? null : String(entityId).slice(0, 80),
        normalizedDuration,
        safeJson(metadata),
        getIpAddress(req),
        getUserAgent(req),
      ],
    );
    const result = Array.isArray(queryResult) ? queryResult[0] : queryResult;

    await touchUserActivity(userId, normalizedDuration || 0);
    return result?.insertId || null;
  } catch (error) {
    logger.warn(
      { err: error, userId, eventType },
      "Failed to record user activity event",
    );
    return null;
  }
};

const touchUserActivity = async (userId, activeSeconds = 0) => {
  if (!userId) return;

  const duration = Math.max(0, Math.min(Number(activeSeconds) || 0, 86400));

  try {
    await userActivitySummaryModel.touchUserActivity(userId, duration);
  } catch (error) {
    logger.warn({ err: error, userId }, "Failed to touch user activity");
  }
};

const beginSession = async ({ req = null, userId, source = "web" }) => {
  if (!userId) return null;

  try {
    const queryResult = await db.query(
      `INSERT INTO user_active_sessions
       (user_id, source, started_at, last_seen_at, ip_address, user_agent)
       VALUES (?, ?, NOW(), NOW(), ?, ?)`,
      [userId, normalizeContext(source) || "web", getIpAddress(req), getUserAgent(req)],
    );
    const result = Array.isArray(queryResult) ? queryResult[0] : queryResult;
    await touchUserActivity(userId);
    return result?.insertId || null;
  } catch (error) {
    logger.warn({ err: error, userId }, "Failed to begin activity session");
    return null;
  }
};

const endOpenSessions = async ({ userId, endedReason = "logout" }) => {
  if (!userId) return;

  try {
    await db.query(
      `UPDATE user_active_sessions
          SET ended_at = COALESCE(ended_at, NOW()),
              ended_reason = ?,
              duration_seconds = GREATEST(
                COALESCE(duration_seconds, 0),
                TIMESTAMPDIFF(SECOND, started_at, COALESCE(ended_at, NOW()))
              )
        WHERE user_id = ? AND ended_at IS NULL`,
      [String(endedReason).slice(0, 64), userId],
    );
  } catch (error) {
    logger.warn({ err: error, userId }, "Failed to end user activity sessions");
  }
};

module.exports = {
  beginSession,
  endOpenSessions,
  recordEvent,
  touchUserActivity,
};
