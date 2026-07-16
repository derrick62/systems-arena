/**
 * executionEngineService.js
 * -------------------------
 * Provider-based execution router. The platform is C++-first in v5 and uses
 * isolated execution providers by default, with native C++ retained as an
 * explicit development-only fallback.
 */

const config = require("../config/env");
const logger = require("../config/logger");
const pistonProvider = require("../execution_engine/providers/pistonProvider");
const isolatedCppProvider = require("../execution_engine/providers/isolatedCppProvider");
const nativeCppProvider = require("../execution_engine/providers/nativeCppProvider");
const {
  isAvailabilityErrorCode,
  noProviderResult,
} = require("../execution_engine/providers/providerErrors");

const providers = {
  piston: pistonProvider,
  isolated_cpp: isolatedCppProvider,
  native_cpp: nativeCppProvider,
};

const normalizeLanguage = (language) => {
  const lang = (language || "cpp").toLowerCase();
  return lang === "c++" ? "cpp" : lang;
};

const normalizeEngine = (engine) => {
  const normalized = (engine || "piston").toLowerCase();
  return normalized === "local_cpp" ? "native_cpp" : normalized;
};

const isLanguageSupported = (language) => {
  const lang = normalizeLanguage(language);
  return config.execution.supportedLanguages.includes(lang);
};

const unsupportedLanguageResult = (language) => ({
  status: "UNSUPPORTED_LANGUAGE",
  code: "UNSUPPORTED_LANGUAGE",
  message: `Language "${language || "unknown"}" is not supported in production v1. Supported languages: ${config.execution.supportedLanguages.join(", ")}`,
});

const invalidEngineResult = (engine) => ({
  status: "SYSTEM_ERROR",
  code: "INVALID_EXECUTION_ENGINE",
  message: `Invalid execution engine "${engine}".`,
  error: "Execution engine is temporarily unavailable. Please try again shortly.",
});

const getProviderSequence = () => {
  const engine = normalizeEngine(config.execution.engine);

  if (engine === "auto") {
    return config.execution.providerOrder
      .map(normalizeEngine)
      .filter((providerName) => providers[providerName]);
  }

  if (!providers[engine]) return [];
  return [engine];
};

const shouldTryNextProvider = (result) => {
  return result?.status === "SYSTEM_ERROR" && isAvailabilityErrorCode(result.code);
};

const run = async (code, problemId, language = "cpp", userId = null, options = {}) => {
  const lang = normalizeLanguage(language);

  if (!isLanguageSupported(lang)) {
    return unsupportedLanguageResult(lang);
  }

  const providerSequence = getProviderSequence();

  if (providerSequence.length === 0) {
    return invalidEngineResult(config.execution.engine);
  }

  const attempts = [];

  for (const providerName of providerSequence) {
    const provider = providers[providerName];
    const result = await provider.run({
      code,
      problemId,
      language: lang,
      userId,
      options,
    });

    attempts.push({
      engine: providerName,
      provider: result.provider || provider.provider,
      status: result.status,
      code: result.code || null,
    });

    if (!shouldTryNextProvider(result)) {
      return {
        ...result,
        timings: {
          ...(result.timings || {}),
          attempts,
        },
      };
    }

    logger.warn(
      {
        problemId,
        language: lang,
        provider: result.provider || provider.provider,
        engine: providerName,
        code: result.code,
        correlationId: result.correlationId || null,
      },
      "Execution provider unavailable; trying next configured provider",
    );
  }

  logger.error(
    {
      problemId,
      language: lang,
      attempts,
    },
    "No configured execution provider is available",
  );

  return noProviderResult({ attempts });
};

module.exports = {
  normalizeLanguage,
  normalizeEngine,
  isLanguageSupported,
  getProviderSequence,
  run,
  unsupportedLanguageResult,
  invalidEngineResult,
};
