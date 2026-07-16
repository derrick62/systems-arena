const db = require("../config/database");

const getUserStats = async (userId) => {
  const query = "SELECT * FROM user_stats WHERE user_id = ?";
  const [rows] = await db.query(query, [userId]);
  return rows;
};

const getUserProgress = async (userId) => {
  const query = "SELECT total_matches, wins, losses, elo FROM user_stats WHERE user_id = ?";
  try {
    const [rows] = await db.query(query, [userId]);
    if (!rows[0]) {
      await db.query("INSERT IGNORE INTO user_stats (user_id) VALUES (?)", [userId]);
      return { totalMatches: 0, wins: 0, losses: 0, elo: 1200, matchHistory: [] };
    }
    return {
      totalMatches: rows[0].total_matches || 0,
      wins: rows[0].wins || 0,
      losses: rows[0].losses || 0,
      elo: rows[0].elo || 1200,
      matchHistory: [],
    };
  } catch (error) {
    console.error("Database error in getUserProgress:", error);
    throw error;
  }
};

const updateUserStats = async (userId, stats, queryRunner = db) => {
  const query = `
    UPDATE user_stats
    SET wins = ?, losses = ?, total_matches = ?,
        elo = ?, elo_change = ?, updated_at = NOW()
    WHERE user_id = ?
  `;
  try {
    await queryRunner.query(query, [
      stats.wins,
      stats.losses,
      stats.total_matches,
      stats.elo !== undefined ? stats.elo : 1200,
      stats.elo_change !== undefined ? stats.elo_change : 0,
      userId,
    ]);
  } catch (error) {
    console.error("Database error in updateUserStats:", error);
    throw error;
  }
};

const updateStreak = async (userId, newStreak, today) => {
  await db.query(
    `INSERT INTO user_progress_summary
       (user_id, current_streak, longest_streak, last_active_date)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       current_streak = VALUES(current_streak),
       longest_streak = GREATEST(user_progress_summary.longest_streak, VALUES(longest_streak)),
       last_active_date = VALUES(last_active_date)`,
    [userId, newStreak, newStreak, today],
  );
};

const addXp = async (userId, amount, queryRunner = db) => {
  await queryRunner.query(
    `INSERT INTO user_progress_summary
       (user_id, total_xp)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE
       total_xp = COALESCE(user_progress_summary.total_xp, 0) + VALUES(total_xp)`,
    [userId, amount],
  );
};

module.exports = {
  addXp,
  getUserProgress,
  getUserStats,
  updateStreak,
  updateUserStats,
};
