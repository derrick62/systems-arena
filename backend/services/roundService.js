/**
 * roundService.js
 * ---------------
 * Manages the lifecycle of individual game rounds within a session.
 *
 * Each round has three phases:
 *   1. READING - Player sees the problem but cannot code
 *   2. CODING  - Player can write and submit code
 *   3. ENDED   - Round is over (winner, timeout, or completed)
 *
 * Timing is dynamic based on problem difficulty and curriculum level.
 * The roundModel.startRound() function sets the actual timestamps
 * based on game_settings configuration.
 *
 * Critical: endRound() uses database transactions to prevent race conditions
 * between correct submissions and timeout timers.
 *
 * @module services/roundService
 */

const roundModel = require("../models/roundModel");
const sessionService = require("./sessionService");
const db = require("../config/database");
const config = require("../config/env");
const submissionModel = require("../models/submissionModel");

// ==============================
// Concurrent Execution Prevention
// ==============================

/** @type {Map<number, boolean>} */
const processingRounds = new Map();

// ==============================
// Timer Tracking
// ==============================

/** @type {Map<number, {readingTimer: NodeJS.Timeout, endingTimer: NodeJS.Timeout, cancelled: boolean, timeoutGraceUntil: number}>} */
const activeTimers = new Map();

// ==============================
// Socket.io Reference
// ==============================

/** @type {Object|null} */
let ioInstance = null;


/**
 * Set the Socket.io instance for emitting real-time events.
 * Called once from server.js during initialization.
 *
 * @param {Object} io - Socket.io server instance
 */
const setIO = (io) => {
  ioInstance = io;
};

// ==============================
// Round Lifecycle
// ==============================
/**
 * Start the next unplayed round in a session.
 *
 * @param {number} sessionId - The session ID
 * @returns {Promise<Object|null>} The started round, or null if no more rounds
 */
const startNextRound = async (sessionId) => {
  const nextRound = await roundModel.getNextRound(sessionId);
  if (!nextRound) {
    console.log(`📋 No more rounds available for session ${sessionId}`);
    return null;
  }
  await roundModel.startRound(nextRound.round_id);
  scheduleRoundPhases(nextRound.round_id);
  console.log(`🔄 Round ${nextRound.round_number} started for session ${sessionId}`);
  return nextRound;
};

// ==============================
// Phase Scheduling (DYNAMIC TIMING)
// ==============================

/**
 * Schedule automatic phase transitions for a round.
 * Timing is read from the database timestamps set by roundModel.startRound().
 * No hardcoded durations - times vary by difficulty and curriculum level.
 *
 * @param {number} roundId - The round ID
 */
async function scheduleRoundPhases(roundId) {
  if (process.env.ARENA_E2E_DISABLE_ROUND_TIMERS === "1") {
    console.log(`⏸️  Round ${roundId} timers disabled for arena e2e`);
    return;
  }

  // Cancel any existing timers for this round
  const existing = activeTimers.get(roundId);
  if (existing) {
    clearTimeout(existing.readingTimer);
    clearTimeout(existing.endingTimer);
  }

  // Read the round's actual timing from the database
  const round = await roundModel.getById(roundId);
  if (!round || !round.reading_end_time || !round.end_time) {
    console.error(`❌ Cannot schedule phases: Round ${roundId} has no timing data`);
    return;
  }

  const now = new Date();
  const readingEnd = new Date(round.reading_end_time);
  const roundEnd = new Date(round.end_time);

  const readingDurationMs = Math.max(0, readingEnd.getTime() - now.getTime());
  const roundDurationMs = Math.max(0, roundEnd.getTime() - now.getTime());

  console.log(
    `⏱️  Round ${roundId} timers: reading→coding in ${(readingDurationMs / 1000).toFixed(0)}s, round ends in ${(roundDurationMs / 1000).toFixed(0)}s`
  );

  // Timer 1: Transition from reading to coding phase
  const readingTimer = setTimeout(async () => {
    try {
      const currentRound = await roundModel.getById(roundId);
      if (currentRound && currentRound.status === "reading") {
        await roundModel.updateStatus(roundId, "coding");
        console.log(`📖→💻 Round ${roundId}: Reading phase ended, coding started`);
      }
    } catch (err) {
      console.error(`❌ Error transitioning round ${roundId} to coding:`, err.message);
    }
  }, readingDurationMs);

  // Timer 2: Force-end the round when time expires
  const endingTimer = setTimeout(() => handleRoundTimeout(roundId), roundDurationMs);

  activeTimers.set(roundId, {
    readingTimer,
    endingTimer,
    cancelled: false,
    timeoutGraceUntil: roundEnd.getTime() + config.arena.submissionResultGraceMs,
  });
}

