/**
 * loadTestBaseline.js
 * -------------------
 * Lightweight baseline load runner for staging and controlled event rehearsal.
 *
 * The runner creates temporary users, logs them in through the public API, then
 * exercises common authenticated reads, optional execution previews, and
 * optional Socket.io lobby presence. It is intentionally dependency-light so it
 * can run anywhere the backend can run.
 */

const bcrypt = require("bcryptjs");
const fs = require("node:fs");

const config = require("../config/env");
const db = require("../config/database");
const { submissionQueue, connection: redisConnection } = require("../queues/submissionQueue");

const envInt = (name, fallback) => {
  const parsed = Number.parseInt(process.env[name] || "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const envBool = (name, fallback = false) => {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
};

const BASE_URL = (process.env.LOAD_BASE_URL || `http://localhost:${config.port}`).replace(/\/$/, "");
const USERS = envInt("LOAD_USERS", 6);
const DURATION_SEC = envInt("LOAD_DURATION_SEC", 30);
const REQUEST_TIMEOUT_MS = envInt("LOAD_REQUEST_TIMEOUT_MS", 8000);
const USER_PAUSE_MS = envInt("LOAD_USER_PAUSE_MS", 350);
const LOGIN_PAUSE_MS = envInt("LOAD_LOGIN_PAUSE_MS", 150);
const INCLUDE_EXECUTION = envBool("LOAD_INCLUDE_EXECUTION", false);
const INCLUDE_SOCKET = envBool("LOAD_INCLUDE_SOCKET", true);
const CLEANUP = envBool("LOAD_CLEANUP", true);
const MAX_ERROR_RATE = Number(process.env.LOAD_MAX_ERROR_RATE_PCT || 5);
const MAX_429_RATE = Number(process.env.LOAD_MAX_429_RATE_PCT || 1);
const MAX_P95_MS = envInt("LOAD_MAX_P95_MS", 2500);
const MIN_REQUESTS = envInt("LOAD_MIN_REQUESTS", USERS * 3);
const REPORT_PATH = String(process.env.LOAD_REPORT_PATH || "").trim();

const runId = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
const password = "LoadTestPass!123";
const createdUserIds = [];
const metrics = [];
const socketMetrics = {
  attempted: 0,
  connected: 0,
  errors: 0,
  events: 0,
  skipped: false,
  skipReason: "",
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const percentile = (values, p) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, index))];
};

const safeQuery = async (sql, params = []) => {
  try {
    return await db.query(sql, params);
  } catch (error) {
    return null;
  }
};

function loadSocketClient() {
  try {
    return require("socket.io-client");
  } catch (error) {
    try {
      return require("../../frontend/node_modules/socket.io-client");
    } catch (fallbackError) {
      return null;
    }
  }
}

async function request({ name, method = "GET", path, token, body, expected = [200] }) {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const duration = Date.now() - started;
    metrics.push({
      name,
      status: response.status,
      duration,
      ok: expected.includes(response.status),
    });

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    return { response, data, duration };
  } catch (error) {
    metrics.push({
      name,
      status: "ERR",
      duration: Date.now() - started,
      ok: false,
      error: error.name === "AbortError" ? "timeout" : error.message,
    });
    return { response: null, data: null, error };
  } finally {
    clearTimeout(timeout);
  }
}

async function createLoadUsers() {
  const hash = await bcrypt.hash(password, 10);
  const users = [];

  for (let i = 0; i < USERS; i++) {
    const username = `load_${runId}_${i}`.slice(0, 60);
    const email = `${username}@example.test`;
    const [result] = await db.query(
      "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
      [username, email, hash],
    );

    const userId = result.insertId;
    createdUserIds.push(userId);
    await safeQuery(
      "INSERT IGNORE INTO user_stats (user_id, total_matches, wins, losses, elo) VALUES (?, 0, 0, 0, 1200)",
      [userId],
    );

    users.push({ userId, username, email, password });
  }

  return users;
}

async function loginUsers(users) {
  const sessions = [];

  for (const user of users) {
    const result = await request({
      name: "auth.login",
      method: "POST",
      path: "/api/auth/login",
      body: { email: user.email, password: user.password },
    });

    if (!result.data?.token) {
      throw new Error(`Login failed for ${user.username}; status ${result.response?.status || "ERR"}`);
    }

    sessions.push({ ...user, token: result.data.token });
    await wait(LOGIN_PAUSE_MS);
  }

  return sessions;
}

