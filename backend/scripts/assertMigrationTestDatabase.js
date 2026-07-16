#!/usr/bin/env node

const config = require("../config/env");

const databaseName = String(config.db.database || "").toLowerCase();
const explicitlyAllowed =
  process.env.CI === "true" || process.env.MIGRATION_TEST_ALLOW_LOCAL === "true";

if (!databaseName.includes("test") || !explicitlyAllowed) {
  console.error(
    [
      "Migration upgrade tests are destructive and require an isolated test database.",
      `Current database: ${config.db.database || "(not configured)"}`,
      "Set DB_NAME to a database containing 'test' in its name.",
      "For a deliberate local run, also set MIGRATION_TEST_ALLOW_LOCAL=true.",
    ].join("\n"),
  );
  process.exitCode = 1;
}
