/**
 * passwordResetService.js
 * -----------------------
 * One-time password reset token lifecycle. Raw reset tokens are only returned
 * to the caller for email delivery; the database stores SHA-256 hashes.
 */

const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const db = require("../config/database");
const config = require("../config/env");
const userIdentityModel = require("../models/userIdentityModel");
const refreshTokenService = require("./refreshTokenService");
const emailService = require("./emailService");
const { AppError } = require("../middleware/errorHandler");

const RESET_TOKEN_BYTES = 32;
const RESET_TOKEN_MINUTES = Number(process.env.PASSWORD_RESET_TOKEN_MINUTES || 60);
const BCRYPT_SALT_ROUNDS = 12;

const hashToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

const createRawToken = () => crypto.randomBytes(RESET_TOKEN_BYTES).toString("base64url");

const getClientIp = (req) => {
  const forwardedFor = req.headers?.["x-forwarded-for"];
  if (forwardedFor) return String(forwardedFor).split(",")[0].trim().slice(0, 45);
  return String(req.ip || req.socket?.remoteAddress || "unknown").slice(0, 45);
};

const getUserAgent = (req) =>
  String(req.headers?.["user-agent"] || "").slice(0, 255) || null;

const getExpiresAt = () =>
  new Date(Date.now() + RESET_TOKEN_MINUTES * 60 * 1000);

const buildResetLink = (token) => {
  const baseUrl = String(config.frontendUrl || "http://localhost:3000").replace(/\/$/, "");
  return `${baseUrl}/reset-password/${encodeURIComponent(token)}`;
};

const requestPasswordReset = async ({ req, email }) => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const genericResponse = {
    sent: false,
    resetLink: null,
    token: null,
  };

  if (!normalizedEmail) return genericResponse;

  const user = await userIdentityModel.findUserByEmail(normalizedEmail);
  if (!user || user.disabled_at) {
    return genericResponse;
  }

  const token = createRawToken();
  const tokenHash = hashToken(token);
  const expiresAt = getExpiresAt();

  await db.query(
    `UPDATE password_reset_tokens
        SET used_at = COALESCE(used_at, NOW())
      WHERE user_id = ?
        AND used_at IS NULL`,
    [user.user_id],
  );

  await db.query(
    `INSERT INTO password_reset_tokens
      (user_id, token_hash, expires_at, created_ip, user_agent)
     VALUES (?, ?, ?, ?, ?)`,
    [user.user_id, tokenHash, expiresAt, getClientIp(req), getUserAgent(req)],
  );

  const resetLink = buildResetLink(token);

  await emailService.sendPasswordResetEmail({
    to: user.email,
    username: user.username,
    resetLink,
    expiresMinutes: RESET_TOKEN_MINUTES,
  });

  return {
    sent: true,
    resetLink,
    token,
    expiresAt,
  };
};

const verifyResetToken = async (token) => {
  if (!token) return false;

  const [rows] = await db.query(
    `SELECT prt.token_id
       FROM password_reset_tokens prt
       JOIN users u ON u.user_id = prt.user_id
      WHERE prt.token_hash = ?
        AND prt.used_at IS NULL
        AND prt.expires_at > NOW()
        AND u.disabled_at IS NULL
      LIMIT 1`,
    [hashToken(token)],
  );

  return rows.length > 0;
};

const validateNewPassword = (password) => {
  if (!password || password.length < 8) {
    throw new AppError(
      "Password must be at least 8 characters.",
      400,
      "VALIDATION_ERROR",
    );
  }

  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new AppError(
      "Password must include uppercase, lowercase, and a number.",
      400,
      "VALIDATION_ERROR",
    );
  }
};

const resetPassword = async ({ token, password }) => {
  if (!token) {
    throw new AppError("Reset token is required.", 400, "VALIDATION_ERROR");
  }

  validateNewPassword(password);

  const connection = await db.getConnection();
  let userId = null;

  try {
    await connection.beginTransaction();

    const [tokens] = await connection.query(
      `SELECT prt.token_id, prt.user_id
         FROM password_reset_tokens prt
         JOIN users u ON u.user_id = prt.user_id
        WHERE prt.token_hash = ?
          AND prt.used_at IS NULL
          AND prt.expires_at > NOW()
          AND u.disabled_at IS NULL
        LIMIT 1
        FOR UPDATE`,
      [hashToken(token)],
    );

    if (tokens.length === 0) {
      throw new AppError(
        "Invalid or expired reset token.",
        400,
        "INVALID_TOKEN",
      );
    }

    userId = tokens[0].user_id;
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

    await connection.query(
      `UPDATE users
          SET password = ?,
              auth_version = auth_version + 1
        WHERE user_id = ?`,
      [passwordHash, userId],
    );

    await connection.query(
      `UPDATE password_reset_tokens
          SET used_at = NOW()
        WHERE token_id = ?`,
      [tokens[0].token_id],
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  await refreshTokenService.revokeUserRefreshTokens(userId);

  return { userId };
};

module.exports = {
  RESET_TOKEN_MINUTES,
  hashToken,
  requestPasswordReset,
  verifyResetToken,
  resetPassword,
};
