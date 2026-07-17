require("dotenv").config();

const value = (name, fallback = undefined) => {
  const current = process.env[name];
  return current === undefined || current === "" ? fallback : current;
};
const any = (names, fallback) => names.map((name) => process.env[name]).find((item) => item) || fallback;
const integer = (name, fallback) => {
  const parsed = Number.parseInt(value(name, String(fallback)), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const integerAny = (names, fallback) => {
  const parsed = Number.parseInt(any(names, String(fallback)), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const boolean = (name, fallback) => ["1", "true", "yes", "on"].includes(String(value(name, fallback)).toLowerCase());

const nodeEnv = value("NODE_ENV", "development");
const jwtSecret = value("JWT_SECRET", "super_secret_key_change_in_production");
const frontendUrl = value("FRONTEND_URL", "http://localhost:5173");
const ownerBootstrapToken = value("OWNER_BOOTSTRAP_TOKEN", "");
const sslEnabled = boolean("DB_SSL_ENABLED", nodeEnv === "production");
const sslRejectUnauthorized = boolean("DB_SSL_REJECT_UNAUTHORIZED", true);
const warnings = [];
const errors = [];

if (nodeEnv === "production" && (jwtSecret.length < 32 || jwtSecret === "super_secret_key_change_in_production")) errors.push("JWT_SECRET must be a unique value of at least 32 characters in production.");
if (nodeEnv === "production" && ownerBootstrapToken && ownerBootstrapToken.length < 32) errors.push("OWNER_BOOTSTRAP_TOKEN must be at least 32 characters in production.");
if (nodeEnv === "production" && !ownerBootstrapToken) warnings.push("OWNER_BOOTSTRAP_TOKEN is not configured; initial owner bootstrap is disabled.");
if (nodeEnv === "production" && sslEnabled && !sslRejectUnauthorized) warnings.push("Database TLS identity verification is disabled.");
try { new URL(frontendUrl); } catch { errors.push("FRONTEND_URL must be a valid URL."); }
if (errors.length) throw new Error(`Environment validation failed: ${errors.join(" ")}`);

module.exports = {
  port: integer("PORT", 5000),
  nodeEnv,
  db: {
    host: any(["DB_HOST", "DATABASE_HOST"], "localhost"),
    port: integerAny(["DB_PORT", "DATABASE_PORT"], 3306),
    user: any(["DB_USER", "DATABASE_USER"], "root"),
    password: any(["DB_PASSWORD", "DATABASE_PASSWORD"], ""),
    database: any(["DB_NAME", "DATABASE_NAME"], "systems_arena"),
    connectionLimit: integer("DB_CONNECTION_LIMIT", 10),
    timezone: value("DB_TIMEZONE", "Z"),
    ssl: { enabled: sslEnabled, rejectUnauthorized: sslRejectUnauthorized, ca: value("DB_SSL_CA") },
  },
  jwt: { secret: jwtSecret, expiresIn: value("JWT_EXPIRES_IN", "2h") },
  registration: { ownerBootstrapToken },
  frontendUrl,
  redis: { host: value("REDIS_HOST", "localhost"), port: integer("REDIS_PORT", 6379), password: value("REDIS_PASSWORD", "") },
  realtime: { redisAdapterEnabled: boolean("SOCKET_REDIS_ADAPTER_ENABLED", false) },
  cache: { referenceDataTtlMs: integer("REFERENCE_DATA_CACHE_TTL_MS", 60000) },
  auth: { stateCacheTtlMs: integer("AUTH_STATE_CACHE_TTL_MS", 15000) },
  health: { dependencyTimeoutMs: integer("HEALTH_DEPENDENCY_TIMEOUT_MS", 2000) },
  backup: { dir: value("BACKUP_DIR", "backups"), retentionDays: integer("BACKUP_RETENTION_DAYS", 14), mysqldumpPath: value("MYSQLDUMP_PATH", "mysqldump") },
  rateLimit: {
    general: { windowMs: integer("RATE_LIMIT_WINDOW_MS", 900000), max: integer("RATE_LIMIT_MAX", 1000) },
    auth: { windowMs: integer("AUTH_RATE_LIMIT_WINDOW_MS", 60000), max: integer("AUTH_RATE_LIMIT_MAX", 10), networkMax: integer("AUTH_NETWORK_RATE_LIMIT_MAX", 100) },
    ownerBootstrap: { windowMs: integer("OWNER_BOOTSTRAP_RATE_LIMIT_WINDOW_MS", 3600000), max: integer("OWNER_BOOTSTRAP_RATE_LIMIT_MAX", 5) },
    submission: { windowMs: integer("ACTION_RATE_LIMIT_WINDOW_MS", 60000), max: integer("ACTION_RATE_LIMIT_MAX", 60) },
    executionPreview: { windowMs: integer("EVIDENCE_RATE_LIMIT_WINDOW_MS", 60000), max: integer("EVIDENCE_RATE_LIMIT_MAX", 120) },
  },
  isDevelopment: nodeEnv === "development",
  isProduction: nodeEnv === "production",
  validation: { warnings },
};
