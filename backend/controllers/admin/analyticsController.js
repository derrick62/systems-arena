/**
 * Admin analytics controller.
 *
 * Keeps route handlers thin and delegates metric construction to
 * adminAnalyticsService.
 */

const logger = require("../../config/logger");
const adminAnalyticsService = require("../../services/adminAnalyticsService");
const { AppError } = require("../../middleware/errorHandler");

const getProblemAnalytics = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getProblemAnalytics();
    return res.json({ success: true, data });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch admin analytics");
    return next(new AppError("Failed to fetch analytics", 500, "ANALYTICS_FAILED"));
  }
};

const getAnalyticsOverview = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getAnalyticsOverview();
    return res.json({ success: true, data });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch admin analytics");
    return next(new AppError("Failed to fetch analytics", 500, "ANALYTICS_FAILED"));
  }
};

const getDecisionAnalytics = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getDecisionAnalytics();
    return res.json({ success: true, data });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch admin analytics");
    return next(new AppError("Failed to fetch analytics", 500, "ANALYTICS_FAILED"));
  }
};

const getEngagementAnalytics = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getEngagementAnalytics();
    return res.json({ success: true, data });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch engagement analytics");
    return next(new AppError("Failed to fetch engagement analytics", 500, "ENGAGEMENT_ANALYTICS_FAILED"));
  }
};

const getPracticeAnalytics = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getPracticeAnalytics();
    return res.json({ success: true, data });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch admin analytics");
    return next(new AppError("Failed to fetch analytics", 500, "ANALYTICS_FAILED"));
  }
};

const getRewardAnalytics = async (req, res, next) => {
  try {
    const data = await adminAnalyticsService.getRewardAnalytics();
    return res.json({ success: true, data });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch admin analytics");
    return next(new AppError("Failed to fetch analytics", 500, "ANALYTICS_FAILED"));
  }
};

module.exports = {
  getProblemAnalytics,
  getAnalyticsOverview,
  getDecisionAnalytics,
  getEngagementAnalytics,
  getPracticeAnalytics,
  getRewardAnalytics,
};
