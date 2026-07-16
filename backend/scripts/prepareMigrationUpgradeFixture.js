#!/usr/bin/env node

const config = require("../config/env");
const mysql = require("mysql2/promise");

const mode = process.argv[2] || "pre-v28";
const supportedModes = new Set(["pre-v28", "partial-v28", "pre-v29"]);

const run = async () => {
  if (!supportedModes.has(mode)) {
    throw new Error(
      `Unknown migration fixture mode "${mode}". Expected pre-v28, partial-v28, or pre-v29.`,
    );
  }
  const databaseName = String(config.db.database || "").toLowerCase();
  const explicitlyAllowed =
    process.env.CI === "true" || process.env.MIGRATION_TEST_ALLOW_LOCAL === "true";
  if (!databaseName.includes("test") || !explicitlyAllowed) {
    throw new Error("Migration upgrade fixtures require an explicitly allowed test database.");
  }

  const db = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    charset: "utf8mb4",
    ssl: config.db.ssl.enabled
      ? {
          rejectUnauthorized: config.db.ssl.rejectUnauthorized,
          ...(config.db.ssl.ca ? { ca: config.db.ssl.ca } : {}),
        }
      : undefined,
  });

  try {
    if (mode === "pre-v29") {
      await db.query(
        "DELETE FROM schema_migrations WHERE migration_id = 'production_v29_admin_role_integrity.sql'",
      );
      await db.query(
        "DELETE FROM schema_migration_statements WHERE migration_id = 'production_v29_admin_role_integrity.sql'",
      );
      try {
        await db.query(
          "ALTER TABLE users DROP CHECK chk_users_admin_role_consistency",
        );
      } catch (error) {
        // XAMPP commonly supplies MariaDB, which uses DROP CONSTRAINT for
        // named CHECK constraints. Hosted/CI MySQL 8.4 uses DROP CHECK.
        if (!["ER_PARSE_ERROR", "ER_SYNTAX_ERROR"].includes(error.code)) throw error;
        await db.query(
          "ALTER TABLE users DROP CONSTRAINT chk_users_admin_role_consistency",
        );
      }
      await db.query(
        "ALTER TABLE users MODIFY COLUMN is_admin TINYINT(1) NULL DEFAULT 0",
      );
      await db.query(
        `INSERT INTO users (username, email, password, is_admin, admin_role)
         VALUES ('migration_v29_fixture', 'migration-v29@test.invalid', 'not-a-login-password', 0, 'viewer')
         ON DUPLICATE KEY UPDATE is_admin = 0, admin_role = 'viewer'`,
      );
      console.log(`Prepared a ${mode} migration fixture.`);
      return;
    }

    await db.query(
      "DELETE FROM schema_migrations WHERE migration_id = 'production_v28_grading_migration_reliability.sql'",
    );
    await db.query(
      "DELETE FROM schema_migration_statements WHERE migration_id = 'production_v28_grading_migration_reliability.sql'",
    );
    if (mode === "pre-v28") {
      await db.query("ALTER TABLE sessions DROP INDEX idx_sessions_finalization");
      await db.query(
        "ALTER TABLE sessions DROP COLUMN finalization_version, DROP COLUMN result_finalized_at",
      );
    }
    await db.query("ALTER TABLE legal_documents DROP COLUMN is_public");
    await db.query(
      "UPDATE legal_documents SET public_path = '/legal/data-inventory' WHERE document_key = 'data_inventory'",
    );
  } finally {
    await db.end();
  }

  console.log(`Prepared a ${mode} migration fixture.`);
};

run()
  .catch((error) => {
    const reason = error.message || error.code || "Unknown database error";
    console.error(
      `Migration upgrade fixture failed (${config.db.host}:${config.db.port}/${config.db.database}): ${reason}`,
    );
    process.exitCode = 1;
  });