async function findExecutionProblem(token) {
  if (!INCLUDE_EXECUTION) return null;

  const path = await request({
    name: "practice.learning_path.discovery",
    path: "/api/practice/learning-path",
    token,
  });

  const concepts = path.data?.data?.levels
    ?.flatMap((level) => level.concepts || []) || path.data?.data?.concepts || [];
  const concept = concepts.find((item) => item.concept_id || item.id);
  const conceptId = concept?.concept_id || concept?.id;
  if (!conceptId) return null;

  const problems = await request({
    name: "practice.problems.discovery",
    path: `/api/practice/problems/${conceptId}`,
    token,
  });

  const problem = problems.data?.data?.problems?.find((item) => item.problem_id || item.id);
  return problem?.problem_id || problem?.id || null;
}

async function runUserLoop(session, endAt, executionProblemId) {
  const actions = [
    () => request({ name: "health.live", path: "/health/live" }),
    () => request({ name: "journey.dashboard", path: "/api/dashboard/summary", token: session.token }),
    () => request({ name: "lobby.concepts", path: "/api/lobby/concepts", token: session.token }),
    () => request({ name: "lobby.players", path: "/api/lobby/players", token: session.token }),
    () => request({ name: "practice.learning_path", path: "/api/practice/learning-path", token: session.token }),
  ];

  if (INCLUDE_EXECUTION && executionProblemId) {
    actions.push(() =>
      request({
        name: "execution.preview",
        method: "POST",
        path: "/api/execution/run",
        token: session.token,
        body: {
          context: "practice",
          problemId: executionProblemId,
          language: "cpp",
          code: "int main(){return 0;}",
        },
        expected: [200, 400],
      }),
    );
  }

  let index = 0;
  while (Date.now() < endAt) {
    await actions[index % actions.length]();
    index += 1;
    await wait(USER_PAUSE_MS + Math.floor(Math.random() * USER_PAUSE_MS));
  }
}

async function runSocketPhase(sessions, endAt) {
  if (!INCLUDE_SOCKET) {
    socketMetrics.skipped = true;
    socketMetrics.skipReason = "LOAD_INCLUDE_SOCKET is false";
    return;
  }

  const client = loadSocketClient();
  if (!client) {
    socketMetrics.skipped = true;
    socketMetrics.skipReason = "socket.io-client is not installed";
    return;
  }

  const sockets = [];
  const connectDeadline = Date.now() + Math.min(8000, Math.max(2000, DURATION_SEC * 500));

  await Promise.all(
    sessions.map(
      (session) =>
        new Promise((resolve) => {
          socketMetrics.attempted += 1;
          const socket = client.io(BASE_URL, {
            auth: { token: session.token },
            transports: ["websocket", "polling"],
            reconnection: false,
            timeout: 3000,
          });

          sockets.push(socket);

          socket.on("connect", () => {
            socketMetrics.connected += 1;
            socket.emit("lobby:join", { username: session.username });
            socketMetrics.events += 1;
            resolve();
          });

          socket.on("connect_error", () => {
            socketMetrics.errors += 1;
            resolve();
          });

          setTimeout(resolve, Math.max(500, connectDeadline - Date.now()));
        }),
    ),
  );

  while (Date.now() < endAt) {
    for (const socket of sockets) {
      if (!socket.connected) continue;
      socket.emit("lobby:heartbeat");
      socketMetrics.events += 1;
    }
    await wait(1000);
  }

  sockets.forEach((socket) => socket.disconnect());
}

