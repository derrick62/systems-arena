const pistonService = require("../pistonService");

const PROVIDER = "pistonProvider";
const ENGINE = "piston";

const isTimeout = (error) => ["ETIMEDOUT", "ECONNABORTED"].includes(error?.code);
const isUnavailable = (error) => ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ECONNRESET"].includes(error?.code);

const normalizeInfrastructureResult = (result) => {
  if (result.status !== "SYSTEM_ERROR") return result;
  if (result.code) return result;

  const message = result.error || result.message || "";
  const lowerMessage = message.toLowerCase();

  if (lowerMessage.includes("timed out") || lowerMessage.includes("timeout")) {
    return { ...result, code: "PISTON_TIMEOUT" };
  }

  if (
    lowerMessage.includes("not available") ||
    lowerMessage.includes("econnrefused") ||
    lowerMessage.includes("connection refused") ||
    lowerMessage.includes("unreachable")
  ) {
    return { ...result, code: "PISTON_UNAVAILABLE" };
  }

  return result;
};

const run = async ({ code, problemId, language, options }) => {
  try {
    const result = await pistonService.run(code, problemId, language, options);
    const normalized = normalizeInfrastructureResult(result);

    return {
      ...normalized,
      engine: ENGINE,
      provider: PROVIDER,
      timings: {
        ...(normalized.timings || {}),
        engine: ENGINE,
        provider: PROVIDER,
      },
    };
  } catch (error) {
    const code = isTimeout(error)
      ? "PISTON_TIMEOUT"
      : isUnavailable(error)
        ? "PISTON_UNAVAILABLE"
        : "PISTON_UNAVAILABLE";

    return {
      status: "SYSTEM_ERROR",
      code,
      message: "Execution engine is temporarily unavailable. Please try again shortly.",
      error: "Execution engine is temporarily unavailable. Please try again shortly.",
      results: [],
      testsPassed: 0,
      testsTotal: 0,
      secretTestsPassed: 0,
      secretTestsTotal: 0,
      totalTime: 0,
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