function rescheduleRoundTimeout(roundId, delayMs) {
  const timers = activeTimers.get(roundId);
  if (!timers || timers.cancelled) return;

  clearTimeout(timers.endingTimer);
  timers.endingTimer = setTimeout(() => handleRoundTimeout(roundId), delayMs);
}

async function shouldWaitForAcceptedSubmissions(roundId, currentRound) {
  const graceMs = Number(config.arena.submissionResultGraceMs || 0);
  if (graceMs <= 0 || !currentRound?.end_time) return false;

  const pendingCount = await submissionModel.countPendingBeforeDeadline(
    roundId,
    currentRound.end_time,
  );

  if (pendingCount <= 0) return false;

  const timers = activeTimers.get(roundId);
  const graceUntil = timers?.timeoutGraceUntil || new Date(currentRound.end_time).getTime() + graceMs;
  const remainingGraceMs = graceUntil - Date.now();

  if (remainingGraceMs <= 0) {
    console.warn(
      `⏱️  Round ${roundId}: ${pendingCount} accepted submission(s) still pending after grace window`,
    );
    return false;
  }

  const retryMs = Math.max(250, Math.min(1000, remainingGraceMs));
  rescheduleRoundTimeout(roundId, retryMs);
  console.log(
    `⏳ Round ${roundId}: waiting ${retryMs}ms for ${pendingCount} accepted submission(s) before timeout finalization`,
  );
  return true;
}

async function handleRoundTimeout(roundId) {
  try {
    const timers = activeTimers.get(roundId);
    if (!timers || timers.cancelled) {
      console.log(`⏭️  Timeout timer for round ${roundId} was cancelled, skipping`);
      return;
    }

    console.log(`\n⏰ TIMEOUT TIMER FIRED for round ${roundId}`);
    const currentRound = await roundModel.getById(roundId);

    if (currentRound && currentRound.status !== "ended" && !currentRound.winner_id) {
      if (await shouldWaitForAcceptedSubmissions(roundId, currentRound)) return;

      console.log(`  Round status: ${currentRound.status} (not ended yet)`);
      const result = await endRound(roundId, null);
      if (result && ioInstance) {
        ioInstance.to(`session:${result.sessionId}`).emit("match:round_ended", result);
        console.log(`  📢 Socket event emitted. matchOver=${result.matchOver}`);
      }
    } else {
      console.log(`  Round ${roundId} already ended or has winner, skipping timeout`);
    }
  } catch (err) {
    console.error(`❌ Error in timeout handler for round ${roundId}:`, err.message);
  }
}

/**
 * Cancel scheduled timers for a round.
 * Called when a round ends early via correct submission.
 *
 * @param {number} roundId - The round ID
 */
const cancelRoundTimers = (roundId) => {
  const timers = activeTimers.get(roundId);
  if (timers) {
    timers.cancelled = true;
    if (timers.readingTimer) clearTimeout(timers.readingTimer);
    if (timers.endingTimer) clearTimeout(timers.endingTimer);
    activeTimers.delete(roundId);
    console.log(`🛑 Timers cancelled for round ${roundId}`);
  }
};

// ==============================
// Round State
// ==============================

