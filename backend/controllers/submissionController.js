/**
 * submissionController.js
 * -----------------------
 * HTTP request handlers for official competitive code submissions.
 *
 * Important:
 * This controller does not decide game rules directly.
 * It delegates to submissionService, where one-submit-per-round is enforced.
 */

const submissionService = require("../services/submissionService");
const activityService = require("../services/activityService");
const { AppError } = require("../middleware/errorHandler");

const submitCode = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const { roundId, code, language, idempotencyKey } = req.body;

    if (!userId) {
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    }

    if (!roundId || !code) {
      throw new AppError(
        "Missing required fields: roundId, code",
        400,
        "MISSING_FIELDS",
      );
    }

    const result = await submissionService.queueSubmission({
      userId,
      roundId,
      code,
      language: language || "cpp",
      idempotencyKey: idempotencyKey || null,
    });
    await activityService.recordEvent({
      req,
      userId,
      eventType: "arena_submit",
      context: "arena",
      entityType: "round",
      entityId: roundId,
      metadata: {
        language: language || "cpp",
        queued: Boolean(result?.queued || result?.success),
      },
    });

    return res.status(200).json(result);
  } catch (error) {
    if (error instanceof AppError) return next(error);

    /**
     * Keep the frontend message safe, but log the real error in the backend.
     */
    console.error("Submission error:", {
      message: error.message,
      code: error.code,
    });

    return next(
      new AppError("Failed to process submission", 500, "SUBMISSION_FAILED"),
    );
  }
};

/**
 * Poll/recover queued submission status.
 *
 * This supports the Arena edge case where the HTTP submit succeeds, but the
 * socket result is missed because of reconnect, refresh, or delayed delivery.
 */
const getSubmissionStatus = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const { submissionId } = req.params;

    if (!userId) {
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    }

    if (!submissionId) {
      throw new AppError(
        "Missing required field: submissionId",
        400,
        "MISSING_FIELDS",
      );
    }

    const result = await submissionService.getSubmissionStatus({
      userId,
      submissionId,
    });

    if (!result) {
      throw new AppError("Submission not found", 404, "SUBMISSION_NOT_FOUND");
    }

    if (result.forbidden) {
      throw new AppError(
        "You do not have access to this submission",
        403,
        "SUBMISSION_FORBIDDEN",
      );
    }

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);

    console.error("Submission status error:", {
      message: error.message,
      code: error.code,
    });

    return next(
      new AppError(
        "Failed to recover submission status",
        500,
        "SUBMISSION_STATUS_FAILED",
      ),
    );
  }
};

module.exports = {
  submitCode,
  getSubmissionStatus,
};
