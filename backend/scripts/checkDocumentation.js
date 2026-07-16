const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const canonicalFiles = [
  "README.md",
  "docs/README.md",
  "docs/GETTING_STARTED.md",
  "docs/ARCHITECTURE.md",
  "docs/API.md",
  "docs/EXECUTION.md",
  "docs/DEPLOYMENT.md",
  "docs/OPERATIONS.md",
  "docs/OWNER_BOOTSTRAP.md",
  "docs/PERFORMANCE_TESTING.md",
  "docs/SECURITY.md",
  "docs/TESTING.md",
  "docs/TROUBLESHOOTING.md",
  "docs/architecture/ARENA_LIFECYCLE.md",
  "docs/architecture/EXECUTION_PIPELINE.md",
  "docs/architecture/STATE_OWNERSHIP.md",
  "docs/reference/ENVIRONMENT.md",
  "docs/reference/ERROR_CODES.md",
  "docs/reference/SOCKET_EVENTS.md",
  "docs/testing/ARENA_E2E.md",
  "docs/operations/INCIDENT_RUNBOOKS.md",
];

const failures = [];
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

for (const relativePath of canonicalFiles) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    failures.push(`${relativePath}: canonical file is missing`);
    continue;
  }

  const content = read(relativePath);
  const linkPattern = /\[[^\]]*\]\(([^)]+)\)/g;
  for (const match of content.matchAll(linkPattern)) {
    const rawTarget = match[1].trim().replace(/^<|>$/g, "");
    if (!rawTarget || /^(?:https?:|mailto:|#)/i.test(rawTarget)) continue;
    const fileTarget = decodeURIComponent(rawTarget.split("#")[0]);
    if (!fileTarget) continue;
    const resolved = path.resolve(path.dirname(absolutePath), fileTarget);
    if (!fs.existsSync(resolved)) {
      failures.push(`${relativePath}: broken link ${rawTarget}`);
    }
  }
}

const canonicalWithMetadata = canonicalFiles.filter((file) =>
  file.startsWith("docs/architecture/") ||
  file.startsWith("docs/reference/ENVIRONMENT") ||
  file.startsWith("docs/reference/ERROR_CODES") ||
  file.startsWith("docs/reference/SOCKET_EVENTS") ||
  file.startsWith("docs/testing/") ||
  file.startsWith("docs/operations/"),
);

for (const relativePath of canonicalWithMetadata) {
  const content = read(relativePath);
  if (!content.startsWith("---\n") || !content.includes("status: canonical")) {
    failures.push(`${relativePath}: canonical metadata is missing`);
  }
  if (!content.includes("last_verified: ")) {
    failures.push(`${relativePath}: last_verified is missing`);
  }
}

const envSource = read("backend/config/env.js");
const envReference = read("docs/reference/ENVIRONMENT.md");
const configuredNames = new Set(
  [...envSource.matchAll(/getEnv(?:Int|Bool)?\(\s*"([A-Z0-9_]+)"/g)]
    .map((match) => match[1]),
);

for (const name of configuredNames) {
  if (!envReference.includes(`\`${name}\``)) {
    failures.push(`docs/reference/ENVIRONMENT.md: ${name} is configured but undocumented`);
  }
}

const socketReference = read("docs/reference/SOCKET_EVENTS.md");
const socketSources = [
  "backend/socket/socketHandler.js",
  "backend/queues/submissionQueue.js",
  "backend/services/submissionProgressService.js",
].map(read).join("\n");
const socketEvents = new Set(
  [...socketSources.matchAll(/"((?:socket|telemetry|lobby|match|submission):[a-z_]+)"/g)]
    .map((match) => match[1]),
);

for (const event of socketEvents) {
  if (!socketReference.includes(`\`${event}\``)) {
    failures.push(`docs/reference/SOCKET_EVENTS.md: ${event} is used but undocumented`);
  }
}

if (failures.length) {
  console.error("Documentation validation failed:\n");
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exit(1);
}

console.log(
  `Documentation validation passed for ${canonicalFiles.length} canonical files, ${configuredNames.size} environment variables, and ${socketEvents.size} Socket events.`,
);
