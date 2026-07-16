const AVAILABILITY_ERROR_CODES = new Set([
  "PISTON_UNAVAILABLE",
  "PISTON_TIMEOUT",
  "ISOLATED_CPP_UNAVAILABLE",
  "ISOLATED_CPP_TIMEOUT",
  "NATIVE_CPP_DISABLED",
]);

const isAvailabilityErrorCode = (code) => AVAILABILITY_ERROR_CODES.has(code);

const noProviderResult = ({ correlationId, attempts = [] } = {}) => ({
  status: "SYSTEM_ERROR",
  code: "NO_EXECUTION_PROVIDER_AVAILABLE",
  message: "Execution engine is temporarily unavailable. Please try again shortly.",
  error: "Execution engine is temporarily unavailable. Please try again shortly.",
  results: [],
  testsPassed: 0,
  testsTotal: 0,
  secretTestsPassed: 0,
  secretTestsTotal: 0,
  totalTime: 0,
  timings: {
    attempts,
  },
  correlationId,
});

module.exports = {
  AVAILABILITY_ERROR_CODES,
  isAvailabilityErrorCode,
  noProviderResult,
};
