#!/usr/bin/env node

const mysql = require("mysql2/promise");

const config = require("../config/env");
const logger = require("../config/logger");

const REQUIRED_TABLES = Object.freeze([
  "users",
  "user_lifecycle",
  "user_progress_summary",
  "user_activity_summary",
  "user_account_security",
  "user_preferences",
  "login_security_events",
  "refresh_tokens",
  "password_reset_tokens",
  "schema_migrations",
  "schema_migration_runs",
  "schema_migration_statements",
  "curriculum_levels",
  "concepts",
  "problems",
  "test_cases",
  "content_reports",
  "tags",
  "problem_tags",
  "sessions",
  "session_problems",
  "rounds",
  "submissions",
  "user_stats",
  "user_reward_events",
  "notifications",
  "user_practice_progress",
  "admin_audit_logs",
  "user_activity_events",
  "system_event_metrics",
  "user_active_sessions",
  "learner_support_notes",
  "user_concept_progress",
  "game_settings",
  "legal_documents",
  "user_legal_acceptances",
]);

const REQUIRED_COLUMNS = Object.freeze({
  users: ["password", "is_admin", "admin_role", "auth_version"],
  legal_documents: ["public_path", "required_for_registration", "is_public"],
  sessions: ["result_finalized_at", "finalization_version"],
  submissions: ["code", "result", "result_data", "idempotency_key"],
});

const REQUIRED_SETTINGS = Object.freeze([
  "practice_selection_mode",
  "arena_selection_mode",
  "arena_difficulty_sequence",
  "arena_same_problem_for_players",
  "arena_avoid_recent_repeats",
]);

const REQUIRED_LEGAL_DOCUMENTS = Object.freeze([
  "privacy_policy",
  "terms_of_use",
  "acceptable_use",
  "ip_policy",
  "data_retention",
  "data_inventory",
]);

const MINIMUM_SEED_COUNTS = Object.freeze({
  curriculum_levels: 10,
  concepts: 10,
  problems: 180,
  test_cases: 900,
});

