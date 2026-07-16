/**
 * analyticsController.js
 * ----------------------
 * Provides concept-level analytics for the authenticated user.
 * Used by the dashboard to show concept mastery and weaknesses.
 *
 * @module controllers/analyticsController
 */

const dashboardService = require("../services/dashboardService");
const { AppError } = require("../middleware/errorHandler");

/**
 * GET /api/analytics/concepts
 * Returns per-concept accuracy for the authenticated user.
 * Identifies weakest concept and recommends practice problems.
 */
exports.getConceptAnalytics = async (req, res, next) => {
    try {
        const userId = req.user?.userId;
        if (!userId) {
            throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
        }

        const analytics = await dashboardService.getConceptAnalytics(userId);

        return res.json({
            success: true,
            data: analytics,
        });
    } catch (error) {
        console.error("Concept analytics error:", error);
        return next(new AppError("Failed to load analytics", 500, "ANALYTICS_FAILED"));
    }
};
