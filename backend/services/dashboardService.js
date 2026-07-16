const db = require("../config/database");
const userIdentityModel = require("../models/userIdentityModel");
const sessionModel = require("../models/sessionModel");
const rewardService = require("./rewardService");
const recommendationService = require("./recommendationService");
const practiceRecoveryService = require("./practiceRecoveryService");
const progressionService = require("./progressionService");

const getPracticeStats = async (userId) => {
  const [[practiceStats], [conceptsCompleted]] = await Promise.all([
    db.query(
      `SELECT
        COUNT(DISTINCT CASE WHEN status = 'solved' THEN problem_id END) AS solved,
        COUNT(DISTINCT CASE WHEN status = 'attempted' THEN problem_id END) AS attempted,
        COUNT(DISTINCT CASE WHEN status = 'skipped' THEN problem_id END) AS skipped,
        COUNT(DISTINCT problem_id) AS total_engaged
       FROM user_practice_progress
       WHERE user_id = ?`,
      [userId],
    ),
    db.query(
      `SELECT COUNT(*) AS count
       FROM user_concept_progress
       WHERE user_id = ? AND completed_at IS NOT NULL`,
      [userId],
    ),
  ]);

  return {
    solved: practiceStats[0]?.solved || 0,
    attempted: practiceStats[0]?.attempted || 0,
    skipped: practiceStats[0]?.skipped || 0,
    totalEngaged: practiceStats[0]?.total_engaged || 0,
    conceptsCompleted: conceptsCompleted[0]?.count || 0,
  };
};

const toNumber = (value) => Number(value || 0);

const parseJson = (value) => {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return {};
  }
};

const getLearnerProgressOverview = async (userId) => {
  const [
    [activitySummary],
    [dailyActivity],
    [conceptProgress],
    [recentActivity],
  ] = await Promise.all([
    db.query(
      `SELECT
         uact.last_seen_at,
         COALESCE(uact.active_seconds_total, 0) AS active_seconds_total,
         COUNT(DISTINCT DATE(uae.created_at)) AS active_days_14d,
         COUNT(uae.event_id) AS events_14d,
         COALESCE(SUM(CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
                            THEN uae.duration_seconds ELSE 0 END), 0) AS tracked_seconds_14d
       FROM users u
       LEFT JOIN user_activity_summary uact
         ON uact.user_id = u.user_id
       LEFT JOIN user_activity_events uae
         ON uae.user_id = u.user_id
        AND uae.created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
       WHERE u.user_id = ?
       GROUP BY u.user_id,
                uact.last_seen_at,
                COALESCE(uact.active_seconds_total, 0)`,
      [userId],
    ),
    db.query(
      `SELECT DATE(created_at) AS activity_date,
              COUNT(*) AS events,
              COALESCE(SUM(duration_seconds), 0) AS duration_seconds
       FROM user_activity_events
       WHERE user_id = ?
         AND created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY)
       GROUP BY DATE(created_at)
       ORDER BY activity_date ASC`,
      [userId],
    ),
    db.query(
      `SELECT
         c.concept_id,
         c.name,
         c.practice_problem_count,
         c.readiness_threshold_percent,
         COALESCE(progress.attempted, 0) AS attempted,
         COALESCE(progress.solved, 0) AS solved,
         COALESCE(progress.skipped, 0) AS skipped,
         COALESCE(progress.recovery_count, 0) AS recovery_count,
         progress.last_attempted_at,
         ucp.completed_at
       FROM concepts c
       JOIN curriculum_levels cl ON cl.level_id = c.level_id
       LEFT JOIN user_concept_progress ucp
         ON ucp.concept_id = c.concept_id
        AND ucp.user_id = ?
       LEFT JOIN (
         SELECT p.concept_id,
                COUNT(DISTINCT upp.problem_id) AS attempted,
                COUNT(DISTINCT CASE WHEN upp.status = 'solved' THEN upp.problem_id END) AS solved,
                COUNT(DISTINCT CASE WHEN upp.status = 'skipped' THEN upp.problem_id END) AS skipped,
                COUNT(DISTINCT CASE WHEN upp.status IN ('skipped', 'attempted') THEN upp.problem_id END) AS recovery_count,
                MAX(upp.last_attempted_at) AS last_attempted_at
         FROM user_practice_progress upp
         JOIN problems p ON p.problem_id = upp.problem_id
         WHERE upp.user_id = ?
           AND p.problem_type = 'practice'
         GROUP BY p.concept_id
       ) progress ON progress.concept_id = c.concept_id
       WHERE c.practice_problem_count > 0
         AND c.is_published = TRUE
       ORDER BY cl.order_num ASC, c.order_num ASC, c.concept_id ASC
       LIMIT 12`,
      [userId, userId],
    ),
    db.query(
      `SELECT event_id, event_type, context, entity_type, entity_id,
              duration_seconds, metadata, created_at
       FROM user_activity_events
       WHERE user_id = ?
       ORDER BY created_at DESC, event_id DESC
       LIMIT 8`,
      [userId],
    ),
  ]);

  return {
    activity: {
      lastSeenAt: activitySummary[0]?.last_seen_at || null,
      activeSecondsTotal: toNumber(activitySummary[0]?.active_seconds_total),
      activeDays14d: toNumber(activitySummary[0]?.active_days_14d),
      events14d: toNumber(activitySummary[0]?.events_14d),
      trackedSeconds14d: toNumber(activitySummary[0]?.tracked_seconds_14d),
      daily: dailyActivity.map((day) => ({
        date: day.activity_date,
        events: toNumber(day.events),
        durationSeconds: toNumber(day.duration_seconds),
      })),
      recent: recentActivity.map((event) => ({
        eventId: event.event_id,
        eventType: event.event_type,
        context: event.context,
        entityType: event.entity_type,
        entityId: event.entity_id,
        durationSeconds: toNumber(event.duration_seconds),
        metadata: parseJson(event.metadata),
        createdAt: event.created_at,
      })),
    },
    concepts: conceptProgress.map((concept) => {
      const total = toNumber(concept.practice_problem_count);
      const solved = toNumber(concept.solved);
      const readinessThreshold = toNumber(concept.readiness_threshold_percent) || 70;
      const readinessPercent = total > 0 ? Math.min(100, Math.round((solved / total) * 100)) : 0;

      return {
        conceptId: concept.concept_id,
        name: concept.name,
        totalPracticeProblems: total,
        attempted: toNumber(concept.attempted),
        solved,
        skipped: toNumber(concept.skipped),
        recoveryCount: toNumber(concept.recovery_count),
        readinessThreshold,
        readinessPercent,
        isReady: readinessPercent >= readinessThreshold,
        completedAt: concept.completed_at,
        lastAttemptedAt: concept.last_attempted_at,
      };
    }),
  };
};

