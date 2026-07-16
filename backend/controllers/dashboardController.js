const dashboardService = require("../services/dashboardService");
const { AppError } = require("../middleware/errorHandler");

exports.getSummary = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const summary = await dashboardService.getDashboardSummary(userId);

    if (!summary.progress) {
      throw new AppError("User not found.", 404, "USER_NOT_FOUND");
    }

    return res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to load dashboard summary.", 500, "DASHBOARD_FAILED"),
    );
  }
};

const loadDashboardSection = (loader, errorMessage, errorCode) => async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const data = await loader(userId);
    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError(errorMessage, 500, errorCode));
  }
};

exports.getHistory = loadDashboardSection(
  dashboardService.getDashboardHistory,
  "Failed to load dashboard history.",
  "DASHBOARD_HISTORY_FAILED",
);

exports.getRecovery = loadDashboardSection(
  dashboardService.getDashboardRecovery,
  "Failed to load dashboard recovery.",
  "DASHBOARD_RECOVERY_FAILED",
);

exports.getConceptInsights = loadDashboardSection(
  dashboardService.getDashboardConceptInsights,
  "Failed to load dashboard concept insights.",
  "DASHBOARD_CONCEPT_INSIGHTS_FAILED",
);
