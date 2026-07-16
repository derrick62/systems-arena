/**
 * submissionService.js
 * --------------------
 * Competitive submission validation, queueing, recovery, and result processing.
 *
 * Core game rule:
 * - Run console can execute many times.
 * - Submit is official.
 * - Each user gets exactly one official submission attempt per round.
 *
 * Idempotency rule:
 * - Same idempotency key means "recover my already-created official attempt".
 * - It must never create a second official submission.
 */

const submissionModel = require("../models/submissionModel");
const roundModel = require("../models/roundModel");
const roundService = require("./roundService");
const sessionService = require("./sessionService");
const problemModel = require("../models/problemModel");
const executionEngine = require("./executionEngineService");
const { addSubmissionJob } = require("../queues/submissionQueue");
const submissionProgressService = require("./submissionProgressService");
const logger = require("../config/logger");
const crypto = require("crypto");

/**
 * Lightweight in-memory lock.
 *
 * This reduces same-user/same-round race conditions without requiring database
 * schema changes. It is enough for a single backend instance.
 *
 * For multiple backend instances, a database unique key or Redis lock would be
 * the stronger production solution, but this respects your request to avoid DB
 * changes.
 */
const activeSubmissionLocks = new Set();

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const acquireSubmissionLock = async (lockKey) => {
  let waitedMs = 0;

  while (activeSubmissionLocks.has(lockKey) && waitedMs < 3000) {
    await wait(25);
    waitedMs += 25;
  }

  if (activeSubmissionLocks.has(lockKey)) return false;

  activeSubmissionLocks.add(lockKey);
  return true;
};

const releaseSubmissionLock = (lockKey) => {
  activeSubmissionLocks.delete(lockKey);
};

const parseResultData = (value) => {
  if (!value) return null;

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch (error) {
      return null;
    }
  }

  return value;
};

const normalizeIdempotencyKey = (key) => {
  if (!key) return null;

  const value = String(key).trim();
  if (!value) return null;

  if (value.length <= 36) return value;

  return `h_${crypto.createHash("sha256").update(value).digest("hex").slice(0, 34)}`;
};

const mapDbResultToResponseStatus = (result) => {
  if (result === "correct") return "correct";
  if (result === "wrong") return "wrong";
  if (result === "runtime_error") return "error";
  return result || "queued";
};

/**
 * Requeue an existing official submission if necessary.
 *
 * This is important for recovery after a queue failure:
 * - the submission row may already exist
 * - result_data may still be null
 * - retrying should not create a second submission row
 * - retrying should ensure the same official submission can still be processed
 */
const requeueExistingSubmission = async ({
  existingSubmission,
  language = "cpp",
  queuedAt = Date.now(),
}) => {
  let problemId = existingSubmission.problem_id;

  if (!problemId) {
    const round = await roundModel.getById(existingSubmission.round_id);
    problemId = round?.problem_id || null;
  }

  if (!problemId) {
    return {
      status: "error",
      submissionId: existingSubmission.submission_id,
      roundId: existingSubmission.round_id,
      recovered: true,
      message:
        "Submission was accepted, but the original problem could not be found.",
    };
  }

  const lang = executionEngine.normalizeLanguage(language);

  if (!executionEngine.isLanguageSupported(lang)) {
    return {
      status: "unsupported_language",
      submissionId: existingSubmission.submission_id,
      roundId: existingSubmission.round_id,
      recovered: true,
      message: executionEngine.unsupportedLanguageResult(lang).message,
    };
  }

  const job = await addSubmissionJob({
    submissionId: existingSubmission.submission_id,
    userId: existingSubmission.user_id,
    roundId: existingSubmission.round_id,
    problemId,
    code: existingSubmission.code || "",
    language: lang,
    idempotencyKey: existingSubmission.idempotency_key || null,
    queuedAt,
  });

  return {
    status: "queued",
    submissionId: existingSubmission.submission_id,
    roundId: existingSubmission.round_id,
    jobId: job.id,
    recovered: true,
    message: "Submission is already queued or processing.",
  };
};

/**
 * Recover an existing official attempt by idempotency key.
 *
 * This must run BEFORE hasUserSubmittedThisRound().
 * Otherwise, a legitimate retry of the same original attempt would be blocked.
 */
