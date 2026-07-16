/**
 * matchController.js
 * ------------------
 * HTTP request handlers for match operations.
 *
 * Arena reliability changes:
 * - Match state now includes serverNow, maxLives, and totalRounds so the
 *   frontend does not depend on client clock assumptions or hardcoded rules.
 * - GET /api/match/active lets the arena recover after browser refresh.
 * - Forfeit responses and socket events use one consistent payload shape for
 *   both winner and loser tabs.
 */

const matchmakingService = require("../services/matchmakingService");
const sessionService = require("../services/sessionService");
const roundService = require("../services/roundService");
const roundModel = require("../models/roundModel");
const settingsModel = require("../models/settingsModel");
const matchReviewService = require("../services/matchReviewService");
const activityService = require("../services/activityService");
const telemetryService = require("../services/telemetryService");
const { AppError } = require("../middleware/errorHandler");

const DEFAULT_MAX_LIVES = 3;
const DEFAULT_TOTAL_ROUNDS = 5;

const getGameRuleMeta = async () => {
  const [maxLives, totalRounds] = await Promise.all([
    settingsModel.getInt("lives_per_player", DEFAULT_MAX_LIVES),
    settingsModel.getInt("rounds_per_match", DEFAULT_TOTAL_ROUNDS),
  ]);

  return {
    maxLives: Number(maxLives || DEFAULT_MAX_LIVES),
    totalRounds: Number(totalRounds || DEFAULT_TOTAL_ROUNDS),
  };
};

const formatArenaProblem = (problem) => {
  if (!problem) return null;
  return {
    problem_id: problem.problem_id,
    problemId: problem.problem_id,
    title: problem.title,
    description: problem.description,
    difficulty: problem.difficulty,
    concept_id: problem.concept_id,
    conceptId: problem.concept_id,
    estimated_time_sec: problem.estimated_time_sec,
    xp_reward: problem.xp_reward,
    points: problem.points,
    tags: problem.tag_names
      ? problem.tag_names.split(",").map((tag) => tag.trim()).filter(Boolean)
      : [],
  };
};

const formatArenaRound = (round, status, meta = {}) => {
  if (!round) return null;
  return {
    roundId: round.round_id,
    round_id: round.round_id,
    roundNumber: round.round_number,
    round_number: round.round_number,
    sessionId: round.session_id,
    session_id: round.session_id,
    status,
    totalRounds: meta.totalRounds,
    scoring: {
      speedBonusMaxPercent: 20,
      winnerTakesLife: true,
    },
    time: {
      start: round.start_time,
      readingEnd: round.reading_end_time,
      end: round.end_time,
    },
  };
};

const formatArenaSession = (session, userId, meta = {}) => {
  if (!session) return null;
  const isPlayer1 = Number(session.player1_id) === Number(userId);
  const opponentId = isPlayer1 ? session.player2_id : session.player1_id;
  const myLives = isPlayer1 ? session.player1_lives : session.player2_lives;
  const opponentLives = isPlayer1 ? session.player2_lives : session.player1_lives;

  return {
    session_id: session.session_id,
    sessionId: session.session_id,
    status: session.status,
    player1_id: session.player1_id,
    player2_id: session.player2_id,
    player1_lives: session.player1_lives,
    player2_lives: session.player2_lives,
    winner_id: session.winner_id,
    myLives,
    opponentLives,
    opponentId,
    maxLives: meta.maxLives,
    totalRounds: meta.totalRounds,
    solo: session.player1_id === session.player2_id,
  };
};

const mapMatchCreateError = (error) => {
  if (error instanceof AppError) return error;

  if (error?.status && error?.errorCode) {
    return new AppError(error.message, error.status, error.errorCode);
  }

  return new AppError("Failed to create match", 500, "MATCH_CREATE_FAILED");
};

