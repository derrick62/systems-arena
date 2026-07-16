/**
 * sessionModel.js
 * ---------------
 * Database operations for game sessions (matches).
 */

const db = require("../config/database");

// ==============================
// Create
// ==============================

const create = async (data) => {
  const [result] = await db.query(
    `INSERT INTO sessions (player1_id, player2_id, selected_concept_id)
     VALUES (?, ?, ?)`,
    [data.player1_id, data.player2_id, data.concept_id],
  );
  return { session_id: result.insertId };
};

const createWithConnection = async (connection, data) => {
  const [result] = await connection.query(
    `INSERT INTO sessions (player1_id, player2_id, selected_concept_id)
     VALUES (?, ?, ?)`,
    [data.player1_id, data.player2_id, data.concept_id],
  );
  return { session_id: result.insertId };
};

// ==============================
// Read
// ==============================

const getById = async (sessionId) => {
  const [rows] = await db.query("SELECT * FROM sessions WHERE session_id = ?", [sessionId]);
  return rows[0] || null;
};

const getByIdWithLock = async (connection, sessionId) => {
  const [rows] = await connection.query(
    "SELECT * FROM sessions WHERE session_id = ? FOR UPDATE",
    [sessionId],
  );
  return rows[0] || null;
};

const getActiveSessionForUser = async (userId) => {
  const [rows] = await db.query(
    `SELECT *
     FROM sessions
     WHERE status = 'active'
       AND (player1_id = ? OR player2_id = ?)
     ORDER BY created_at DESC
     LIMIT 1`,
    [userId, userId],
  );
  return rows[0] || null;
};

const getActiveSessionsForUsers = async (userIds) => {
  if (!userIds?.length) return [];
  const placeholders = userIds.map(() => "?").join(",");
  const [rows] = await db.query(
    `SELECT *
     FROM sessions
     WHERE status = 'active'
       AND (player1_id IN (${placeholders}) OR player2_id IN (${placeholders}))
     ORDER BY created_at DESC`,
    [...userIds, ...userIds],
  );
  return rows;
};

const getActiveSessionsForUsersWithConnection = async (connection, userIds) => {
  if (!userIds?.length) return [];
  const placeholders = userIds.map(() => "?").join(",");
  const [rows] = await connection.query(
    `SELECT *
     FROM sessions
     WHERE status = 'active'
       AND (player1_id IN (${placeholders}) OR player2_id IN (${placeholders}))
     FOR UPDATE`,
    [...userIds, ...userIds],
  );
  return rows;
};

const getUserMatchHistory = async (userId, limit = 10) => {
  const [rows] = await db.query(
    `SELECT 
      s.session_id, s.status, s.winner_id, s.created_at,
      s.player1_elo_change, s.player2_elo_change,
      p1.username AS player1_name, p2.username AS player2_name,
      CASE 
        WHEN s.winner_id = ? THEN 'win'
        WHEN s.winner_id IS NULL THEN 'draw'
        ELSE 'loss'
      END AS result
    FROM sessions s
    JOIN users p1 ON s.player1_id = p1.user_id
    JOIN users p2 ON s.player2_id = p2.user_id
    WHERE s.status = 'completed'
    AND (s.player1_id = ? OR s.player2_id = ?)
    ORDER BY s.created_at DESC
    LIMIT ?`,
    [userId, userId, userId, limit],
  );
  return rows;
};

// ==============================
// Update
// ==============================

const decreasePlayer1Life = async (sessionId) => {
  await db.query(
    "UPDATE sessions SET player1_lives = GREATEST(player1_lives - 1, 0) WHERE session_id = ?",
    [sessionId],
  );
};

const decreasePlayer2Life = async (sessionId) => {
  await db.query(
    "UPDATE sessions SET player2_lives = GREATEST(player2_lives - 1, 0) WHERE session_id = ?",
    [sessionId],
  );
};

const endSession = async (sessionId, winnerId) => {
  const [result] = await db.query(
    `UPDATE sessions
     SET status = 'completed', winner_id = ?
     WHERE session_id = ? AND status <> 'completed'`,
    [winnerId, sessionId],
  );
  return result.affectedRows === 1;
};

const setEloChanges = async (sessionId, player1Change, player2Change) => {
  await db.query(
    `UPDATE sessions 
     SET player1_elo_change = ?, player2_elo_change = ?
     WHERE session_id = ?`,
    [player1Change, player2Change, sessionId],
  );
};

const expireSession = async (sessionId) => {
  await db.query("UPDATE sessions SET status = 'completed' WHERE session_id = ?", [sessionId]);
};

// ==============================
// Session Problems / Rounds
// ==============================

const storeSessionProblems = async (sessionId, problems) => {
  for (let i = 0; i < problems.length; i++) {
    await db.query(
      `INSERT INTO session_problems (session_id, round_number, problem_id) VALUES (?, ?, ?)`,
      [sessionId, i + 1, problems[i].problem_id],
    );
  }
};

const storeSessionProblemsWithConnection = async (connection, sessionId, problems) => {
  for (let i = 0; i < problems.length; i++) {
    await connection.query(
      `INSERT INTO session_problems (session_id, round_number, problem_id) VALUES (?, ?, ?)`,
      [sessionId, i + 1, problems[i].problem_id],
    );
  }
};

const createRoundWithConnection = async (connection, data) => {
  const [result] = await connection.query(
    `INSERT INTO rounds (session_id, round_number, problem_id, status)
     VALUES (?, ?, ?, ?)`,
    [data.session_id, data.round_number, data.problem_id, data.status || "waiting"],
  );
  return { round_id: result.insertId };
};

// ==============================
// Transaction-Aware Methods
// ==============================

const deductLifeWithConnection = async (connection, sessionId, playerKey) => {
  const validKeys = ["player1", "player2"];
  if (!validKeys.includes(playerKey)) throw new Error(`Invalid playerKey: ${playerKey}`);
  await connection.query(
    `UPDATE sessions SET ${playerKey}_lives = GREATEST(${playerKey}_lives - 1, 0) WHERE session_id = ?`,
    [sessionId],
  );
};

const deductBothLivesWithConnection = async (connection, sessionId) => {
  await connection.query(
    `UPDATE sessions 
     SET player1_lives = GREATEST(player1_lives - 1, 0),
         player2_lives = GREATEST(player2_lives - 1, 0)
     WHERE session_id = ?`,
    [sessionId],
  );
};

const endSessionWithConnection = async (connection, sessionId, winnerId) => {
  await connection.query(
    `UPDATE sessions SET status = 'completed', winner_id = ? WHERE session_id = ?`,
    [winnerId, sessionId],
  );
};

module.exports = {
  create,
  createWithConnection,
  getById,
  getByIdWithLock,
  getActiveSessionForUser,
  getActiveSessionsForUsers,
  getActiveSessionsForUsersWithConnection,
  getUserMatchHistory,
  decreasePlayer1Life,
  decreasePlayer2Life,
  endSession,
  setEloChanges,
  expireSession,
  storeSessionProblems,
  storeSessionProblemsWithConnection,
  createRoundWithConnection,
  deductLifeWithConnection,
  deductBothLivesWithConnection,
  endSessionWithConnection,
};
