/**
 * rateLimiter.js
 * --------------
 * Rate limiting middleware configurations.
 *
 * Uses express-rate-limit to protect against:
 *   - Brute force attacks on auth endpoints
 *   - API abuse and denial of service
 *   - Excessive submission attempts
 *
 * Rate limit strategy:
 *   - General API: Relaxed (1000 req / 15 min) - React SPA makes many API calls
 *   - Auth endpoints: Strict (10 req / min) - prevents brute force
 *   - Code submissions: Moderate (30 req / min) - protects official judging
 *   - Preview runs: Relaxed (120 req / min) - learners need quick feedback loops
 *
 * All limiters return consistent JSON responses with retry-after information.
 *
 * @module middleware/rateLimiter
 */

const crypto = require("node:crypto");
const rateLimit = require("express-rate-limit");
const config = require("../config/env");

// ==============================
// Helper: Create Limiter
// ==============================

/**
 * Creates a rate limiter with the given options.
 * All limiters use a consistent, user-friendly response format.
 *
 * @param {Object} options - Rate limit options
 * @param {number} options.windowMs - Time window in milliseconds
 * @param {number} options.max - Max requests per window
 * @param {string} options.message - User-facing error message
 * @param {string} [options.label] - Human-readable label for the limiter (used in error messages)
 * @returns {Function} Express middleware
 */
const createLimiter = (options) => {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: true,  // Return RateLimit-* headers (draft standard)
    legacyHeaders: false,    // Disable X-RateLimit-* headers (older format)
    message: {
      success: false,
      message: options.message || "Too many requests. Please wait a moment and try again.",
      error: "RATE_LIMITED",
      retryAfterSeconds: Math.ceil(options.windowMs / 1000),
      limit: options.max,
      windowMs: options.windowMs,
    },
    // Skip rate limiting in test environment
    skip: () => config.nodeEnv === "test",
    ...(options.keyGenerator ? { keyGenerator: options.keyGenerator } : {}),
    ...(options.skipSuccessfulRequests ? { skipSuccessfulRequests: true } : {}),
  });
};

const normalizeLoginIdentifier = (req) =>
  String(req.body?.email || req.body?.username || "")
    .trim()
    .toLowerCase();

const getNetworkFingerprint = (req) => crypto
  .createHash("sha256")
  .update(String(req.ip || req.socket?.remoteAddress || "unknown"))
  .digest("hex")
  .slice(0, 24);

const credentialRateLimitKey = (req) => {
  const network = getNetworkFingerprint(req);
  const identifier = normalizeLoginIdentifier(req);
  if (!identifier) return `${network}:anonymous`;
  const digest = crypto.createHash("sha256").update(identifier).digest("hex").slice(0, 24);
  return `${network}:${digest}`;
};

// ==============================
// Pre-Configured Limiters
// ==============================

/**
 * General API rate limiter.
 * Applied to all routes by default in server.js.
 *
 * 1000 requests per 15 minutes per IP.
 * This is intentionally relaxed because React SPAs make frequent API calls
 * (polling, state checks, navigation, etc.). A tighter limit would break
 * normal app usage, especially on admin pages with multiple data fetches.
 */
const generalLimiter = createLimiter({
  windowMs: config.rateLimit.general.windowMs,
  max: config.rateLimit.general.max,
  message: "You're making too many requests. Please wait a moment and try again.",
  label: "General API",
});

/**
 * Authentication rate limiter.
 * Applied specifically to login and register routes.
 *
 * 10 requests per minute per IP.
 * This prevents brute-force password guessing while still allowing
 * legitimate users to retry after typing errors.
 */
const authNetworkLimiter = createLimiter({
  windowMs: config.rateLimit.auth.windowMs,
  max: config.rateLimit.auth.networkMax,
  message: "This network is making unusually many authentication requests. Please wait a minute and try again.",
  label: "Authentication network ceiling",
  skipSuccessfulRequests: true,
});

const authCredentialLimiter = createLimiter({
  windowMs: config.rateLimit.auth.windowMs,
  max: config.rateLimit.auth.max,
  message: "Too many login attempts. For security, please wait a minute before trying again.",
  label: "Authentication credential",
  keyGenerator: credentialRateLimitKey,
  skipSuccessfulRequests: true,
});

const authLimiter = [authNetworkLimiter, authCredentialLimiter];

const ownerBootstrapLimiter = createLimiter({
  windowMs: config.rateLimit.ownerBootstrap.windowMs,
  max: config.rateLimit.ownerBootstrap.max,
  message: "Too many owner setup attempts. Wait before trying again.",
  label: "Initial owner bootstrap",
});

/**
 * Submission rate limiter.
 * Applied to the code submission endpoint.
 *
 * 30 requests per minute per IP.
 * Allows rapid testing (submitting every 2 seconds) while preventing
 * automated spam or denial-of-service through the execution engine.
 */
const submissionLimiter = createLimiter({
  windowMs: config.rateLimit.submission.windowMs,
  max: config.rateLimit.submission.max,
  message: "You're submitting code too quickly. Please wait a moment between submissions.",
  label: "Code Submission",
});

const executionPreviewLimiter = createLimiter({
  windowMs: config.rateLimit.executionPreview.windowMs,
  max: config.rateLimit.executionPreview.max,
  message: "You're running code very quickly. Pause briefly, then try again.",
  label: "Preview Execution",
});

// ==============================
// Exports
// ==============================

module.exports = {
  generalLimiter,
  authLimiter,
  credentialRateLimitKey,
  ownerBootstrapLimiter,
  submissionLimiter,
  executionPreviewLimiter,
};
