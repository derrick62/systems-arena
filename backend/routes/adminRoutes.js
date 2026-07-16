/**
 * adminRoutes.js
 * --------------
 * Protected routes for admin operations.
 * All routes require authentication + admin privileges.
 */

const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const {
  requireAdminPermission,
  requireAnyAdminPermission,
} = require("../middleware/adminPermissionMiddleware");
const { requireAdminStepUp } = require("../middleware/adminStepUpMiddleware");
const { authLimiter } = require("../middleware/rateLimiter");
const adminAnalyticsController = require("../controllers/admin/analyticsController");
const adminContentController = require("../controllers/admin/contentController");
const adminContentReportsController = require("../controllers/admin/contentReportsController");
const adminLearnerSupportController = require("../controllers/admin/learnerSupportController");
const adminNotificationController = require("../controllers/admin/notificationAdminController");
const adminSystemController = require("../controllers/admin/systemController");
const adminSettingsController = require("../controllers/admin/settingsController");
const adminSessionsController = require("../controllers/admin/sessionsController");
const adminLevelsController = require("../controllers/admin/levelsController");
const adminUsersController = require("../controllers/admin/usersController");

// All admin routes require authentication AND admin privileges
router.use(authMiddleware);
router.use(adminMiddleware);

const manageRoles = requireAdminPermission("manage_roles");
const manageUsers = requireAdminPermission("manage_users");
const manageContent = requireAdminPermission("manage_content");
const deleteContent = requireAdminPermission("delete_content");
const manageSettings = requireAdminPermission("manage_settings");
const viewAudit = requireAdminPermission("view_audit");
const viewAnalytics = requireAnyAdminPermission("manage_users", "manage_content");
const viewDashboardStats = requireAnyAdminPermission(
  "manage_users",
  "manage_content",
  "manage_settings",
);

// ==============================
// Stats
// ==============================
router.get("/stats", viewDashboardStats, adminSystemController.getStats);
router.get("/health", manageSettings, adminSystemController.getSystemHealth);
router.get("/audit-logs", viewAudit, adminSystemController.getAuditLogs);
router.post("/step-up", authLimiter, adminSystemController.createStepUpToken);

// ==============================
// Concepts CRUD
// ==============================
router.get("/concepts", manageContent, adminContentController.getConcepts);
router.post("/concepts", manageContent, adminContentController.createConcept);
router.put("/concepts/:id", manageContent, adminContentController.updateConcept);
router.delete("/concepts/:id", deleteContent, requireAdminStepUp, adminContentController.deleteConcept);

// ==============================
// Problems CRUD
// ==============================
router.get("/problems", manageContent, adminContentController.getProblems);
router.get("/problems/archived", manageContent, adminContentController.getArchivedProblems);
router.get("/content-reports", manageContent, adminContentReportsController.getContentReports);
router.put("/content-reports/:id/status", manageContent, adminContentReportsController.updateContentReportStatus);
router.post("/problems", manageContent, adminContentController.createProblem);
router.put("/problems/:id/restore", deleteContent, requireAdminStepUp, adminContentController.restoreProblem);
router.put("/problems/:id", manageContent, adminContentController.updateProblem);
router.put("/problems/bulk/archive", deleteContent, requireAdminStepUp, adminContentController.bulkArchiveProblems);
router.delete("/problems/:id", deleteContent, requireAdminStepUp, adminContentController.deleteProblem);
router.get("/problems/:id/readiness", manageContent, adminContentController.getProblemReadiness);
router.get("/tags", manageContent, adminContentController.getTags);

// ==============================
// Test Cases per Problem
// ==============================
router.get("/problems/:problemId/test-cases", manageContent, adminContentController.getTestCases);
router.post("/problems/:problemId/test-cases", manageContent, adminContentController.createTestCase);
router.put("/test-cases/:id", manageContent, adminContentController.updateTestCase);
router.delete("/test-cases/:id", deleteContent, requireAdminStepUp, adminContentController.deleteTestCase);

// ==============================
// User Management
// ==============================
router.get("/learner-support/queue", manageUsers, adminLearnerSupportController.getLearnerSupportQueue);
router.get("/learner-support/users/:id", manageUsers, adminLearnerSupportController.getLearnerSupportDetail);
router.post("/learner-support/users/:id/notes", manageUsers, adminLearnerSupportController.addLearnerSupportNote);
router.get("/users", manageUsers, adminUsersController.getUsers);
router.get("/users/deletion-requests", manageUsers, adminUsersController.getDeletionRequests);
router.get("/users/:id", manageUsers, adminUsersController.getUserDetail);
router.post("/users/:id/deletion-request/:action", manageUsers, requireAdminStepUp, adminUsersController.reviewDeletionRequest);
router.put("/users/:id/role", manageRoles, requireAdminStepUp, adminUsersController.updateUserRole);
router.put("/users/:id/toggle-admin", manageRoles, requireAdminStepUp, adminUsersController.toggleAdmin);
router.put("/users/:id/toggle-disable", manageUsers, requireAdminStepUp, adminUsersController.toggleDisable);

// ==============================
// Settings
// ==============================
router.get("/settings", manageSettings, adminSettingsController.getSettings);
router.put("/settings", manageSettings, requireAdminStepUp, adminSettingsController.updateSettings);

// ==============================
// Session Monitoring
// ==============================
router.get("/sessions", manageUsers, adminSessionsController.getSessions);
router.get("/sessions/:id", manageUsers, adminSessionsController.getSessionDetail);
router.post("/sessions/:id/end", manageUsers, requireAdminStepUp, adminSessionsController.forceEndSession);

// ==============================
// Analytics
// ==============================
router.get("/analytics/problems", viewAnalytics, adminAnalyticsController.getProblemAnalytics);
router.get("/analytics/overview", viewAnalytics, adminAnalyticsController.getAnalyticsOverview);
router.get("/analytics/decision", viewAnalytics, adminAnalyticsController.getDecisionAnalytics);
router.get("/analytics/engagement", viewAnalytics, adminAnalyticsController.getEngagementAnalytics);
router.get("/analytics/rewards", viewAnalytics, adminAnalyticsController.getRewardAnalytics);

// ==============================
// Notifications
// ==============================
router.post("/notifications/announcements", manageSettings, requireAdminStepUp, adminNotificationController.sendNotificationAnnouncement);
router.post("/notifications/cleanup", manageSettings, requireAdminStepUp, adminNotificationController.cleanupNotifications);

// ==============================
// Bulk Import
// ==============================
router.post("/problems/bulk", manageContent, requireAdminStepUp, adminContentController.bulkImportProblems);

// Curriculum Levels
router.get("/levels", manageContent, adminLevelsController.getLevels);
router.post("/levels", manageContent, adminLevelsController.createLevel);
router.put("/levels/:id", manageContent, adminLevelsController.updateLevel);
router.delete("/levels/:id", deleteContent, requireAdminStepUp, adminLevelsController.deleteLevel);
router.get("/analytics/practice", viewAnalytics, adminAnalyticsController.getPracticeAnalytics);

module.exports = router;
