const { AppError } = require("../middleware/errorHandler");

const {
  parseJson,
  normalizeExpectedOutput,
} = require("../shared/execution/normalize.js");

const parseFunctionSignature = (signature) => {
  if (!signature || typeof signature !== "string") return [];
  const match = signature.match(/\(([^)]*)\)/);
  if (!match || !match[1]) return [];

  return match[1]
    .split(",")
    .map((param) => param.trim())
    .filter(Boolean)
    .map((param) => {
      const parts = param.split(/\s+/).filter(Boolean);
      if (parts.length === 0) return null;
      const name = parts.pop();
      const type = parts.length > 0 ? parts.join(" ") : null;
      return { name, type };
    })
    .filter(Boolean);
};

const validateFunctionInputData = (inputData, functionSignature) => {
  const params = parseFunctionSignature(functionSignature);
  if (!params.length) return;

  if (Array.isArray(inputData)) {
    if (inputData.length !== params.length) {
      throw new AppError(
        `C++ input_data must match ${params.length} function parameter(s)`,
        400,
        "VALIDATION_ERROR",
      );
    }
    return;
  }

  if (inputData !== null && typeof inputData === "object") {
    const missingParams = params
      .filter((p) => !(p.name in inputData))
      .map((p) => p.name);

    if (missingParams.length > 0) {
      throw new AppError(
        `C++ input_data is missing parameter(s): ${missingParams.join(", ")}`,
        400,
        "VALIDATION_ERROR",
      );
    }

    return;
  }

  if (params.length !== 1) {
    throw new AppError(
      `C++ input_data must be a JSON array/object or a single value for exactly one function parameter`,
      400,
      "VALIDATION_ERROR",
    );
  }
};

const normalizeInputData = (inputData, problemFormat = "function", functionSignature) => {
  if (problemFormat === "script") {
    return typeof inputData === "string" ? inputData : String(inputData);
  }

  if (inputData !== null && typeof inputData === "object") {
    validateFunctionInputData(inputData, functionSignature);
    return JSON.stringify(inputData);
  }

  if (typeof inputData !== "string") {
    throw new AppError(
      "input_data must be a JSON value for function problems",
      400,
      "VALIDATION_ERROR",
    );
  }

  const trimmed = inputData.trim();
  if (trimmed === "") {
    throw new AppError(
      "input_data cannot be empty for function problems",
      400,
      "VALIDATION_ERROR",
    );
  }

  const parsed = parseJson(trimmed);
  if (parsed === undefined) {
    throw new AppError(
      "input_data must be valid JSON for function problems",
      400,
      "VALIDATION_ERROR",
    );
  }

  validateFunctionInputData(parsed, functionSignature);
  return JSON.stringify(parsed);
};

module.exports = {
  parseFunctionSignature,
  normalizeInputData,
  normalizeExpectedOutput,
};
