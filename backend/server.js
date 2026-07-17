/**
 * server.js
 * ---------
 * Main entry point for the LiveCode Arena backend server.
 * Sets up Express, Socket.io, security middleware, and all routes.
 *
 * Middleware order is intentional:
 *   1. Security (Helmet, CORS, Rate Limiting)
 *   2. Parsing (JSON body)
 *   3. Routes
 *   4. Error Handling
 *
 * @module server
 */

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const http = require("http");
const { Server } = require("socket.io");
const Redis = require("ioredis");

// ==============================
// Configuration
// ==============================
const config = require("./config/env");
const logger = require("./config/logger");
const db = require("./config/database");
const { registerSubmissionQueueEvents } = require("./queues/submissionQueue");
const healthService = require("./services/healthService");
const scenarioRuntimeCleanupWorker = require("./workers/scenarioRuntimeCleanupWorker");
const scenarioEvidenceService = require("./services/scenarioEvidenceService");

const configureSocketAdapter = async (io) => {
  if (!config.realtime.redisAdapterEnabled) return;

  try {
    const { createAdapter } = require("@socket.io/redis-adapter");
    const redisOptions = {
      host: config.redis.host,
      port: config.redis.port,
      ...(config.redis.password && { password: config.redis.password }),
    };
    const pubClient = new Redis(redisOptions);
    const subClient = pubClient.duplicate();

    await Promise.all([pubClient.ping(), subClient.ping()]);
    io.adapter(createAdapter(pubClient, subClient));
    logger.info("Socket.io Redis adapter enabled");
  } catch (error) {
    logger.error({ err: error }, "Failed to enable Socket.io Redis adapter");
    if (config.isProduction) {
      throw error;
    }
  }
};

// ==============================
// Import Routes
// ==============================
const authRoutes = require("./routes/authRoutes");
const submissionRoutes = require("./routes/submissionRoutes");
const roundRoutes = require("./routes/roundRoutes");
const sessionRoutes = require("./routes/sessionRoutes");
const lobbyRoutes = require("./routes/lobbyRoutes");
const matchRoutes = require("./routes/matchRoutes");
const adminRoutes = require("./routes/adminRoutes");
const practiceRoutes = require("./routes/practiceRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const executionRoutes = require("./routes/executionRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const legalRoutes = require("./routes/legalRoutes");
const scenarioRoutes = require("./routes/scenarioRoutes");

// ==============================
// Import Middleware
// ==============================
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");
const { generalLimiter } = require("./middleware/rateLimiter");
const requestLogger = require("./middleware/requestLogger");
const performanceMiddleware = require("./middleware/performanceMiddleware");
const authMiddleware = require("./middleware/authMiddleware");
const {
  requireCurrentLegalAcceptance,
} = require("./middleware/legalAcceptanceMiddleware");

// ==============================
// Import Socket Handler
// ==============================
const { setupSocketHandlers } = require("./socket/socketHandler");

// ==============================
// Initialize Express App
// ==============================
const app = express();

// Create HTTP server (required for Socket.io attachment)
const server = http.createServer(app);

if (config.isProduction) {
  app.set("trust proxy", 1);
}

// ==============================
// Setup Socket.io
// ==============================
const io = new Server(server, {
  cors: {
    origin: config.frontendUrl,
    methods: ["GET", "POST"],
    credentials: true,
  },
  // Limit payload size for socket events
  maxHttpBufferSize: 1e6, // 1MB
});

// Make io accessible to services that emit events
const roundService = require("./services/roundService");
const notificationService = require("./services/notificationService");
const submissionProgressService = require("./services/submissionProgressService");
roundService.setIO(io);
notificationService.setIO(io);
submissionProgressService.setIO(io);
scenarioEvidenceService.setIO(io);

// Make io accessible to routes/controllers via req.app.get('io')
app.set("io", io);

// Setup all socket event handlers
configureSocketAdapter(io)
  .then(() => {
    setupSocketHandlers(io);
    registerSubmissionQueueEvents(io);
  })
  .catch((error) => {
    logger.fatal({ err: error }, "Socket.io adapter setup failed");
    process.exit(1);
  });

if (config.queue.driver === "redis" && config.queue.runSubmissionWorkerInApi) {
  require("./workers/submissionWorker");
}

for (const warning of config.validation.warnings) {
  logger.warn({ warning }, "Environment validation warning");
}

// ==============================
// GLOBAL MIDDLEWARE
// Applied to every request in order
// ==============================


// 1. Security headers (Helmet) - crossOriginResourcePolicy must be false
//    otherwise it blocks cross-origin requests even with CORS configured
app.use(helmet({
  crossOriginResourcePolicy: false,
}));

// 2. CORS - handles OPTIONS preflight automatically
app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-admin-step-up-token"],
    preflightContinue: false,
    optionsSuccessStatus: 204,
  })
);

