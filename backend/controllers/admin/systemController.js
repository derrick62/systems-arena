const db = require("../../config/database");
const logger = require("../../config/logger");
const healthService = require("../../services/systemsHealthService");
const auditService = require("../../services/auditService");
const adminStepUpService = require("../../services/adminStepUpService");
const { AppError } = require("../../middleware/errorHandler");
const {
  assertPermission,
  recordAudit,
} = require("./adminControllerUtils");
const { hasAdminPermission } = require("../../config/adminPermissions");

const parsePaging = (query = {}) => ({
  limit: Math.min(parseInt(query.limit || "25", 10) || 25, 100),
  offset: Math.max(parseInt(query.offset || "0", 10) || 0, 0),
});

const getStats = async (req, res, next) => {
  try {
    const canManageUsers = hasAdminPermission(req.user, "manage_users");
    const canManageContent = hasAdminPermission(req.user, "manage_content");
    const skippedQuery = () => Promise.resolve([[]]);

    const [
      [userCount],
      [problemCount],
      [conceptCount],
      [activeSessions],
      [totalMatches],
      [contentHealth],
    ] = await Promise.all([
      canManageUsers ? db.query("SELECT COUNT(*) as count FROM users") : skippedQuery(),
      canManageContent ? db.query("SELECT COUNT(*) as count FROM problems") : skippedQuery(),
      canManageContent ? db.query("SELECT COUNT(*) as count FROM concepts") : skippedQuery(),
      canManageUsers
        ? db.query("SELECT COUNT(*) as count FROM sessions WHERE status = 'active'")
        : skippedQuery(),
      canManageUsers
        ? db.query("SELECT COUNT(*) as count FROM sessions WHERE status = 'completed'")
        : skippedQuery(),
      canManageContent ? db.query(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN test_counts.total_tests IS NULL OR test_counts.total_tests = 0 THEN 1 ELSE 0 END) AS missing_tests,
           SUM(CASE WHEN test_counts.secret_tests IS NULL OR test_counts.secret_tests = 0 THEN 1 ELSE 0 END) AS missing_secret_tests,
           SUM(CASE WHEN tag_counts.total_tags IS NULL OR tag_counts.total_tags = 0 THEN 1 ELSE 0 END) AS missing_tags,
           SUM(CASE WHEN p.hint IS NULL OR TRIM(p.hint) = '' THEN 1 ELSE 0 END) AS missing_hints,
           SUM(CASE WHEN p.explanation IS NULL OR TRIM(p.explanation) = '' THEN 1 ELSE 0 END) AS missing_explanations,
           SUM(CASE WHEN p.learning_goal IS NULL OR TRIM(p.learning_goal) = '' THEN 1 ELSE 0 END) AS missing_learning_goals,
           SUM(CASE WHEN p.pattern_type IS NULL OR TRIM(p.pattern_type) = '' THEN 1 ELSE 0 END) AS missing_patterns,
           SUM(CASE WHEN p.variant_group IS NULL OR TRIM(p.variant_group) = '' THEN 1 ELSE 0 END) AS missing_variant_groups,
           SUM(CASE WHEN p.is_assessment = 1 THEN 1 ELSE 0 END) AS assessment_count,
           SUM(CASE WHEN p.problem_format = 'function' AND (p.function_signature IS NULL OR TRIM(p.function_signature) = '') THEN 1 ELSE 0 END) AS invalid_function_format
         FROM problems p
         LEFT JOIN (
           SELECT problem_id,
                  COUNT(*) AS total_tests,
                  SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_tests
           FROM test_cases
           GROUP BY problem_id
         ) test_counts ON p.problem_id = test_counts.problem_id
         LEFT JOIN (
           SELECT problem_id, COUNT(*) AS total_tags
           FROM problem_tags
           GROUP BY problem_id
         ) tag_counts ON p.problem_id = tag_counts.problem_id`,
      ) : skippedQuery(),
    ]);

    const [[pendingDeletionRows], [openReportRows]] = await Promise.all([
      canManageUsers
        ? db.query(
          `SELECT COUNT(*) AS count
             FROM user_lifecycle
            WHERE deletion_requested_at IS NOT NULL
              AND deletion_status = 'requested'`,
        )
        : skippedQuery(),
      canManageContent
        ? db.query("SELECT COUNT(*) AS count FROM content_reports WHERE status IN ('open', 'reviewing')")
        : skippedQuery(),
    ]);

    const data = {};

    if (canManageUsers) {
      Object.assign(data, {
        users: userCount[0].count,
        activeSessions: activeSessions[0].count,
        totalMatches: totalMatches[0].count,
        pendingDeletionRequests: pendingDeletionRows[0]?.count || 0,
      });
    }

    if (canManageContent) {
      Object.assign(data, {
        problems: problemCount[0].count,
        concepts: conceptCount[0].count,
        contentHealth: contentHealth[0] || {},
        openContentReports: openReportRows[0]?.count || 0,
      });
    }

    return res.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    return next(new AppError("Failed to fetch stats", 500, "STATS_FAILED"));
  }
};

const getSystemHealth = async (req, res, next) => {
  try {
    const [liveness, readiness] = await Promise.all([
      Promise.resolve(healthService.liveness()),
      healthService.readiness(),
    ]);

    return res.json({
      success: true,
      data: {
        ...readiness,
        liveness,
      },
    });
  } catch (error) {
    logger.error({ err: error }, "Admin health check failed");
    return next(new AppError("Failed to fetch system health", 500, "HEALTH_FAILED"));
  }
};

const getAuditLogs = async (req, res, next) => {
  try {
    assertPermission(req, "view_audit");
    const paging = parsePaging(req.query);
    const logs = await auditService.listAdminActions({
      ...paging,
      action: req.query.action || null,
      entityType: req.query.entityType || null,
      adminUserId: req.query.adminUserId || null,
      dateFrom: req.query.dateFrom || null,
      dateTo: req.query.dateTo || null,
      category: req.query.category || null,
      severity: req.query.severity || null,
      status: req.query.status || null,
    });

    return res.json({
      success: true,
      data: logs,
      meta: paging,
    });
  } catch (error) {
    logger.error({ err: error }, "Failed to fetch admin audit logs");
    return next(new AppError("Failed to fetch audit logs", 500, "AUDIT_LOGS_FAILED"));
  }
};

const createStepUpToken = async (req, res, next) => {
  try {
    const result = await adminStepUpService.verifyPasswordAndIssueToken({
      userId: req.user.userId,
      password: req.body?.password,
      authVersion: req.user.auth_version,
    });

    await recordAudit(req, {
      action: "admin.step_up",
      category: "security",
      severity: "info",
      status: "success",
      entityType: "admin_session",
      entityId: req.user.userId,
      summary: "Admin completed step-up authentication",
      metadata: { expires_in: result.expiresIn },
    });

    return res.json({
      success: true,
      message: "Admin confirmation accepted.",
      data: result,
    });
  } catch (error) {
    await recordAudit(req, {
      action: "admin.step_up",
      category: "security",
      severity: "warning",
      status: "failed",
      entityType: "admin_session",
      entityId: req.user?.userId || null,
      summary: "Admin step-up authentication failed",
      metadata: { reason: error.errorCode || error.message },
    }).catch(() => {});

    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to confirm admin password", 500, "ADMIN_STEP_UP_FAILED"));
  }
};

module.exports = {
  getStats,
  getSystemHealth,
  getAuditLogs,
  createStepUpToken,
};
