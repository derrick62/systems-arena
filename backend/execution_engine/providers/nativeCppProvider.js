const config = require("../../config/env");
const cppRunner = require("../cppRunner");

const PROVIDER = "nativeCppProvider";
const ENGINE = "native_cpp";

const disabledResult = () => ({
  status: "SYSTEM_ERROR",
  code: "NATIVE_CPP_DISABLED",
  message: "Native C++ execution is disabled in this environment.",
  error: "Execution engine is temporarily unavailable. Please try again shortly.",
  results: [],
  testsPassed: 0,
  testsTotal: 0,
  secretTestsPassed: 0,
  secretTestsTotal: 0,
  totalTime: 0,
  engine: ENGINE,
  provider: PROVIDER,
});

const isAllowed = () => {
  if (!config.execution.allowNativeCppRunner) return false;
  if (config.isProduction && !config.execution.allowNativeCppRunnerInProduction) return false;
  return true;
};

const run = async ({ code, problemId, language, userId, options }) => {
  if (language !== "cpp") {
    return {
      status: "UNSUPPORTED_LANGUAGE",
      code: "UNSUPPORTED_LANGUAGE",
      message: "Native C++ runner only supports cpp.",
      engine: ENGINE,
      provider: PROVIDER,
    };
  }

  if (!isAllowed()) {
    return disabledResult();
  }

  const result = await cppRunner.run(code, problemId, userId, options);

  return {
    ...result,
    engine: ENGINE,
    provider: PROVIDER,
    timings: {
      ...(result.timings || {}),
      engine: ENGINE,
      provider: PROVIDER,
    },
  };
};

module.exports = {
  engine: ENGINE,
  provider: PROVIDER,
  run,
};
