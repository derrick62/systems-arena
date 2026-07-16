const scenarioService = require("../services/scenarioService");
const { AppError } = require("../middleware/errorHandler");

const respond = (res, data, status = 200) => res.status(status).json({ success: true, data });

exports.listScenarios = async (req, res, next) => {
  try {
    return respond(res, await scenarioService.listScenarios());
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load scenarios.", 500, "SCENARIO_LIST_FAILED"));
  }
};

exports.getScenario = async (req, res, next) => {
  try {
    return respond(res, await scenarioService.getScenario(req.params.slug));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load scenario.", 500, "SCENARIO_READ_FAILED"));
  }
};

exports.startSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.startSession({ slug: req.params.slug, userId }), 201);
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to start incident session.", 500, "INCIDENT_SESSION_START_FAILED"));
  }
};

exports.getSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.getSession({ publicId: req.params.publicId, userId }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load incident session.", 500, "INCIDENT_SESSION_READ_FAILED"));
  }
};

exports.listActiveSessions = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.listActiveSessions(userId));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load active incident sessions.", 500, "ACTIVE_INCIDENT_SESSIONS_FAILED"));
  }
};

exports.transitionSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.transitionSession({
      publicId: req.params.publicId,
      userId,
      toStatus: String(req.body?.toStatus || "").trim(),
      reason: req.body?.reason,
      idempotencyKey: req.body?.idempotencyKey,
    }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to transition incident session.", 500, "INCIDENT_TRANSITION_FAILED"));
  }
};

exports.abandonSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.abandonSession({
      publicId: req.params.publicId,
      userId,
      reason: req.body?.reason,
      idempotencyKey: req.body?.idempotencyKey,
    }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to abandon incident session.", 500, "INCIDENT_ABANDON_FAILED"));
  }
};
