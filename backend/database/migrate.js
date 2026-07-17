#!/usr/bin/env node

const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const mysql = require('mysql2/promise');

const config = require('../config/env');
const logger = require('../config/logger');

const DEFAULT_MIGRATIONS_DIR = path.resolve(
  __dirname,
  '../config/db_versions/working_version'
);

const LEDGER_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  migration_id varchar(255) NOT NULL,
  checksum char(64) NOT NULL,
  applied_at datetime NOT NULL DEFAULT current_timestamp(),
  execution_ms int(11) NOT NULL DEFAULT 0,
  status enum('applied') NOT NULL DEFAULT 'applied',
  PRIMARY KEY (migration_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

const RUNS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS schema_migration_runs (
  run_id bigint unsigned NOT NULL AUTO_INCREMENT,
  command varchar(32) NOT NULL,
  environment varchar(32) NOT NULL,
  status enum('running','succeeded','failed') NOT NULL DEFAULT 'running',
  current_migration varchar(255) DEFAULT NULL,
  applied_count int unsigned NOT NULL DEFAULT 0,
  pending_count int unsigned NOT NULL DEFAULT 0,
  error_message varchar(1000) DEFAULT NULL,
  started_at datetime NOT NULL DEFAULT current_timestamp(),
  completed_at datetime DEFAULT NULL,
  PRIMARY KEY (run_id),
  KEY idx_schema_migration_runs_status_started (status, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

const STATEMENTS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS schema_migration_statements (
  migration_id varchar(255) NOT NULL,
  statement_index int unsigned NOT NULL,
  statement_checksum char(64) NOT NULL,
  execution_ms int unsigned NOT NULL DEFAULT 0,
  applied_at datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (migration_id, statement_index)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

const MIGRATION_LOCK_NAME = 'systems_arena_schema_migrations';

const USAGE = `
Usage:
  node database/migrate.js [command]

Commands:
  migrate      Apply pending SQL migrations (default)
  plan         List migration files without connecting to MySQL
  status       Show applied and pending migrations
  dry-run      Show pending migrations without applying them
  verify       Fail unless every migration is applied with the expected checksum
  baseline     Record current migration files as applied without running SQL
  help         Show this help text

Examples:
  node database/migrate.js baseline production_v2_audit_practice_scale.sql

Environment:
  MIGRATIONS_DIR  Optional migration directory. Defaults to config/db_versions/working_version.

Notes:
  Files named systems_arena*.sql and seed*.sql are treated as baseline/seed files and skipped.
  Applied migrations are tracked in schema_migrations by filename and SHA-256 checksum.
`;

function getCommand() {
  const arg = process.argv[2];

  if (!arg) {
    return 'migrate';
  }

  return arg.replace(/^--/, '').toLowerCase();
}

function getCommandArgs() {
  return process.argv.slice(3);
}

function getMigrationsDir() {
  return path.resolve(process.env.MIGRATIONS_DIR || DEFAULT_MIGRATIONS_DIR);
}

function isMigrationFile(fileName) {
  if (!fileName.toLowerCase().endsWith('.sql')) {
    return false;
  }

  return !/^(systems_arena|seed)\b/i.test(fileName);
}

function getMigrationSortKey(fileName) {
  const versionMatch = fileName.match(/^production_v(\d+)(?:_|\.|$)/i);

  if (!versionMatch) {
    return {
      version: Number.MAX_SAFE_INTEGER,
      name: fileName.toLowerCase(),
    };
  }

  return {
    version: Number(versionMatch[1]),
    name: fileName.toLowerCase(),
  };
}

function compareMigrationFileNames(left, right) {
  const leftKey = getMigrationSortKey(left);
  const rightKey = getMigrationSortKey(right);

  if (leftKey.version !== rightKey.version) {
    return leftKey.version - rightKey.version;
  }

  return leftKey.name.localeCompare(rightKey.name);
}

function checksumSql(sql) {
  const normalizedSql = sql.replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(normalizedSql, 'utf8').digest('hex');
}

async function getMigrationFiles() {
  const migrationsDir = getMigrationsDir();
  const entries = await fs.readdir(migrationsDir, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && isMigrationFile(entry.name))
    .map((entry) => entry.name)
    .sort(compareMigrationFileNames);

  const migrations = [];

  for (const fileName of files) {
    const filePath = path.join(migrationsDir, fileName);
    const sql = await fs.readFile(filePath, 'utf8');

    migrations.push({
      id: fileName,
      path: filePath,
      sql,
      checksum: checksumSql(sql),
    });
  }

  validateMigrationSet(migrations);
  return migrations;
}

function getProductionVersion(migrationId) {
  const match = String(migrationId).match(/^production_v(\d+)(?:_|\.|$)/i);
  return match ? Number(match[1]) : null;
}

function validateMigrationSet(migrations) {
  if (migrations.length === 0) {
    throw new Error(
      "No migration files were found. Refusing to treat an empty migration directory as current.",
    );
  }

  const versions = new Map();
  for (const migration of migrations) {
    const version = getProductionVersion(migration.id);
    if (version === null) {
      throw new Error(
        `Migration ${migration.id} does not follow the production_v<number> naming contract.`,
      );
    }
    if (!migration.sql.trim()) {
      throw new Error(`Migration ${migration.id} is empty.`);
    }
    if (versions.has(version)) {
      throw new Error(
        `Migration version v${version} is duplicated by ${versions.get(version)} and ${migration.id}.`,
      );
    }
    versions.set(version, migration.id);
  }

  const orderedVersions = [...versions.keys()].sort((left, right) => left - right);
  for (let index = 1; index < orderedVersions.length; index += 1) {
    const expected = orderedVersions[index - 1] + 1;
    if (orderedVersions[index] !== expected) {
      throw new Error(
        `Migration sequence has a gap between v${orderedVersions[index - 1]} and v${orderedVersions[index]}.`,
      );
    }
  }
}

function splitSqlStatements(sql) {
  const statements = [];
  let current = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;
  let inLineComment = false;
  let inBlockComment = false;

  const source = sql.replace(/^\uFEFF/, '');

  if (/^\s*DELIMITER\b/im.test(source)) {
    throw new Error('DELIMITER blocks are not supported by this migration runner');
  }

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    current += char;

    if (inLineComment) {
      if (char === '\n') {
        inLineComment = false;
      }
      continue;
    }

    if (inBlockComment) {
      if (char === '*' && next === '/') {
        current += next;
        index += 1;
        inBlockComment = false;
      }
      continue;
    }

    if (inSingleQuote) {
      if (char === '\\' && next) {
        current += next;
        index += 1;
        continue;
      }

      if (char === "'" && next === "'") {
        current += next;
        index += 1;
        continue;
      }

      if (char === "'") {
        inSingleQuote = false;
      }
      continue;
    }

    if (inDoubleQuote) {
      if (char === '\\' && next) {
        current += next;
        index += 1;
        continue;
      }

      if (char === '"') {
        inDoubleQuote = false;
      }
      continue;
    }

    if (inBacktick) {
      if (char === '`') {
        inBacktick = false;
      }
      continue;
    }

    if (char === '-' && next === '-') {
      inLineComment = true;
      current += next;
      index += 1;
      continue;
    }

    if (char === '#') {
      inLineComment = true;
      continue;
    }

    if (char === '/' && next === '*') {
      inBlockComment = true;
      current += next;
      index += 1;
      continue;
    }

    if (char === "'") {
      inSingleQuote = true;
      continue;
    }

    if (char === '"') {
      inDoubleQuote = true;
      continue;
    }

    if (char === '`') {
      inBacktick = true;
      continue;
    }

    if (char === ';') {
      const statement = current.trim();
      if (statement) {
        statements.push(statement);
      }
      current = '';
    }
  }

  const trailing = current.trim();
  if (trailing) {
    statements.push(trailing);
  }

  return statements;
}

function isExpectEmptyStatement(statement) {
  return /--\s*migrate:expect-empty\b/i.test(statement);
}

async function createConnection() {
  return mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    charset: 'utf8mb4',
    ssl: config.db.ssl.enabled
      ? {
          rejectUnauthorized: config.db.ssl.rejectUnauthorized,
          ...(config.db.ssl.ca ? { ca: config.db.ssl.ca } : {}),
        }
      : undefined,
  });
}

async function ensureLedger(connection) {
  await connection.query(LEDGER_TABLE_SQL);
  await connection.query(RUNS_TABLE_SQL);
  await connection.query(STATEMENTS_TABLE_SQL);
}

async function acquireMigrationLock(connection) {
  const [rows] = await connection.query('SELECT GET_LOCK(?, 30) AS acquired', [
    MIGRATION_LOCK_NAME,
  ]);
  if (Number(rows[0]?.acquired) !== 1) {
    throw new Error('Could not acquire the database migration lock within 30 seconds.');
  }
}

async function releaseMigrationLock(connection) {
  try {
    await connection.query('SELECT RELEASE_LOCK(?)', [MIGRATION_LOCK_NAME]);
  } catch (error) {
    logger.warn({ err: error }, 'Failed to release database migration lock');
  }
}

async function createMigrationRun(connection, { command, pendingCount }) {
  const [result] = await connection.query(
    `INSERT INTO schema_migration_runs
       (command, environment, status, pending_count)
     VALUES (?, ?, 'running', ?)`,
    [command, process.env.NODE_ENV || 'development', pendingCount],
  );
  return result.insertId;
}

async function updateMigrationRun(connection, runId, fields) {
  if (!runId) return;
  await connection.query(
    `UPDATE schema_migration_runs
     SET status = ?, current_migration = ?, applied_count = ?,
         pending_count = COALESCE(?, pending_count), error_message = ?,
         completed_at = CASE WHEN ? = 'running' THEN NULL ELSE NOW() END
     WHERE run_id = ?`,
    [
      fields.status,
      fields.currentMigration || null,
      fields.appliedCount || 0,
      fields.pendingCount ?? null,
      fields.errorMessage ? String(fields.errorMessage).slice(0, 1000) : null,
      fields.status,
      runId,
    ],
  );
}

async function ledgerExists(connection) {
  const [rows] = await connection.query(
    `SELECT COUNT(*) AS table_count
     FROM information_schema.tables
     WHERE table_schema = DATABASE()
       AND table_name = 'schema_migrations'`
  );

  return Number(rows[0]?.table_count || 0) > 0;
}

async function getAppliedMigrations(connection) {
  const [rows] = await connection.query(
    'SELECT migration_id, checksum, applied_at, execution_ms FROM schema_migrations ORDER BY migration_id'
  );

  return new Map(rows.map((row) => [row.migration_id, row]));
}

function getPendingMigrations(migrations, applied) {
  const activeIds = new Set(migrations.map((migration) => migration.id));
  const minimumActiveVersion = Math.min(
    ...migrations.map((migration) => getProductionVersion(migration.id)),
  );

  for (const migrationId of applied.keys()) {
    const version = getProductionVersion(migrationId);
    if (
      version !== null &&
      version >= minimumActiveVersion &&
      !activeIds.has(migrationId)
    ) {
      throw new Error(
        `Applied migration ${migrationId} is missing from the active migration directory. ` +
          "Restore the file or create an explicitly reviewed replacement before continuing.",
      );
    }
  }

  return migrations.filter((migration) => {
    const appliedMigration = applied.get(migration.id);

    if (!appliedMigration) {
      return true;
    }

    if (appliedMigration.checksum !== migration.checksum) {
      throw new Error(
        `Migration ${migration.id} was already applied with a different checksum. ` +
          'Do not edit applied migrations; create a new migration instead.'
      );
    }

    return false;
  });
}

async function runStatement(connection, statement, migrationId, statementIndex) {
  if (isExpectEmptyStatement(statement)) {
    const [rows] = await connection.query(statement);

    if (Array.isArray(rows) && rows.length > 0) {
      const preview = JSON.stringify(rows.slice(0, 5), null, 2);
      throw new Error(
        `Migration ${migrationId} preflight ${statementIndex} expected no rows, ` +
          `but found ${rows.length}. Resolve these rows before migrating:\n${preview}`
      );
    }

    return;
  }

  await connection.query(statement);
}

async function getAppliedStatements(connection, migrationId) {
  const [rows] = await connection.query(
    `SELECT statement_index, statement_checksum
       FROM schema_migration_statements
      WHERE migration_id = ?
      ORDER BY statement_index`,
    [migrationId],
  );
  return new Map(
    rows.map((row) => [Number(row.statement_index), row.statement_checksum]),
  );
}

async function applyMigration(connection, migration) {
  const statements = splitSqlStatements(migration.sql);
  const appliedStatements = await getAppliedStatements(connection, migration.id);
  const startedAt = Date.now();

  logger.info(
    { migration: migration.id, statements: statements.length },
    'Applying database migration'
  );

  for (let index = 0; index < statements.length; index += 1) {
    const statementIndex = index + 1;
    const statementChecksum = checksumSql(statements[index]);
    const appliedChecksum = appliedStatements.get(statementIndex);

    if (appliedChecksum) {
      if (appliedChecksum !== statementChecksum) {
        throw new Error(
          `Migration ${migration.id} statement ${statementIndex} was checkpointed with a different checksum. ` +
            'Do not edit a partially applied migration; restore the original file before retrying.',
        );
      }
      logger.info(
        { migration: migration.id, statement: statementIndex },
        'Skipping checkpointed migration statement',
      );
      continue;
    }

    const statementStartedAt = Date.now();
    try {
      await runStatement(connection, statements[index], migration.id, statementIndex);
      await connection.query(
        `INSERT INTO schema_migration_statements
          (migration_id, statement_index, statement_checksum, execution_ms)
         VALUES (?, ?, ?, ?)`,
        [
          migration.id,
          statementIndex,
          statementChecksum,
          Date.now() - statementStartedAt,
        ],
      );
    } catch (error) {
      error.message = `${migration.id} failed at statement ${statementIndex}/${statements.length}: ${error.message}`;
      throw error;
    }
  }

  const executionMs = Date.now() - startedAt;

  await connection.query(
    `INSERT INTO schema_migrations
      (migration_id, checksum, execution_ms, status)
     VALUES (?, ?, ?, 'applied')`,
    [migration.id, migration.checksum, executionMs]
  );

  logger.info(
    { migration: migration.id, executionMs },
    'Database migration applied'
  );
}

async function runMigrations() {
  const migrations = await getMigrationFiles();
  const connection = await createConnection();
  let lockAcquired = false;
  let runId = null;
  let appliedCount = 0;

  try {
    await acquireMigrationLock(connection);
    lockAcquired = true;
    await ensureLedger(connection);
    const applied = await getAppliedMigrations(connection);
    runId = await createMigrationRun(connection, {
      command: 'migrate',
      pendingCount: 0,
    });
    const pending = getPendingMigrations(migrations, applied);
    await updateMigrationRun(connection, runId, {
      status: 'running',
      appliedCount,
      pendingCount: pending.length,
    });

    for (const migration of pending) {
      await updateMigrationRun(connection, runId, {
        status: 'running',
        currentMigration: migration.id,
        appliedCount,
      });
      await applyMigration(connection, migration);
      appliedCount += 1;
    }

    await updateMigrationRun(connection, runId, {
      status: 'succeeded',
      appliedCount,
    });
    return { applied: appliedCount, pending: 0, total: migrations.length, runId };
  } catch (error) {
    if (runId) {
      try {
        await updateMigrationRun(connection, runId, {
          status: 'failed',
          appliedCount,
          errorMessage: error.message,
        });
      } catch (runUpdateError) {
        logger.error({ err: runUpdateError, runId }, 'Failed to record migration failure');
      }
    }
    throw error;
  } finally {
    if (lockAcquired) await releaseMigrationLock(connection);
    await connection.end();
  }
}

async function verifyMigrations() {
  const migrations = await getMigrationFiles();
  const connection = await createConnection();

  try {
    if (!(await ledgerExists(connection))) {
      throw new Error(
        "Database migration verification failed: schema_migrations does not exist.",
      );
    }
    const applied = await getAppliedMigrations(connection);
    const pending = getPendingMigrations(migrations, applied);
    if (pending.length > 0) {
      throw new Error(
        `Database migration verification failed: ${pending.length} migration(s) pending.`,
      );
    }
    return { applied: applied.size, pending: 0, total: migrations.length };
  } finally {
    await connection.end();
  }
}

function printPlan(migrations) {
  console.log(`Migration directory: ${getMigrationsDir()}`);

  if (migrations.length === 0) {
    console.log('No migration files found.');
    return;
  }

  console.log('Migration files:');
  migrations.forEach((migration) => {
    console.log(`- ${migration.id}`);
  });
}

function printStatus(migrations, applied, pending) {
  console.log(`Migration directory: ${getMigrationsDir()}`);
  console.log(`Applied: ${applied.size}`);
  console.log(`Pending: ${pending.length}`);

  for (const migration of migrations) {
    const appliedMigration = applied.get(migration.id);
    const status = appliedMigration ? 'applied' : 'pending';
    console.log(`- ${status.padEnd(7)} ${migration.id}`);
  }
}

function selectBaselineMigrations(migrations, pending, requestedIds) {
  if (requestedIds.length === 0) {
    return pending;
  }

  const knownIds = new Set(migrations.map((migration) => migration.id));
  const pendingIds = new Set(pending.map((migration) => migration.id));

  for (const requestedId of requestedIds) {
    if (!knownIds.has(requestedId)) {
      throw new Error(`Unknown migration file for baseline: ${requestedId}`);
    }

    if (!pendingIds.has(requestedId)) {
      throw new Error(`Migration is already applied and cannot be baselined again: ${requestedId}`);
    }
  }

  const requestedSet = new Set(requestedIds);
  return pending.filter((migration) => requestedSet.has(migration.id));
}

async function baselineMigrations(connection, selectedMigrations) {
  for (const migration of selectedMigrations) {
    await connection.query(
      `INSERT INTO schema_migrations
        (migration_id, checksum, execution_ms, status)
       VALUES (?, ?, 0, 'applied')`,
      [migration.id, migration.checksum]
    );
  }
}

async function main() {
  const command = getCommand();
  const commandArgs = getCommandArgs();

  if (command === 'help' || command === 'h') {
    console.log(USAGE.trim());
    return;
  }

  const migrations = await getMigrationFiles();

  if (command === 'plan') {
    printPlan(migrations);
    return;
  }

  if (!['migrate', 'status', 'dry-run', 'verify', 'baseline'].includes(command)) {
    throw new Error(`Unknown migration command: ${command}`);
  }

  if (command === 'migrate') {
    const result = await runMigrations();
    console.log(
      result.applied === 0
        ? `Database is already up to date. Migration run ${result.runId}.`
        : `Applied ${result.applied} migration(s). Migration run ${result.runId}.`,
    );
    return;
  }

  const connection = await createConnection();

  try {
    let applied = new Map();

    if (command === 'status' || command === 'dry-run' || command === 'verify') {
      const hasLedger = await ledgerExists(connection);
      applied = hasLedger ? await getAppliedMigrations(connection) : new Map();
    } else {
      await ensureLedger(connection);
      applied = await getAppliedMigrations(connection);
    }

    const pending = getPendingMigrations(migrations, applied);

    if (command === 'status' || command === 'dry-run' || command === 'verify') {
      printStatus(migrations, applied, pending);
      if (command === 'verify' && pending.length > 0) {
        throw new Error(`Database migration verification failed: ${pending.length} migration(s) pending.`);
      }
      return;
    }

    if (command === 'baseline') {
      const selectedMigrations = selectBaselineMigrations(
        migrations,
        pending,
        commandArgs
      );

      await baselineMigrations(connection, selectedMigrations);
      console.log(`Baselined ${selectedMigrations.length} migration(s).`);
      return;
    }

  } finally {
    await connection.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    logger.error({ err: error }, 'Database migration failed');
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  applyMigration,
  checksumSql,
  compareMigrationFileNames,
  getMigrationFiles,
  getPendingMigrations,
  runMigrations,
  splitSqlStatements,
  validateMigrationSet,
  verifyMigrations,
};
