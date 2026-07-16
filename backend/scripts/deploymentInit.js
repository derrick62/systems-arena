/**
 * Canonical deployment database lifecycle.
 *
 * - Creates and seeds a genuinely missing/empty database.
 * - Preserves an existing complete database.
 * - Applies only pending checksum-tracked migrations.
 * - Verifies schema, required seed data, and the migration ledger.
 */

const logger = require("../config/logger");
const config = require("../config/env");
const healthService = require("../services/healthService");
const { initializeBaseSchema } = require("../database/init-base-schema");
const {
  runMigrations,
  verifyMigrations,
} = require("../database/migrate");
const { verifyInstallation } = require("../database/verify-installation");

const verifyEnvironment = () => {
  const required = {
    NODE_ENV: config.nodeEnv,
    JWT_SECRET: config.jwt.secret,
    DB_HOST: config.db.host,
    DB_USER: config.db.user,
    DB_NAME: config.db.database,
    REDIS_HOST: config.redis.host,
    FRONTEND_URL: config.frontendUrl,
  };

  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}.`,
    );
  }
};

const verifyServiceHealth = async () => {
  try {
    const health = await healthService.readiness();
    const unhealthy = Object.entries(health.checks || {}).filter(
      ([, status]) => !status.healthy,
    );
    if (unhealthy.length > 0) {
      logger.warn(
        { unhealthy: unhealthy.map(([service]) => service) },
        "Deployment initialization completed, but external services are not all ready yet",
      );
    }
  } catch (error) {
    logger.warn(
      { err: error },
      "External readiness check could not complete during initialization",
    );
  }
};

const run = async () => {
  logger.info("Starting LiveCode Arena deployment initialization");
  verifyEnvironment();

  const initialization = await initializeBaseSchema();
  logger.info(initialization, "Database initialization state established");

  const migration = await runMigrations();
  logger.info(migration, "Pending database migrations applied");

  const migrationVerification = await verifyMigrations();
  logger.info(migrationVerification, "Migration ledger verified");

  const installationVerification = await verifyInstallation();
  logger.info(installationVerification, "Database installation verified");

  await verifyServiceHealth();
  logger.info("Deployment initialization completed successfully");

  return {
    initialization,
    migration,
    migrationVerification,
    installationVerification,
  };
};

if (require.main === module) {
  run().catch((error) => {
    logger.error({ err: error }, "Deployment initialization failed");
    console.error(`Deployment initialization failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { run, verifyEnvironment };
