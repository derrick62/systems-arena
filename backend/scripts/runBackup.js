/**
 * runBackup.js
 * ------------
 * CLI entry point for manual or scheduled database backups.
 */

const logger = require("../config/logger");
const { runBackup } = require("../jobs/backupDatabase");

runBackup()
  .then((result) => {
    logger.info(result, "Backup command finished");
    process.exit(0);
  })
  .catch((error) => {
    logger.error({ err: error }, "Backup command failed");
    process.exit(1);
  });
