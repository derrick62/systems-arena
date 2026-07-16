const axios = require("axios");
const crypto = require("crypto");
const config = require("../../config/env");
const problemExecutionCache = require("../../services/problemExecutionCache");

const PROVIDER = "isolatedCppProvider";
const ENGINE = "isolated_cpp";

const isTimeout = (error) => ["ETIMEDOUT", "ECONNABORTED"].includes(error?.code);

const classifyError = (error) => {
  if (isTimeout(error)) return "ISOLATED_CPP_TIMEOUT";

  if (error?.response?.status === 400) return "ISOLATED_CPP_INVALID_REQUEST";
  if (error?.response?.status === 401 || error?.response?.status === 403) {
    return "ISOLATED_CPP_UNAUTHORIZED";
  }
  if (error?.response?.status === 413) return "ISOLATED_CPP_REQUEST_TOO_LARGE";
  if (error?.response?.status === 429) return "ISOLATED_CPP_RATE_LIMITED";

  return "ISOLATED_CPP_UNAVAILABLE";
};

const getProblemFormat = (problem) => {
  if (problem.problem_format) return problem.problem_format;
  return problem.function_signature ? "function" : "script";
};

const buildRunnerUrl = () => {
  const baseUrl = String(config.isolatedCppRunner.url || "").replace(/\/+$/, "");
  return `${baseUrl}/execute`;
};

const buildHeaders = () => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (config.runner?.apiKey) {
    headers["x-runner-api-key"] = config.runner.apiKey;
  }

  return headers;
};

const run = async ({ code, problemId, language, options = {} }) => {
  const correlationId = crypto.randomUUID();

  if (language !== "cpp") {
    return {
      status: "UNSUPPORTED_LANGUAGE",
      code: "UNSUPPORTED_LANGUAGE",
      message: "Isolated C++ runner only supports cpp.",
      correlationId,
      engine: ENGINE,
      provider: PROVIDER,
    };
  }

  let problem;
  let testCases;

  try {
    ({ problem, testCases } =
      await problemExecutionCache.getProblemWithTestCases(problemId));
  } catch (error) {
    return {
      status: "SYSTEM_ERROR",
      code: "PROBLEM_LOAD_FAILED",
      error: "Failed to load problem test data.",
      correlationId,
      engine: ENGINE,
      provider: PROVIDER,
    };
  }

  if (!problem) {
    return {
      status: "SYSTEM_ERROR",
      code: "PROBLEM_NOT_FOUND",
      error: "Problem not found.",
      correlationId,
      engine: ENGINE,
      provider: PROVIDER,
    };
  }

  if (!testCases || testCases.length === 0) {
    return {
      status: "SYSTEM_ERROR",
      code: "NO_TEST_CASES",
      error: "No test cases found for this problem.",
      correlationId,
      engine: ENGINE,
      provider: PROVIDER,
    };
  }

  const visibleLimit = Number.isInteger(options.visibleLimit)
    ? Math.max(options.visibleLimit, 1)
    : null;
  const includeSecret = options.includeSecret !== false;
  const visibleCases = testCases
    .filter((testCase) => !testCase.is_secret)
    .slice(0, visibleLimit || undefined);
  const secretCases = includeSecret
    ? testCases.filter((testCase) => testCase.is_secret)
    : [];

  if (visibleCases.length + secretCases.length === 0) {
    return {
      status: "SYSTEM_ERROR",
      code: "NO_VISIBLE_TEST_CASES",
      error: "No visible test cases found for preview run.",
      correlationId,
      engine: ENGINE,
      provider: PROVIDER,
    };
  }

  try {
    const runnerStartedAt = Date.now();
    const response = await axios.post(
      buildRunnerUrl(),
      {
        code,
        language,
        problem: {
          problemId,
          problemFormat: getProblemFormat(problem),
          functionSignature: problem.function_signature || null,
        },
        testCases: [...visibleCases, ...secretCases],
        options,
        correlationId,
      },
      {
        timeout: config.isolatedCppRunner.timeoutMs,
        headers: buildHeaders(),
      },
    );

    const result = response.data || {};
    const runnerRoundTripMs = Date.now() - runnerStartedAt;

    return {
      ...result,
      correlationId: result.correlationId || correlationId,
      engine: ENGINE,
      provider: PROVIDER,
      timings: {
        ...(result.timings || {}),
        runnerRoundTripMs,
        engine: ENGINE,
        provider: PROVIDER,
      },
    };
  } catch (error) {
    const code = classifyError(error);
    const unavailableCodes = new Set([
      "ISOLATED_CPP_TIMEOUT",
      "ISOLATED_CPP_UNAVAILABLE",
    ]);
    const message = unavailableCodes.has(code)
      ? "Execution engine is temporarily unavailable. Please try again shortly."
      : "Execution engine rejected the request. Please check runner configuration.";

    return {
      status: "SYSTEM_ERROR",
      code,
      message,
      error: message,
      results: [],
      testsPassed: 0,
      testsTotal: 0,
      secretTestsPassed: 0,
      secretTestsTotal: 0,
      totalTime: 0,
      correlationId,
      engine: ENGINE,
      provider: PROVIDER,
    };
  }
};

module.exports = {
  engine: ENGINE,
  provider: PROVIDER,
  run,
};