const recoverByIdempotencyKey = async ({
  userId,
  roundId,
  language,
  idempotencyKey,
}) => {
  if (!idempotencyKey) return null;

  const existingSubmission =
    await submissionModel.getSubmissionByIdempotencyKey(idempotencyKey);

  if (!existingSubmission) return null;

  const sameUser = Number(existingSubmission.user_id) === Number(userId);
  const sameRound = Number(existingSubmission.round_id) === Number(roundId);

  if (!sameUser || !sameRound) {
    return {
      status: "blocked",
      code: "IDEMPOTENCY_MISMATCH",
      recovered: true,
      message:
        "This submit attempt belongs to a different user or round. Please reload the arena.",
    };
  }

  const cachedResult = parseResultData(existingSubmission.result_data);

  if (cachedResult) {
    return {
      ...cachedResult,
      submissionId: existingSubmission.submission_id,
      roundId: existingSubmission.round_id,
      recovered: true,
    };
  }

  /**
   * If result exists but result_data is missing, still recover cleanly.
   * This avoids crashing the request and respects the one-submit rule.
   */
  if (existingSubmission.result) {
    return {
      status: mapDbResultToResponseStatus(existingSubmission.result),
      submissionId: existingSubmission.submission_id,
      roundId: existingSubmission.round_id,
      recovered: true,
      message: "Recovered previous submission result.",
    };
  }

  /**
   * Existing row with no result yet:
   * recover/requeue the SAME official submission.
   */
  return requeueExistingSubmission({
    existingSubmission,
    language,
  });
};

const validateSubmission = async ({
  userId,
  roundId,
  code,
  language = "cpp",
}) => {
  const lang = executionEngine.normalizeLanguage(language);

  if (!executionEngine.isLanguageSupported(lang)) {
    return {
      response: {
        status: "unsupported_language",
        code: "unsupported_language",
        message: executionEngine.unsupportedLanguageResult(lang).message,
      },
    };
  }

  const round = await roundModel.getById(roundId);
  if (!round) {
    return {
      response: {
        status: "error",
        message: "Round not found",
      },
    };
  }

  if (!round.problem_id) {
    return {
      response: {
        status: "error",
        message: "Round has no problem assigned. Please contact support.",
      },
    };
  }

  const problem = await problemModel.getById(round.problem_id);
  if (!problem) {
    return {
      response: {
        status: "error",
        message: "Problem not found for this round",
      },
    };
  }

  const currentState = roundService.getRoundState(round);

  if (currentState === "reading") {
    return {
      response: {
        status: "blocked",
        message: "Reading phase active. Please wait.",
      },
    };
  }

  if (currentState === "ended" || round.status === "ended") {
    return {
      response: {
        status: "blocked",
        message: "Round already ended",
      },
    };
  }

  if (round.winner_id) {
    return {
      response: {
        status: "blocked",
        message: "Winner already decided",
      },
    };
  }

  /**
   * This is the original one-submit rule.
   *
   * It intentionally runs AFTER idempotency recovery in queueSubmission().
   * That allows same-request recovery but blocks any different second submit.
   */
  const alreadySubmitted = await submissionModel.hasUserSubmittedThisRound(
    userId,
    roundId,
  );

  if (alreadySubmitted) {
    return {
      response: {
        status: "blocked",
        message:
          "You have already submitted this round. Waiting for opponent...",
      },
    };
  }

  return {
    round,
    problem,
    language: lang,
  };
};

