/**
 * adminStepUpService.js
 * ---------------------
 * Short-lived re-authentication for sensitive admin actions.
 */

const bcrypt = require("bcryptjs");

const db = require("../config/database");
const jwt = require("../config/jwt");
const {
  isConsistentAdminIdentity,
  normalizeAdminRole,
} = require("../config/adminPermissions");
const { AppError } = require("../middleware/errorHandler");

const STEP_UP_PURPOSE = "admin_step_up";
const STEP_UP_EXPIRES_IN = process.env.ADMIN_STEP_UP_EXPIRES_IN || "10m";

const extractToken = (req) =>
  req.headers["x-admin-step-up-token"] ||
  req.body?.adminStepUpToken ||
  req.query?.adminStepUpToken ||
  null;

const verifyPasswordAndIssueToken = async ({ userId, password, authVersion }) => {
  if (!password || typeof password !== "string") {
    throw new AppError(
      "Confirm your password to continue.",
      401,
      "ADMIN_STEP_UP_REQUIRED",
    );
  }

  const [users] = await db.query(
    `SELECT user_id, password, disabled_at, is_admin, admin_role, auth_version
     FROM users
     WHERE user_id = ?`,
    [userId],
  );

  const user = users[0];
  if (!user || user.disabled_at) {
    throw new AppError("Admin account is not available.", 403, "ADMIN_ACCOUNT_BLOCKED");
  }

  const role = normalizeAdminRole(user);
  if (role === "user" || !isConsistentAdminIdentity(user)) {
    throw new AppError("Admin access required.", 403, "ADMIN_REQUIRED");
  }

  const matches = await bcrypt.compare(password, user.password);
  if (!matches) {
    throw new AppError("Password confirmation failed.", 401, "ADMIN_STEP_UP_INVALID");
  }

  const currentAuthVersion = Number(user.auth_version || 0);
  if (Number(authVersion || 0) !== currentAuthVersion) {
    throw new AppError(
      "Your account permissions changed. Please refresh your session.",
      401,
      "AUTH_VERSION_STALE",
    );
  }

  const token = jwt.signToken(
    {
      purpose: STEP_UP_PURPOSE,
      userId: Number(userId),
      admin_role: role,
      auth_version: currentAuthVersion,
    },
    { expiresIn: STEP_UP_EXPIRES_IN },
  );

  return {
    token,
    expiresIn: STEP_UP_EXPIRES_IN,
  };
};

const verifyStepUpToken = (req) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError(
      "Confirm your password before performing this sensitive admin action.",
      401,
      "ADMIN_STEP_UP_REQUIRED",
      { stepUpRequired: true },
    );
  }

  let decoded;
  try {
    decoded = jwt.verifyToken(token);
  } catch (error) {
    throw new AppError(
      "Your admin confirmation expired. Confirm your password again.",
      401,
      "ADMIN_STEP_UP_REQUIRED",
      { stepUpRequired: true, expired: true },
    );
  }

  if (
    decoded?.purpose !== STEP_UP_PURPOSE ||
    Number(decoded.userId) !== Number(req.user?.userId) ||
    Number(decoded.auth_version || 0) !== Number(req.user?.auth_version || 0)
  ) {
    throw new AppError(
      "Admin confirmation is no longer valid. Confirm your password again.",
      401,
      "ADMIN_STEP_UP_REQUIRED",
      { stepUpRequired: true },
    );
  }

  req.adminStepUp = {
    userId: decoded.userId,
    adminRole: decoded.admin_role,
    authVersion: decoded.auth_version,
  };
};

module.exports = {
  STEP_UP_EXPIRES_IN,
  verifyPasswordAndIssueToken,
  verifyStepUpToken,
};
