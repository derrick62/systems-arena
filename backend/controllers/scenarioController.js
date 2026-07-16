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
