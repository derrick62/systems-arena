const express=require("express");
const authMiddleware=require("../middleware/authMiddleware");
const adminMiddleware=require("../middleware/adminMiddleware");
const {requireAdminPermission,requireAnyAdminPermission}=require("../middleware/adminPermissionMiddleware");
const {requireAdminStepUp}=require("../middleware/adminStepUpMiddleware");
const {authLimiter}=require("../middleware/rateLimiter");
const systemController=require("../controllers/admin/systemController");
const usersController=require("../controllers/admin/usersController");
const systemsUsersController=require("../controllers/admin/systemsUsersController");
const notificationController=require("../controllers/admin/notificationAdminController");
const scenarioController=require("../controllers/admin/scenarioAdminController");

const router=express.Router();router.use(authMiddleware);router.use(adminMiddleware);
const manageRoles=requireAdminPermission("manage_roles");const manageUsers=requireAdminPermission("manage_users");const manageContent=requireAdminPermission("manage_content");const deleteContent=requireAdminPermission("delete_content");const manageSettings=requireAdminPermission("manage_settings");const viewAudit=requireAdminPermission("view_audit");const viewAnalytics=requireAnyAdminPermission("manage_users","manage_content");

router.post("/step-up",authLimiter,systemController.createStepUpToken);
router.get("/audit-logs",viewAudit,systemController.getAuditLogs);

router.get("/scenarios",manageContent,scenarioController.list);
router.post("/scenarios",manageContent,scenarioController.create);
router.get("/scenarios/analytics",viewAnalytics,scenarioController.analytics);
router.get("/scenarios/incidents",manageUsers,scenarioController.sessions);
router.post("/scenarios/:scenarioId/versions",manageContent,scenarioController.createVersion);
router.post("/scenarios/:scenarioId/archive",deleteContent,requireAdminStepUp,scenarioController.archive);
router.get("/scenario-versions/:versionId",manageContent,scenarioController.getVersion);
router.put("/scenario-versions/:versionId",manageContent,scenarioController.update);
router.get("/scenario-versions/:versionId/validate",manageContent,scenarioController.validate);
router.post("/scenario-versions/:versionId/review",manageContent,scenarioController.review);
router.post("/scenario-versions/:versionId/preview",manageContent,scenarioController.preview);
router.post("/scenario-versions/:versionId/publish",manageContent,requireAdminStepUp,scenarioController.publish);

router.get("/users",manageUsers,systemsUsersController.getUsers);
router.get("/users/deletion-requests",manageUsers,usersController.getDeletionRequests);
router.get("/users/:id",manageUsers,systemsUsersController.getUserDetail);
router.post("/users/:id/deletion-request/:action",manageUsers,requireAdminStepUp,usersController.reviewDeletionRequest);
router.put("/users/:id/role",manageRoles,requireAdminStepUp,usersController.updateUserRole);
router.put("/users/:id/toggle-admin",manageRoles,requireAdminStepUp,usersController.toggleAdmin);
router.put("/users/:id/toggle-disable",manageUsers,requireAdminStepUp,usersController.toggleDisable);

router.post("/notifications/announcements",manageSettings,requireAdminStepUp,notificationController.sendNotificationAnnouncement);
router.post("/notifications/cleanup",manageSettings,requireAdminStepUp,notificationController.cleanupNotifications);

module.exports=router;