/**
 * Get a round along with its associated problem.
 *
 * @param {number} roundId - The round ID
 * @returns {Promise<Object|null>} Round with problem data, or null if not found
 */
const getRoundWithProblem = async (roundId) => {
  const round = await roundModel.getWithProblem(roundId);
  if (!round) return null;
  return {
    round: {
      round_id: round.round_id,
      session_id: round.session_id,
      round_number: round.round_number,
      problem_id: round.problem_id,
      status: round.status,
      start_time: round.start_time,
      reading_end_time: round.reading_end_time,
      end_time: round.end_time,
      winner_id: round.winner_id,
    },
    problem: {
      problem_id: round.problem_id,
      title: round.title,
      description: round.description,
      difficulty: round.difficulty,
      concept_id: round.concept_id,
            xp_reward: round.xp_reward,
      points: round.points,
      tag_names: round.tag_names || "",
    },
  };
};

/**
 * Determine the authoritative phase of a round based on current time.
 *
 * @param {Object} round - Round object with reading_end_time and end_time
 * @returns {string} "reading" | "coding" | "ended"
 */
const getRoundState = (round) => {
  const now = new Date();
  const readingEnd = new Date(round.reading_end_time);
  const endTime = new Date(round.end_time);
  if (now < readingEnd) return "reading";
  if (now < endTime) return "coding";
  return "ended";
};

// ==============================
// Round Completion (TRANSACTION-SAFE)
// ==============================

/**
 * End a round and handle the consequences.
 *
 * CRITICAL: This function uses database transactions to prevent race conditions.
 * Only ONE caller can modify the round and session at a time.
 *
 * Flow:
 *   1. Guard: prevent concurrent calls for same round (in-memory)
 *   2. Transaction: lock round row, lock session row
 *   3. Update: round status, deduct lives
 *   4. Check: match over?
 *   5. Commit: all changes saved atomically
 *   6. Post-commit: update stats, start next round, emit socket
 *
 * @param {number} roundId - The round ID
 * @param {number|null} winnerId - The winner's user ID, or null for timeout
 * @returns {Promise<Object|null>} Result object with match state, or null if already ended
 */
