const logger = require("../../config/logger");
const learnerSupportService = require("../../services/learnerSupportService");
const { AppError } = require("../../middleware/errorHandler");
const {
  assertPermission,
  recordAudit,
} = require("./adminControllerUtils");

const getLearnerSupportQueue = async (req, res, next) => {
  try {
    assertPermission(req, "manage_users");
    const queue = await learnerSupportService.getInterventionQueue({
      limit: req.query.limit,
      status: req.query.status || "all",
    });

    return res.json({ success: true, data: queue });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error({ err: error }, "Failed to fetch learner support queue");
    return next(
      new AppError(
        "Failed to fetch learner support queue",
        500,
        "LEARNER_SUPPORT_QUEUE_FAILED",
      ),
    );
  }
};

const getLearnerSupportDetail = async (req, res, next) => {
  try {
    assertPermission(req, "manage_users");
    const detail = await learnerSupportService.getLearnerSupportDetail(req.params.id);
    if (!detail) throw new AppError("User not found", 404, "NOT_FOUND");

    return res.json({ success: true, data: detail });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error({ err: error }, "Failed to fetch learner support detail");
    return next(
      new AppError(
        "Failed to fetch learner support detail",
        500,
        "LEARNER_SUPPORT_DETAIL_FAILED",
      ),
    );
  }
};

const addLearnerSupportNote = async (req, res, next) => {
  try {
    assertPermission(req, "manage_users");
    const noteText = String(req.body?.note || "").trim();
    const status = String(req.body?.status || "open").trim();

    if (!learnerSupportService.SUPPORT_STATUSES.has(status)) {
      throw new AppError("Invalid support status", 400, "VALIDATION_ERROR");
    }
    if (!noteText && status === "open") {
      throw new AppError("Support note is required", 400, "VALIDATION_ERROR");
    }

    const note = await learnerSupportService.addSupportNote({
      userId: req.params.id,
      adminUserId: req.user?.user_id || req.user?.userId,
      status,
      note: noteText,
    });

    await recordAudit(req, {
      action: "learner_support.note_create",
      category: "user",
      entityType: "user",
      entityId: req.params.id,
      summary: `Recorded learner support status '${status}' for user ${req.params.id}`,
      metadata: { status, hasNote: Boolean(noteText) },
    });

    return res.status(201).json({ success: true, data: note });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error({ err: error }, "Failed to add learner support note");
    return next(
      new AppError(
        "Failed to add learner support note",
        500,
        "LEARNER_SUPPORT_NOTE_FAILED",
      ),
    );
  }
};

module.exports = {
  getLearnerSupportQueue,
  getLearnerSupportDetail,
  addLearnerSupportNote,
};
