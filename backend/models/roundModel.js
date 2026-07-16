/**
 * roundModel.js
 * -------------
 * Database operations for game rounds.
 *
 * A round represents one coding challenge within a session.
 * Each session has multiple rounds (up to 5), each with a different problem.
 *
 * Round statuses:
 *   - waiting: Created but not yet started
 *   - reading: Player can see problem but cannot code
 *   - coding:  Player can write and submit code
 *   - ended:   Round is complete (winner, timeout, or no more rounds)
 *
 * Timing is dynamic based on the problem's difficulty and curriculum level.
 * See game_settings table for configuration values.
 *
 * @module models/roundModel
 */

const db = require("../config/database");
const settingsModel = require("./settingsModel");

// ==============================
// Create
// ==============================
/**
 * Create a new round record.
 *
 * @param {Object} data - Round data
 * @param {number} data.session_id - Parent session ID
 * @param {number} data.round_number - Sequential round number (1-5)
 * @param {number} data.problem_id - Assigned problem ID
 * @param {string} [data.status='waiting'] - Initial status
 * @returns {Promise<Object>} Created round object
 */
const create = async (data) => {
  const [result] = await db.query(
    `INSERT INTO rounds (session_id, round_number, problem_id, status)
         VALUES (?, ?, ?, ?)`,
    [
      data.session_id,
      data.round_number,
      data.problem_id,
      data.status || "waiting",
    ],
  );

  return {
    round_id: result.insertId,
    session_id: data.session_id,
    round_number: data.round_number,
    problem_id: data.problem_id,
    status: data.status || "waiting",
  };
};

// ==============================
// Read
// ==============================
/**
 * Get a round by its ID.
 *
 * @param {number} roundId - The round ID
 * @returns {Promise<Object|null>} Round object or null
 */
const getById = async (roundId) => {
  const [rows] = await db.query("SELECT * FROM rounds WHERE round_id = ?", [
    roundId,
  ]);
  return rows[0] || null;
};
/**
 * Get a round with its associated problem data.
 * Used to display the problem to the player in the arena.
 *
 * @param {number} roundId - The round ID
 * @returns {Promise<Object|null>} Round with problem fields, or null
 */
const getWithProblem = async (roundId) => {
  const [rows] = await db.query(
    `SELECT r.*, p.title, p.description, p.difficulty, p.concept_id
     FROM rounds r
     JOIN problems p ON r.problem_id = p.problem_id
     WHERE r.round_id = ?`,
    [roundId],
  );
  return rows[0] || null;
};

/**
 * Get all rounds for a given session.
 *
 * @param {number} sessionId - The session ID
 * @returns {Promise<Array>} List of rounds
 */
const getBySession = async (sessionId) => {
  const [rows] = await db.query(
    `SELECT * FROM rounds WHERE session_id = ? ORDER BY round_number ASC`,
    [sessionId],
  );
  return rows;
};
/**
 * Get the next unplayed round in a session.
 * An unplayed round is one without a winner that hasn't been started.
 *
 * @param {number} sessionId - The session ID
 * @returns {Promise<Object|null>} Next round or null if all rounds played
 */
const getNextRound = async (sessionId) => {
  const [rows] = await db.query(
    `SELECT * FROM rounds 
     WHERE session_id = ? AND winner_id IS NULL AND status != 'ended'
     ORDER BY round_number ASC LIMIT 1`,
    [sessionId],
  );
  return rows[0] || null;
};
/**
 * Get the currently active round in a session.
 * The active round is the one that's not ended.
 *
 * @param {number} sessionId - The session ID
 * @returns {Promise<Object|null>} Active round or null
 */
const getActiveRound = async (sessionId) => {
  const [rows] = await db.query(
    `SELECT * FROM rounds 
     WHERE session_id = ? AND status IN ('reading', 'coding', 'waiting')
     ORDER BY round_number ASC LIMIT 1`,
    [sessionId],
  );
  return rows[0] || null;
};

// ==============================
// Update
// ==============================

/**
 * Initialize a round's timing and set it to 'reading' status.
 *
 * Timing is DYNAMIC based on the problem's difficulty and curriculum level.
 * Formula:
 *   Total Time = Level Base Time × Difficulty Multiplier
 *   Reading Time = Total Time × Reading Percentage / 100
 *
 * @param {number} roundId - The round ID
 */
