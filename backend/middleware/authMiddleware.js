/**
 * authMiddleware.js
 * -----------------
 * JWT Authentication Middleware.
 *
 * Verifies that incoming requests have a valid JWT token
 * in the Authorization header and attaches the decoded
 * user information to req.user.
 *
 * Expected header format:
 *   Authorization: Bearer <token>
 *
 * On success: req.user = { userId, ... }
 * On failure: Returns 401 with descriptive message
 *
 * Phase 1 hardening: After JWT verification, performs a lightweight
 * DB lookup to reject requests from disabled accounts regardless of
 * whether their token is still cryptographically valid.
 *
 * @module middleware/authMiddleware
 */

const jwt = require("../config/jwt");
const config = require("../config/env");
const db = require("../config/database");

const authStateCache = new Map();

const canUseAuthStateCache = (req) => {
  if (config.auth.stateCacheTtlMs <= 0) return false;
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) return false;
  if (req.originalUrl?.startsWith("/api/admin")) return false;
  return true;
};

const getCachedAuthState = (userId, tokenAuthVersion) => {
  const cached = authStateCache.get(userId);
  if (!cached) return null;

  if (cached.expiresAt <= Date.now()) {
    authStateCache.delete(userId);
    return null;
  }

  if (Number(cached.auth_version || 0) !== Number(tokenAuthVersion || 0)) {
    authStateCache.delete(userId);
    return null;
  }

  return cached;
};

const setCachedAuthState = (userId, state) => {
  if (config.auth.stateCacheTtlMs <= 0) return;
  authStateCache.set(userId, {
    ...state,
    expiresAt: Date.now() + config.auth.stateCacheTtlMs,
  });
};

const clearAuthStateCacheForUser = (userId) => {
  authStateCache.delete(Number(userId));
  authStateCache.delete(String(userId));
};

/**
 * Authentication middleware function.
 *
 * This middleware:
 *   1. Extracts the Authorization header
 *   2. Validates the Bearer token format
 *   3. Verifies the JWT signature and expiration
 *   4. Checks that the account has not been disabled
 *   5. Attaches decoded user data to req.user
 *   6. Calls next() on success, returns 401 on failure
 *
 * @param {Object} req - Express request object
 * @param {Object} req.headers.authorization - "Bearer <token>"
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 * @returns {Promise<void>}
 */
const authMiddleware = async (req, res, next) => {
  // --------------------------------------------------
  // Step 1: Extract Authorization Header
  // --------------------------------------------------
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message:
        "Authentication required. Please log in and provide a valid token.",
      error: "NO_TOKEN",
    });
  }

  // --------------------------------------------------
  // Step 2: Validate Bearer Token Format
  // --------------------------------------------------
  const parts = authHeader.split(" ");

  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return res.status(401).json({
      success: false,
      message: "Invalid token format. Expected format: Bearer <token>",
      error: "INVALID_FORMAT",
    });
  }

  const token = parts[1];

  // --------------------------------------------------
  // Step 3: Verify JWT Token
  // --------------------------------------------------
  let decoded;
  try {
    decoded = jwt.verifyToken(token);
  } catch (error) {
    // --------------------------------------------------
    // Handle JWT Verification Errors
    // --------------------------------------------------

    // Token has passed its expiration time
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please log in again.",
        error: "TOKEN_EXPIRED",
      });
    }

    // Token is malformed or signature is invalid
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token. Please log in again.",
        error: "TOKEN_INVALID",
      });
    }

    // Token has no audience or issuer match (unlikely but possible)
    if (error.name === "NotBeforeError") {
      return res.status(401).json({
        success: false,
        message: "Token is not yet active. Please try again later.",
        error: "TOKEN_NOT_ACTIVE",
      });
    }

    // Catch-all for any other JWT errors
    return res.status(401).json({
      success: false,
      message: "Authentication failed. Please log in again.",
      error: "AUTH_FAILED",
    });
  }

  // --------------------------------------------------
  // Step 4: Check Account Is Not Disabled
  //
  // A valid JWT alone is not sufficient — admins can disable accounts
  // at any time, but previously issued tokens remain cryptographically
  // valid until they expire. We perform a lightweight single-column
  // lookup here so that disabled accounts are rejected on every
  // protected request, not just at login.
  // --------------------------------------------------
  try {
    const tokenAuthVersion = Number(decoded.auth_version || 0);
    const cachedState = canUseAuthStateCache(req)
      ? getCachedAuthState(decoded.userId, tokenAuthVersion)
      : null;
    let accountState = cachedState;

    if (!accountState) {
      const [rows] = await db.query(
        "SELECT disabled_at, is_admin, admin_role, auth_version FROM users WHERE user_id = ?",
        [decoded.userId],
      );

      accountState = rows[0] || null;

      if (accountState && canUseAuthStateCache(req)) {
        setCachedAuthState(decoded.userId, accountState);
      }
    }

    // If the user row no longer exists, treat as invalid token
    if (!accountState) {
      return res.status(401).json({
        success: false,
        message: "Account not found. Please log in again.",
        error: "USER_NOT_FOUND",
      });
    }

    // Reject requests from disabled accounts
    if (accountState.disabled_at !== null) {
      return res.status(403).json({
        success: false,
        message: "Your account has been disabled. Please contact support.",
        error: "ACCOUNT_DISABLED",
      });
    }

    const currentAuthVersion = Number(accountState.auth_version || 0);

    if (tokenAuthVersion !== currentAuthVersion) {
      authStateCache.delete(decoded.userId);
      return res.status(401).json({
        success: false,
        message: "Your account permissions changed. Please refresh your session.",
        error: "AUTH_VERSION_STALE",
      });
    }

    decoded.is_admin = Boolean(accountState.is_admin);
    decoded.admin_role = accountState.admin_role || (accountState.is_admin ? "admin" : "user");
    decoded.auth_version = currentAuthVersion;
  } catch (dbError) {
    // If the DB check itself fails, fail closed — don't let the request
    // through just because we couldn't verify account status.
    return res.status(500).json({
      success: false,
      message: "Authentication check failed. Please try again.",
      error: "AUTH_CHECK_FAILED",
    });
  }

  // --------------------------------------------------
  // Step 5: Attach User to Request
  // --------------------------------------------------
  // Controllers can access: req.user.userId
  req.user = decoded;

  next();
};

authMiddleware.clearAuthStateCacheForUser = clearAuthStateCacheForUser;

module.exports = authMiddleware;
