/**
 * recommendationService.js
 * ------------------------
 * Shared deterministic "what should I do next?" contract.
 */

const db = require("../config/database");
const practiceRecoveryService = require("./practiceRecoveryService");

const normalizeRecommendation = ({
  type = "general_practice",
  label = "Continue Practice",
  reason = "Build a stronger practice signal before your next match.",
  target = {},
  route = "/practice",
  priority = 10,
} = {}) => ({
  type,
  label,
  reason,
  target: {
    conceptId: target.conceptId || null,
    problemId: target.problemId || null,
  },
  route,
  priority,
});

const buildRecoveryRecommendation = (item) => {
  if (!item) return null;
  return normalizeRecommendation({
    type: "practice_recovery",
    label: `Recover ${item.conceptName}`,
    reason: item.reason,
    target: {
      conceptId: item.conceptId,
      problemId: item.problemId,
    },
    route: item.route,
    priority: 90,
  });
};

const buildPracticeContinuationRecommendation = (concept) => {
  if (!concept) return null;
  const solved = Number(concept.solved || 0);
  const total = Number(concept.practice_problem_count || 0);
  return normalizeRecommendation({
    type: solved > 0 ? "practice_continue" : "practice_start",
    label: `${solved > 0 ? "Continue" : "Start"} ${concept.name}`,
    reason:
      solved > 0
        ? `${solved}/${total} practice problems solved. Keep building the concept before pressure testing.`
        : "Start the next unlocked concept with focused practice.",
    target: {
      conceptId: concept.concept_id,
    },
    route: `/practice/${concept.concept_id}`,
    priority: solved > 0 ? 70 : 60,
  });
};

const buildMatchPracticeRecommendation = ({ conceptId, conceptName, problemId, reason }) =>
  normalizeRecommendation({
    type: problemId ? "practice_recovery" : "practice_concept",
    label: conceptName ? `Practice ${conceptName}` : "Practice this concept",
    reason:
      reason ||
      "Use this match result to return to the concept before another arena match.",
    target: {
      conceptId,
      problemId,
    },
    route: conceptId ? `/practice/${conceptId}${problemId ? `?problemId=${problemId}` : ""}` : "/practice",
    priority: problemId ? 95 : 75,
  });

const buildGeneralPracticeRecommendation = () =>
  normalizeRecommendation({
    type: "general_practice",
    label: "Continue Practice",
    reason: "Build a stronger practice signal before your next arena match.",
    route: "/practice",
    priority: 10,
  });

const getNextPracticeConcept = async (userId) => {
  const [concepts] = await db.query(
    `SELECT
       c.concept_id,
       c.name,
       c.practice_problem_count,
       COALESCE(ucp.problems_solved, 0) AS solved
     FROM concepts c
     JOIN curriculum_levels cl ON cl.level_id = c.level_id
     LEFT JOIN user_concept_progress ucp
       ON ucp.concept_id = c.concept_id
      AND ucp.user_id = ?
     WHERE c.practice_problem_count > 0
       AND c.is_published = TRUE
     ORDER BY cl.order_num ASC, c.order_num ASC, c.concept_id ASC`,
    [userId],
  );

  return concepts.find(
    (concept) =>
      Number(concept.solved || 0) < Number(concept.practice_problem_count || 0),
  ) || null;
};

const getUserNextAction = async ({ userId, recoveryItems: suppliedRecoveryItems } = {}) => {
  const recoveryItems = suppliedRecoveryItems || await practiceRecoveryService.getRecoveryQueue({
    userId,
    limit: 1,
  });
  const recoveryAction = buildRecoveryRecommendation(recoveryItems[0]);
  if (recoveryAction) return recoveryAction;

  const nextConcept = await getNextPracticeConcept(userId);
  const continuationAction = buildPracticeContinuationRecommendation(nextConcept);
  if (continuationAction) return continuationAction;

  return buildGeneralPracticeRecommendation();
};

module.exports = {
  normalizeRecommendation,
  buildRecoveryRecommendation,
  buildPracticeContinuationRecommendation,
  buildMatchPracticeRecommendation,
  buildGeneralPracticeRecommendation,
  getUserNextAction,
};
