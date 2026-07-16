/**
 * database.js
 * -----------
 * MySQL connection pool manager using mysql2/promise.
 *
 * Features:
 *   - Connection pooling for efficient resource use
 *   - Auto-retry on connection failure with exponential backoff
 *   - Verifies database connectivity on startup
 *   - Graceful shutdown on process termination
 *   - SSL support for production environments
 *
 * @module config/database
 */

const mysql = require("mysql2/promise");
const config = require("./env");
const logger = require("./logger");
const { recordQuery } = require("../services/queryPerformanceService");

// ==============================
// Connection Pool Configuration
// ==============================

/**
 * MySQL connection pool instance.
 * All database queries should use this pool.
 *
 * When running tests we avoid creating a real pool to prevent TCP connections
 * to a real database. Instead we create a lightweight stub that supports the
 * minimal API used by the rest of the application (getConnection, end).
 *
 * @constant {mysql.Pool|object}
 */
let db;
if (process.env.NODE_ENV === 'test') {
  db = {
    // Lightweight query router used by tests. Returns sensible defaults
    // for common queries and avoids making any network connections.
    query: async (sql, params) => {
      const s = (sql || '').toString().toLowerCase();
      if (s.includes('select count(*)')) {
        return [[{ count: 0 }], []];
      }
      if (s.includes('select disabled_at from users')) {
        return [[{ disabled_at: null }], []];
      }
      if (s.includes('select user_id from users')) {
        const userIds = Array.isArray(params) ? params : [];
        return [userIds.map((user_id) => ({ user_id })), []];
      }
      if (s.includes('update users set is_admin')) {
        return [{ affectedRows: 1 }, []];
      }
      if (s.includes('insert into sessions')) {
        return [{ insertId: 1 }, []];
      }
      // Default: return empty rows
      return [[], []];
    },
    getConnection: async () => ({
      query: async (...args) => db.query(...args),
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      ping: async () => {},
    }),
    end: async () => {},
  };
} else {
  db = mysql.createPool({
    // Connection details
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.database,
    timezone: config.db.timezone,

    // Pool behavior
    waitForConnections: true,
    connectionLimit: config.db.connectionLimit,
    queueLimit: 0, // Unlimited queue - requests wait for available connection
    enableKeepAlive: true, // Keep connections alive to avoid timeout
    keepAliveInitialDelay: 0,

    // Timeouts (milliseconds)
    connectTimeout: 10000, // 10 seconds to establish connection

    ...(config.db.ssl.enabled && {
      ssl: {
        rejectUnauthorized: config.db.ssl.rejectUnauthorized,
        ...(config.db.ssl.ca ? { ca: config.db.ssl.ca } : {}),
      },
      charset: "utf8mb4",
    }),
  });

  const nativeQuery = db.query.bind(db);
  db.query = async (sql, params) => {
    const startedAt = process.hrtime.bigint();
    try {
      return await nativeQuery(sql, params);
    } finally {
      recordQuery({
        sql,
        durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6,
      });
    }
  };
}

// ==============================
// Database Initialization
// ==============================

/**
 * Initialize the database connection.
 * Schema creation is intentionally owned by database/init-base-schema.js and
 * database/migrate.js so application startup never creates a partial schema.
 *
 * @param {number} [maxRetries=3] - Maximum connection attempts
 * @param {number} [baseDelay=2000] - Base delay between retries in ms (doubles each attempt)
 */
const initializeDatabase = async (maxRetries = 3, baseDelay = 2000) => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const connection = await poolGetConnection();
      logger.info('Database connected successfully');
      connection.release();
      return; // Success - exit the function
    } catch (error) {
      logger.error({ attempt, err: error }, 'Database initialization failed');

      // If this was the last attempt, exit the process
      if (attempt === maxRetries) {
        logger.fatal('All database connection attempts exhausted. Exiting...');
        process.exit(1);
      }

      // Wait with exponential backoff before retrying
      const delay = baseDelay * Math.pow(2, attempt - 1);
      logger.info({ delay }, `Retrying database initialization in ${delay / 1000} seconds`);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
};

// ==============================
// Health Check Utility
// ==============================

/**
 * Check if the database connection is healthy.
 * Can be called by monitoring/health check endpoints.
 *
 * @returns {Promise<{healthy: boolean, message: string}>}
 */
const healthCheck = async () => {
  try {
    const connection = await poolGetConnection();
    await connection.ping();
    connection.release();
    return { healthy: true, message: "Database is connected" };
  } catch (error) {
    logger.warn({ err: error }, 'Database health check failed');
    return { healthy: false, message: error.message };
  }
};

// ==============================
// Transaction Support
// ==============================

/**
 * Store reference to the pool's native getConnection method
 * before we export our wrapper, to avoid infinite recursion
 */
const poolGetConnection = db.getConnection.bind(db);

/**
 * Get a connection from the pool for manual transaction control.
 * IMPORTANT: Caller MUST call connection.release() when done!
 *
 * @returns {Promise<mysql.PoolConnection>} Database connection
 */
const getConnection = async () => {
  const connection = await poolGetConnection();
  if (process.env.NODE_ENV === "test" || connection.__queryPerformanceWrapped) {
    return connection;
  }

  const nativeQuery = connection.query.bind(connection);
  connection.query = async (sql, params) => {
    const startedAt = process.hrtime.bigint();
    try {
      return await nativeQuery(sql, params);
    } finally {
      recordQuery({
        sql,
        durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6,
      });
    }
  };
  connection.__queryPerformanceWrapped = true;
  return connection;
};

/**
 * Execute a function within a database transaction.
 * Automatically handles BEGIN, COMMIT, ROLLBACK.
 *
 * Usage:
 *   await withTransaction(async (connection) => {
 *     const [result] = await connection.query('UPDATE ...', [params]);
 *     const [result2] = await connection.query('UPDATE ...', [params]);
 *     return result; // Transaction commits on successful return
 *   });
 *
 * @param {Function} callback - Async function receiving the connection
 * @returns {Promise<any>} The return value of the callback
 * @throws {Error} If transaction fails or callback throws
 */
const withTransaction = async (callback) => {
  const connection = await getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("❌ Failed to rollback transaction:", rollbackError.message);
    }
    throw error;
  } finally {
    connection.release();
  }
};

// ==============================
// Graceful Shutdown
// ==============================

/**
 * Close all database connections gracefully.
 * Called on process termination to prevent connection leaks.
 */
const gracefulShutdown = async () => {
  try {
    logger.info('Closing database connections...');
    await db.end();
    logger.info('Database connections closed gracefully');
  } catch (error) {
    logger.error({ err: error }, 'Error closing database connections');
  }
};

// Register shutdown handlers
process.on("SIGINT", gracefulShutdown);
process.on("SIGTERM", gracefulShutdown);

// ==============================
// Initialize on Startup
// ==============================
if (process.env.NODE_ENV !== 'test') {
  initializeDatabase();
}

// ==============================
// Exports
// ==============================
module.exports = db;
module.exports.healthCheck = healthCheck;
module.exports.gracefulShutdown = gracefulShutdown;
module.exports.getConnection = getConnection;
module.exports.withTransaction = withTransaction;