const endRound = async (roundId, winnerId, outcomeReason = null, score = null) => {
  console.log(
    `\n${"=".repeat(60)}\n📝 endRound() called\n  roundId: ${roundId}\n  winnerId: ${winnerId || "null"}\n  outcome: ${outcomeReason || "auto"}\n${"=".repeat(60)}`
  );

    // --------------------------------------------------
  // Guard: Prevent concurrent calls for the same round
  // --------------------------------------------------
  if (processingRounds.has(roundId)) {
    console.log(`⚠️  Round ${roundId} is already being processed by another caller. Aborting.`);
    return null;
  }
  processingRounds.set(roundId, true);

  try {
        // --------------------------------------------------
    // Execute everything inside a database transaction
    // --------------------------------------------------
    const result = await db.withTransaction(async (connection) => {
            // --------------------------------------------------
      // Step 1: Lock and validate the round
      // --------------------------------------------------
      const round = await roundModel.getByIdWithLock(connection, roundId);
      if (!round) { console.error(`❌ Cannot end round: Round ${roundId} not found`); return null; }
      console.log(`  Round status: ${round.status}, Winner: ${round.winner_id || "none"}`);
      if (round.status === "ended") { console.log(`⚠️  Round ${roundId} is already ended`); return null; }
            // Only skip if the winner is DIFFERENT from the current caller
      if (round.winner_id && round.winner_id !== winnerId) {
        console.log(`⚠️  Round ${roundId} already has different winner ${round.winner_id}`);
        return null;
      }

      const sessionId = round.session_id;
            // --------------------------------------------------
      // Step 2: Lock and validate the session
      // --------------------------------------------------
      const session = await sessionService.getByIdWithLock(connection, sessionId);
      if (!session) { console.error(`❌ Cannot end round: Session ${sessionId} not found`); return null; }

      const isSolo = session.player1_id === session.player2_id;
      console.log(`  Mode: ${isSolo ? "🧘 SOLO" : "⚔️ COMPETITIVE"}`);
      console.log(`  Before: P1=${session.player1_lives}❤️  P2=${session.player2_lives}❤️`);

      // --------------------------------------------------
      // Step 3: Update round status and deduct lives
      // --------------------------------------------------
      if (!winnerId) {
        console.log(`  [OUTCOME] ${(outcomeReason || "timeout").toUpperCase()}`);
        await connection.query("UPDATE rounds SET status = 'ended', end_time = NOW() WHERE round_id = ?", [roundId]);
        if (isSolo) {
          await connection.query("UPDATE sessions SET player1_lives = GREATEST(player1_lives - 1, 0) WHERE session_id = ?", [sessionId]);
        } else {
          await connection.query(
            `UPDATE sessions SET player1_lives = GREATEST(player1_lives - 1, 0), player2_lives = GREATEST(player2_lives - 1, 0) WHERE session_id = ?`,
            [sessionId]
          );
        }
        cancelRoundTimers(roundId);
      } else {
        console.log(`  [OUTCOME] ✅ CORRECT - User ${winnerId} won`);
        await connection.query("UPDATE rounds SET winner_id = ?, status = 'ended', end_time = NOW() WHERE round_id = ?", [winnerId, roundId]);
        // Deduct life from the loser
        if (session.player1_id === winnerId) {
          await connection.query("UPDATE sessions SET player2_lives = GREATEST(player2_lives - 1, 0) WHERE session_id = ?", [sessionId]);
        } else {
          await connection.query("UPDATE sessions SET player1_lives = GREATEST(player1_lives - 1, 0) WHERE session_id = ?", [sessionId]);
        }
        // Cancel timeout timer since round ended early
        cancelRoundTimers(roundId);
      }

      let scoreReward = null;
      if (winnerId && Number(score?.totalPoints || 0) > 0) {
        const points = Math.round(Number(score.totalPoints));
        const [rewardInsert] = await connection.query(
          `INSERT IGNORE INTO user_reward_events
             (user_id, event_key, event_type, xp_amount, points_amount,
              source_type, source_id, metadata)
           VALUES (?, ?, 'arena_round_score', 0, ?, 'round', ?, ?)`,
          [
            winnerId,
            `arena_round_score:${roundId}`,
            points,
            roundId,
            JSON.stringify({
              sessionId,
              roundId,
              basePoints: Number(score.basePoints || 0),
              speedBonus: Number(score.speedBonus || 0),
              totalPoints: points,
            }),
          ],
        );
        if (rewardInsert.affectedRows === 1) {
          scoreReward = {
            userId: winnerId,
            eventKey: `arena_round_score:${roundId}`,
            eventType: "arena_round_score",
            xpAmount: 0,
            pointsAmount: points,
            sourceType: "round",
            sourceId: roundId,
            metadata: { sessionId, roundId, ...score },
          };
        }
      }
      // --------------------------------------------------
      // Step 4: Get updated session state
      // Use the sessionService helper to fetch the (possibly updated)
      // session. This allows tests to mock sessionService.getByIdWithLock
      // and avoid direct DB queries in unit tests.
      // --------------------------------------------------
      const updatedSession = await sessionService.getByIdWithLock(connection, sessionId);
      console.log(`  After: P1=${updatedSession.player1_lives}❤️  P2=${updatedSession.player2_lives}❤️`);
      // --------------------------------------------------
      // Step 5: Check if match is over
      // --------------------------------------------------
      let matchOver = false;
      let matchWinner = null;

      if (updatedSession.player1_lives <= 0 || updatedSession.player2_lives <= 0) {
        matchOver = true;
        if (winnerId) { matchWinner = winnerId; }
        else {
          matchWinner = isSolo
            ? (updatedSession.player1_lives > 0 ? updatedSession.player1_id : null)
            : (updatedSession.player1_lives > updatedSession.player2_lives ? updatedSession.player1_id
              : updatedSession.player1_lives < updatedSession.player2_lives ? updatedSession.player2_id : null);
        }
        await connection.query("UPDATE sessions SET status = 'completed', winner_id = ? WHERE session_id = ?", [matchWinner, sessionId]);
      } else {
        const [nextRoundRows] = await connection.query(
          `SELECT * FROM rounds WHERE session_id = ? AND winner_id IS NULL AND status != 'ended' ORDER BY round_number ASC LIMIT 1`,
          [sessionId]
        );
        if (nextRoundRows.length === 0) {
          matchOver = true;
          matchWinner = isSolo
            ? (updatedSession.player1_lives > 0 ? updatedSession.player1_id : null)
            : (updatedSession.player1_lives > updatedSession.player2_lives ? updatedSession.player1_id
              : updatedSession.player1_lives < updatedSession.player2_lives ? updatedSession.player2_id : null);
          await connection.query("UPDATE sessions SET status = 'completed', winner_id = ? WHERE session_id = ?", [matchWinner, sessionId]);
        }
      }

      // --------------------------------------------------
      // Return result (transaction will be committed)
      // --------------------------------------------------
      return { roundId, sessionId, winnerId,
        outcome: winnerId ? "correct" : (outcomeReason || (isSolo ? "timeout_solo" : "timeout")),
        roundNumber: round.round_number, player1Lives: updatedSession.player1_lives,
        player2Lives: updatedSession.player2_lives, matchOver, matchWinner, isSolo, scoreReward };
    });
    // --------------------------------------------------
    // Post-transaction: Update stats and start next round
    // These run OUTSIDE the transaction for safety
    // --------------------------------------------------
    if (result && result.matchOver) {
      try {
        const sessionResult = await sessionService.endSession(
          result.sessionId,
          result.matchWinner,
        );
        result.rewards = sessionResult?.rewards || [];
      }
      catch (e) { console.error("❌ Failed to update stats:", e.message); }
    } else if (result && !result.matchOver) {
      const freshSession = await sessionService.getById(result.sessionId);
      if (!freshSession || freshSession.status !== "completed") {
        try { await startNextRound(result.sessionId); }
        catch (e) { console.error("❌ Failed to start next round:", e.message); }
      }
    }
    return result;
  } catch (error) {
    console.error(`❌ Fatal error in endRound for round ${roundId}:`, error);
    return null;
  } finally {
    processingRounds.delete(roundId);
  }
};
// ==============================
// Timer Recovery (Server Restart)
// ==============================

