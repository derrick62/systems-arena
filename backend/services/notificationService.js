const notificationModel = require("../models/notificationModel");

let ioInstance = null;

const TYPE_CATEGORIES = Object.freeze({
  challenge_declined: "challenge",
  match_result: "match",
  achievement_unlocked: "achievement",
  system_announcement: "system",
  account_updated: "account",
  account_deletion_request: "account",
  admin_security_event: "system",
  content_report_created: "system",
  user_self_deactivated: "account",
});

const setIO = (io) => {
  ioInstance = io;
};

const emitToUser = async (userId, notification) => {
  if (!ioInstance || !notification) return;

  const unreadCount = await notificationModel.getUnreadCount(userId);
  ioInstance.to(`user:${userId}`).emit("notification:new", {
    notification,
    unreadCount,
  });
};

const emitToastToUser = async (userId, toast) => {
  if (!ioInstance || !toast) return null;

  const payload = {
    type: String(toast.type || "info"),
    title: String(toast.title || "").trim(),
    message: toast.message ? String(toast.message).trim() : "",
    actionUrl: toast.actionUrl || null,
    metadata: toast.metadata || {},
    createdAt: new Date().toISOString(),
  };

  if (!payload.title) return null;

  ioInstance.to(`user:${userId}`).emit("notification:toast", payload);
  return payload;
};

const createToastSafe = async ({ userId, ...toast }) => {
  try {
    const safeUserId = Number(userId);
    if (!safeUserId) return null;
    return await emitToastToUser(safeUserId, toast);
  } catch (error) {
    console.error("Toast notification failed:", error.message);
    return null;
  }
};

const createNotification = async (input) => {
  const userId = Number(input?.userId);
  const type = String(input?.type || "").trim();
  const title = String(input?.title || "").trim();

  if (!userId || !type || !title) return null;

  if (!input?.bypassPreferences) {
    const category = TYPE_CATEGORIES[type] || "system";
    const preferences = await notificationModel.getPreferences(userId);
    if (preferences[category] === false) return null;
  }

  const notification = await notificationModel.create({
    ...input,
    userId,
    type,
    title,
  });

  if (notification) {
    await emitToUser(userId, notification);
  }

  return notification;
};

const createNotificationSafe = async (input) => {
  try {
    return await createNotification(input);
  } catch (error) {
    console.error("Notification creation failed:", error.message);
    return null;
  }
};

const notifyMatchResult = async ({ userId, sessionId, result, opponentName, rewards = [] }) => {
  const rewardXp = rewards
    .filter((reward) => Number(reward.userId) === Number(userId))
    .reduce((total, reward) => total + Number(reward.xpAmount || 0), 0);
  const title =
    result === "Won" ? "You won the match" : result === "Draw" ? "Match ended in a draw" : "Match complete";

  return createNotificationSafe({
    userId,
    eventKey: `match_result:${sessionId}:${userId}`,
    type: "match_result",
    title,
    message: `${opponentName ? `Against ${opponentName}. ` : ""}${rewardXp > 0 ? `+${rewardXp} XP earned.` : "Review your match summary."}`,
    actionUrl: `/match-result/${sessionId}`,
    metadata: { sessionId, result, opponentName, rewardXp },
  });
};

const notifyAchievementUnlocked = async ({ userId, achievement, reward }) =>
  createNotificationSafe({
    userId,
    eventKey: `achievement_unlocked:${achievement.id}:${userId}`,
    type: "achievement_unlocked",
    title: "Achievement unlocked",
    message: `${achievement.title}${achievement.xp ? ` (+${achievement.xp} XP)` : ""}`,
    actionUrl: "/profile",
    metadata: {
      achievementId: achievement.id,
      title: achievement.title,
      description: achievement.description,
      tier: achievement.tier,
      reward,
    },
  });

const notifyConceptCompleted = async ({ userId, conceptId, reward }) =>
  createToastSafe({
    userId,
    type: "success",
    title: "Concept completed",
    message: reward?.xpAmount
      ? `You completed a concept and earned +${reward.xpAmount} XP.`
      : "You completed a concept.",
    actionUrl: "/practice",
    metadata: { conceptId, reward },
  });

const notifyAccountUpdated = async ({ userId, title, message, metadata = {} }) =>
  createNotificationSafe({
    userId,
    eventKey: `account_updated:${metadata.eventId || Date.now()}:${userId}`,
    type: "account_updated",
    title,
    message,
    actionUrl: "/profile/security",
    metadata,
    bypassPreferences: true,
  });

