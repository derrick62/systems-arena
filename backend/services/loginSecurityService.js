/**
 * loginSecurityService.js
 * -----------------------
 * Durable failed-login tracking and temporary lockout enforcement.
 */

const db = require("../config/database");

const MAX_FAILED_ATTEMPTS = Number(process.env.LOGIN_LOCKOUT_MAX_ATTEMPTS || 5);
const WINDOW_MINUTES = Number(process.env.LOGIN_LOCKOUT_WINDOW_MINUTES || 10);
const LOCKOUT_MINUTES = Number(process.env.LOGIN_LOCKOUT_MINUTES || 15);

const normalizeIdentifier = (value) => String(value || "").trim().toLowerCase();

const getClientIp = (req) => {
  const forwardedFor = req.headers?.["x-forwarded-for"];
  if (forwardedFor) {
    return String(forwardedFor).split(",")[0].trim().slice(0, 45);
  }

  return String(req.ip || req.socket?.remoteAddress || "unknown").slice(0, 45);
};

const getUserAgent = (req) =>
  String(req.headers?.["user-agent"] || "").slice(0, 255) || null;

const getActiveLockout = async (loginIdentifier, ipAddress) => {
  const [rows] = await db.query(
    `SELECT event_id, created_at,
            DATE_ADD(created_at, INTERVAL ? MINUTE) AS locked_until,
            TIMESTAMPDIFF(SECOND, NOW(), DATE_ADD(created_at, INTERVAL ? MINUTE)) AS retry_after_seconds
       FROM login_security_events
      WHERE login_identifier = ?
        AND (ip_address <=> ?)
        AND event_type = 'lockout'
        AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)
      ORDER BY created_at DESC
      LIMIT 1`,
    [LOCKOUT_MINUTES, LOCKOUT_MINUTES, loginIdentifier, ipAddress, LOCKOUT_MINUTES],
  );

  const lockout = rows[0];
  if (!lockout || Number(lockout.retry_after_seconds || 0) <= 0) {
    return null;
  }

  return {
    lockedUntil: lockout.locked_until,
    retryAfterSeconds: Number(lockout.retry_after_seconds || 0),
  };
};

const recordEvent = async ({
  req,
  loginIdentifier,
  userId = null,
  eventType,
  reason = null,
  metadata = null,
}) => {
  await db.query(
    `INSERT INTO login_security_events
      (user_id, login_identifier, ip_address, event_type, reason, user_agent, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      normalizeIdentifier(loginIdentifier),
      getClientIp(req),
      eventType,
      reason,
      getUserAgent(req),
      metadata ? JSON.stringify(metadata) : null,
    ],
  );
};

const countRecentFailures = async (loginIdentifier, ipAddress) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS failed_count
       FROM login_security_events
      WHERE login_identifier = ?
        AND (ip_address <=> ?)
        AND event_type = 'failed'
        AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)
        AND created_at > COALESCE(
          (
            SELECT MAX(success_events.created_at)
              FROM login_security_events success_events
             WHERE success_events.login_identifier = ?
               AND (success_events.ip_address <=> ?)
               AND success_events.event_type = 'success'
          ),
          '1970-01-01'
        )`,
    [loginIdentifier, ipAddress, WINDOW_MINUTES, loginIdentifier, ipAddress],
  );

  return Number(rows[0]?.failed_count || 0);
};

const checkLockout = async (req, loginIdentifier) => {
  const normalized = normalizeIdentifier(loginIdentifier);
  if (!normalized) return null;
  return getActiveLockout(normalized, getClientIp(req));
};

const recordFailureAndMaybeLock = async ({
  req,
  loginIdentifier,
  userId = null,
  reason,
}) => {
  const normalized = normalizeIdentifier(loginIdentifier);
  const ipAddress = getClientIp(req);

  await recordEvent({
    req,
    loginIdentifier: normalized,
    userId,
    eventType: "failed",
    reason,
  });

  const failedCount = await countRecentFailures(normalized, ipAddress);
  if (failedCount < MAX_FAILED_ATTEMPTS) {
    return { locked: false, failedCount };
  }

  await recordEvent({
    req,
    loginIdentifier: normalized,
    userId,
    eventType: "lockout",
    reason: "too_many_failed_attempts",
    metadata: {
      failed_count: failedCount,
      window_minutes: WINDOW_MINUTES,
      lockout_minutes: LOCKOUT_MINUTES,
    },
  });

  const lockout = await getActiveLockout(normalized, ipAddress);
  return {
    locked: true,
    failedCount,
    retryAfterSeconds: lockout?.retryAfterSeconds || LOCKOUT_MINUTES * 60,
    lockedUntil: lockout?.lockedUntil || null,
  };
};

const recordSuccess = async ({ req, loginIdentifier, userId }) => {
  await recordEvent({
    req,
    loginIdentifier,
    userId,
    eventType: "success",
    reason: "credentials_valid",
  });
};

module.exports = {
  LOCKOUT_MINUTES,
  MAX_FAILED_ATTEMPTS,
  WINDOW_MINUTES,
  checkLockout,
  normalizeIdentifier,
  recordFailureAndMaybeLock,
  recordSuccess,
};
