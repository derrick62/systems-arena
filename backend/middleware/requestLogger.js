/**
 * requestLogger.js
 * ----------------
 * Adds request IDs and structured HTTP access logs.
 */

const crypto = require("crypto");
const logger = require("../config/logger");

const requestLogger = (req, res, next) => {
  const requestId = req.headers["x-request-id"] || crypto.randomUUID();
  const start = Date.now();

  req.id = requestId;
  res.setHeader("X-Request-Id", requestId);

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const level =
      res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";

    logger[level](
      {
        requestId,
        method: req.method,
        path: req.originalUrl,
        statusCode: res.statusCode,
        durationMs,
        ip: req.ip,
        userId: req.user?.userId,
      },
      "HTTP request completed",
    );
  });

  next();
};

module.exports = requestLogger;
