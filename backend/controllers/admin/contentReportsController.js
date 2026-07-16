/**
 * contentReportsController.js
 * ---------------------------
 * Admin content report review endpoints.
 */

const contentReportService = require("../../services/contentReportService");
const logger = require("../../config/logger");
const { AppError } = require("../../middleware/errorHandler");
const { assertPermission, recordAudit } = require("./adminControllerUtils");
const { parsePaging } = require("./contentControllerUtils");

const getContentReports = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const paging = parsePaging(req.query);
    const data = await contentReportService.listReports({
      ...paging,
      status: req.query.status || "open",
      category: req.query.category || null,
      search: req.query.search || "",
    });

    return res.json({
      success: true,
      data: data.reports,
      summary: data.summary,
      meta: data.meta,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error({ err: error }, "Failed to fetch content reports");
    return next(new AppError("Failed to fetch content reports", 500, "CONTENT_REPORTS_FAILED"));
  }
};

const updateContentReportStatus = async (req, res, next) => {
  try {
    assertPermission(req, "manage_content");
    const report = await contentReportService.updateReportStatus({
      reportId: req.params.id,
      status: req.body?.status,
      adminNotes: req.body?.adminNotes,
    });

    await recordAudit(req, {
      action: "content_report.update_status",
      category: "content",
      severity: report.status === "dismissed" ? "warning" : "info",
      entityType: "content_report",
      entityId: report.reportId,
      summary: `Marked content report #${report.reportId} as ${report.status}`,
      metadata: {
        status: report.status,
        problemId: report.problemId,
        category: report.category,
      },
    });

    return res.json({
      success: true,
      message: "Report updated.",
      data: report,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error({ err: error }, "Failed to update content report");
    return next(new AppError("Failed to update content report", 500, "CONTENT_REPORT_UPDATE_FAILED"));
  }
};

module.exports = {
  getContentReports,
  updateContentReportStatus,
};
