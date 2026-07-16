/**
 * sessionService.js
 * -----------------
 * Manages the complete lifecycle of a game session (match).
 */

const db = require("../config/database");
const sessionModel = require("../models/sessionModel");
const roundModel = require("../models/roundModel");
const problemService = require("./problemService");
const userIdentityModel = require("../models/userIdentityModel");
const userProgressSummaryModel = require("../models/userProgressSummaryModel");
const rewardService = require("./rewardService");
const notificationService = require("./notificationService");

const ELO_K_FACTOR = 32;
const ELO_DEFAULT = 1200;

const createSessionError = (message, status, errorCode, metadata = {}) =>
  Object.assign(new Error(message), { status, errorCode, ...metadata });

// ==============================
// Session Creation
// ==============================

const createSession = async (player1, player2, conceptId = null) => {
  const player1Id = Number(player1);
  const player2Id = Number(player2);

  if (!player1Id || !player2Id) {
    throw createSessionError("Both players are required to create a session.", 400, "MISSING_PLAYERS");
  }

  const participantIds = Array.from(new Set([player1Id, player2Id])).sort((a, b) => a - b);

  const placeholders = participantIds.map(() => "?").join(",");
  const [existingUsers] = await db.query(
    `SELECT user_id FROM users WHERE user_id IN (${placeholders})`,
    participantIds,
  );

  if (existingUsers.length !== participantIds.length) {
    throw createSessionError("One or more players could not be found.", 404, "PLAYER_NOT_FOUND");
  }

  const existingActiveSessions = await sessionModel.getActiveSessionsForUsers(participantIds);

  if (existingActiveSessions.length > 0) {
    throw createSessionError(
      "One of these players is already in an active match.",
      409,
      "ACTIVE_SESSION_EXISTS",
      { activeSessionId: existingActiveSessions[0].session_id },
    );
  }

  let concept;

  if (conceptId) {
    const conceptModel = require("../models/conceptModel");
    concept = await conceptModel.getById(conceptId);
    if (!concept) {
      concept = await problemService.getRandomConcept();
    }
  } else {
    concept = await problemService.getRandomConcept();
  }

  if (!concept) {
    throw createSessionError(
      "No coding challenges available. Please contact support.",
      500,
      "NO_CONCEPTS",
    );
  }

  const problems = await problemService.getProblemsForMatch(
    concept.concept_id,
    participantIds,
  );
  if (!problems || problems.length < 5) {
    throw createSessionError(
      "Not enough competition-ready problems for this topic. Please choose another topic or ask an admin to add tests, secret cases, and tags.",
      409,
      "NOT_ENOUGH_READY_PROBLEMS",
    );
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Lock participant user rows to serialize concurrent match creation for
    // the same player across sockets, tabs, HTTP endpoints, and challenge races.
    const [lockedUsers] = await connection.query(
      `SELECT user_id FROM users WHERE user_id IN (${placeholders}) FOR UPDATE`,
      participantIds,
    );

    if (lockedUsers.length !== participantIds.length) {
      throw createSessionError("One or more players could not be found.", 404, "PLAYER_NOT_FOUND");
    }

    const activeSessions = await sessionModel.getActiveSessionsForUsersWithConnection(
      connection,
      participantIds,
    );

    if (activeSessions.length > 0) {
      throw createSessionError(
        "One of these players is already in an active match.",
        409,
        "ACTIVE_SESSION_EXISTS",
        { activeSessionId: activeSessions[0].session_id },
      );
    }

    const session = await sessionModel.createWithConnection(connection, {
      player1_id: player1Id,
      player2_id: player2Id,
      concept_id: concept.concept_id,
    });

    await sessionModel.storeSessionProblemsWithConnection(
      connection,
      session.session_id,
      problems,
    );

    for (let i = 0; i < problems.length; i++) {
      await sessionModel.createRoundWithConnection(connection, {
        session_id: session.session_id,
        round_number: i + 1,
        problem_id: problems[i].problem_id,
        status: "waiting",
      });
    }

    await connection.commit();

    console.log(
      `📋 Session ${session.session_id} created: Player ${player1Id} vs Player ${player2Id}`,
    );
    console.log(`   Concept: ${concept.name}, Problems: ${problems.length}`);

    return await sessionModel.getById(session.session_id);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

const updateLives = async (sessionId, winnerId) => {
  const session = await sessionModel.getById(sessionId);
  if (!session) {
    console.error(`❌ Cannot update lives: Session ${sessionId} not found`);
    return;
  }
  if (session.player1_id === winnerId) {
    await sessionModel.decreasePlayer2Life(sessionId);
  } else {
    await sessionModel.decreasePlayer1Life(sessionId);
  }
};

const deductLife = async (sessionId, playerId) => {
  const session = await sessionModel.getById(sessionId);
  if (!session) {
    console.error(`❌ Cannot deduct life: Session ${sessionId} not found`);
    return;
  }
  if (session.player1_id === playerId) {
    await sessionModel.decreasePlayer1Life(sessionId);
  } else if (session.player2_id === playerId) {
    await sessionModel.decreasePlayer2Life(sessionId);
  }
};

// ==============================
// ELO Calculation
// ==============================

const calculateElo = (player1Elo, player2Elo, winnerId, player1Id, player2Id) => {
  const expected1 = 1 / (1 + Math.pow(10, (player2Elo - player1Elo) / 400));
  const expected2 = 1 / (1 + Math.pow(10, (player1Elo - player2Elo) / 400));

  let actual1, actual2;

  if (!winnerId) {
    actual1 = 0.5;
    actual2 = 0.5;
  } else if (winnerId === player1Id) {
    actual1 = 1.0;
    actual2 = 0.0;
  } else if (winnerId === player2Id) {
    actual1 = 0.0;
    actual2 = 1.0;
  } else {
    actual1 = 0.5;
    actual2 = 0.5;
  }

  const player1NewElo = Math.round(player1Elo + ELO_K_FACTOR * (actual1 - expected1));
  const player2NewElo = Math.round(player2Elo + ELO_K_FACTOR * (actual2 - expected2));

  return {
    player1NewElo,
    player2NewElo,
    player1Change: player1NewElo - player1Elo,
    player2Change: player2NewElo - player2Elo,
  };
};

// ==============================
// Session Termination
// ==============================

const endSession = async (sessionId, winnerId) => {
  const finalized = await db.withTransaction(async (connection) => {
    const session = await sessionModel.getByIdWithLock(connection, sessionId);
    if (!session) return null;

    const isSolo = Number(session.player1_id) === Number(session.player2_id);
    if (session.result_finalized_at) {
      return {
        session,
        winnerId: session.winner_id,
        isSolo,
        rewards: [],
        alreadyFinalized: true,
      };
    }

    const normalizedWinnerId = winnerId == null ? null : Number(winnerId);
    if (
      normalizedWinnerId !== null &&
      ![Number(session.player1_id), Number(session.player2_id)].includes(normalizedWinnerId)
    ) {
      throw createSessionError("Winner must be a match participant", 400, "INVALID_WINNER");
    }

    let player1EloChange = 0;
    let player2EloChange = 0;
    const rewardEvents = [];

    if (!isSolo) {
      const participantIds = [session.player1_id, session.player2_id];
      await connection.query(
        "INSERT IGNORE INTO user_stats (user_id) VALUES (?), (?)",
        participantIds,
      );
      const [statsRows] = await connection.query(
        "SELECT * FROM user_stats WHERE user_id IN (?, ?) ORDER BY user_id FOR UPDATE",
        participantIds,
      );
      const statsByUser = new Map(statsRows.map((row) => [Number(row.user_id), row]));
      const player1Stats = statsByUser.get(Number(session.player1_id));
      const player2Stats = statsByUser.get(Number(session.player2_id));
      const eloResult = calculateElo(
        Number(player1Stats?.elo || ELO_DEFAULT),
        Number(player2Stats?.elo || ELO_DEFAULT),
        normalizedWinnerId,
        Number(session.player1_id),
        Number(session.player2_id),
      );
      player1EloChange = eloResult.player1Change;
      player2EloChange = eloResult.player2Change;

      for (const [playerId, stats, elo, eloChange] of [
        [session.player1_id, player1Stats, eloResult.player1NewElo, player1EloChange],
        [session.player2_id, player2Stats, eloResult.player2NewElo, player2EloChange],
      ]) {
        const won = Number(playerId) === normalizedWinnerId;
        const lost = normalizedWinnerId !== null && !won;
        await userProgressSummaryModel.updateUserStats(
          playerId,
          {
            wins: Number(stats?.wins || 0) + (won ? 1 : 0),
            losses: Number(stats?.losses || 0) + (lost ? 1 : 0),
            total_matches: Number(stats?.total_matches || 0) + 1,
            elo,
            elo_change: eloChange,
          },
          connection,
        );

        rewardEvents.push(
          ...(await rewardService.awardCompetitiveMatch({
            userId: playerId,
            sessionId,
            won,
            queryRunner: connection,
          })),
        );

        const matchAchievement = await rewardService.awardAchievement({
          userId: playerId,
          achievementId: rewardService.ACHIEVEMENTS.firstArenaMatch.id,
          sourceType: "session",
          sourceId: sessionId,
          metadata: { sessionId },
          queryRunner: connection,
          notify: false,
        });
        if (matchAchievement) rewardEvents.push(matchAchievement);

        if (won) {
          const winAchievement = await rewardService.awardAchievement({
            userId: playerId,
            achievementId: rewardService.ACHIEVEMENTS.firstArenaWin.id,
            sourceType: "session",
            sourceId: sessionId,
            metadata: { sessionId },
            queryRunner: connection,
            notify: false,
          });
          if (winAchievement) rewardEvents.push(winAchievement);
        }
      }
    }

    await connection.query(
      `UPDATE sessions
       SET status = 'completed', winner_id = ?,
           player1_elo_change = ?, player2_elo_change = ?,
           result_finalized_at = NOW(), finalization_version = 2
       WHERE session_id = ?`,
      [normalizedWinnerId, player1EloChange, player2EloChange, sessionId],
    );

    return { session, winnerId: normalizedWinnerId, isSolo, rewards: rewardEvents };
  });

  if (!finalized) {
    console.error(`Cannot end session: Session ${sessionId} not found`);
    return null;
  }

  const { session, isSolo, rewards: rewardEvents } = finalized;
  winnerId = finalized.winnerId;

  if (finalized.alreadyFinalized) {
    return {
      sessionId,
      winnerId,
      isSolo,
      rewards: [],
      alreadyFinalized: true,
    };
  }

  for (const reward of rewardEvents.filter((event) => event.eventType === "achievement_unlock")) {
    const achievement = Object.values(rewardService.ACHIEVEMENTS).find(
      (candidate) => candidate.id === reward.metadata?.achievementId,
    );
    if (achievement) {
      await notificationService.notifyAchievementUnlocked({
        userId: reward.userId,
        achievement,
        reward,
      });
    }
  }

  if (!isSolo) {
    const [player1, player2] = await Promise.all([
      userIdentityModel.findUserById(session.player1_id),
      userIdentityModel.findUserById(session.player2_id),
    ]);
    const resultForPlayer = (userId) => {
      if (!winnerId) return "Draw";
      return Number(winnerId) === Number(userId) ? "Won" : "Lost";
    };

    await Promise.all([
      notificationService.notifyMatchResult({
        userId: session.player1_id,
        sessionId,
        result: resultForPlayer(session.player1_id),
        opponentName: player2?.username || "Opponent",
        rewards: rewardEvents,
      }),
      notificationService.notifyMatchResult({
        userId: session.player2_id,
        sessionId,
        result: resultForPlayer(session.player2_id),
        opponentName: player1?.username || "Opponent",
        rewards: rewardEvents,
      }),
    ]);
  }

  console.log(
    `🏁 Session ${sessionId} ended. Winner: ${winnerId || "Draw"} | Solo: ${isSolo}`,
  );

  return {
    sessionId,
    winnerId,
    isSolo,
    rewards: rewardEvents,
    alreadyFinalized: Boolean(finalized.alreadyFinalized),
  };
};

const getById = async (sessionId) => await sessionModel.getById(sessionId);

const getActiveSessionForUser = async (userId) =>
  await sessionModel.getActiveSessionForUser(userId);

const hasActiveSession = async (userId) => Boolean(await getActiveSessionForUser(userId));

const recalculateAllStats = async () => {
  console.log("🔄 Recalculating all user stats from sessions...");
  await db.query("UPDATE user_stats SET total_matches = 0, wins = 0, losses = 0");
  await db.query(`
    UPDATE user_stats us
    SET total_matches = (
      SELECT COUNT(*) FROM sessions s
      WHERE s.status = 'completed'
      AND s.player1_id <> s.player2_id
      AND (s.player1_id = us.user_id OR s.player2_id = us.user_id)
    )
  `);
  await db.query(`
    UPDATE user_stats us
    SET wins = (
      SELECT COUNT(*) FROM sessions s
      WHERE s.status = 'completed'
        AND s.player1_id <> s.player2_id
        AND s.winner_id = us.user_id
    )
  `);
  await db.query(`
    UPDATE user_stats us
    SET losses = (
      SELECT COUNT(*) FROM sessions s
      WHERE s.status = 'completed'
        AND s.player1_id <> s.player2_id
        AND s.winner_id IS NOT NULL
        AND s.winner_id <> us.user_id
        AND (s.player1_id = us.user_id OR s.player2_id = us.user_id)
    )
  `);
  console.log("✅ All user stats recalculated successfully");
};

const getByIdWithLock = async (connection, sessionId) => {
  const [rows] = await connection.query(
    "SELECT * FROM sessions WHERE session_id = ? FOR UPDATE",
    [sessionId],
  );
  return rows[0] || null;
};

module.exports = {
  createSession,
  updateLives,
  deductLife,
  endSession,
  getById,
  getActiveSessionForUser,
  hasActiveSession,
  recalculateAllStats,
  getByIdWithLock,
};
