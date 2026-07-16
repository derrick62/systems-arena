const db = require("../config/database");

const parseJson = (value, fallback = {}) => {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
};

const DEFAULT_NOTIFICATION_PREFERENCES = Object.freeze({
  challenge: true,
  match: true,
  achievement: true,
  practice: true,
  system: true,
  account: true,
});

const DEFAULT_PRIVACY = Object.freeze({
  profileVisible: true,
  showActivity: true,
  showStats: true,
});

const normalizeNotificationPreferences = (preferences = {}) => {
  const parsed = parseJson(preferences, {});
  return Object.fromEntries(
    Object.entries(DEFAULT_NOTIFICATION_PREFERENCES).map(([key, fallback]) => [
      key,
      typeof parsed[key] === "boolean" ? parsed[key] : fallback,
    ]),
  );
};

const normalizePrivacy = (settings = {}) => {
  const parsed = parseJson(settings, DEFAULT_PRIVACY);
  return {
    profileVisible: parsed.profileVisible !== false,
    showActivity: parsed.showActivity !== false,
    showStats: parsed.showStats !== false,
  };
};

const getPreferences = async (userId) => {
  const [rows] = await db.query(
    `SELECT
       up.notification_preferences,
       up.profile_privacy
     FROM users u
     LEFT JOIN user_preferences up ON up.user_id = u.user_id
     WHERE u.user_id = ?`,
    [userId],
  );

  const row = rows[0] || {};
  return {
    notificationPreferences: normalizeNotificationPreferences(row.notification_preferences),
    profilePrivacy: normalizePrivacy(row.profile_privacy),
  };
};

const updateNotificationPreferences = async (userId, preferences) => {
  const normalized = normalizeNotificationPreferences(preferences);
  const serialized = JSON.stringify(normalized);

  await db.query(
    `INSERT INTO user_preferences (user_id, notification_preferences)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE notification_preferences = VALUES(notification_preferences)`,
    [userId, serialized],
  );

  return normalized;
};

const updateProfilePrivacy = async (userId, settings) => {
  const normalized = normalizePrivacy(settings);
  const serialized = JSON.stringify(normalized);

  await db.query(
    `INSERT INTO user_preferences (user_id, profile_privacy)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE profile_privacy = VALUES(profile_privacy)`,
    [userId, serialized],
  );

  return normalized;
};

module.exports = {
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_PRIVACY,
  getPreferences,
  normalizeNotificationPreferences,
  normalizePrivacy,
  updateNotificationPreferences,
  updateProfilePrivacy,
};
