/**
 * submissionModel.js
 * ------------------
 * Database operations for official competitive submissions.
 *
 * Important game rule:
 * A row in `submissions` represents an official Submit attempt.
 *
 * Run-console executions must NOT create rows here.
 * Submit creates one official row per user per round.
 *
 * Idempotency does not mean "submit again".
 * Idempotency means "recover the same already-created official submission".
 */

const db = require("../config/database");

// ==============================
// Create
// ==============================

/**
 * Create one official submission record.
 *
 * This should only be called after the service has confirmed:
 * - the round exists
 * - the round is in coding phase
 * - the user has not already submitted for this round
 * - this is not an idempotent retry of an existing submission
 */
const create = async ({
  user_id,
  round_id,
  problem_id = null,
  code,
  result = null,
  idempotency_key = null,
  result_data = null,
}) => {
  const [resultQuery] = await db.query(
    `INSERT INTO submissions
     (user_id, round_id, problem_id, idempotency_key, result_data, code, result, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      user_id,
      round_id,
      problem_id,
      idempotency_key,
      result_data ? JSON.stringify(result_data) : null,
      code,
      result,
    ],
  );

  return resultQuery.insertId;
};

/**
 * Update the result of an already-created official submission.
 *
 * The worker calls this after judging is complete.
 */
const updateResult = async (submissionId, { result, result_data = null }) => {
  await db.query(
    `UPDATE submissions
     SET result = ?, result_data = ?
     WHERE submission_id = ?`,
    [result, result_data ? JSON.stringify(result_data) : null, submissionId],
  );
};

// ==============================
// Read
// ==============================

const getById = async (submissionId) => {
  const [rows] = await db.query(
    `SELECT *
     FROM submissions
     WHERE submission_id = ?
     LIMIT 1`,
    [submissionId],
  );

  return rows[0] || null;
};

/**
 * Get the most recent submission for a user in a specific round.
 */
const getLastSubmission = async (userId, roundId) => {
  const [rows] = await db.query(
    `SELECT *
     FROM submissions
     WHERE user_id = ? AND round_id = ?
     ORDER BY submitted_at DESC
     LIMIT 1`,
    [userId, roundId],
  );

  return rows[0] || null;
};

/**
 * Get all submissions for a round.
 */
const getByRound = async (roundId) => {
  const [rows] = await db.query(
    `SELECT *
     FROM submissions
     WHERE round_id = ?
     ORDER BY submitted_at ASC`,
    [roundId],
  );

  return rows;
};

/**
 * Count accepted official submissions that reached the backend before the
 * round deadline but have not finished judging yet.
 */
const countPendingBeforeDeadline = async (roundId, deadline) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS count
     FROM submissions
     WHERE round_id = ?
       AND result IS NULL
       AND submitted_at <= ?`,
    [roundId, deadline],
  );

  return Number(rows[0]?.count || 0);
};

/**
 * Get all submissions by a specific user.
 */
const getByUser = async (userId) => {
  const [rows] = await db.query(
    `SELECT *
     FROM submissions
     WHERE user_id = ?
     ORDER BY submitted_at DESC`,
    [userId],
  );

  return rows;
};

/**
 * Get the first correct submission for a round.
 */
const getFirstCorrectSubmission = async (roundId) => {
  const [rows] = await db.query(
    `SELECT *
     FROM submissions
     WHERE round_id = ? AND result = 'correct'
     ORDER BY submitted_at ASC
     LIMIT 1`,
    [roundId],
  );

  return rows[0] || null;
};

/**
 * Get submissions for a specific user in a specific round.
 */
const getByRoundAndUser = async (roundId, userId) => {
  const [rows] = await db.query(
    `SELECT *
     FROM submissions
     WHERE round_id = ? AND user_id = ?
     ORDER BY submitted_at ASC`,
    [roundId, userId],
  );

  return rows;
};

// ==============================
// Idempotency Recovery
// ==============================

/**
 * Legacy helper: returns only cached result data.
 *
 * Kept for compatibility, but the service now prefers
 * getSubmissionByIdempotencyKey() because queued submissions may not have
 * result_data yet.
 */
const getByIdempotencyKey = async (key) => {
  const [rows] = await db.query(
    `SELECT result_data
     FROM submissions
     WHERE idempotency_key = ?
     ORDER BY submitted_at DESC
     LIMIT 1`,
    [key],
  );

  if (rows.length === 0) return null;

  if (typeof rows[0].result_data === "string") {
    try {
      return JSON.parse(rows[0].result_data);
    } catch (error) {
      return null;
    }
  }

  return rows[0].result_data;
};

/**
 * Return the full official submission row by idempotency key.
 *
 * This is the clean recovery path:
 * - if the result is done, return the completed result
 * - if the result is still null, recover queued/processing state
 * - never create another submission row for the same attempt
 */
const getSubmissionByIdempotencyKey = async (key) => {
  const [rows] = await db.query(
    `SELECT *
     FROM submissions
     WHERE idempotency_key = ?
     ORDER BY submitted_at DESC
     LIMIT 1`,
    [key],
  );

  return rows[0] || null;
};

/**
 * Deprecated cache helper.
 *
 * Previous versions inserted a separate cache row, but that conflicts with the
 * game rule of one official submission row per user per round.
 *
 * This now updates the existing official submission row instead.
 */
const storeIdempotencyResult = async (userId, roundId, key, resultData) => {
  await db.query(
    `UPDATE submissions
     SET result_data = ?
     WHERE user_id = ? AND round_id = ? AND idempotency_key = ?`,
    [JSON.stringify(resultData), userId, roundId, key],
  );
};

/**
 * Check whether the user has already spent their one official submission
 * attempt for this round.
 *
 * This should be checked AFTER idempotency recovery.
 * That order matters:
 * - same idempotency key should recover the original submission
 * - different second submit should be blocked
 */
const hasUserSubmittedThisRound = async (userId, roundId) => {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS count
     FROM submissions
     WHERE user_id = ? AND round_id = ?`,
    [userId, roundId],
  );

  return Number(rows[0].count || 0) > 0;
};

module.exports = {
  create,
  updateResult,
  getById,
  getLastSubmission,
  getByRound,
  countPendingBeforeDeadline,
  getByUser,
  getFirstCorrectSubmission,
  getByRoundAndUser,
  getByIdempotencyKey,
  getSubmissionByIdempotencyKey,
  storeIdempotencyResult,
  hasUserSubmittedThisRound,
};