const getActiveMatch = async (userId) => {
  const [sessions] = await db.query(
    `SELECT s.session_id, s.status, s.player1_lives, s.player2_lives,
            s.player1_id, s.player2_id,
            p1.username AS player1_name, p2.username AS player2_name,
            c.name AS concept_name,
            (SELECT COUNT(*) FROM rounds WHERE session_id = s.session_id) AS total_rounds,
            (SELECT COUNT(*) FROM rounds WHERE session_id = s.session_id AND status = 'ended') AS completed_rounds,
            (SELECT round_number FROM rounds WHERE session_id = s.session_id AND status IN ('reading', 'coding', 'waiting') ORDER BY round_number ASC LIMIT 1) AS current_round
     FROM sessions s
     JOIN users p1 ON s.player1_id = p1.user_id
     JOIN users p2 ON s.player2_id = p2.user_id
     LEFT JOIN concepts c ON s.selected_concept_id = c.concept_id
     WHERE s.status = 'active'
       AND (s.player1_id = ? OR s.player2_id = ?)
     LIMIT 1`,
    [userId, userId],
  );

  if (sessions.length === 0) return null;

  const session = sessions[0];
  const isSolo = session.player1_id === userId;

  return {
    sessionId: session.session_id,
    opponent: isSolo
      ? "Practice Mode"
      : session.player1_id === userId
        ? session.player2_name
        : session.player1_name,
    myLives:
      session.player1_id === userId
        ? session.player1_lives
        : session.player2_lives,
    opponentLives:
      session.player1_id === userId
        ? session.player2_lives
        : session.player1_lives,
    currentRound: session.current_round || 1,
    totalRounds: session.total_rounds,
    completedRounds: session.completed_rounds,
    concept: session.concept_name,
    solo: isSolo,
  };
};

