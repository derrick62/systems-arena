/**
 * practiceRecoveryService.js
 * --------------------------
 * Builds a small deterministic queue of practice problems worth revisiting.
 */

const db = require("../config/database");

const HIGH_ATTEMPT_THRESHOLD = 3;

const buildReason = (item) => {
  if (item.status === "skipped") {
    return item.last_skip_reason === "after_attempt"
      ? "You skipped this after trying it. Return slowly and trace the failing case."
      : "You skipped this before solving. It is a good recovery target.";
  }

  if (Number(item.attempts) >= HIGH_ATTEMPT_THRESHOLD) {
    return `This took ${item.attempts} attempts and is still unsolved. Rebuild the logic carefully.`;
  }

  return "You attempted this but have not solved it yet.";
};

const formatRecoveryItem = (item) => ({
  conceptId: item.concept_id,
  conceptName: item.concept_name,
  problemId: item.problem_id,
  problemTitle: item.problem_title,
  difficulty: item.difficulty,
  status: item.status,
  attempts: Number(item.attempts) || 0,
  skipCount: Number(item.skip_count) || 0,
  lastAttemptedAt: item.last_attempted_at,
  reason: buildReason(item),
  route: `/practice/${item.concept_id}?problemId=${item.problem_id}`,
  priority: Number(item.recovery_priority) || 0,
});

const getRecoveryQueue = async ({ userId, limit = 3 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 3, 10));
  const [rows] = await db.query(
    `SELECT
       p.concept_id,
       c.name AS concept_name,
       p.problem_id,
       p.title AS problem_title,
       p.difficulty,
       upp.status,
       upp.attempts,
       upp.skip_count,
       upp.last_skip_reason,
       upp.last_attempted_at,
       CASE
         WHEN upp.status = 'skipped' THEN 100
         WHEN upp.status = 'attempted' AND upp.attempts >= ? THEN 90
         WHEN upp.status = 'attempted' THEN 80
         ELSE 0
       END AS recovery_priority
     FROM user_practice_progress upp
     JOIN problems p ON p.problem_id = upp.problem_id
     JOIN concepts c ON c.concept_id = p.concept_id
     WHERE upp.user_id = ?
       AND p.problem_type = 'practice'
       AND p.archived_at IS NULL
       AND (
         upp.status = 'skipped'
         OR upp.status = 'attempted'
         OR (upp.status <> 'solved' AND upp.attempts >= ?)
       )
     ORDER BY recovery_priority DESC, upp.last_attempted_at DESC, p.order_num ASC, p.problem_id ASC
     LIMIT ?`,
    [HIGH_ATTEMPT_THRESHOLD, userId, HIGH_ATTEMPT_THRESHOLD, safeLimit],
  );

  return rows.map(formatRecoveryItem);
};

module.exports = {
  HIGH_ATTEMPT_THRESHOLD,
  getRecoveryQueue,
};
