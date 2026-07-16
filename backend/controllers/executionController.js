/**
 * executionController.js
 * ----------------------
 * Non-mutating code execution preview used by arena Run buttons.
 */

const executionEngine = require("../services/executionEngineService");
const problemExecutionCache = require("../services/problemExecutionCache");
const roundModel = require("../models/roundModel");
const sessionModel = require("../models/sessionModel");
const { AppError } = require("../middleware/errorHandler");

const VALID_CONTEXTS = new Set(["competitive", "practice"]);

const runPreview = async (req, res, next) => {
  const requestStartedAt = Date.now();
  try {
    const userId = req.user?.userId;
    const { problemId, roundId, code, language, context = "practice" } = req.body;

    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    if (!problemId || !code) {
      throw new AppError(
        "Problem ID and code are required.",
        400,
        "MISSING_FIELDS",
      );
    }

    if (!VALID_CONTEXTS.has(context)) {
      throw new AppError("Invalid execution context.", 400, "INVALID_CONTEXT");
    }

    const lang = executionEngine.normalizeLanguage(language || "cpp");
    if (!executionEngine.isLanguageSupported(lang)) {
      return res.status(400).json({
        success: false,
        code: "unsupported_language",
        message: executionEngine.unsupportedLanguageResult(lang).message,
      });
    }

    const problem = await problemExecutionCache.getProblem(problemId);
    if (!problem) {
      throw new AppError("Problem not found.", 404, "PROBLEM_NOT_FOUND");
    }

    if (context === "competitive") {
      await assertCompetitiveAccess({ userId, roundId, problemId });
    } else {
      await assertPracticeAccess({ problem });
    }

    const executionResult = await executionEngine.run(
      code,
      problemId,
      lang,
      userId,
      {
        includeSecret: false,
        visibleLimit: 3,
        mode: "preview",
      },
    );

    return res.json({
      success: true,
      data: buildPreviewResponse(executionResult, requestStartedAt),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    console.error("Preview run error:", error);
    return next(new AppError("Failed to run code.", 500, "RUN_FAILED"));
  }
};

async function assertCompetitiveAccess({ userId, roundId, problemId }) {
  if (!roundId) {
    throw new AppError("Round ID is required for competitive runs.", 400, "ROUND_REQUIRED");
  }

  const round = await roundModel.getById(roundId);
  if (!round) {
    throw new AppError("Round not found.", 404, "ROUND_NOT_FOUND");
  }

  if (Number(round.problem_id) !== Number(problemId)) {
    throw new AppError(
      "This problem does not belong to the current round.",
      403,
      "ROUND_PROBLEM_MISMATCH",
    );
  }

  const session = await sessionModel.getById(round.session_id);
  if (!session || session.status !== "active") {
    throw new AppError("This match is no longer active.", 409, "SESSION_INACTIVE");
  }

  const isPlayer =
    Number(session.player1_id) === Number(userId) ||
    Number(session.player2_id) === Number(userId);

  if (!isPlayer) {
    throw new AppError("You do not have access to this round.", 403, "ROUND_FORBIDDEN");
  }

  if (round.status === "reading") {
    throw new AppError("Run is available once coding starts.", 409, "READING_PHASE");
  }

  if (round.status === "ended" || round.winner_id) {
    throw new AppError("This round has already ended.", 409, "ROUND_ENDED");
  }
}

async function assertPracticeAccess({ problem }) {
  if (problem.problem_type !== "practice") {
    throw new AppError("Preview runs in practice require a practice problem.", 403, "PRACTICE_FORBIDDEN");
  }
}

function buildPreviewResponse(executionResult, requestStartedAt = Date.now()) {
  const visibleResults = (executionResult.results || []).filter((result) => !result.isSecret);

  return {
    status: executionResult.status,
    runId: executionResult.correlationId,
    testsPassed: visibleResults.filter((result) => result.passed).length,
    testsTotal: visibleResults.length,
    totalTime: executionResult.totalTime || 0,
    timings: {
      ...(executionResult.timings || {}),
      apiMs: Date.now() - requestStartedAt,
      mode: "preview",
    },
    error: executionResult.error || null,
    results: visibleResults.map((result) => ({
      passed: Boolean(result.passed),
      input: result.input || "",
      expectedOutput: result.expectedOutput || "",
      output: result.output || "",
      error: result.error || "",
      statusId: result.statusId || executionResult.status,
      time: result.time || 0,
    })),
  };
}

module.exports = {
  runPreview,
};