const getConceptAnalytics = async (userId) => {
  const [conceptStats] = await db.query(
    `SELECT
        c.concept_id, c.name, c.slug,
        COUNT(DISTINCT s.submission_id) AS total_submissions,
        COUNT(DISTINCT CASE WHEN s.result = 'correct' THEN s.submission_id END) AS correct_submissions,
        ROUND(
          COUNT(DISTINCT CASE WHEN s.result = 'correct' THEN s.submission_id END) * 100.0 /
          NULLIF(COUNT(DISTINCT s.submission_id), 0), 1
        ) AS accuracy,
        COUNT(DISTINCT r.round_id) AS rounds_played
     FROM submissions s
     JOIN rounds r ON s.round_id = r.round_id
     JOIN problems p ON r.problem_id = p.problem_id
     JOIN concepts c ON p.concept_id = c.concept_id
     WHERE s.user_id = ?
     GROUP BY c.concept_id, c.name, c.slug
     HAVING total_submissions >= 1
     ORDER BY accuracy ASC`,
    [userId],
  );

  const weakest = conceptStats.find((concept) => concept.total_submissions >= 3);
  let recommendedProblems = [];

  if (weakest) {
    const [problems] = await db.query(
      `SELECT p.problem_id, p.title, p.difficulty
       FROM problems p
       WHERE p.concept_id = ?
         AND p.problem_type = 'practice'
         AND p.problem_id NOT IN (
           SELECT upp.problem_id
           FROM user_practice_progress upp
           WHERE upp.user_id = ? AND upp.status = 'solved'
         )
       ORDER BY FIELD(p.difficulty, 'Easy', 'Medium', 'Hard'), p.order_num ASC
       LIMIT 3`,
      [weakest.concept_id, userId],
    );
    recommendedProblems = problems;
  }

  return {
    concepts: conceptStats,
    weakest: weakest
      ? {
          concept_id: weakest.concept_id,
          name: weakest.name,
          slug: weakest.slug,
          accuracy: weakest.accuracy,
        }
      : null,
    recommendedProblems,
  };
};

const getUserProgressSummary = async (userId, { recoveryItemsPromise } = {}) => {
  const [user, practice, recoveryItems] =
    await Promise.all([
      userIdentityModel.findUserById(userId),
      getPracticeStats(userId),
      recoveryItemsPromise || Promise.resolve(null),
    ]);

  if (!user) return null;

  const progression = progressionService.getProgression(user.total_xp || 0);
  const nextAction = await recommendationService.getUserNextAction({
    userId,
    recoveryItems,
  });

  return {
    totalMatches: user.total_matches || 0,
    wins: user.wins || 0,
    losses: user.losses || 0,
    elo: user.elo || 1200,
    username: user.username,
    email: user.email,
    user_id: user.user_id,
    is_admin: Boolean(user.is_admin),
    admin_role: user.admin_role || (user.is_admin ? "admin" : "user"),
    auth_version: Number(user.auth_version || 0),
    current_streak: user.current_streak || 0,
    longest_streak: user.longest_streak || 0,
    total_xp: progression.totalXp,
    level: progression.level,
    progression,
    nextAction,
    practice,
  };
};

const getDashboardSummary = async (userId) => {
  const recoveryPromise = getDashboardRecovery(userId);
  const [progress, activeMatch, history, recoveryData, conceptData, learnerProgress] = await Promise.all([
    getUserProgressSummary(userId, {
      recoveryItemsPromise: recoveryPromise.then((data) => data.recovery.items),
    }),
    getActiveMatch(userId),
    getDashboardHistory(userId),
    recoveryPromise,
    getDashboardConceptInsights(userId),
    getLearnerProgressOverview(userId),
  ]);

  return {
    progress,
    userProgress: progress,
    activeMatch,
    practice: progress?.practice || null,
    nextAction: progress?.nextAction || null,
    matchHistory: history.matchHistory || [],
    achievements: history.achievements || [],
    recovery: recoveryData.recovery,
    recoveryItems: recoveryData.recovery.items,
    conceptAnalytics: conceptData.conceptAnalytics,
    learnerProgress,
  };
};

const getDashboardHistory = async (userId) => {
  const [matchHistory, achievements] = await Promise.all([
    sessionModel.getUserMatchHistory(userId),
    rewardService.getUserAchievements(userId),
  ]);

  return {
    matchHistory,
    achievements,
  };
};

const getDashboardRecovery = async (userId) => {
  const recovery = await practiceRecoveryService.getRecoveryQueue({ userId, limit: 3 });

  return {
    recovery: {
      items: recovery,
      total: recovery.length,
    },
  };
};

const getDashboardConceptInsights = async (userId) => {
  const conceptAnalytics = await getConceptAnalytics(userId);

  return {
    conceptAnalytics,
  };
};

module.exports = {
  getActiveMatch,
  getConceptAnalytics,
  getDashboardConceptInsights,
  getDashboardHistory,
  getDashboardRecovery,
  getDashboardSummary,
  getLearnerProgressOverview,
  getPracticeStats,
  getUserProgressSummary,
};
