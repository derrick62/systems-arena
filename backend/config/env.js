/**
 * env.js
 * ------
 * Centralized environment configuration.
 * Loads all variables from .env file via dotenv.
 * Validates required variables and provides sensible defaults.
 *
 * Usage:
 *   const config = require('./config/env');
 *   console.log(config.db.host);
 *
 * @module config/env
 */

require("dotenv").config();

/**
 * Get an environment variable or throw if it's required and missing
 *
 * @param {string} name - Environment variable name
 * @param {*} defaultValue - Default value if not set
 * @param {boolean} required - Throw error if missing and required is true
 * @returns {*} The environment variable value
 * @throws {Error} If required variable is missing
 */
const getEnv = (name, defaultValue = undefined, required = false) => {
  const value = process.env[name];

  if (value !== undefined && value !== "") {
    return value;
  }

  if (required) {
    throw new Error(
      `Required environment variable "${name}" is not set. ` +
        `Check your .env file or system environment variables.`,
    );
  }

  return defaultValue;
};

const getEnvAny = (names, defaultValue = undefined, required = false) => {
  for (const name of names) {
    const value = process.env[name];
    if (value !== undefined && value !== "") {
      return value;
    }
  }

  if (required) {
    throw new Error(
      `Required environment variable "${names.join(" or ")}" is not set. ` +
        `Check your .env file or system environment variables.`,
    );
  }

  return defaultValue;
};

/**
 * Parse an integer from environment with validation
 *
 * @param {string} name - Environment variable name
 * @param {number} defaultValue - Default if not set
 * @returns {number} Parsed integer
 */
const getEnvInt = (name, defaultValue) => {
  const value = getEnv(name, String(defaultValue));
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    console.warn(
      `⚠️  Invalid integer for ${name}: "${value}". Using default: ${defaultValue}`,
    );
    return defaultValue;
  }
  return parsed;
};

const getEnvIntAny = (names, defaultValue) => {
  const value = getEnvAny(names, String(defaultValue));
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    console.warn(
      `⚠️  Invalid integer for ${names.join("/")}: "${value}". Using default: ${defaultValue}`,
    );
    return defaultValue;
  }
  return parsed;
};

const getEnvBool = (name, defaultValue) => {
  const value = getEnv(name, defaultValue ? "true" : "false");
  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
};

const normalizeProviderName = (provider) => {
  const normalized = (provider || "").toLowerCase();
  return normalized === "local_cpp" ? "native_cpp" : normalized;
};

const nodeEnv = getEnv("NODE_ENV", "development");
const jwtSecret = getEnv("JWT_SECRET", "super_secret_key_change_in_production");
const frontendUrl = getEnv("FRONTEND_URL", "http://localhost:3000");
const executionEngine = getEnv("EXECUTION_ENGINE", "isolated_cpp");
const executionProviderOrder = getEnv("EXECUTION_PROVIDER_ORDER", "isolated_cpp")
  .split(",")
  .map((provider) => normalizeProviderName(provider.trim()))
  .filter(Boolean);
const allowNativeCppRunner = getEnvBool("ALLOW_NATIVE_CPP_RUNNER", false);
const allowNativeCppRunnerInProduction = getEnvBool(
  "ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION",
  false,
);
const supportedLanguages = getEnv("SUPPORTED_LANGUAGES", "cpp")
  .split(",")
  .map((lang) => lang.trim().toLowerCase())
  .filter(Boolean);
const runnerApiKey = getEnv("RUNNER_API_KEY", "");
const ownerBootstrapToken = getEnv("OWNER_BOOTSTRAP_TOKEN", "");
const databaseSslEnabled = getEnvBool("DB_SSL_ENABLED", nodeEnv === "production");
const databaseSslRejectUnauthorized = getEnvBool(
  "DB_SSL_REJECT_UNAUTHORIZED",
  true,
);
const databaseSslCa = getEnv("DB_SSL_CA", "");
const submissionQueueDriver = getEnv("SUBMISSION_QUEUE_DRIVER", "redis").toLowerCase();

const normalizedExecutionEngine = normalizeProviderName(executionEngine);
const isolatedCppConfigured =
  normalizedExecutionEngine === "isolated_cpp" ||
  (normalizedExecutionEngine === "auto" && executionProviderOrder.includes("isolated_cpp"));
const pistonConfigured =
  normalizedExecutionEngine === "piston" ||
  (normalizedExecutionEngine === "auto" && executionProviderOrder.includes("piston"));

if (nodeEnv === "production" && jwtSecret === "super_secret_key_change_in_production") {
  throw new Error("JWT_SECRET must be set to a strong value in production.");
}

const validationErrors = [];
const validationWarnings = [];

if (nodeEnv === "production" && jwtSecret.length < 32) {
  validationErrors.push("JWT_SECRET must be at least 32 characters in production.");
}

