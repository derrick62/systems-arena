#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const { checksumSql, compareMigrationFileNames } = require("../database/migrate");

const migrationsDir = path.resolve(__dirname, "../config/db_versions/working_version");
const baselinePath = path.join(migrationsDir, "systems_arena.sql");

const baseline = fs.readFileSync(baselinePath, "utf8");
const ACTIVE_MIGRATION_BASELINE_VERSION = 18;
const files = fs
  .readdirSync(migrationsDir)
  .filter((name) => /^production_v\d+.*\.sql$/i.test(name))
  .sort(compareMigrationFileNames);

const failures = [];
const ledgerEntries = new Map();
for (const match of baseline.matchAll(
  /\('([^']*production_v\d+[^']*\.sql)', '([a-f0-9]{64})'/gi,
)) {
  if (ledgerEntries.has(match[1])) {
    failures.push(`${match[1]}: duplicate clean-install ledger entry`);
  }
  ledgerEntries.set(match[1], match[2]);
}

for (const file of ledgerEntries.keys()) {
  const version = Number(file.match(/^production_v(\d+)/i)?.[1] || 0);
  if (version >= ACTIVE_MIGRATION_BASELINE_VERSION && !files.includes(file)) {
    failures.push(`${file}: present in clean-install ledger but migration file is missing`);
  }
}

for (const file of files) {
  const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
  const checksum = checksumSql(sql);
  const expectedChecksum = ledgerEntries.get(file);
  if (!expectedChecksum) failures.push(`${file}: missing from clean-install ledger`);
  else if (expectedChecksum !== checksum) failures.push(`${file}: checksum mismatch`);
}

if (failures.length > 0) {
  failures.forEach((failure) => console.error(failure));
  process.exitCode = 1;
} else {
  console.log(`${files.length} active migration file(s) match the clean-install ledger.`);
}
