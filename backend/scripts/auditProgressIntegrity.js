#!/usr/bin/env node

const db = require("../config/database");
const logger = require("../config/logger");

const queryCount = async (sql) => {
  const [rows] = await db.query(sql);
  return Number(rows[0]?.count || 0);
};

const runAudit = async () => {
  const [statsDrift, xpDrift, unfinalizedMatches, missingScores] = await Promise.all([
    queryCount(`
      SELECT COUNT(*) AS count
      FROM user_stats us
      LEFT JOIN (
        SELECT u.user_id,
               COUNT(s.session_id) AS total_matches,
               SUM(CASE WHEN s.winner_id = u.user_id THEN 1 ELSE 0 END) AS wins,
               SUM(CASE WHEN s.winner_id IS NOT NULL AND s.winner_id <> u.user_id THEN 1 ELSE 0 END) AS losses,
               1200 + COALESCE(SUM(
                 CASE WHEN s.player1_id = u.user_id
                      THEN s.player1_elo_change ELSE s.player2_elo_change END
               ), 0) AS expected_elo
        FROM users u
        LEFT JOIN sessions s
          ON s.status = 'completed'
         AND s.player1_id <> s.player2_id
         AND (s.player1_id = u.user_id OR s.player2_id = u.user_id)
        GROUP BY u.user_id
      ) expected ON expected.user_id = us.user_id
      WHERE us.total_matches <> COALESCE(expected.total_matches, 0)
         OR us.wins <> COALESCE(expected.wins, 0)
         OR us.losses <> COALESCE(expected.losses, 0)
         OR us.elo <> COALESCE(expected.expected_elo, 1200)
    `),
    queryCount(`
      SELECT COUNT(*) AS count
      FROM users u
      LEFT JOIN user_progress_summary ups ON ups.user_id = u.user_id
      LEFT JOIN (
        SELECT user_id, SUM(xp_amount) AS ledger_xp
        FROM user_reward_events
        GROUP BY user_id
      ) rewards ON rewards.user_id = u.user_id
      WHERE COALESCE(ups.total_xp, 0) <> COALESCE(rewards.ledger_xp, 0)
    `),
    queryCount(`
      SELECT COUNT(*) AS count
      FROM sessions
      WHERE status = 'completed' AND result_finalized_at IS NULL
    `),
    queryCount(`
      SELECT COUNT(*) AS count
      FROM submissions
      WHERE result = 'correct'
        AND JSON_EXTRACT(result_data, '$.score.totalPoints') IS NULL
    `),
  ]);

  const report = {
    checkedAt: new Date().toISOString(),
    healthy: statsDrift + xpDrift + unfinalizedMatches + missingScores === 0,
    statsDrift,
    xpDrift,
    unfinalizedMatches,
    correctSubmissionsMissingScores: missingScores,
  };

  console.log(JSON.stringify(report, null, 2));
  if (!report.healthy) process.exitCode = 1;
  return report;
};

if (require.main === module) {
  runAudit()
    .catch((error) => {
      logger.error({ err: error }, "Progress integrity audit failed");
      console.error("Progress integrity audit could not complete.");
      process.exitCode = 1;
    })
    .finally(async () => {
      await db.gracefulShutdown();
    });
}

module.exports = { runAudit };