const recoverActiveRounds = async () => {
  console.log("🔄 Checking for active rounds to recover...");
  try {
    const [activeSessions] = await db.query("SELECT session_id FROM sessions WHERE status = 'active'");
    for (const session of activeSessions) {
      const activeRound = await roundModel.getActiveRound(session.session_id);
      if (activeRound) {
        const state = getRoundState(activeRound);
        if (state !== "ended") {
          await scheduleRoundPhases(activeRound.round_id);
        } else if (activeRound.status !== "ended" && !activeRound.winner_id) {
          const graceUntil =
            new Date(activeRound.end_time).getTime() + config.arena.submissionResultGraceMs;
          const endingTimer = setTimeout(
            () => handleRoundTimeout(activeRound.round_id),
            0,
          );

          activeTimers.set(activeRound.round_id, {
            readingTimer: null,
            endingTimer,
            cancelled: false,
            timeoutGraceUntil: graceUntil,
          });
        }
      }
    }
    console.log("✅ Round recovery complete");
  } catch (error) { console.error("❌ Error recovering active rounds:", error.message); }
};
// ==============================
// Exports
// ==============================

module.exports = {
  setIO, startNextRound, getRoundWithProblem, getRoundState,
  endRound, recoverActiveRounds, scheduleRoundPhases, cancelRoundTimers,
};
