/**
 * accountSecurityService.js
 * -------------------------
 * Authenticated account-security workflows.
 */

const bcrypt = require("bcryptjs");
const db = require("../config/database");
const refreshTokenService = require("./refreshTokenService");
const { AppError } = require("../middleware/errorHandler");

const BCRYPT_SALT_ROUNDS = 12;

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

const changePassword = async ({ userId, currentPassword, newPassword }) => {
  if (!userId) {
    throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
  }

  if (!currentPassword) {
    throw new AppError(
      "Current password is required.",
      400,
      "VALIDATION_ERROR",
    );
  }

  validateNewPassword(newPassword);

  const [users] = await db.query(
    `SELECT user_id, password, disabled_at
       FROM users
      WHERE user_id = ?
      LIMIT 1`,
    [userId],
  );

  const user = users[0];
  if (!user) {
    throw new AppError("User not found.", 404, "USER_NOT_FOUND");
  }

  if (user.disabled_at) {
    throw new AppError(
      "Your account has been disabled. Please contact support.",
      403,
      "ACCOUNT_DISABLED",
    );
  }

  const currentMatches = await bcrypt.compare(currentPassword, user.password);
  if (!currentMatches) {
    throw new AppError(
      "Current password is incorrect.",
      401,
      "INVALID_CURRENT_PASSWORD",
    );
  }

  const sameAsCurrent = await bcrypt.compare(newPassword, user.password);
  if (sameAsCurrent) {
    throw new AppError(
      "New password must be different from your current password.",
      400,
      "PASSWORD_REUSE",
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);

  await db.query(
    `UPDATE users
        SET password = ?,
            auth_version = auth_version + 1
      WHERE user_id = ?`,
    [passwordHash, userId],
  );

  await refreshTokenService.revokeUserRefreshTokens(userId);

  return { userId };
};

module.exports = {
  changePassword,
};