function summarize() {
  const total = metrics.length;
  const failures = metrics.filter((item) => !item.ok).length;
  const tooMany = metrics.filter((item) => item.status === 429).length;
  const durations = metrics.map((item) => item.duration);
  const byStatus = metrics.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});
  const byName = metrics.reduce((acc, item) => {
    acc[item.name] = acc[item.name] || { count: 0, failures: 0, durations: [] };
    acc[item.name].count += 1;
    if (!item.ok) acc[item.name].failures += 1;
    acc[item.name].durations.push(item.duration);
    return acc;
  }, {});

  const errorRate = total ? (failures / total) * 100 : 100;
  const tooManyRate = total ? (tooMany / total) * 100 : 0;
  const p95 = percentile(durations, 95);

  console.log("\nLiveCode Arena baseline load test\n");
  console.log(`Target: ${BASE_URL}`);
  console.log(`Users: ${USERS}`);
  console.log(`Duration: ${DURATION_SEC}s`);
  console.log(`Execution preview: ${INCLUDE_EXECUTION ? "enabled" : "disabled"}`);
  console.log(`Socket.io: ${socketMetrics.skipped ? `skipped (${socketMetrics.skipReason})` : "enabled"}`);

  console.log("\nHTTP summary");
  console.log(`Requests: ${total}`);
  console.log(`Failures: ${failures} (${errorRate.toFixed(2)}%)`);
  console.log(`429 responses: ${tooMany} (${tooManyRate.toFixed(2)}%)`);
  console.log(`Latency ms: p50=${percentile(durations, 50)} p95=${p95} max=${Math.max(0, ...durations)}`);
  console.log(`Status counts: ${JSON.stringify(byStatus)}`);

  console.log("\nEndpoint summary");
  Object.entries(byName)
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([name, data]) => {
      console.log(
        `${name}: count=${data.count} failures=${data.failures} p95=${percentile(data.durations, 95)}ms`,
      );
    });

  console.log("\nSocket summary");
  console.log(
    `attempted=${socketMetrics.attempted} connected=${socketMetrics.connected} errors=${socketMetrics.errors} events=${socketMetrics.events}`,
  );

  const failedThresholds = [];
  if (errorRate > MAX_ERROR_RATE) {
    failedThresholds.push(`error rate ${errorRate.toFixed(2)}% > ${MAX_ERROR_RATE}%`);
  }
  if (tooManyRate > MAX_429_RATE) {
    failedThresholds.push(`429 rate ${tooManyRate.toFixed(2)}% > ${MAX_429_RATE}%`);
  }
  if (p95 > MAX_P95_MS) {
    failedThresholds.push(`p95 ${p95}ms > ${MAX_P95_MS}ms`);
  }
  if (total < MIN_REQUESTS) {
    failedThresholds.push(`request count ${total} < ${MIN_REQUESTS}`);
  }
  if (!socketMetrics.skipped && socketMetrics.connected < socketMetrics.attempted) {
    failedThresholds.push(
      `socket connections ${socketMetrics.connected}/${socketMetrics.attempted}`,
    );
  }

  const report = {
    generatedAt: new Date().toISOString(),
    target: BASE_URL,
    configuration: { users: USERS, durationSec: DURATION_SEC },
    http: {
      requests: total,
      failures,
      errorRatePct: errorRate,
      rateLimited: tooMany,
      rateLimitedPct: tooManyRate,
      latencyMs: {
        p50: percentile(durations, 50),
        p95,
        max: Math.max(0, ...durations),
      },
      byStatus,
      byName: Object.fromEntries(Object.entries(byName).map(([name, data]) => [name, {
        count: data.count,
        failures: data.failures,
        p95Ms: percentile(data.durations, 95),
      }])),
    },
    sockets: socketMetrics,
    passed: failedThresholds.length === 0,
    failedThresholds,
  };

  if (REPORT_PATH) {
    fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(`Load report written to ${REPORT_PATH}`);
  }

  if (failedThresholds.length > 0) {
    console.error(`\nLoad thresholds failed: ${failedThresholds.join("; ")}`);
    process.exitCode = 1;
  } else {
    console.log("\nLoad thresholds passed.");
  }

  return report;
}

async function cleanup() {
  if (!CLEANUP || createdUserIds.length === 0) return;
  const placeholders = createdUserIds.map(() => "?").join(",");
  await safeQuery(`DELETE FROM refresh_tokens WHERE user_id IN (${placeholders})`, createdUserIds);
  await safeQuery(`DELETE FROM login_security_events WHERE user_id IN (${placeholders})`, createdUserIds);
  await safeQuery(`DELETE FROM user_stats WHERE user_id IN (${placeholders})`, createdUserIds);
  await safeQuery(`DELETE FROM users WHERE user_id IN (${placeholders})`, createdUserIds);
}

async function run() {
  await request({ name: "health.live.preflight", path: "/health/live" });
  const preflight = metrics.at(-1);
  if (!preflight?.ok) {
    throw new Error(`Backend is not reachable at ${BASE_URL}. Start the API before running the load test.`);
  }

  const users = await createLoadUsers();
  const sessions = await loginUsers(users);
  const executionProblemId = await findExecutionProblem(sessions[0]?.token);
  const endAt = Date.now() + DURATION_SEC * 1000;

  await Promise.all([
    ...sessions.map((session) => runUserLoop(session, endAt, executionProblemId)),
    runSocketPhase(sessions, endAt),
  ]);

  summarize();
}

run()
  .catch((error) => {
    console.error("\nLoad test failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup().catch((error) => {
      console.error("Load test cleanup failed:", error.message);
      process.exitCode = 1;
    });
    await submissionQueue.close().catch(() => {});
    await redisConnection.quit().catch(() => {});
    await db.gracefulShutdown();
  });
