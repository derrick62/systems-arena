/**
 * errorHandler.js
 * ---------------
 * Global error handling middleware for Express.
 *
 * This must be the LAST middleware registered in the app.
 * It catches all errors thrown or passed via next(error)
 * from any route or middleware.
 *
 * Features:
 *   - Consistent JSON error response format
 *   - Hides stack traces from API responses
 *   - Handles custom error objects with status codes
 *   - Logs errors for debugging
 *
 * @module middleware/errorHandler
 */

// ==============================
// Custom Error Class
// ==============================

/**
 * Application-specific error with HTTP status code.
 *
 * Usage:
 *   throw new AppError("User not found", 404);
 *   throw new AppError("Validation failed", 400, "VALIDATION_ERROR");
 *
 * @class AppError
 * @extends Error
 */
class AppError extends Error {
  /**
   * @param {string} message - Human-readable error message
   * @param {number} [statusCode=500] - HTTP status code
   * @param {string} [errorCode="INTERNAL_ERROR"] - Machine-readable error code
   */
  constructor(message, statusCode = 500, errorCode = "INTERNAL_ERROR", details = null) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = true; // Distinguishes from unexpected errors

    // Capture stack trace, excluding constructor from it
    Error.captureStackTrace(this, this.constructor);
  }
}

// ==============================
// Global Error Handler Middleware
// ==============================

/**
 * Express global error handler.
 * Four parameters signal to Express that this is an error handler.
 *
 * @param {Error} err - The error object
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function (not used, but required for signature)
 */
const errorHandler = (err, req, res, next) => {
  // --------------------------------------------------
  // Determine Status Code
  // --------------------------------------------------

  // Use the error's status code if it's an AppError,
  // otherwise check if the response already has a status code set,
  // otherwise default to 500
  const statusCode = err.statusCode || res.statusCode || 500;
  const isOperational = Boolean(err.isOperational);
  const requestId = req.id || req.headers?.["x-request-id"] || null;

    // --------------------------------------------------
    // Log the Error (structured)
    // --------------------------------------------------
    const logger = require("../config/logger");
    if (statusCode >= 500) {
      logger.error({ requestId, statusCode, err, url: req.originalUrl, method: req.method }, err.message);
    } else {
      logger.warn({ requestId, statusCode, message: err.message, url: req.originalUrl, method: req.method });
    }

  // --------------------------------------------------
  // Build Response
  // --------------------------------------------------

  const response = {
    success: false,
    message:
      statusCode >= 500 && !isOperational
        ? "We could not complete that request. Please try again."
        : err.message || "We could not complete that request. Please try again.",
    error: isOperational ? err.errorCode || "INTERNAL_ERROR" : "INTERNAL_ERROR",
  };

  if (requestId) {
    response.requestId = requestId;
  }

  if (err.details && (isOperational || statusCode < 500)) {
    response.details = err.details;
  }

  // --------------------------------------------------
  // Send Response
  // --------------------------------------------------
  res.status(statusCode).json(response);
};

// ==============================
// 404 Handler (Route Not Found)
// ==============================

/**
 * Middleware to handle requests to undefined routes.
 * Should be registered after all valid routes but before the error handler.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: "The requested resource was not found.",
    error: "NOT_FOUND",
    requestId: req.id || req.headers?.["x-request-id"] || null,
  });
};

module.exports = {
  AppError,
  errorHandler,
  notFoundHandler,
};