// 3. Request IDs and structured access logs
app.use(requestLogger);
app.use(performanceMiddleware);

// 4. Body parsing - Parse JSON request bodies
app.use(express.json({ limit: "1mb" }));

// ==============================
// HEALTH CHECK
// Unauthenticated endpoint for monitoring
// ==============================
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "LiveCode Arena Backend Running",
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
  });
});

app.get("/health/live", (req, res) => {
  res.json(healthService.liveness());
});

// Readiness endpoint checks dependencies used by submissions and live matches.
const readinessHandler = async (req, res) => {
  try {
    const readiness = await healthService.readiness();
    res.status(readiness.status === "ready" ? 200 : 503).json(readiness);
  } catch (error) {
    logger.error({ err: error }, "Readiness check failed");
    res.status(500).json({ status: "error", message: error.message });
  }
};

app.get("/health/ready", readinessHandler);
app.get("/ready", readinessHandler);

// ==============================
// API ROUTES
// ==============================
// Traffic lanes: sensitive/high-cost routes carry their own specialized
// limiters before the general API limiter is applied to ordinary app traffic.
app.use("/api/auth", authRoutes);
app.use("/api/legal", legalRoutes);
app.use(
  [
    "/api/submissions",
    "/api/execution",
    "/api/sessions",
    "/api/rounds",
    "/api/lobby",
    "/api/match",
    "/api/admin",
    "/api/practice",
    "/api/analytics",
    "/api/dashboard",
    "/api/notifications",
    "/api/scenarios",
  ],
  authMiddleware,
  requireCurrentLegalAcceptance,
);
app.use("/api/submissions", submissionRoutes);
app.use("/api/execution", executionRoutes);
// General API limiting starts after health checks so monitoring traffic does
// not consume normal user quota.
app.use("/api", generalLimiter);
app.use("/api/sessions", sessionRoutes);
app.use("/api/rounds", roundRoutes);
app.use("/api/lobby", lobbyRoutes);
app.use("/api/match", matchRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/practice", practiceRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/scenarios", scenarioRoutes);
// ==============================
// 404 HANDLER
// Catches requests to undefined routes
// ==============================
app.use(notFoundHandler);

// ==============================
// GLOBAL ERROR HANDLER
// Must be the last middleware (4 parameters signals Express this is error handler)
// Catches errors from all routes and middleware above
// ==============================
app.use(errorHandler);

// ==============================
// START SERVER
// ==============================
const PORT = config.port;

server.listen(PORT, () => {
  logger.info({ port: PORT, env: config.nodeEnv }, 'Server started');
  logger.info('Socket.io ready for connections');
  logger.info({ frontend: config.frontendUrl }, 'Frontend URL');
  roundService.recoverActiveRounds().catch((error) => {
    logger.error({ err: error }, 'Failed to recover persisted Arena rounds');
  });
  scenarioRuntimeCleanupWorker.start();
});

// ==============================
// GRACEFUL SHUTDOWN
// ==============================
const gracefulShutdown = (signal) => {
  logger.info({ signal }, 'Received shutdown signal, shutting down gracefully');
  scenarioRuntimeCleanupWorker.stop();
  server.close(async () => {
    logger.info('HTTP server closed');
    // attempt to close DB connections
    try {
      await db.gracefulShutdown();
    } catch (e) {
      logger.error({ err: e }, 'Error during DB shutdown');
    }
    process.exit(0);
  });
  // Force exit after 10 seconds if connections won't close
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Catch unhandled rejections and uncaught exceptions
process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Unhandled Promise Rejection');
});

process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught Exception - exiting');
  // Allow logger to flush then exit
  setTimeout(() => process.exit(1), 1000);
});

module.exports = { app, server, io };
