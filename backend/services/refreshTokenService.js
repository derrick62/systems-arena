/**
 * refreshTokenService.js
 * ----------------------
 * Rotating refresh-token persistence. Raw tokens are never stored.
 */

const crypto = require("crypto");
const db = require("../config/database");

const REFRESH_TOKEN_DAYS = Number(process.env.REFRESH_TOKEN_DAYS || 30);
const REFRESH_IDLE_TIMEOUT_MINUTES = Number(
  process.env.REFRESH_IDLE_TIMEOUT_MINUTES || 240,
);
const REFRESH_TOKEN_COOKIE_NAME =
  process.env.REFRESH_TOKEN_COOKIE_NAME || "systems_arena_refresh";

const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

const createRawToken = () => crypto.randomBytes(48).toString("base64url");

const createFamilyId = () => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return crypto.randomBytes(16).toString("hex");
};

const getClientIp = (req) => {
  const forwardedFor = req.headers?.["x-forwarded-for"];
  if (forwardedFor) return String(forwardedFor).split(",")[0].trim().slice(0, 45);
  return String(req.ip || req.socket?.remoteAddress || "unknown").slice(0, 45);
};

const getUserAgent = (req) =>
  String(req.headers?.["user-agent"] || "").slice(0, 255) || null;

const getExpiresAt = () =>
  new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

const getLastActivityTime = (tokenRecord) => {
  const activityValue = tokenRecord?.last_used_at || tokenRecord?.created_at;
  const activityMs = new Date(activityValue).getTime();
  return Number.isFinite(activityMs) ? activityMs : null;
};

const isIdleExpired = (tokenRecord) => {
  if (!REFRESH_IDLE_TIMEOUT_MINUTES || REFRESH_IDLE_TIMEOUT_MINUTES <= 0) {
    return false;
  }

  const lastActivityMs = getLastActivityTime(tokenRecord);
  if (!lastActivityMs) return false;

  const idleLimitMs = REFRESH_IDLE_TIMEOUT_MINUTES * 60 * 1000;
  return Date.now() - lastActivityMs > idleLimitMs;
};

const issueRefreshToken = async ({ req, userId, familyId = null }) => {
  const token = createRawToken();
  const tokenHash = hashToken(token);
  const tokenFamilyId = familyId || createFamilyId();
  const expiresAt = getExpiresAt();

  const [result] = await db.query(
    `INSERT INTO refresh_tokens
      (user_id, family_id, token_hash, expires_at, created_ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, tokenFamilyId, tokenHash, expiresAt, getClientIp(req), getUserAgent(req)],
  );

  return {
    token,
    tokenId: result.insertId,
    familyId: tokenFamilyId,
    expiresAt,
  };
};

const findToken = async (token) => {
  if (!token) return null;

  const [rows] = await db.query(
    `SELECT rt.*, u.disabled_at
       FROM refresh_tokens rt
       JOIN users u ON u.user_id = rt.user_id
      WHERE rt.token_hash = ?
      LIMIT 1`,
    [hashToken(token)],
  );

  return rows[0] || null;
};

const revokeFamily = async (familyId) => {
  if (!familyId) return;
  await db.query(
    `UPDATE refresh_tokens
        SET revoked_at = COALESCE(revoked_at, NOW())
      WHERE family_id = ?`,
    [familyId],
  );
};

const revokeToken = async (token) => {
  if (!token) return;
  const existing = await findToken(token);
  if (!existing) return;

  await db.query(
    `UPDATE refresh_tokens
        SET revoked_at = COALESCE(revoked_at, NOW())
      WHERE token_id = ?`,
    [existing.token_id],
  );
};

const rotateRefreshToken = async ({ req, token }) => {
  const existing = await findToken(token);
  if (!existing) {
    return { ok: false, reason: "not_found" };
  }

  const isExpired = new Date(existing.expires_at).getTime() <= Date.now();
  const isAlreadyUsed = existing.revoked_at || existing.replaced_by_token_id;

  if (isExpired) {
    await revokeToken(token);
    return { ok: false, reason: "expired" };
  }

  if (isIdleExpired(existing)) {
    await revokeFamily(existing.family_id);
    return { ok: false, reason: "idle_expired" };
  }

  if (isAlreadyUsed) {
    await revokeFamily(existing.family_id);
    return { ok: false, reason: "reuse_detected" };
  }

  if (existing.disabled_at) {
    await revokeFamily(existing.family_id);
    return { ok: false, reason: "account_disabled" };
  }

  const next = await issueRefreshToken({
    req,
    userId: existing.user_id,
    familyId: existing.family_id,
  });

  await db.query(
    `UPDATE refresh_tokens
        SET revoked_at = NOW(),
            last_used_at = NOW(),
            replaced_by_token_id = ?
      WHERE token_id = ?`,
    [next.tokenId, existing.token_id],
  );

  return {
    ok: true,
    refreshToken: next.token,
    refreshExpiresAt: next.expiresAt,
    userId: existing.user_id,
  };
};

const revokeUserRefreshTokens = async (userId) => {
  await db.query(
    `UPDATE refresh_tokens
        SET revoked_at = COALESCE(revoked_at, NOW())
      WHERE user_id = ?`,
    [userId],
  );
};

module.exports = {
  REFRESH_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_DAYS,
  REFRESH_IDLE_TIMEOUT_MINUTES,
  issueRefreshToken,
  rotateRefreshToken,
  revokeFamily,
  revokeToken,
  revokeUserRefreshTokens,
};
