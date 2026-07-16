/**
 * healthService.js
 * ----------------
 * Centralizes liveness/readiness checks for monitoring and deployment gates.
 */

const axios = require("axios");
const config = require("../config/env");
const db = require("../config/database");
const logger = require("../config/logger");
const {
  connection: redisConnection,
  getSubmissionQueueHealth,
} = require("../queues/submissionQueue");

const startedAt = new Date();

const checkDatabase = async () => db.healthCheck();

const checkPiston = async () => {
  try {
    const response = await axios.get(`${config.piston.apiUrl}/runtimes`, {
      timeout: config.health.dependencyTimeoutMs,
    });
    const runtimes = Array.isArray(response.data) ? response.data : [];
    const cppRuntime = runtimes.find((runtime) => {
      const aliases = Array.isArray(runtime.aliases) ? runtime.aliases : [];
      return (
        runtime.version === "10.2.0" &&
        (runtime.language === "cpp" ||
          runtime.language === "c++" ||
          aliases.includes("cpp") ||
          aliases.includes("g++"))
      );
    });

    return {
      healthy: Boolean(cppRuntime),
      message: cppRuntime
        ? "Piston reachable with cpp 10.2.0"
        : "Piston reachable but cpp 10.2.0 is missing",
      runtimes: runtimes.length,
    };
  } catch (error) {
    logger.warn({ err: error }, "Piston health check failed");
    return { healthy: false, message: error.message };
  }
};

const checkIsolatedCppRunner = async () => {
  try {
    const response = await axios.get(`${config.isolatedCppRunner.url}/health/ready`, {
      timeout: config.health.dependencyTimeoutMs,
    });
    const data = response.data || {};

    return {
      healthy: response.status === 200 && data.status === "ready",
      message:
        response.status === 200 && data.status === "ready"
          ? "Isolated C++ runner reachable"
          : "Isolated C++ runner returned an unexpected readiness response",
    };
  } catch (error) {
    logger.warn({ err: error }, "Isolated C++ runner health check failed");
    return { healthy: false, message: error.message };
  }
};

const checkNativeCppPolicy = async () => {
  if (!config.execution.allowNativeCppRunner) {
    return {
      healthy: false,
      message: "Native C++ runner is disabled",
    };
  }

  if (config.isProduction && !config.execution.allowNativeCppRunnerInProduction) {
    return {
      healthy: false,
      message: "Native C++ runner is blocked in production",
    };
  }

  return {
    healthy: true,
    degraded: config.isProduction,
    message: config.isProduction
      ? "Native C++ runner production break-glass override is enabled"
      : "Native C++ runner is enabled for local development",
  };
};

const normalizeProviderName = (provider) => {
  const normalized = (provider || "").toLowerCase();
  return normalized === "local_cpp" ? "native_cpp" : normalized;
};

const getConfiguredExecutionProviders = () => {
  const engine = normalizeProviderName(config.execution.engine);

  if (engine === "auto") {
    return config.execution.providerOrder
      .map(normalizeProviderName)
      .filter((provider) => ["piston", "isolated_cpp", "native_cpp"].includes(provider));
  }

  if (["piston", "isolated_cpp", "native_cpp"].includes(engine)) {
    return [engine];
  }

  return [];
};

const checkExecutionProviders = async () => {
  const providerNames = getConfiguredExecutionProviders();
  const checks = {};

  await Promise.all(
    providerNames.map(async (providerName) => {
      if (providerName === "piston") {
        checks.piston = await checkPiston();
      } else if (providerName === "isolated_cpp") {
        checks.isolatedCppRunner = await checkIsolatedCppRunner();
      } else if (providerName === "native_cpp") {
        checks.nativeCppRunner = await checkNativeCppPolicy();
      }
    }),
  );

  const availableProviders = Object.entries(checks)
    .filter(([, check]) => check.healthy)
    .map(([name]) => name);
  const healthy = config.execution.engine === "auto"
    ? availableProviders.length > 0
    : providerNames.length === 1 && availableProviders.length === 1;

  return {
    checks,
    summary: {
      healthy,
      degraded: config.execution.engine === "auto" && availableProviders.length < providerNames.length,
      mode: config.execution.engine,
      configuredProviders: providerNames,
      availableProviders,
      message: healthy
        ? `Execution provider availability OK (${availableProviders.join(", ")})`
        : "No configured execution provider is available",
    },
  };
};