const notifyAdminsAccountDeletionRequest = async ({
  userId,
  username,
  email,
  reason = null,
}) => {
  const admins = await notificationModel.getUsersForAudience({ audience: "admins" });
  let created = 0;

  for (const admin of admins) {
    const notification = await createNotificationSafe({
      userId: admin.userId,
      eventKey: `account_deletion_request:${userId}:${admin.userId}`,
      type: "account_deletion_request",
      title: "Account deletion requested",
      message: `${username || "A user"} requested account deletion.`,
      actionUrl: "/admin/deletion-requests",
      metadata: {
        userId,
        username,
        email,
        reason,
        queue: "account_lifecycle",
        requiresAction: true,
      },
      bypassPreferences: true,
    });
    if (notification) created += 1;
  }

  return { targeted: admins.length, created };
};

const notifyAdminsUserSelfDeactivated = async ({ userId, username, email }) => {
  const admins = await notificationModel.getUsersForAudience({ audience: "admins" });
  let created = 0;

  for (const admin of admins) {
    const notification = await createNotificationSafe({
      userId: admin.userId,
      eventKey: `user_self_deactivated:${userId}:${admin.userId}`,
      type: "user_self_deactivated",
      title: "Account self-deactivated",
      message: `${username || "A user"} deactivated their account.`,
      actionUrl: `/admin/users/${userId}`,
      metadata: {
        userId,
        username,
        email,
        queue: "account_lifecycle",
      },
      bypassPreferences: true,
    });
    if (notification) created += 1;
  }

  return { targeted: admins.length, created };
};

const notifyAdminsSecurityEvent = async ({
  eventKey,
  title,
  message,
  userId = null,
  metadata = {},
}) => {
  const admins = await notificationModel.getUsersForAudience({ audience: "admins" });
  let created = 0;

  for (const admin of admins) {
    const notification = await createNotificationSafe({
      userId: admin.userId,
      eventKey: `admin_security_event:${eventKey}:${admin.userId}`,
      type: "admin_security_event",
      title,
      message,
      actionUrl: userId ? `/admin/users/${userId}` : "/admin/audit-logs",
      metadata: {
        ...metadata,
        userId,
        queue: "security",
      },
      bypassPreferences: true,
    });
    if (notification) created += 1;
  }

  return { targeted: admins.length, created };
};

const notifyAdminsContentReport = async ({
  reportId,
  userId,
  problemId = null,
  category = "other",
}) => {
  const admins = await notificationModel.getUsersForAudience({ audience: "admins" });
  let created = 0;

  for (const admin of admins) {
    const notification = await createNotificationSafe({
      userId: admin.userId,
      eventKey: `content_report_created:${reportId}:${admin.userId}`,
      type: "content_report_created",
      title: "Content report submitted",
      message: "A learner reported a content issue.",
      actionUrl: "/admin/content-reports",
      metadata: {
        reportId,
        reporterUserId: userId,
        problemId,
        category,
        queue: "content_reports",
        requiresAction: true,
      },
      bypassPreferences: true,
    });
    if (notification) created += 1;
  }

  return { targeted: admins.length, created };
};

const broadcastAnnouncement = async ({
  audience = "all",
  userId = null,
  title,
  message,
  priority = "normal",
  actionUrl = null,
  createdBy = null,
}) => {
  const safeTitle = String(title || "").trim().slice(0, 160);
  const safeMessage = String(message || "").trim().slice(0, 1200);
  const safePriority = priority === "critical" ? "critical" : "normal";
  if (!safeTitle || !safeMessage) {
    return { targeted: 0, created: 0 };
  }

  const recipients = await notificationModel.getUsersForAudience({ audience, userId });
  const announcementId = `ann_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
  let created = 0;

  for (const recipient of recipients) {
    const notification = await createNotification({
      userId: recipient.userId,
      eventKey: `announcement:${announcementId}:${recipient.userId}`,
      type: "system_announcement",
      title: safeTitle,
      message: safeMessage,
      actionUrl,
      metadata: {
        announcementId,
        audience,
        priority: safePriority,
        createdBy,
      },
      bypassPreferences: safePriority === "critical",
    });
    if (notification) created += 1;
  }

  return { targeted: recipients.length, created, announcementId };
};

const cleanupNotifications = (options) => notificationModel.cleanup(options);

module.exports = {
  setIO,
  broadcastAnnouncement,
  cleanupNotifications,
  createNotification,
  createNotificationSafe,
  createToastSafe,
  notifyAchievementUnlocked,
  notifyAdminsContentReport,
  notifyAdminsAccountDeletionRequest,
  notifyAdminsSecurityEvent,
  notifyAdminsUserSelfDeactivated,
  notifyConceptCompleted,
  notifyAccountUpdated,
  notifyMatchResult,
};
