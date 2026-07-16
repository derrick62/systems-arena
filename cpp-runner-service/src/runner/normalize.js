const {
  normalizeExpectedOutput,
  normalizeOutput,
  formatStdin,
  sanitizeExecutionError,
} = require("../../../shared/execution/normalize");

const sanitizeError = (error, runDir = "") => sanitizeExecutionError(error, { runDir });

module.exports = {
  normalizeExpectedOutput,
  normalizeOutput,
  formatStdin,
  sanitizeError,
};
