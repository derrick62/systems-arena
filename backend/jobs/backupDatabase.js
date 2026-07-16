/**
 * backupDatabase.js
 * -----------------
 * Production-oriented MySQL backup helper.
 *
 * Uses the system `mysqldump` binary so backups match what operators already
 * expect from MySQL. The helper is intentionally explicit about paths and
 * retention because backup jobs are operationally sensitive.
 */

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const config = require("../config/env");
const logger = require("../config/logger");

const resolveBackupDir = () => {
  const configuredDir = config.backup.dir;
  return path.isAbsolute(configuredDir)
    ? configuredDir
    : path.resolve(__dirname, "../..", configuredDir);
};

const ensureBackupDir = (backupDir) => {
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
};

const createBackupFileName = () => {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${config.db.database}-${stamp}.sql`;
};

const pruneOldBackups = (backupDir, retentionDays = config.backup.retentionDays) => {
  if (!Number.isFinite(retentionDays) || retentionDays <= 0) {
    return { deleted: 0 };
  }

  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let deleted = 0;

  for (const entry of fs.readdirSync(backupDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".sql")) continue;

    const filePath = path.join(backupDir, entry.name);
    const stats = fs.statSync(filePath);
    if (stats.mtimeMs < cutoffMs) {
      fs.unlinkSync(filePath);
      deleted++;
    }
  }

  return { deleted };
};

const runBackup = async ({ backupDir = resolveBackupDir() } = {}) => {
  ensureBackupDir(backupDir);

  const filename = createBackupFileName();
  const filePath = path.join(backupDir, filename);
  const output = fs.createWriteStream(filePath, { flags: "wx" });

  const args = [
    "--single-transaction",
    "--quick",
    "--routines",
    "--triggers",
    "--add-drop-table",
    "-h",
    config.db.host,
    "-u",
    config.db.user,
    config.db.database,
  ];

  logger.info({ file: filePath, database: config.db.database }, "Starting database backup");

  await new Promise((resolve, reject) => {
    const child = spawn(config.backup.mysqldumpPath, args, {
      env: {
        ...process.env,
        MYSQL_PWD: config.db.password || "",
      },
      windowsHide: true,
    });

    let stderr = "";
    child.stdout.pipe(output);
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      output.destroy();
      reject(error);
    });

    child.on("close", (code) => {
      output.end();
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`mysqldump exited with code ${code}: ${stderr.trim()}`));
      }
    });
  });

  const stats = fs.statSync(filePath);
  const retention = pruneOldBackups(backupDir);

  logger.info(
    { file: filePath, bytes: stats.size, retention },
    "Database backup complete",
  );

  return {
    file: filePath,
    bytes: stats.size,
    retention,
  };
};

module.exports = {
  runBackup,
  pruneOldBackups,
  resolveBackupDir,
};