if (
  nodeEnv === "production" &&
  ownerBootstrapToken &&
  ownerBootstrapToken.length < 32
) {
  validationErrors.push(
    "OWNER_BOOTSTRAP_TOKEN must be at least 32 characters when configured in production.",
  );
}

if (nodeEnv === "production" && !ownerBootstrapToken) {
  validationWarnings.push(
    "OWNER_BOOTSTRAP_TOKEN is not configured. New registrations cannot bootstrap an initial owner.",
  );
}

if (
  nodeEnv === "production" &&
  databaseSslEnabled &&
  !databaseSslRejectUnauthorized
) {
  validationWarnings.push(
    "DB_SSL_REJECT_UNAUTHORIZED=false disables database identity verification.",
  );
}

if (!["development", "test", "production"].includes(nodeEnv)) {
  validationWarnings.push(`NODE_ENV is "${nodeEnv}". Expected development, test, or production.`);
}

try {
  new URL(frontendUrl);
} catch {
  validationErrors.push("FRONTEND_URL must be a valid URL.");
}

if (!["piston", "isolated_cpp", "native_cpp", "local_cpp", "auto"].includes(executionEngine)) {
  validationErrors.push(
    'EXECUTION_ENGINE must be "piston", "isolated_cpp", "native_cpp", "local_cpp", or "auto".',
  );
}

const unknownProviders = executionProviderOrder.filter(
  (provider) => !["piston", "isolated_cpp", "native_cpp"].includes(provider),
);

if (unknownProviders.length > 0) {
  validationErrors.push(
    `EXECUTION_PROVIDER_ORDER contains unknown provider(s): ${unknownProviders.join(", ")}.`,
  );
}

if (supportedLanguages.length === 0) {
  validationErrors.push("SUPPORTED_LANGUAGES must contain at least one language.");
}

if (nodeEnv === "production" && !supportedLanguages.includes("cpp")) {
  validationWarnings.push("Production should include cpp in SUPPORTED_LANGUAGES for v5.");
}

if (
  nodeEnv === "production" &&
  normalizedExecutionEngine === "native_cpp" &&
  !allowNativeCppRunnerInProduction
) {
  validationErrors.push(
    "Native C++ runner is blocked in production. Use piston/isolated_cpp/auto or set ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=true as an explicit break-glass override.",
  );
}

if (
  nodeEnv === "production" &&
  normalizedExecutionEngine === "auto" &&
  executionProviderOrder.some((provider) => ["native_cpp"].includes(provider)) &&
  !allowNativeCppRunnerInProduction
) {
  validationErrors.push(
    "EXECUTION_PROVIDER_ORDER cannot include native_cpp in production unless ALLOW_NATIVE_CPP_RUNNER_IN_PRODUCTION=true.",
  );
}

if (nodeEnv === "production" && allowNativeCppRunnerInProduction) {
  validationWarnings.push("Production native C++ runner break-glass override is enabled.");
}

if (!["redis", "inline"].includes(submissionQueueDriver)) {
  validationErrors.push('SUBMISSION_QUEUE_DRIVER must be "redis" or "inline".');
}

if (nodeEnv === "production" && submissionQueueDriver !== "redis") {
  validationErrors.push(
    "SUBMISSION_QUEUE_DRIVER must be redis in production so official submissions remain durable and worker-safe.",
  );
}

if (nodeEnv === "production" && isolatedCppConfigured) {
  if (!process.env.ISOLATED_CPP_RUNNER_URL) {
    validationErrors.push(
      "ISOLATED_CPP_RUNNER_URL must be set in production when isolated_cpp is configured.",
    );
  }

  if (!runnerApiKey || runnerApiKey.length < 32) {
    validationErrors.push(
      "RUNNER_API_KEY must be set to at least 32 characters in production when isolated_cpp is configured.",
    );
  }
}

if (nodeEnv === "production" && pistonConfigured && !process.env.PISTON_API_URL) {
  validationWarnings.push(
    "PISTON_API_URL is not set in production while piston is configured. The piston provider will be unavailable unless configured in Render.",
  );
}

if (validationErrors.length > 0) {
  throw new Error(`Environment validation failed: ${validationErrors.join(" ")}`);
}

// ==============================
// Export Configuration Object
// ==============================