const buildMatchStatePayload = async ({ session, userId }) => {
  const meta = await getGameRuleMeta();
  const activeRound = await roundModel.getActiveRound(session.session_id);

  if (!activeRound) {
    return {
      serverNow: new Date().toISOString(),
      session: formatArenaSession(session, userId, meta),
      round: null,
      problem: null,
      matchStatus: session.status === "completed" ? "completed" : "no_active_round",
      meta,
    };
  }

  let roundForDisplay = activeRound;

  if (activeRound.status === "waiting") {
    if (session.status === "completed") {
      return {
        serverNow: new Date().toISOString(),
        session: formatArenaSession(session, userId, meta),
        round: null,
        problem: null,
        matchStatus: "completed",
        meta,
      };
    }

    console.log(`🔄 Starting round ${activeRound.round_id} on first arena fetch`);
    await roundModel.startRound(activeRound.round_id);
    roundService.scheduleRoundPhases(activeRound.round_id);
    roundForDisplay = await roundModel.getById(activeRound.round_id);
  }

  const roundData = await roundService.getRoundWithProblem(roundForDisplay.round_id);
  const currentState = roundService.getRoundState(roundForDisplay);

  return {
    serverNow: new Date().toISOString(),
    session: formatArenaSession(session, userId, meta),
    round: formatArenaRound(roundForDisplay, currentState, meta),
    problem: formatArenaProblem(roundData?.problem),
    matchStatus: session.status,
    meta,
  };
};

// ==============================
// Match Creation
// ==============================

const createMatch = async (req, res, next) => {
  const requestStartedAt = Date.now();
  const userId = req.user?.userId;
  const { opponentId, mode, conceptId } = req.body || {};

  try {
    if (!userId) {
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    }

    let session;

    if (mode === "solo") {
      const result = await matchmakingService.createSoloMatch(userId, conceptId || null);
      session = result.session;
    } else if (opponentId) {
      if (Number(opponentId) === Number(userId)) {
        throw new AppError(
          "Competitive matches require two different players",
          400,
          "SELF_MATCH_NOT_ALLOWED",
        );
      }

      const result = await matchmakingService.createCompetitiveMatch(
        userId,
        opponentId,
        conceptId || null,
      );
      session = result.session;
    } else {
      throw new AppError(
        "Opponent ID is required for competitive mode",
        400,
        "MISSING_OPPONENT",
      );
    }

    const firstRound = await roundService.startNextRound(session.session_id);
    const fullSession = await sessionService.getById(session.session_id);
    await activityService.recordEvent({
      req,
      userId,
      eventType: "arena_match_created",
      context: "arena",
      entityType: "session",
      entityId: session.session_id,
      metadata: {
        mode: mode === "solo" ? "solo" : "competitive",
        conceptId: conceptId || null,
      },
    });
    await telemetryService.recordTiming({
      eventType: telemetryService.METRIC_EVENTS.matchCreation,
      context: "arena",
      entityType: "session",
      entityId: session.session_id,
      userId,
      sessionId: session.session_id,
      roundId: firstRound?.round_id,
      durationMs: Date.now() - requestStartedAt,
      status: "success",
      metadata: {
        source: "http",
        mode: mode === "solo" ? "solo" : "competitive",
        conceptId: conceptId || null,
        opponentId: opponentId || null,
      },
    });

    return res.json({
      success: true,
      data: {
        session: fullSession,
        currentRound: firstRound,
        mode: mode || "competitive",
      },
    });
  } catch (error) {
    await telemetryService.recordTiming({
      eventType: telemetryService.METRIC_EVENTS.matchCreation,
      context: "arena",
      entityType: "session",
      userId,
      durationMs: Date.now() - requestStartedAt,
      status: "error",
      reason: error?.code || error?.errorCode || error?.message,
      metadata: {
        source: "http",
        mode: mode || null,
        conceptId: conceptId || null,
        opponentId: opponentId || null,
      },
    });
    return next(mapMatchCreateError(error));
  }
};

// ==============================
// Active Match Recovery
// ==============================

