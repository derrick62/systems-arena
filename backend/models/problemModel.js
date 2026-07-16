/**
 * problemModel.js
 * ---------------
 * Database operations for coding problems and concepts.
 *
 * Problems are organized by concept (e.g., Arrays, Strings, Loops)
 * and have a difficulty level (Easy, Medium, Hard).
 *
 * @module models/problemModel
 */

const db = require("../config/database");

// ==============================
// Concepts
// ==============================

/**
 * Get a random concept from the database.
 * Used to assign a theme to each match when no specific concept is chosen.
 *
 * @returns {Promise<Object|null>} Random concept or null if none exist
 */
const getRandomConcept = async () => {
  const [rows] = await db.query(
    "SELECT * FROM concepts ORDER BY RAND() LIMIT 1",
  );
  return rows[0] || null;
};

/**
 * Get a specific concept by its ID.
 * Used when a player explicitly selects a concept for a match.
 *
 * @param {number} conceptId - The concept ID to fetch
 * @returns {Promise<Object|null>} Concept object or null if not found
 */
const getConceptById = async (conceptId) => {
  const [rows] = await db.query("SELECT * FROM concepts WHERE concept_id = ?", [
    conceptId,
  ]);
  return rows[0] || null;
};

/**
 * Get all available concepts.
 * Used to populate the concept selector in the lobby.
 *
 * @returns {Promise<Array>} List of all concepts
 */
const getAllConcepts = async () => {
  const [rows] = await db.query("SELECT * FROM concepts ORDER BY name ASC");
  return rows;
};

// ==============================
// Problems
// ==============================

/**
 * Get random problems filtered by concept and difficulty.
 * Used to build the problem set for a match.
 *
 * @param {number} conceptId - The concept ID to filter by
 * @param {string} difficulty - 'Easy', 'Medium', or 'Hard'
 * @param {number} limit - Maximum number of problems to return
 * @returns {Promise<Array>} List of matching problems
 */
const getRandomByDifficulty = async (conceptId, difficulty, limit) => {
  const [rows] = await db.query(
    `SELECT * FROM problems
           WHERE concept_id = ? AND difficulty = ? AND problem_type = 'competitive' AND archived_at IS NULL
         ORDER BY RAND()
         LIMIT ?`,
    [conceptId, difficulty, limit],
  );
  return rows;
};

const getCompetitionReadyByDifficulty = async (
  conceptId,
  difficulty,
  limit,
  excludeIds = [],
) => {
  const excludeClause =
    excludeIds.length > 0
      ? `AND p.problem_id NOT IN (${excludeIds.map(() => "?").join(", ")})`
      : "";
  const params = [conceptId, difficulty, ...excludeIds];

  const [countRows] = await db.query(
    `SELECT COUNT(DISTINCT p.problem_id) AS count
     FROM problems p
     JOIN (
       SELECT problem_id,
              COUNT(*) AS total_tests,
              SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_tests
       FROM test_cases
       GROUP BY problem_id
     ) tc ON p.problem_id = tc.problem_id
     JOIN problem_tags pt ON p.problem_id = pt.problem_id
     WHERE p.concept_id = ?
       AND p.difficulty = ?
       AND p.problem_type = 'competitive'
       AND p.archived_at IS NULL
       AND tc.total_tests > 0
       AND tc.secret_tests > 0
       AND (p.problem_format != 'function' OR p.function_signature IS NOT NULL)
       ${excludeClause}`,
    params,
  );

  const count = Number(countRows[0]?.count || 0);
  if (count === 0) return [];

  const poolSize = Math.min(Math.max(limit * 6, limit), count);
  const offset = Math.max(0, Math.floor(Math.random() * Math.max(count - poolSize + 1, 1)));

  const [rows] = await db.query(
    `SELECT DISTINCT p.*,
            COALESCE(tags.tag_names, '') AS tag_names,
            tc.total_tests,
            tc.secret_tests
     FROM problems p
     JOIN (
       SELECT problem_id,
              COUNT(*) AS total_tests,
              SUM(CASE WHEN is_secret = 1 THEN 1 ELSE 0 END) AS secret_tests
       FROM test_cases
       GROUP BY problem_id
     ) tc ON p.problem_id = tc.problem_id
     JOIN problem_tags pt ON p.problem_id = pt.problem_id
     LEFT JOIN (
       SELECT pt.problem_id, GROUP_CONCAT(t.name ORDER BY pt.is_primary DESC, t.name SEPARATOR ', ') AS tag_names
       FROM problem_tags pt
       JOIN tags t ON pt.tag_id = t.tag_id
       GROUP BY pt.problem_id
     ) tags ON p.problem_id = tags.problem_id
     WHERE p.concept_id = ?
       AND p.difficulty = ?
       AND p.problem_type = 'competitive'
       AND p.archived_at IS NULL
       AND tc.total_tests > 0
       AND tc.secret_tests > 0
       AND (p.problem_format != 'function' OR p.function_signature IS NOT NULL)
       ${excludeClause}
     ORDER BY p.problem_id ASC
     LIMIT ? OFFSET ?`,
    [...params, poolSize, offset],
  );

  return rows.sort(() => Math.random() - 0.5).slice(0, limit);
};