const startRound = async (roundId) => {
  // --------------------------------------------------
  // Look up the problem's difficulty and concept level
  // --------------------------------------------------
  const [roundInfo] = await db.query(
    `SELECT p.difficulty, c.level_id
     FROM rounds r
     JOIN problems p ON r.problem_id = p.problem_id
     JOIN concepts c ON p.concept_id = c.concept_id
     WHERE r.round_id = ?`,
    [roundId],
  );

  // Default to Level 1 Medium if lookup fails
  const difficulty = roundInfo[0]?.difficulty || "Medium";
  const levelId = roundInfo[0]?.level_id || 1;

  // --------------------------------------------------
  // Fetch timing settings from game_settings
  // --------------------------------------------------
  const baseTime = await settingsModel.getInt(`level_${levelId}_base_time`, 60);
  const readingPct = await settingsModel.getInt(
    `level_${levelId}_reading_pct`,
    18,
  );
  const difficultyMult = await settingsModel.getFloat(
    `difficulty_${difficulty.toLowerCase()}_mult`,
    1.0,
  );

  // --------------------------------------------------
  // Calculate dynamic durations
  // --------------------------------------------------
  const totalSeconds = Math.round(baseTime * difficultyMult);
  const readingSeconds = Math.round((totalSeconds * readingPct) / 100);

  console.log(
    `⏱️  Round ${roundId}: L${levelId} ${difficulty} → ${totalSeconds}s total (${readingSeconds}s reading + ${totalSeconds - readingSeconds}s coding)`,
  );

  // --------------------------------------------------
  // Set the timestamps in the database
  // --------------------------------------------------
  await db.query(
    `UPDATE rounds 
     SET 
       start_time = NOW(),
       reading_end_time = DATE_ADD(NOW(), INTERVAL ? SECOND),
       end_time = DATE_ADD(NOW(), INTERVAL ? SECOND),
       status = 'reading'
     WHERE round_id = ?`,
    [readingSeconds, totalSeconds, roundId],
  );
};
/**
 * Update a round's status.
 *
 * @param {number} roundId - The round ID
 * @param {string} status - New status (reading, coding, ended)
 */
const updateStatus = async (roundId, status) => {
  await db.query("UPDATE rounds SET status = ? WHERE round_id = ?", [
    status,
    roundId,
  ]);
};
/**
 * Set the winner of a round and mark it as ended.
 * Simple update - does not check for existing winner.
 *
 * @param {number} roundId - The round ID
 * @param {number} winnerId - The winner's user ID
 */
const setWinner = async (roundId, winnerId) => {
  await db.query(
    `UPDATE rounds SET winner_id = ?, end_time = NOW() WHERE round_id = ?`,
    [winnerId, roundId],
  );
};
/**
 * Atomically set the winner ONLY if no winner exists yet.
 *
 * This prevents race conditions where two correct submissions
 * arrive at nearly the same time. Only the first one succeeds.
 *
 * @param {number} roundId - The round ID
 * @param {number} winnerId - The winner's user ID
 * @returns {Promise<boolean>} True if this call set the winner, false if already set
 */
const setWinnerIfNotExists = async (roundId, winnerId) => {
  const [result] = await db.query(
    `UPDATE rounds
     SET winner_id = ?, status = 'ended', end_time = NOW()
     WHERE round_id = ? AND winner_id IS NULL`,
    [winnerId, roundId],
  );
    // affectedRows === 1 means we successfully set the winner
  // affectedRows === 0 means someone else already won
  return result.affectedRows === 1;
};

// ==============================
// Transaction-Aware Methods
// ==============================
/**
 * Atomically set the winner ONLY if no winner exists yet - within a transaction.
 * Use within db.withTransaction() for atomic operations.
 *
 * @param {mysql.PoolConnection} connection - Active database connection
 * @param {number} roundId - The round ID
 * @param {number} winnerId - The winner's user ID
 * @returns {Promise<boolean>} True if this call set the winner, false if already set
 */
const setWinnerIfNotExistsWithConnection = async (
  connection,
  roundId,
  winnerId,
) => {
  const [result] = await connection.query(
    `UPDATE rounds
     SET winner_id = ?, status = 'ended', end_time = NOW()
     WHERE round_id = ? AND winner_id IS NULL`,
    [winnerId, roundId],
  );
  return result.affectedRows === 1;
};
/**
 * Get a round with lock for update - within a transaction.
 * Use within db.withTransaction() for atomic operations.
 *
 * @param {mysql.PoolConnection} connection - Active database connection
 * @param {number} roundId - The round ID
 * @returns {Promise<Object|null>} Round object or null
 */
const getByIdWithLock = async (connection, roundId) => {
  const [rows] = await connection.query(
    "SELECT * FROM rounds WHERE round_id = ? FOR UPDATE",
    [roundId],
  );
  return rows[0] || null;
};

// ==============================
// Exports
// ==============================

module.exports = {
  create,
  getById,
  getWithProblem,
  getBySession,
  getNextRound,
  getActiveRound,
  startRound,
  updateStatus,
  setWinner,
  setWinnerIfNotExists,
  setWinnerIfNotExistsWithConnection,
  getByIdWithLock,
};
