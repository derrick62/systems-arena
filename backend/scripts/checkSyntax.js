/**
 * Lightweight backend syntax check.
 *
 * The backend package does not currently ship ESLint, so this script gives
 * npm run lint a real local verification step without requiring downloads.
 */

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const ignoredDirs = new Set([
  "coverage",
  "node_modules",
]);

function collectJavaScriptFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignoredDirs.has(entry.name)) {
        collectJavaScriptFiles(path.join(dir, entry.name), files);
      }
      continue;
    }

    if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(path.join(dir, entry.name));
    }
  }

  return files;
}

const files = collectJavaScriptFiles(rootDir);
const failures = [];

for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
  });

  if (result.status !== 0) {
    failures.push({
      file: path.relative(rootDir, file),
      output: result.stderr || result.stdout,
    });
  }
}

if (failures.length > 0) {
  console.error(`Syntax check failed for ${failures.length} file(s).`);
  for (const failure of failures) {
    console.error(`\n${failure.file}`);
    console.error(failure.output.trim());
  }
  process.exit(1);
}

console.log(`Syntax check passed for ${files.length} backend JavaScript files.`);
