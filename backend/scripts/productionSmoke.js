/**
 * productionSmoke.js
 * ------------------
 * Fast operational checks for a freshly deployed or freshly reset backend.
 */

const config = require("../config/env");
const db = require("../config/database");
const healthService = require("../services/healthService");
const {
  connection: redisConnection,
  submissionQueue,
} = require("../queues/submissionQueue");

const MIN_READY_COMPETITIVE_PROBLEMS = 5;

const result = (name, ok, details = "") => ({ name, ok, details });

const checkEnvironment = () => {
  const warnings = config.validation?.warnings || [];
  const required = [
    ["DB_NAME", config.db.database],
    ["JWT_SECRET", config.jwt.secret],
    ["FRONTEND_URL", config.frontendUrl],
    ["SUPPORTED_LANGUAGES", config.execution.supportedLanguages.join(",")],
  ];
  if (
    config.execution.engine === "piston" ||
    (config.execution.engine === "auto" &&
      config.execution.providerOrder.includes("piston"))
  ) {
    required.push(["PISTON_API_URL", config.piston.apiUrl]);
  }
  if (
    config.execution.engine === "isolated_cpp" ||
    (config.execution.engine === "auto" &&
      config.execution.providerOrder.includes("isolated_cpp"))
  ) {
    required.push(
      ["ISOLATED_CPP_RUNNER_URL", config.isolatedCppRunner.url],
      ["RUNNER_API_KEY", config.runner.apiKey],
    );
  }
  const missing = required
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    return result("Environment", false, `Missing: ${missing.join(", ")}`);
  }

  return result(
    "Environment",
    warnings.length === 0,
    warnings.length > 0 ? warnings.join(" ") : "Required values present",
  );
};

const checkContentReadiness = async () => {
  const [rows] = await db.query(
    `SELECT COUNT(DISTINCT p.problem_id) AS ready_count
     FROM problems p
     JOIN (
       SELECT problem_id,
              COUNT(*) AS total_tests,
              SUM(CASE WHEN is_secret = 0 THEN 1 ELSE 0 END) AS visible_tests,
              SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_tests
       FROM test_cases
       GROUP BY problem_id
     ) tc ON p.problem_id = tc.problem_id
     JOIN problem_tags pt ON p.problem_id = pt.problem_id
     WHERE p.problem_type = 'competitive'
       AND tc.total_tests > 0
       AND tc.visible_tests > 0
       AND tc.secret_tests > 0
       AND (p.problem_format != 'function' OR p.function_signature IS NOT NULL)`,
  );

  const readyCount = Number(rows[0]?.ready_count || 0);
  return result(
    "Competition-ready content",
    readyCount >= MIN_READY_COMPETITIVE_PROBLEMS,
    `${readyCount} ready competitive problems found; minimum ${MIN_READY_COMPETITIVE_PROBLEMS}`,
  );
};

const run = async () => {
  const checks = [checkEnvironment()];
  const readiness = await healthService.readiness();

  checks.push(
    result(
      "Database",
      readiness.checks.database.healthy,
      readiness.checks.database.message,
    ),
    result(
      "C++ execution providers",
      readiness.checks.executionProviders.healthy,
      readiness.checks.executionProviders.message,
    ),
    result(
      "Redis",
      readiness.checks.redis.healthy,
      readiness.checks.redis.message,
    ),
    result(
      "Submission queue",
      readiness.checks.queue.healthy,
      readiness.checks.queue.message,
    ),
    result(
      "Submission worker",
      readiness.checks.worker.healthy,
      readiness.checks.worker.message,
    ),
    await checkContentReadiness(),
  );

  console.log("\nLiveCode Arena production smoke check\n");
  for (const check of checks) {
    const marker = check.ok ? "PASS" : "FAIL";
    console.log(`${marker} ${check.name}: ${check.details}`);
  }

  const failed = checks.filter((check) => !check.ok);
  if (failed.length > 0) {
    console.error(`\n${failed.length} smoke check(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log("\nAll smoke checks passed.");
  }
};

run()
  .catch((error) => {
    console.error("Smoke check failed unexpectedly:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([
      submissionQueue.close(),
      redisConnection.quit(),
      db.gracefulShutdown(),
    ]);
  });