const getRecentCompetitiveProblemIdsForUsers = async (
  conceptId,
  userIds = [],
  limit = 40,
) => {
  const normalizedUserIds = [...new Set(userIds.map(Number).filter(Boolean))];
  if (normalizedUserIds.length === 0) return [];

  const userPlaceholders = normalizedUserIds.map(() => "?").join(", ");
  const [rows] = await db.query(
    `SELECT sp.problem_id,
            MAX(s.created_at) AS last_used_at,
            MAX(sp.session_id) AS last_session_id
     FROM sessions s
     JOIN session_problems sp ON sp.session_id = s.session_id
     JOIN problems p ON p.problem_id = sp.problem_id
     WHERE p.concept_id = ?
       AND p.problem_type = 'competitive'
       AND p.archived_at IS NULL
       AND (s.player1_id IN (${userPlaceholders}) OR s.player2_id IN (${userPlaceholders}))
     GROUP BY sp.problem_id
     ORDER BY last_used_at DESC, last_session_id DESC
     LIMIT ?`,
    [conceptId, ...normalizedUserIds, ...normalizedUserIds, Number(limit)],
  );

  return rows.map((row) => row.problem_id);
};

/**
 * Get a problem by its ID.
 *
 * @param {number} problemId - The problem ID
 * @returns {Promise<Object|null>} Problem object or null
 */
const getById = async (problemId) => {
  const [rows] = await db.query("SELECT * FROM problems WHERE problem_id = ? AND archived_at IS NULL", [
    problemId,
  ]);
  return rows[0] || null;
};

/**
 * Get all problems in the database.
 *
 * @returns {Promise<Array>} List of all problems
 */
const getAll = async () => {
  const [rows] = await db.query("SELECT * FROM problems WHERE archived_at IS NULL");
  return rows;
};

/**
 * Get all problems for a specific concept.
 *
 * @param {number} conceptId - The concept ID
 * @returns {Promise<Array>} List of problems for the concept
 */
const getByConcept = async (conceptId) => {
  const [rows] = await db.query("SELECT * FROM problems WHERE concept_id = ? AND archived_at IS NULL", [
    conceptId,
  ]);
  return rows;
};

// ==============================
// Test Cases
// ==============================

/**
 * Get all test cases for a problem.
 * Test cases are used by the execution engine to verify solutions.
 *
 * @param {number} problemId - The problem ID
 * @returns {Promise<Array>} List of test cases with input_data and expected_output
 */
const getTestCases = async (problemId) => {
  const [rows] = await db.query(
    "SELECT * FROM test_cases WHERE problem_id = ?",
    [problemId],
  );
  return rows;
};

/**
 * Get all concepts with problem counts.
 * Used by the lobby to show available concepts for challenges.
 *
 * @returns {Promise<Array>} Concepts with problem_count
 */
const getConceptsWithCount = async () => {
  const [rows] = await db.query(
    `SELECT c.concept_id, c.name, c.description,
                COUNT(p.problem_id) AS problem_count
         FROM concepts c
         LEFT JOIN problems p ON c.concept_id = p.concept_id AND p.archived_at IS NULL
         GROUP BY c.concept_id, c.name, c.description
         ORDER BY c.name ASC`,
  );
  return rows;
};
// ==============================
// Exports
// ==============================

module.exports = {
  getRandomConcept,
  getConceptById,
  getAllConcepts,
  getRandomByDifficulty,
  getCompetitionReadyByDifficulty,
  getById,
  getAll,
  getByConcept,
  getTestCases,
  getConceptsWithCount,
  getRecentCompetitiveProblemIdsForUsers,
};
