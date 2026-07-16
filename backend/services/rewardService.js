/**
 * rewardService.js
 * ----------------
 * Central reward rules for XP and future progression features.
 *
 * ELO remains competitive skill and is handled by sessionService.
 * XP is player progression and is awarded here through idempotent events.
 * Points are performance scoring and can be persisted here as the system grows.
 */

const db = require("../config/database");
const notificationService = require("./notificationService");
const userProgressSummaryModel = require("../models/userProgressSummaryModel");

const REWARD_RULES = Object.freeze({
  practiceSolve: {
    eventType: "practice_solve",
    fallbackXp: 10,
  },
  conceptCompletion: {
    eventType: "concept_completion",
    xp: 100,
  },
  matchCompletion: {
    eventType: "competitive_match_completion",
    xp: 15,
  },
  matchWin: {
    eventType: "competitive_match_win",
    xp: 50,
  },
});

const ACHIEVEMENTS = Object.freeze({
  firstPracticeSolve: {
    id: "first_practice_solve",
    title: "First Clean Solve",
    description: "Solved your first practice problem and started building real problem-solving momentum.",
    xp: 25,
    tier: "starter",
  },
  firstConceptMastered: {
    id: "first_concept_mastered",
    title: "Concept Mastered",
    description: "Completed all practice problems in a concept.",
    xp: 50,
    tier: "learning",
  },
  firstArenaMatch: {
    id: "first_arena_match",
    title: "First Arena Match",
    description: "Completed your first competitive arena match.",
    xp: 25,
    tier: "competitive",
  },
  firstArenaWin: {
    id: "first_arena_win",
    title: "Pressure Solver",
    description: "Won your first competitive arena match under pressure.",
    xp: 75,
    tier: "competitive",
  },
});

const normalizePositiveInt = (value, fallback = 0) => {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return Math.round(number);
};

const parseMetadata = (metadata) => {
  if (!metadata) return {};
  if (typeof metadata === "object") return metadata;
  try {
    return JSON.parse(metadata);
  } catch (error) {
    return {};
  }
};

const stringifyMetadata = (metadata = {}) => JSON.stringify(metadata || {});

