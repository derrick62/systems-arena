const notificationService = require("../../services/notificationService");
const { AppError } = require("../../middleware/errorHandler");
const {
  assertPermission,
  recordAudit,
} = require("./adminControllerUtils");

const sendNotificationAnnouncement = async (req, res, next) => {
  try {
    assertPermission(req, "manage_settings");

    const audience = String(req.body?.audience || "all").trim();
    const allowedAudiences = new Set(["all", "admins", "active_competitors", "user"]);
    if (!allowedAudiences.has(audience)) {
      throw new AppError("Invalid announcement audience", 400, "INVALID_AUDIENCE");
    }

    const result = await notificationService.broadcastAnnouncement({
      audience,
      userId: req.body?.userId,
      title: req.body?.title,
      message: req.body?.message,
      priority: req.body?.priority,
      actionUrl: req.body?.actionUrl || null,
      createdBy: req.user.userId,
    });

    await recordAudit(req, {
      action: "notification.announcement_send",
      entityType: "notification",
      entityId: result.announcementId,
      summary: `Sent announcement to ${audience}`,
      metadata: {
        audience,
        targeted: result.targeted,
        created: result.created,
        priority: req.body?.priority === "critical" ? "critical" : "normal",
      },
    });

    return res.json({
      success: true,
      message: "Announcement sent.",
      data: result,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to send announcement", 500, "ANNOUNCEMENT_FAILED"));
  }
};

const cleanupNotifications = async (req, res, next) => {
  try {
    assertPermission(req, "manage_settings");

    const deletedCount = await notificationService.cleanupNotifications({
      readRetentionDays: req.body?.readRetentionDays,
      expiredRetentionDays: req.body?.expiredRetentionDays,
      unreadRetentionDays: req.body?.unreadRetentionDays,
    });

    await recordAudit(req, {
      action: "notification.cleanup",
      entityType: "notification",
      entityId: null,
      summary: `Cleaned up ${deletedCount} notification records`,
      metadata: { deletedCount },
    });

    return res.json({
      success: true,
      message: "Notification cleanup complete.",
      data: { deletedCount },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to clean up notifications", 500, "NOTIFICATION_CLEANUP_FAILED"));
  }
};

module.exports = {
  sendNotificationAnnouncement,
  cleanupNotifications,
};
