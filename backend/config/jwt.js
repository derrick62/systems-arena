/**
 * jwt.js
 * ------
 * JWT (JSON Web Token) configuration and utility functions.
 * Single source of truth for all JWT signing and verification.
 *
 * SECURITY NOTE:
 *   In production, JWT_SECRET must be a long, random string
 *   set as an environment variable. Never hardcode secrets.
 *
 *   Generate a secure secret:
 *     node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
 *
 * @module config/jwt
 */

const jwt = require("jsonwebtoken");
const config = require("./env");

// ==============================
// Configuration
// ==============================

/** @constant {string} Secret key for signing and verifying tokens */
const SECRET_KEY = config.jwt.secret;

/** @constant {string} Token expiration time */
const EXPIRES_IN = config.jwt.expiresIn;

// Log warning in development if using default secret
if (
  config.isDevelopment &&
  SECRET_KEY === "super_secret_key_change_in_production"
) {
  console.warn(
    "⚠️  WARNING: Using default JWT secret. " +
      "Set JWT_SECRET in your .env file for production.",
  );
}

// ==============================
// Token Operations
// ==============================

/**
 * Verify a JWT token and return the decoded payload.
 *
 * @param {string} token - JWT token string to verify
 * @returns {Object} Decoded token payload (e.g., { userId: 1 })
 * @throws {JsonWebTokenError} If token is malformed or signature is invalid
 * @throws {TokenExpiredError} If token has expired
 */
const verifyToken = (token) => {
  return jwt.verify(token, SECRET_KEY);
};

/**
 * Sign (create) a new JWT token with the given payload.
 *
 * @param {Object} payload - Data to encode in the token (e.g., { userId: 1 })
 * @param {Object} [options] - Additional JWT sign options
 * @param {string} [options.expiresIn] - Override default expiration
 * @returns {string} Signed JWT token
 */
const signToken = (payload, options = {}) => {
  return jwt.sign(payload, SECRET_KEY, {
    expiresIn: options.expiresIn || EXPIRES_IN,
    ...options,
  });
};

/**
 * Decode a JWT token without verifying signature.
 * Useful for reading token data before verification.
 *
 * @param {string} token - JWT token to decode
 * @returns {Object|null} Decoded payload or null if malformed
 */
const decodeToken = (token) => {
  return jwt.decode(token);
};

module.exports = {
  SECRET_KEY,
  EXPIRES_IN,
  verifyToken,
  signToken,
  decodeToken,
};
