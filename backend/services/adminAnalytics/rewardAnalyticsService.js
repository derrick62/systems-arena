const db = require("../../config/database");

const parseRewardMetadata = (metadata) => {
  if (!metadata) return {};
  if (typeof metadata === "object") return metadata;
  try {
    return JSON.parse(metadata);
  } catch (error) {
    return {};
  }
};

const getRewardAnalytics = async () => {
  const [totalsRows] = await db.query(
    `SELECT
        COALESCE(SUM(xp_amount), 0) AS xp_awarded,
        COALESCE(SUM(points_amount), 0) AS points_awarded,
        COUNT(*) AS event_count,
        COUNT(DISTINCT user_id) AS rewarded_users,
        SUM(CASE WHEN event_type = 'achievement_unlock' THEN 1 ELSE 0 END) AS achievement_unlocks
       FROM user_reward_events`,
  );

  const [breakdown] = await db.query(
    `SELECT
        event_type,
        COUNT(*) AS event_count,
        COALESCE(SUM(xp_amount), 0) AS xp_awarded,
        COALESCE(SUM(points_amount), 0) AS points_awarded
       FROM user_reward_events
       GROUP BY event_type
       ORDER BY xp_awarded DESC, event_type ASC`,
  );

  const [topEarners] = await db.query(
    `SELECT
        u.user_id,
        u.username,
        COALESCE(SUM(e.xp_amount), 0) AS xp_awarded,
        COUNT(e.event_id) AS event_count
       FROM user_reward_events e
       JOIN users u ON u.user_id = e.user_id
       GROUP BY u.user_id, u.username
       ORDER BY xp_awarded DESC, u.user_id ASC
       LIMIT 10`,
  );

  const [achievementBreakdown] = await db.query(
    `SELECT
        JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.achievementId')) AS achievement_id,
        JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.title')) AS title,
        COUNT(*) AS unlock_count
       FROM user_reward_events
       WHERE event_type = 'achievement_unlock'
       GROUP BY
        JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.achievementId')),
        JSON_UNQUOTE(JSON_EXTRACT(metadata, '$.title'))
       ORDER BY unlock_count DESC, achievement_id ASC`,
  );

  const [recentEvents] = await db.query(
    `SELECT
        e.event_id,
        e.user_id,
        u.username,
        e.event_key,
        e.event_type,
        e.xp_amount,
        e.points_amount,
        e.source_type,
        e.source_id,
        e.metadata,
        e.created_at
       FROM user_reward_events e
       JOIN users u ON u.user_id = e.user_id
       ORDER BY e.created_at DESC, e.event_id DESC
       LIMIT 20`,
  );

  const totals = totalsRows[0] || {};

  return {
    totals: {
      xpAwarded: Number(totals.xp_awarded || 0),
      pointsAwarded: Number(totals.points_awarded || 0),
      eventCount: Number(totals.event_count || 0),
      rewardedUsers: Number(totals.rewarded_users || 0),
      achievementUnlocks: Number(totals.achievement_unlocks || 0),
    },
    breakdown: breakdown.map((item) => ({
      eventType: item.event_type,
      eventCount: Number(item.event_count || 0),
      xpAwarded: Number(item.xp_awarded || 0),
      pointsAwarded: Number(item.points_awarded || 0),
    })),
    topEarners: topEarners.map((item) => ({
      userId: item.user_id,
      username: item.username,
      xpAwarded: Number(item.xp_awarded || 0),
      eventCount: Number(item.event_count || 0),
    })),
    achievements: achievementBreakdown.map((item) => ({
      achievementId: item.achievement_id || "unknown",
      title: item.title || "Achievement",
      unlockCount: Number(item.unlock_count || 0),
    })),
    recentEvents: recentEvents.map((event) => ({
      eventId: event.event_id,
      userId: event.user_id,
      username: event.username,
      eventKey: event.event_key,
      eventType: event.event_type,
      xpAmount: Number(event.xp_amount || 0),
      pointsAmount: Number(event.points_amount || 0),
      sourceType: event.source_type,
      sourceId: event.source_id,
      metadata: parseRewardMetadata(event.metadata),
      createdAt: event.created_at,
    })),
  };
};

module.exports = {
  getRewardAnalytics,
};
