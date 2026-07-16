const db = require("../config/database");
const userPreferencesModel = require("./userPreferencesModel");

const parseMetadata = (metadata) => {
  if (!metadata) return {};
  if (typeof metadata === "object") return metadata;
  try {
    return JSON.parse(metadata);
  } catch (error) {
    return {};
  }
};

const serialize = (row) => ({
  notificationId: row.notification_id,
  userId: row.user_id,
  eventKey: row.event_key,
  type: row.type,
  title: row.title,
  message: row.message,
  actionUrl: row.action_url,
  metadata: parseMetadata(row.metadata),
  readAt: row.read_at,
  expiresAt: row.expires_at,
  createdAt: row.created_at,
});

const DEFAULT_PREFERENCES = userPreferencesModel.DEFAULT_NOTIFICATION_PREFERENCES;
const normalizePreferences = userPreferencesModel.normalizeNotificationPreferences;

const create = async ({
  userId,
  eventKey = null,
  type,
  title,
  message = null,
  actionUrl = null,
  metadata = {},
  expiresAt = null,
}) => {
  const [result] = await db.query(
    `INSERT IGNORE INTO notifications
       (user_id, event_key, type, title, message, action_url, metadata, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      eventKey,
      type,
      title,
      message,
      actionUrl,
      JSON.stringify(metadata || {}),
      expiresAt,
    ],
  );

  if (result.affectedRows !== 1) return null;

  const [rows] = await db.query(
    "SELECT * FROM notifications WHERE notification_id = ?",
    [result.insertId],
  );

  return rows[0] ? serialize(rows[0]) : null;
};

const listForUser = async ({
  userId,
  limit = 20,
  offset = 0,
  includeExpired = false,
  type = "",
  unreadOnly = false,
}) => {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safeOffset = Math.max(Number(offset) || 0, 0);
  const expiryWhere = includeExpired
    ? ""
    : "AND (expires_at IS NULL OR expires_at > NOW())";
  const filters = [];
  const params = [userId];

  if (type) {
    filters.push("type = ?");
    params.push(type);
  }

  if (unreadOnly) {
    filters.push("read_at IS NULL");
  }

  const filterSql = filters.length ? `AND ${filters.join(" AND ")}` : "";
  params.push(safeLimit, safeOffset);

  const [rows] = await db.query(
    `SELECT *
       FROM notifications
      WHERE user_id = ?
        ${expiryWhere}
        ${filterSql}
      ORDER BY created_at DESC, notification_id DESC
      LIMIT ? OFFSET ?`,
    params,
  );

  return rows.map(serialize);
};

const getUnreadCount = async (userId) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS unread_count
       FROM notifications
      WHERE user_id = ?
        AND read_at IS NULL
        AND (expires_at IS NULL OR expires_at > NOW())`,
    [userId],
  );

  return Number(rows[0]?.unread_count || 0);
};

const markRead = async ({ userId, notificationId }) => {
  const [result] = await db.query(
    `UPDATE notifications
        SET read_at = COALESCE(read_at, NOW())
      WHERE notification_id = ?
        AND user_id = ?`,
    [notificationId, userId],
  );

  return result.affectedRows > 0;
};

const markAllRead = async (userId) => {
  const [result] = await db.query(
    `UPDATE notifications
        SET read_at = COALESCE(read_at, NOW())
      WHERE user_id = ?
        AND read_at IS NULL
        AND (expires_at IS NULL OR expires_at > NOW())`,
    [userId],
  );

  return result.affectedRows || 0;
};

const getPreferences = async (userId) => {
  const preferences = await userPreferencesModel.getPreferences(userId);
  return preferences.notificationPreferences;
};

const updatePreferences = async (userId, preferences) => {
  return userPreferencesModel.updateNotificationPreferences(userId, preferences);
};

const getUsersForAudience = async ({ audience = "all", userId = null }) => {
  const serializeUser = (row) => ({
    userId: row.user_id,
    preferences: normalizePreferences(row.notification_preferences),
  });

  if (audience === "user") {
    const [rows] = await db.query(
      `SELECT u.user_id, up.notification_preferences
         FROM users u
         LEFT JOIN user_preferences up ON up.user_id = u.user_id
        WHERE u.user_id = ?
          AND u.disabled_at IS NULL`,
      [userId],
    );
    return rows.map(serializeUser);
  }

  if (audience === "admins") {
    const [rows] = await db.query(
      `SELECT u.user_id, up.notification_preferences
         FROM users u
         LEFT JOIN user_preferences up ON up.user_id = u.user_id
        WHERE u.is_admin = TRUE
          AND u.disabled_at IS NULL`,
    );
    return rows.map(serializeUser);
  }

  if (audience === "active_competitors") {
    const [rows] = await db.query(
      `SELECT DISTINCT u.user_id, up.notification_preferences
         FROM users u
         LEFT JOIN user_preferences up ON up.user_id = u.user_id
         JOIN sessions s
           ON u.user_id IN (s.player1_id, s.player2_id)
        WHERE s.status = 'active'
          AND u.disabled_at IS NULL`,
    );
    return rows.map(serializeUser);
  }

  const [rows] = await db.query(
    `SELECT u.user_id, up.notification_preferences
       FROM users u
       LEFT JOIN user_preferences up ON up.user_id = u.user_id
      WHERE u.disabled_at IS NULL`,
  );
  return rows.map(serializeUser);
};

const cleanup = async ({
  readRetentionDays = 90,
  expiredRetentionDays = 7,
  unreadRetentionDays = 365,
} = {}) => {
  const readDays = Math.min(Math.max(Number(readRetentionDays) || 90, 1), 730);
  const expiredDays = Math.min(Math.max(Number(expiredRetentionDays) || 7, 0), 90);
  const unreadDays = Math.min(Math.max(Number(unreadRetentionDays) || 365, 30), 1095);

  const [result] = await db.query(
    `DELETE FROM notifications
      WHERE (expires_at IS NOT NULL AND expires_at < DATE_SUB(NOW(), INTERVAL ? DAY))
         OR (read_at IS NOT NULL AND read_at < DATE_SUB(NOW(), INTERVAL ? DAY))
         OR (read_at IS NULL AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY))`,
    [expiredDays, readDays, unreadDays],
  );

  return result.affectedRows || 0;
};

module.exports = {
  DEFAULT_PREFERENCES,
  create,
  cleanup,
  getPreferences,
  getUsersForAudience,
  listForUser,
  getUnreadCount,
  markRead,
  markAllRead,
  updatePreferences,
};