const addRewardEvent = async ({
  userId,
  eventKey,
  eventType,
  xpAmount = 0,
  pointsAmount = 0,
  sourceType = null,
  sourceId = null,
  metadata = {},
  queryRunner = null,
}) => {
  const xp = normalizePositiveInt(xpAmount, 0);
  const points = normalizePositiveInt(pointsAmount, 0);

  if (!userId || !eventKey || !eventType || (xp === 0 && points === 0)) {
    return null;
  }

  const writeReward = async (runner) => {
    const [insertResult] = await runner.query(
      `INSERT IGNORE INTO user_reward_events
       (user_id, event_key, event_type, xp_amount, points_amount, source_type, source_id, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        eventKey,
        eventType,
        xp,
        points,
        sourceType,
        sourceId,
        stringifyMetadata(metadata),
      ],
    );

    if (insertResult.affectedRows !== 1) {
      return null;
    }

    if (xp > 0) {
      await userProgressSummaryModel.addXp(userId, xp, runner);
    }

    return {
      userId,
      eventKey,
      eventType,
      xpAmount: xp,
      pointsAmount: points,
      sourceType,
      sourceId,
      metadata,
    };
  };

  return queryRunner
    ? writeReward(queryRunner)
    : db.withTransaction((connection) => writeReward(connection));
};

const awardPracticeSolve = async ({ userId, problem }) => {
  if (!problem?.problem_id) return null;

  return addRewardEvent({
    userId,
    eventKey: `practice_solve:${problem.problem_id}`,
    eventType: REWARD_RULES.practiceSolve.eventType,
    xpAmount: normalizePositiveInt(
      problem.xp_reward,
      REWARD_RULES.practiceSolve.fallbackXp,
    ),
    pointsAmount: normalizePositiveInt(problem.points, 0),
    sourceType: "problem",
    sourceId: problem.problem_id,
    metadata: {
      title: problem.title,
      difficulty: problem.difficulty,
      conceptId: problem.concept_id,
    },
  });
};

const awardConceptCompletion = async ({ userId, conceptId }) => {
  if (!conceptId) return null;

  const reward = await addRewardEvent({
    userId,
    eventKey: `concept_completion:${conceptId}`,
    eventType: REWARD_RULES.conceptCompletion.eventType,
    xpAmount: REWARD_RULES.conceptCompletion.xp,
    sourceType: "concept",
    sourceId: conceptId,
    metadata: { conceptId },
  });

  if (reward) {
    await notificationService.notifyConceptCompleted({
      userId,
      conceptId,
      reward,
    });
  }

  return reward;
};

const awardAchievement = async ({
  userId,
  achievementId,
  sourceType = "achievement",
  sourceId = null,
  metadata = {},
  queryRunner = null,
  notify = true,
}) => {
  const achievement = Object.values(ACHIEVEMENTS).find(
    (candidate) => candidate.id === achievementId,
  );
  if (!achievement || !userId) return null;

  const reward = await addRewardEvent({
    userId,
    eventKey: `achievement:${achievement.id}`,
    eventType: "achievement_unlock",
    xpAmount: achievement.xp,
    sourceType,
    sourceId,
    metadata: {
      achievementId: achievement.id,
      title: achievement.title,
      description: achievement.description,
      tier: achievement.tier,
      ...metadata,
    },
    queryRunner,
  });

  if (reward && notify) {
    await notificationService.notifyAchievementUnlocked({
      userId,
      achievement,
      reward,
    });
  }

  return reward;
};

const awardCompetitiveMatch = async ({
  userId,
  sessionId,
  won = false,
  queryRunner = null,
}) => {
  if (!userId || !sessionId) return [];

  const events = [];
  const completion = await addRewardEvent({
    userId,
    eventKey: `match_completion:${sessionId}`,
    eventType: REWARD_RULES.matchCompletion.eventType,
    xpAmount: REWARD_RULES.matchCompletion.xp,
    sourceType: "session",
    sourceId: sessionId,
    metadata: { won: Boolean(won) },
    queryRunner,
  });
  if (completion) events.push(completion);

  if (won) {
    const win = await addRewardEvent({
      userId,
      eventKey: `match_win:${sessionId}`,
      eventType: REWARD_RULES.matchWin.eventType,
      xpAmount: REWARD_RULES.matchWin.xp,
      sourceType: "session",
      sourceId: sessionId,
      metadata: { won: true },
      queryRunner,
    });
    if (win) events.push(win);
  }

  return events;
};


const getUserAchievements = async (userId) => {
  if (!userId) return [];

  const [rows] = await db.query(
    `SELECT event_id, event_key, xp_amount, points_amount, source_type,
            source_id, metadata, created_at
       FROM user_reward_events
      WHERE user_id = ?
        AND event_type = 'achievement_unlock'
      ORDER BY created_at DESC, event_id DESC`,
    [userId],
  );

  return rows.map((row) => {
    const metadata = parseMetadata(row.metadata);
    return {
      eventId: row.event_id,
      eventKey: row.event_key,
      achievementId: metadata.achievementId || row.event_key.replace("achievement:", ""),
      title: metadata.title || "Achievement Unlocked",
      description: metadata.description || "",
      tier: metadata.tier || "milestone",
      xpAmount: row.xp_amount || 0,
      pointsAmount: row.points_amount || 0,
      sourceType: row.source_type,
      sourceId: row.source_id,
      unlockedAt: row.created_at,
    };
  });
};

module.exports = {
  ACHIEVEMENTS,
  REWARD_RULES,
  addRewardEvent,
  awardAchievement,
  awardPracticeSolve,
  awardConceptCompletion,
  awardCompetitiveMatch,
  getUserAchievements,
};