module.exports = {
  // Server
  port: getEnvInt("PORT", 5000),
  nodeEnv,

  // Database
  db: {
    host: getEnvAny(["DB_HOST", "DATABASE_HOST"], "localhost"),
    port: getEnvIntAny(["DB_PORT", "DATABASE_PORT"], 3306),
    user: getEnvAny(["DB_USER", "DATABASE_USER"], "root"),
    password: getEnvAny(["DB_PASSWORD", "DATABASE_PASSWORD"], ""),
    database: getEnvAny(["DB_NAME", "DATABASE_NAME"], "live_code"),
    connectionLimit: getEnvInt("DB_CONNECTION_LIMIT", 10),
    timezone: getEnv("DB_TIMEZONE", "Z"),
    ssl: {
      enabled: databaseSslEnabled,
      rejectUnauthorized: databaseSslRejectUnauthorized,
      ca: databaseSslCa || undefined,
    },
  },

  // JWT Authentication
  jwt: {
    secret: jwtSecret,
    expiresIn: getEnv("JWT_EXPIRES_IN", "2h"),
  },

  registration: {
    ownerBootstrapToken,
  },

  // CORS
  frontendUrl,

  // Piston Code Execution (primary)
  piston: {
    apiUrl: getEnvAny(
      ["PISTON_API_URL", "PISTON_URL"],
      "http://localhost:2000/api/v2",
    ),
  },

  isolatedCppRunner: {
    url: getEnv("ISOLATED_CPP_RUNNER_URL", "http://localhost:4010"),
    timeoutMs: getEnvInt("ISOLATED_CPP_RUNNER_TIMEOUT_MS", 30000),
  },

  runner: {
    apiKey: runnerApiKey,
  },

  execution: {
    engine: executionEngine,
    providerOrder: executionProviderOrder,
    allowNativeCppRunner,
    allowNativeCppRunnerInProduction,
    supportedLanguages,
  },

  redis: {
    host: getEnv("REDIS_HOST", "localhost"),
    port: getEnvInt("REDIS_PORT", 6379),
    password: getEnv("REDIS_PASSWORD", ""),
  },

  queue: {
    driver: submissionQueueDriver,
    submissionConcurrency: getEnvInt("SUBMISSION_WORKER_CONCURRENCY", 2),
    runSubmissionWorkerInApi: getEnvBool("RUN_SUBMISSION_WORKER_IN_API", true),
  },

  arena: {
    submissionResultGraceMs: getEnvInt("ARENA_SUBMISSION_RESULT_GRACE_MS", 10000),
  },

  cache: {
    problemExecutionTtlMs: getEnvInt("PROBLEM_EXECUTION_CACHE_TTL_MS", 60000),
    referenceDataTtlMs: getEnvInt("REFERENCE_DATA_CACHE_TTL_MS", 60000),
  },

  realtime: {
    reconnectGraceMs: getEnvInt("RECONNECT_GRACE_MS", 20000),
    redisAdapterEnabled: getEnvBool("SOCKET_REDIS_ADAPTER_ENABLED", false),
  },

  auth: {
    stateCacheTtlMs: getEnvInt("AUTH_STATE_CACHE_TTL_MS", 15000),
  },

  health: {
    dependencyTimeoutMs: getEnvInt("HEALTH_DEPENDENCY_TIMEOUT_MS", 2000),
  },

  backup: {
    dir: getEnv("BACKUP_DIR", "backups"),
    retentionDays: getEnvInt("BACKUP_RETENTION_DAYS", 14),
    mysqldumpPath: getEnv("MYSQLDUMP_PATH", "mysqldump"),
  },

  // ============================================
  // Rate Limiting (Phase 2 - Adjusted defaults)
  // ============================================
  // General API: 1000 requests per 15 minutes (relaxed for SPA usage)
  // Auth: 10 requests per minute (strict for security)
  // Submissions: 30 requests per minute (balanced for testing vs spam)
  // All values can be overridden via environment variables.
  rateLimit: {
    general: {
      windowMs: getEnvInt("RATE_LIMIT_WINDOW_MS", 900000),       // 15 minutes
      max: getEnvInt("RATE_LIMIT_MAX", 1000),                     // ✅ 100→1000
    },
    auth: {
      windowMs: getEnvInt("AUTH_RATE_LIMIT_WINDOW_MS", 60000),   // 1 minute
      max: getEnvInt("AUTH_RATE_LIMIT_MAX", 10),                  // ✅ 5→10
      networkMax: getEnvInt("AUTH_NETWORK_RATE_LIMIT_MAX", 100),
    },
    ownerBootstrap: {
      windowMs: getEnvInt("OWNER_BOOTSTRAP_RATE_LIMIT_WINDOW_MS", 3600000),
      max: getEnvInt("OWNER_BOOTSTRAP_RATE_LIMIT_MAX", 5),
    },
    submission: {
      windowMs: getEnvInt("SUBMISSION_RATE_LIMIT_WINDOW_MS", 60000), // 1 minute
      max: getEnvInt("SUBMISSION_RATE_LIMIT_MAX", 30),               // unchanged
    },
    executionPreview: {
      windowMs: getEnvInt("EXECUTION_PREVIEW_RATE_LIMIT_WINDOW_MS", 60000),
      max: getEnvInt("EXECUTION_PREVIEW_RATE_LIMIT_MAX", 120),
    },
  },

  // Feature flags
  isDevelopment: nodeEnv === "development",
  isProduction: nodeEnv === "production",
  validation: {
    warnings: validationWarnings,
  },
};
