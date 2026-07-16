const db = require("../config/database");

const touchUserActivity = async (userId, activeSeconds = 0) => {
  const duration = Math.max(0, Math.min(Number(activeSeconds) || 0, 86400));

  await db.query(
    `INSERT INTO user_activity_summary
       (user_id, last_seen_at, active_seconds_total)
     VALUES (?, NOW(), ?)
     ON DUPLICATE KEY UPDATE
       last_seen_at = VALUES(last_seen_at),
       active_seconds_total = COALESCE(user_activity_summary.active_seconds_total, 0) + VALUES(active_seconds_total)`,
    [userId, duration],
  );
};

module.exports = {
  touchUserActivity,
};