const queueSubmission = async (params) => {
  const normalizedParams = {
    ...params,
    idempotencyKey: normalizeIdempotencyKey(params.idempotencyKey),
  };
  const lockKey = `${normalizedParams.userId}:${normalizedParams.roundId}`;
  const lockAcquired = await acquireSubmissionLock(lockKey);

  if (!lockAcquired) {
    return {
      status: "queued",
      message: "Submission is already being accepted. Please wait.",
    };
  }

  try {
    /**
     * Recovery comes first.
     *
     * Same idempotency key = same official attempt.
     * We recover it instead of treating it as a second submission.
     */
    const recovered = await recoverByIdempotencyKey(normalizedParams);
    if (recovered) return recovered;

    /**
     * Normal first-time submit path.
     */
    const validation = await validateSubmission(normalizedParams);
    if (validation.response) return validation.response;

    let submissionId;
    try {
      submissionId = await submissionModel.create({
        user_id: normalizedParams.userId,
        round_id: normalizedParams.roundId,
        problem_id: validation.round.problem_id,
        code: normalizedParams.code,
        result: null,
        idempotency_key: normalizedParams.idempotencyKey || null,
      });
    } catch (error) {
      if (error.code !== "ER_DUP_ENTRY") throw error;

      // Another API instance won the race after our validation read. The
      // database unique key is the cross-instance authority.
      const existingRows = await submissionModel.getByRoundAndUser(
        normalizedParams.roundId,
        normalizedParams.userId,
      );
      const existingSubmission = existingRows[0];
      if (
        existingSubmission &&
        normalizedParams.idempotencyKey &&
        existingSubmission.idempotency_key === normalizedParams.idempotencyKey
      ) {
        return requeueExistingSubmission({
          existingSubmission,
          language: normalizedParams.language,
        });
      }
      return {
        status: "blocked",
        submissionId: existingSubmission?.submission_id || null,
        roundId: normalizedParams.roundId,
        message: "You already used your official submission attempt for this round.",
      };
    }

    const queuedAt = Date.now();

    const job = await addSubmissionJob({
      submissionId,
      userId: normalizedParams.userId,
      roundId: normalizedParams.roundId,
      problemId: validation.round.problem_id,
      code: normalizedParams.code,
      language: validation.language,
      idempotencyKey: normalizedParams.idempotencyKey || null,
      queuedAt,
    });

    submissionProgressService.emitProgress({
      userId: normalizedParams.userId,
      roundId: normalizedParams.roundId,
      submissionId,
      stage: submissionProgressService.STAGES.QUEUED,
    });

    return {
      status: "queued",
      submissionId,
      jobId: job.id,
      roundId: normalizedParams.roundId,
      message: "Submission queued for execution.",
    };
  } finally {
    releaseSubmissionLock(lockKey);
  }
};

const getSubmissionStatus = async ({ userId, submissionId }) => {
  const submission = await submissionModel.getById(submissionId);

  if (!submission) {
    return null;
  }

  if (Number(submission.user_id) !== Number(userId)) {
    return {
      forbidden: true,
    };
  }

  const cachedResult = parseResultData(submission.result_data);

  if (cachedResult) {
    return {
      status: "completed",
      submissionId: submission.submission_id,
      roundId: submission.round_id,
      response: {
        ...cachedResult,
        submissionId: submission.submission_id,
        roundId: submission.round_id,
      },
    };
  }

  if (submission.result) {
    return {
      status: "completed",
      submissionId: submission.submission_id,
      roundId: submission.round_id,
      response: {
        status: mapDbResultToResponseStatus(submission.result),
        submissionId: submission.submission_id,
        roundId: submission.round_id,
        message: "Recovered previous submission result.",
      },
    };
  }

  return {
    status: "queued",
    submissionId: submission.submission_id,
    roundId: submission.round_id,
    message: "Submission is still queued or processing.",
  };
};