const connectionOptions = () => ({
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

function formatFailures(failures) {
  return `Database installation verification failed:\n${failures
    .map((failure) => `- ${failure}`)
    .join("\n")}`;
}

async function verifyInstallation({ connection = null } = {}) {
  const ownsConnection = !connection;
  const activeConnection =
    connection || (await mysql.createConnection(connectionOptions()));
  const failures = [];

  try {
    const [tableRows] = await activeConnection.query(
      `SELECT table_name
         FROM information_schema.tables
        WHERE table_schema = DATABASE()
          AND table_type = 'BASE TABLE'`,
    );
    const tables = new Set(
      tableRows.map((row) => row.TABLE_NAME || row.table_name),
    );
    const missingTables = REQUIRED_TABLES.filter((table) => !tables.has(table));
    if (missingTables.length > 0) {
      failures.push(`missing required tables: ${missingTables.join(", ")}`);
    }

    const [columnRows] = await activeConnection.query(
      `SELECT table_name, column_name
         FROM information_schema.columns
        WHERE table_schema = DATABASE()`,
    );
    const columns = new Map();
    for (const row of columnRows) {
      const tableName = row.TABLE_NAME || row.table_name;
      const columnName = row.COLUMN_NAME || row.column_name;
      if (!columns.has(tableName)) columns.set(tableName, new Set());
      columns.get(tableName).add(columnName);
    }
    for (const [tableName, requiredColumns] of Object.entries(REQUIRED_COLUMNS)) {
      const available = columns.get(tableName) || new Set();
      const missing = requiredColumns.filter((column) => !available.has(column));
      if (missing.length > 0) {
        failures.push(`${tableName} is missing columns: ${missing.join(", ")}`);
      }
    }

    if (tables.has("users")) {
      const [[constraintRow]] = await activeConnection.query(
        `SELECT COUNT(*) AS constraint_count
           FROM information_schema.table_constraints
          WHERE constraint_schema = DATABASE()
            AND table_name = 'users'
            AND constraint_name = 'chk_users_admin_role_consistency'
            AND constraint_type = 'CHECK'`,
      );
      if (Number(constraintRow?.constraint_count || 0) !== 1) {
        failures.push(
          "users is missing the chk_users_admin_role_consistency constraint",
        );
      }
      const [[inconsistentAdminRow]] = await activeConnection.query(
        `SELECT COUNT(*) AS inconsistent_count
           FROM users
          WHERE (admin_role = 'user' AND is_admin <> 0)
             OR (admin_role <> 'user' AND is_admin <> 1)
             OR is_admin IS NULL`,
      );
      if (Number(inconsistentAdminRow?.inconsistent_count || 0) !== 0) {
        failures.push("users contains inconsistent admin role state");
      }
    }

    for (const [tableName, minimum] of Object.entries(MINIMUM_SEED_COUNTS)) {
      if (!tables.has(tableName)) continue;
      const [[row]] = await activeConnection.query(
        `SELECT COUNT(*) AS row_count FROM \`${tableName}\``,
      );
      const actual = Number(row?.row_count || 0);
      if (actual < minimum) {
        failures.push(
          `${tableName} contains ${actual} rows; at least ${minimum} required seed rows are expected`,
        );
      }
    }

    if (tables.has("game_settings")) {
      const [rows] = await activeConnection.query(
        "SELECT setting_key FROM game_settings WHERE setting_key IN (?)",
        [REQUIRED_SETTINGS],
      );
      const available = new Set(rows.map((row) => row.setting_key));
      const missing = REQUIRED_SETTINGS.filter((key) => !available.has(key));
      if (missing.length > 0) {
        failures.push(`missing required game settings: ${missing.join(", ")}`);
      }
    }

    if (tables.has("legal_documents")) {
      const [rows] = await activeConnection.query(
        "SELECT document_key FROM legal_documents WHERE document_key IN (?)",
        [REQUIRED_LEGAL_DOCUMENTS],
      );
      const available = new Set(rows.map((row) => row.document_key));
      const missing = REQUIRED_LEGAL_DOCUMENTS.filter(
        (key) => !available.has(key),
      );
      if (missing.length > 0) {
        failures.push(`missing required legal documents: ${missing.join(", ")}`);
      }
    }

    const orphanChecks = [
      {
        label: "problems without a concept",
        sql: `SELECT COUNT(*) AS orphan_count
                FROM problems p
                LEFT JOIN concepts c ON c.concept_id = p.concept_id
               WHERE c.concept_id IS NULL`,
      },
      {
        label: "test cases without a problem",
        sql: `SELECT COUNT(*) AS orphan_count
                FROM test_cases tc
                LEFT JOIN problems p ON p.problem_id = tc.problem_id
               WHERE p.problem_id IS NULL`,
      },
      {
        label: "problem tags without a problem or tag",
        sql: `SELECT COUNT(*) AS orphan_count
                FROM problem_tags pt
                LEFT JOIN problems p ON p.problem_id = pt.problem_id
                LEFT JOIN tags t ON t.tag_id = pt.tag_id
               WHERE p.problem_id IS NULL OR t.tag_id IS NULL`,
      },
    ];

    if (["problems", "concepts", "test_cases", "problem_tags", "tags"].every((table) => tables.has(table))) {
      for (const check of orphanChecks) {
        const [[row]] = await activeConnection.query(check.sql);
        const count = Number(row?.orphan_count || 0);
        if (count > 0) failures.push(`${check.label}: ${count}`);
      }
    }

    if (failures.length > 0) throw new Error(formatFailures(failures));

    return {
      database: config.db.database,
      tableCount: tables.size,
      minimumSeedCounts: MINIMUM_SEED_COUNTS,
    };
  } finally {
    if (ownsConnection) await activeConnection.end();
  }
}

async function main() {
  const result = await verifyInstallation();
  console.log(
    `Database ${result.database} passed installation verification (${result.tableCount} tables).`,
  );
}

if (require.main === module) {
  main().catch((error) => {
    logger.error({ err: error }, "Database installation verification failed");
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  MINIMUM_SEED_COUNTS,
  REQUIRED_COLUMNS,
  REQUIRED_LEGAL_DOCUMENTS,
  REQUIRED_SETTINGS,
  REQUIRED_TABLES,
  formatFailures,
  verifyInstallation,
};
