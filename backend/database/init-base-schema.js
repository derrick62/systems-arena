#!/usr/bin/env node

const fs = require("fs/promises");
const path = require("path");
const mysql = require("mysql2/promise");

const config = require("../config/env");
const logger = require("../config/logger");

const BASE_SCHEMA_FILE = path.resolve(
  __dirname,
  "../config/db_versions/working_version/livecode v6.sql",
);

const SEED_V7_FILE = path.resolve(
  __dirname,
  "../config/db_versions/working_version/seed v7.sql",
);

const REQUIRED_BASE_TABLES = Object.freeze([
  "users",
  "curriculum_levels",
  "concepts",
  "problems",
  "test_cases",
  "sessions",
  "submissions",
  "game_settings",
  "schema_migrations",
]);

const quoteIdentifier = (value) =>
  `\`${String(value).replace(/`/g, "``")}\``;

const targetDatabaseSql = (sql, databaseName) => {
  const target = quoteIdentifier(databaseName);
  return sql
    .replace(/CREATE DATABASE IF NOT EXISTS\s+`?live_code`?\s*;/gi, `CREATE DATABASE IF NOT EXISTS ${target};`)
    .replace(/USE\s+`?live_code`?\s*;/gi, `USE ${target};`);
};

const connectionOptions = ({ includeDatabase = false } = {}) => ({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  ...(includeDatabase ? { database: config.db.database } : {}),
  charset: "utf8mb4",
  multipleStatements: true,
  ssl: config.db.ssl.enabled
    ? {
        rejectUnauthorized: config.db.ssl.rejectUnauthorized,
        ...(config.db.ssl.ca ? { ca: config.db.ssl.ca } : {}),
      }
    : undefined,
});

async function createServerConnection() {
  return mysql.createConnection(connectionOptions());
}

async function databaseExists(connection, databaseName) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS database_count
       FROM information_schema.schemata
      WHERE schema_name = ?`,
    [databaseName],
  );
  return Number(rows[0]?.database_count || 0) > 0;
}

async function getExistingTables(connection, databaseName) {
  const [rows] = await connection.query(
    `SELECT table_name
       FROM information_schema.tables
      WHERE table_schema = ?
        AND table_type = 'BASE TABLE'`,
    [databaseName],
  );
  return new Set(rows.map((row) => row.TABLE_NAME || row.table_name));
}

function evaluateDatabaseState(existingTables) {
  if (existingTables.size === 0) {
    return { action: "install", missingTables: [] };
  }

  const missingTables = REQUIRED_BASE_TABLES.filter(
    (tableName) => !existingTables.has(tableName),
  );

  if (missingTables.length > 0) {
    return { action: "fail", missingTables };
  }

  return { action: "skip", missingTables: [] };
}

async function initializeBaseSchema({ connection = null } = {}) {
  const ownsConnection = !connection;
  const activeConnection = connection || (await createServerConnection());
  const databaseName = config.db.database;
  let createdDatabase = false;

  try {
    if (!(await databaseExists(activeConnection, databaseName))) {
      await activeConnection.query(
        `CREATE DATABASE ${quoteIdentifier(databaseName)} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
      );
      createdDatabase = true;
      console.log(`Created database ${databaseName}.`);
    }

    const existingTables = await getExistingTables(activeConnection, databaseName);
    const state = evaluateDatabaseState(existingTables);

    if (state.action === "fail") {
      throw new Error(
        `Database ${databaseName} contains an incomplete LiveCode Arena schema. ` +
          `Refusing to overwrite existing data. Missing required tables: ${state.missingTables.join(", ")}.`,
      );
    }

    if (state.action === "skip") {
      console.log(
        `Database ${databaseName} already contains the base schema. Skipping schema and seed import.`,
      );
      return {
        database: databaseName,
        createdDatabase,
        installedSchema: false,
        seeded: false,
      };
    }

    const [schemaSql, seedSql] = await Promise.all([
      fs.readFile(BASE_SCHEMA_FILE, "utf8"),
      fs.readFile(SEED_V7_FILE, "utf8"),
    ]);

    console.log(`Installing base schema into ${databaseName}...`);
    await activeConnection.query(targetDatabaseSql(schemaSql, databaseName));
    console.log("Base schema imported successfully.");

    console.log(`Importing seed v7.sql into ${databaseName}...`);
    await activeConnection.query(targetDatabaseSql(seedSql, databaseName));
    console.log("seed v7.sql imported successfully.");

    const installedTables = await getExistingTables(activeConnection, databaseName);
    const installedState = evaluateDatabaseState(installedTables);
    if (installedState.action !== "skip") {
      throw new Error(
        `Base schema import completed but required tables are missing: ${installedState.missingTables.join(", ")}`,
      );
    }

    return {
      database: databaseName,
      createdDatabase,
      installedSchema: true,
      seeded: true,
    };
  } finally {
    if (ownsConnection) await activeConnection.end();
  }
}

async function main() {
  const result = await initializeBaseSchema();
  console.log(
    result.installedSchema
      ? `Database ${result.database} is installed and seeded.`
      : `Database ${result.database} was preserved; clean installation was skipped.`,
  );
}

if (require.main === module) {
  main().catch((error) => {
    logger.error({ err: error }, "Base schema initialization failed");
    const reason = error.message || error.code || "Unknown database error";
    console.error(
      `Base schema initialization failed (${config.db.host}:${config.db.port}/${config.db.database}): ${reason}`,
    );
    process.exitCode = 1;
  });
}

module.exports = {
  REQUIRED_BASE_TABLES,
  evaluateDatabaseState,
  initializeBaseSchema,
  quoteIdentifier,
  targetDatabaseSql,
};