const processSubmissionJob = async (payload) => {
  /**
   * Duplicate/recovered jobs should not rejudge completed submissions.
   */
  const existingSubmission = await submissionModel.getById(payload.submissionId);
  const existingResult = parseResultData(existingSubmission?.result_data);

  if (existingResult) {
    return {
      userId: payload.userId,
      roundId: payload.roundId,
      submissionId: payload.submissionId,
      response: {
        ...existingResult,
        submissionId: payload.submissionId,
        roundId: payload.roundId,
        recovered: true,
      },
    };
  }

  const executionStartedAt = Date.now();
  submissionProgressService.emitProgress({
    userId: payload.userId,
    roundId: payload.roundId,
    submissionId: payload.submissionId,
    stage: submissionProgressService.STAGES.COMPILING,
    meta: {
      queueMs: executionStartedAt - payload.queuedAt,
    },
  });

  const problem = await problemModel.getById(payload.problemId);
  const problemLoadedAt = Date.now();

  submissionProgressService.emitProgress({
    userId: payload.userId,
    roundId: payload.roundId,
    submissionId: payload.submissionId,
    stage: submissionProgressService.STAGES.RUNNING,
  });

  const engineStartedAt = Date.now();
  const executionResult = await executionEngine.run(
    payload.code,
    payload.problemId,
    payload.language,
    payload.userId,
  );
  const engineFinishedAt = Date.now();

  const resultStatus = mapExecutionToGameStatus(executionResult);
  const dbResult = mapGameStatusToDbResult(resultStatus);

  submissionProgressService.emitProgress({
    userId: payload.userId,
    roundId: payload.roundId,
    submissionId: payload.submissionId,
    stage: submissionProgressService.STAGES.JUDGING,
    meta: {
      testsPassed: executionResult.testsPassed,
      testsTotal: executionResult.testsTotal,
    },
  });

  let response;

  if (resultStatus === "correct") {
    const scoringRound = await roundModel.getById(payload.roundId);
    const score = calculateRoundScore({
      problem,
      round: scoringRound,
      executionMs: Date.now() - executionStartedAt,
    });
    const roundResult = await roundService.endRound(
      payload.roundId,
      payload.userId,
      null,
      score,
    );

    response = roundResult
      ? {
          status: "correct",
          message: "You won the round!",
          won: true,
          score,
          player1Lives: roundResult.player1Lives,
          player2Lives: roundResult.player2Lives,
          roundResult,
        }
      : {
          status: "correct",
          message: "Correct, but too late - someone else already won",
          won: false,
        };
  } else {
    response = {
      status: resultStatus,
      message: buildFeedbackMessage(resultStatus, executionResult),
    };
  }

  response.judge = buildJudgeDetails(executionResult);
  response.submissionId = payload.submissionId;
  response.roundId = payload.roundId;
  response.queueMs = executionStartedAt - payload.queuedAt;
  response.executionMs = Date.now() - executionStartedAt;
  response.performance = {
    queueMs: response.queueMs,
    problemLoadMs: problemLoadedAt - executionStartedAt,
    compileAndRunMs: engineFinishedAt - engineStartedAt,
    adjudicationMs: Date.now() - engineFinishedAt,
  };

  if (response.roundResult?.scoreReward) {
    response.rewards = [
      ...(Array.isArray(response.roundResult.rewards) ? response.roundResult.rewards : []),
      response.roundResult.scoreReward,
    ];
  }

  const persistenceStartedAt = Date.now();
  await submissionModel.updateResult(payload.submissionId, {
    result: dbResult,
    result_data: response,
  });
  response.performance.persistenceMs = Date.now() - persistenceStartedAt;

  if (resultStatus !== "correct") {
    /**
     * In competitive rounds each player gets one attempt.
     * Once every active participant has failed, the round resolves immediately.
     */
    const failedRoundResult = await endRoundIfAllPlayersFailed(payload.roundId);

    if (failedRoundResult) {
      response.roundResult = failedRoundResult;

      if (failedRoundResult.outcome === "both_failed") {
        response.message = `${response.message} Both players failed, so the round ended.`;
      }
    }
  }

  logger.info(
    {
      submissionId: payload.submissionId,
      roundId: payload.roundId,
      userId: payload.userId,
      language: payload.language,
      status: response.status,
      queueMs: response.queueMs,
      executionMs: response.executionMs,
      performance: response.performance,
      testsPassed: executionResult.testsPassed,
      testsTotal: executionResult.testsTotal,
    },
    "Submission processed",
  );

  submissionProgressService.emitProgress({
    userId: payload.userId,
    roundId: payload.roundId,
    submissionId: payload.submissionId,
    stage: submissionProgressService.STAGES.COMPLETE,
    meta: {
      status: response.status,
      queueMs: response.queueMs,
      executionMs: response.executionMs,
    },
  });

  return {
    userId: payload.userId,
    roundId: payload.roundId,
    submissionId: payload.submissionId,
    response,
    completedAtEpochMs: Date.now(),
  };
};

function mapExecutionToGameStatus(execResult) {
  switch (execResult.status) {
    case "CORRECT":
      return "correct";
    case "WRONG_ANSWER":
      return "wrong";
    case "UNSUPPORTED_LANGUAGE":
      return "unsupported_language";
    case "SYNTAX_ERROR":
    case "RUNTIME_ERROR":
    case "TIME_LIMIT_EXCEEDED":
    case "OUTPUT_LIMIT_EXCEEDED":
      return "error";
    case "BLOCKED":
      return "blocked";
    default:
      return "error";
  }
}