const getActiveMatch = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    }

    const session = await sessionService.getActiveSessionForUser(userId);
    if (!session) {
      return res.json({ success: true, data: { active: false } });
    }

    const payload = await buildMatchStatePayload({ session, userId });
    await activityService.recordEvent({
      req,
      userId,
      eventType: "arena_rejoined",
      context: "arena",
      entityType: "session",
      entityId: session.session_id,
    });
    return res.json({
      success: true,
      data: {
        active: true,
        sessionId: session.session_id,
        solo: session.player1_id === session.player2_id,
        ...payload,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to recover active match", 500, "ACTIVE_MATCH_FAILED"));
  }
};

// ==============================
// Match State
// ==============================

const getMatchState = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    }

    const session = await sessionService.getById(sessionId);
    if (!session) {
      throw new AppError("Session not found", 404, "SESSION_NOT_FOUND");
    }

    if (session.player1_id !== userId && session.player2_id !== userId) {
      throw new AppError(
        "You are not part of this match",
        403,
        "NOT_PARTICIPANT",
      );
    }

    const payload = await buildMatchStatePayload({ session, userId });
    await activityService.recordEvent({
      req,
      userId,
      eventType: "arena_match_viewed",
      context: "arena",
      entityType: "session",
      entityId: sessionId,
    });
    return res.json({ success: true, data: payload });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to get match state", 500, "MATCH_STATE_FAILED"),
    );
  }
};

// ==============================
// Match Review
// ==============================

const getMatchReview = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    }

    const review = await matchReviewService.getMatchReview({
      sessionId,
      userId,
      isAdmin: Boolean(req.user?.is_admin),
    });

    if (!review) {
      throw new AppError("Session not found", 404, "SESSION_NOT_FOUND");
    }

    if (review.forbidden) {
      throw new AppError(
        "You are not allowed to review this match",
        403,
        "NOT_PARTICIPANT",
      );
    }
    await activityService.recordEvent({
      req,
      userId,
      eventType: "arena_review_viewed",
      context: "arena",
      entityType: "session",
      entityId: sessionId,
    });

    return res.json({ success: true, data: review });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to get match review", 500, "MATCH_REVIEW_FAILED"),
    );
  }
};

// ==============================
// Forfeit
// ==============================

const forfeitMatch = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    }

    const session = await sessionService.getById(sessionId);
    if (!session) {
      throw new AppError("Session not found", 404, "SESSION_NOT_FOUND");
    }

    if (session.player1_id !== userId && session.player2_id !== userId) {
      throw new AppError(
        "You are not part of this match",
        403,
        "NOT_PARTICIPANT",
      );
    }

    if (session.status === "completed") {
      throw new AppError(
        "Match is already completed",
        400,
        "ALREADY_COMPLETED",
      );
    }

    const winnerId =
      session.player1_id === userId ? session.player2_id : session.player1_id;

    await sessionService.endSession(sessionId, winnerId);
    await activityService.recordEvent({
      req,
      userId,
      eventType: "arena_forfeit",
      context: "arena",
      entityType: "session",
      entityId: sessionId,
      metadata: { winnerId },
    });

    const payload = {
      sessionId: Number(sessionId),
      forfeitedBy: userId,
      winnerId,
      loserId: userId,
      matchWinner: winnerId,
      message: "A player forfeited the match.",
    };

    const io = req.app.get("io");
    if (io) {
      io.to(`session:${sessionId}`).emit("match:forfeited", payload);
      // Backward-compatible event for older Arena clients.
      io.to(`session:${sessionId}`).emit("match:opponent_forfeited", payload);
    }

    console.log(`🏳️ Player ${userId} forfeited session ${sessionId}. Winner: ${winnerId}`);

    return res.json({
      success: true,
      message: "Match forfeited",
      data: payload,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to forfeit match", 500, "FORFEIT_FAILED"));
  }
};

module.exports = {
  createMatch,
  getActiveMatch,
  getMatchState,
  getMatchReview,
  forfeitMatch,
};
