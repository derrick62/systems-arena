const http = require("http");
const crypto = require("crypto");
const { runCppSubmission } = require("./runner/execute");

const PORT = Number(process.env.PORT || 4010);
const NODE_ENV = process.env.NODE_ENV || "development";

const RUNNER_API_KEY = process.env.RUNNER_API_KEY || "";
const REQUIRE_RUNNER_API_KEY =
  NODE_ENV === "production" ||
  ["1", "true", "yes", "on"].includes(
    String(process.env.REQUIRE_RUNNER_API_KEY || "").toLowerCase(),
  );

const MAX_BODY_BYTES = Number(process.env.MAX_REQUEST_BYTES || 1024 * 1024);
const MAX_CODE_BYTES = Number(process.env.MAX_CODE_BYTES || 256 * 1024);
const MAX_TEST_CASES = Number(process.env.MAX_TEST_CASES || 50);
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000);
const RATE_LIMIT_MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX_REQUESTS || 120);

const requestBuckets = new Map();

const sendJson = (res, statusCode, payload) => {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  res.end(body);
};

const getPathname = (req) => {
  try {
    return new URL(req.url, "http://localhost").pathname;
  } catch {
    return req.url;
  }
};

const getHeaderValue = (req, name) => {
  const value = req.headers[String(name).toLowerCase()];
  if (Array.isArray(value)) return value[0] || "";
  return value || "";
};

const timingSafeStringEqual = (left, right) => {
  const leftHash = crypto.createHash("sha256").update(String(left || "")).digest();
  const rightHash = crypto.createHash("sha256").update(String(right || "")).digest();
  return crypto.timingSafeEqual(leftHash, rightHash);
};

const requireRunnerAuth = (req, res) => {
  if (!REQUIRE_RUNNER_API_KEY) {
    return true;
  }

  if (!RUNNER_API_KEY) {
    sendJson(res, 500, {
      status: "SYSTEM_ERROR",
      code: "RUNNER_AUTH_NOT_CONFIGURED",
      error: "Runner authentication is not configured.",
    });
    return false;
  }

  const providedKey = getHeaderValue(req, "x-runner-api-key");

  if (!providedKey || !timingSafeStringEqual(providedKey, RUNNER_API_KEY)) {
    sendJson(res, 401, {
      status: "SYSTEM_ERROR",
      code: "RUNNER_UNAUTHORIZED",
      error: "Unauthorized runner request.",
    });
    return false;
  }

  return true;
};

const getClientKey = (req) => {
  const forwardedFor = getHeaderValue(req, "x-forwarded-for");
  return forwardedFor.split(",")[0]?.trim() || req.socket.remoteAddress || "unknown";
};

const checkRateLimit = (req, res) => {
  const key = getClientKey(req);
  const now = Date.now();
  const bucket = requestBuckets.get(key) || {
    count: 0,
    resetAt: now + RATE_LIMIT_WINDOW_MS,
  };

  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }

  bucket.count += 1;
  requestBuckets.set(key, bucket);

  if (bucket.count > RATE_LIMIT_MAX_REQUESTS) {
    sendJson(res, 429, {
      status: "SYSTEM_ERROR",
      code: "RUNNER_RATE_LIMITED",
      error: "Too many runner requests. Please try again shortly.",
    });
    return false;
  }

  return true;
};

const readJsonBody = (req) =>
  new Promise((resolve, reject) => {
    let body = "";
    let settled = false;

    const fail = (error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    req.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        fail(Object.assign(new Error("Request body too large."), { statusCode: 413 }));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;

      if (!body) return resolve({});

      try {
        resolve(JSON.parse(body));
      } catch {
        reject(Object.assign(new Error("Request body must be valid JSON."), { statusCode: 400 }));
      }
    });

    req.on("error", fail);
  });

const validateExecuteRequest = (payload) => {
  if (!payload || typeof payload !== "object") {
    return "Request body is required.";
  }

  if (typeof payload.code !== "string" || payload.code.trim() === "") {
    return "code is required.";
  }

  if (Buffer.byteLength(payload.code, "utf8") > MAX_CODE_BYTES) {
    return `code exceeds maximum size of ${MAX_CODE_BYTES} bytes.`;
  }

  if ((payload.language || "cpp") !== "cpp") {
    return "Only cpp is supported.";
  }

  if (!payload.problem || typeof payload.problem !== "object") {
    return "problem is required.";
  }

  if (!Array.isArray(payload.testCases) || payload.testCases.length === 0) {
    return "testCases must contain at least one test case.";
  }

  if (payload.testCases.length > MAX_TEST_CASES) {
    return `testCases exceeds maximum count of ${MAX_TEST_CASES}.`;
  }

  return null;
};

const handleExecute = async (req, res) => {
  const payload = await readJsonBody(req);
  const validationError = validateExecuteRequest(payload);
  const correlationId = payload.correlationId || crypto.randomUUID();

  if (validationError) {
    return sendJson(res, 400, {
      status: "SYSTEM_ERROR",
      code: "INVALID_RUNNER_REQUEST",
      error: validationError,
      correlationId,
    });
  }

  const result = await runCppSubmission({
    code: payload.code,
    problem: payload.problem,
    testCases: payload.testCases,
    options: payload.options || {},
    correlationId,
  });

  return sendJson(res, 200, result);
};

const server = http.createServer(async (req, res) => {
  const pathname = getPathname(req);

  try {
    if (req.method === "GET" && pathname === "/health/live") {
      return sendJson(res, 200, {
        status: "alive",
        service: "livecode-cpp-runner",
        timestamp: new Date().toISOString(),
      });
    }

    if (req.method === "GET" && pathname === "/health/ready") {
      return sendJson(res, 200, {
        status: "ready",
        service: "livecode-cpp-runner",
        authRequired: REQUIRE_RUNNER_API_KEY,
        timestamp: new Date().toISOString(),
      });
    }

    if (req.method === "POST" && pathname === "/execute") {
      if (!requireRunnerAuth(req, res)) return;
      if (!checkRateLimit(req, res)) return;
      return handleExecute(req, res);
    }

    return sendJson(res, 404, {
      status: "not_found",
      message: `Route not found: ${req.method} ${pathname}`,
    });
  } catch (error) {
    return sendJson(res, error.statusCode || 500, {
      status: "SYSTEM_ERROR",
      code: error.statusCode === 413 ? "REQUEST_TOO_LARGE" : "RUNNER_SYSTEM_ERROR",
      error: error.message || "Runner failed.",
    });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`livecode-cpp-runner listening on 0.0.0.0:${PORT}`);
});

process.on("SIGTERM", () => server.close(() => process.exit(0)));
process.on("SIGINT", () => server.close(() => process.exit(0)));