const checkRedis = async () => {
  if (config.queue.driver === "inline" && !config.realtime.redisAdapterEnabled) {
    return {
      healthy: true,
      skipped: true,
      message: "Redis not required by the local inline queue configuration",
    };
  }
  try {
    const pong = await redisConnection.ping();
    return {
      healthy: pong === "PONG",
      message:
        pong === "PONG" ? "Redis reachable" : `Unexpected Redis response: ${pong}`,
    };
  } catch (error) {
    logger.warn({ err: error }, "Redis health check failed");
    return { healthy: false, message: error.message };
  }
};

const checkSubmissionQueue = async () => {
  try {
    const health = await getSubmissionQueueHealth();
    const counts = health.counts || {};
    const failed = Number(counts.failed || 0);
    const waiting = Number(counts.waiting || 0);
    const active = Number(counts.active || 0);
    const delayed = Number(counts.delayed || 0);

    return {
      healthy: true,
      driver: health.driver || config.queue.driver,
      degraded: failed > 0 || waiting + active + delayed > 25,
      message:
        failed > 0
          ? `${failed} failed submission job${failed === 1 ? "" : "s"} retained`
          : "Submission queue reachable",
      counts,
      workers: health.workers,
    };
  } catch (error) {
    logger.warn({ err: error }, "Submission queue health check failed");
    return { healthy: false, message: error.message };
  }
};

const checkSubmissionWorker = async (queueCheck) => {
  if (!queueCheck?.healthy) {
    return {
      healthy: false,
      message: "Worker status unavailable because the submission queue is unreachable",
    };
  }

  const workerCount = Number(queueCheck.workers?.count || 0);
  const activeJobs = Number(queueCheck.counts?.active || 0);
  const waitingJobs = Number(queueCheck.counts?.waiting || 0);

  if (workerCount > 0) {
    return {
      healthy: true,
      message: `${workerCount} submission worker${workerCount === 1 ? "" : "s"} visible`,
      workers: queueCheck.workers,
    };
  }

  return {
    healthy: waitingJobs + activeJobs === 0,
    degraded: true,
    message:
      waitingJobs + activeJobs > 0
        ? "No submission worker visible while jobs are pending"
        : "No submission worker visible; queue is currently idle",
    workers: queueCheck.workers,
  };
};

const liveness = () => ({
  status: "alive",
  release:
    process.env.RENDER_GIT_COMMIT ||
    process.env.RELEASE_SHA ||
    process.env.GITHUB_SHA ||
    null,
  startedAt: startedAt.toISOString(),
  uptimeSeconds: Math.round(process.uptime()),
  memory: process.memoryUsage(),
  environment: config.nodeEnv,
  timestamp: new Date().toISOString(),
});

const readiness = async () => {
  const [database, redis, queue, executionProviders] = await Promise.all([
    checkDatabase(),
    checkRedis(),
    checkSubmissionQueue(),
    checkExecutionProviders(),
  ]);
  const worker = await checkSubmissionWorker(queue);

  const checks = {
    database,
    redis,
    queue,
    worker,
    ...executionProviders.checks,
    executionProviders: executionProviders.summary,
  };

  const ready = [database, redis, queue, worker, executionProviders.summary].every(
    (check) => check.healthy,
  );

  return {
    status: ready ? "ready" : "not_ready",
    checks,
    timestamp: new Date().toISOString(),
  };
};

module.exports = {
  liveness,
  readiness,
  checkDatabase,
  checkPiston,
  checkIsolatedCppRunner,
  checkNativeCppPolicy,
  checkExecutionProviders,
  checkRedis,
  checkSubmissionQueue,
  checkSubmissionWorker,
};