async function endRoundIfAllPlayersFailed(roundId) {
  const round = await roundModel.getById(roundId);
  if (!round || round.status === "ended" || round.winner_id) return null;

  const session = await sessionService.getById(round.session_id);
  if (!session || session.status !== "active") return null;

  const participantIds = [session.player1_id];

  if (session.player2_id !== session.player1_id) {
    participantIds.push(session.player2_id);
  }

  const submissions = await submissionModel.getByRound(roundId);
  const latestByUser = new Map();

  for (const submission of submissions) {
    if (participantIds.includes(submission.user_id)) {
      latestByUser.set(submission.user_id, submission);
    }
  }

  if (latestByUser.size < participantIds.length) return null;

  const hasCorrect = Array.from(latestByUser.values()).some(
    (submission) => submission.result === "correct",
  );

  if (hasCorrect) return null;

  return roundService.endRound(
    roundId,
    null,
    participantIds.length === 1 ? "failed_solo" : "both_failed",
  );
}

function buildJudgeDetails(execResult) {
  const visibleResults = Array.isArray(execResult.results)
    ? execResult.results
    : [];

  const firstFailedVisible = visibleResults.find((result) => !result.passed);

  return {
    status: execResult.status,
    testsPassed: execResult.testsPassed || 0,
    testsTotal: execResult.testsTotal || 0,
    visibleTestsPassed: visibleResults.filter((result) => result.passed).length,
    visibleTestsTotal: visibleResults.length,
    secretTestsPassed: execResult.secretTestsPassed || 0,
    secretTestsTotal: execResult.secretTestsTotal || 0,
    totalTime: execResult.totalTime || 0,
    timings: execResult.timings || null,
    firstFailedVisible: firstFailedVisible
      ? {
          input: firstFailedVisible.input || "",
          expectedOutput: firstFailedVisible.expectedOutput || "",
          output: firstFailedVisible.output || "",
          error: firstFailedVisible.error || "",
          statusId: firstFailedVisible.statusId,
        }
      : null,
    visibleResults: visibleResults.slice(0, 3).map((result) => ({
      passed: result.passed,
      input: result.input || "",
      expectedOutput: result.expectedOutput || "",
      output: result.output || "",
      error: result.error || "",
      statusId: result.statusId,
      time: result.time || 0,
    })),
  };
}

function calculateRoundScore({ problem, round, executionMs }) {
  const basePoints = Number(problem?.points || 100);
  const now = Date.now();
  const endTime = round?.end_time ? new Date(round.end_time).getTime() : now;
  const startTime = round?.start_time
    ? new Date(round.start_time).getTime()
    : now;

  const totalMs = Math.max(endTime - startTime, 1);
  const remainingMs = Math.max(endTime - now, 0);
  const speedRatio = Math.min(remainingMs / totalMs, 1);
  const speedBonus = Math.round(basePoints * 0.2 * speedRatio);

  return {
    basePoints,
    speedBonus,
    totalPoints: basePoints + speedBonus,
    executionMs,
    remainingMs,
    formula: "base points + up to 20% speed bonus",
  };
}

function mapGameStatusToDbResult(status) {
  if (status === "correct") return "correct";
  if (status === "wrong") return "wrong";
  return "runtime_error";
}

function buildFeedbackMessage(status, execResult) {
  if (status === "unsupported_language") {
    return execResult.message || "This language is not supported.";
  }

  if (status === "wrong") {
    return "Incorrect answer. Waiting for opponent...";
  }

  if (status === "error") {
    if (execResult.status === "TIME_LIMIT_EXCEEDED") {
      return "Time limit exceeded. Waiting for opponent...";
    }

    if (execResult.status === "SYNTAX_ERROR") {
      return `Syntax error: ${
        execResult.error || "Check your code for typos."
      }. Waiting for opponent...`;
    }

    if (execResult.status === "OUTPUT_LIMIT_EXCEEDED") {
      return "Your code produced too much output. Waiting for opponent...";
    }

    return `${execResult.error || "Execution error."}. Waiting for opponent...`;
  }

  if (status === "blocked") {
    return execResult.message || "Submission blocked.";
  }

  return "";
}

module.exports = {
  validateSubmission,
  queueSubmission,
  getSubmissionStatus,
  processSubmissionJob,
  mapExecutionToGameStatus,
  normalizeIdempotencyKey,
};
