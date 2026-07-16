/**
 * matchReviewService.js
 * ---------------------
 * Builds durable match reflection payloads from persisted match data.
 */

const db = require("../config/database");
const recommendationService = require("./recommendationService");

const parseResultData = (value) => {
  if (!value) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
};

const getPlayerSlot = (session, userId) => {
  if (Number(session.player1_id) === Number(userId)) return "player1";
  if (Number(session.player2_id) === Number(userId)) return "player2";
  return null;
};

const formatPlayer = (session, slot) => {
  const prefix = slot === "player1" ? "player1" : "player2";
  return {
    userId: session[`${prefix}_id`],
    username: session[`${prefix}_username`],
    lives: session[`${prefix}_lives`],
    eloChange: session[`${prefix}_elo_change`] || 0,
    won: Number(session.winner_id) === Number(session[`${prefix}_id`]),
  };
};

const formatResult = ({ session, userId }) => {
  if (!session.winner_id) return "Draw";
  return Number(session.winner_id) === Number(userId) ? "Won" : "Lost";
};

const buildFocus = ({ conceptName, result, totals }) => {
  const concept = conceptName || "this arena concept";

  if (totals.rounds === 0) {
    return "Review the result, then choose whether to practice or play again.";
  }

  if (result === "Won" && totals.missed === 0) {
    return `Good pressure test. Keep ${concept} sharp with another arena match or a focused practice round.`;
  }

  if (totals.missed > 0) {
    return `Practice ${concept} before another arena match. Missed rounds show where recovery will help most.`;
  }

  return `Review ${concept}, then return to the arena when you feel ready.`;
};

const getRecommendedPracticeTarget = (rounds, conceptId) => {
  const missed = rounds.find((round) => round.result !== "won");
  const fallback = rounds[0];
  const target = missed || fallback;

  if (!target && !conceptId) return null;

  return {
    conceptId: target?.conceptId || conceptId || null,
    problemId: target?.problemId || null,
    route:
      target?.conceptId || conceptId
        ? `/practice/${target?.conceptId || conceptId}${target?.problemId ? `?problemId=${target.problemId}` : ""}`
        : "/practice",
    label: target?.conceptName
      ? `Practice ${target.conceptName}`
      : "Practice this concept",
  };
};

const getSessionReviewRows = async (sessionId) => {
  const [sessions] = await db.query(
    `SELECT
       s.session_id,
       s.status,
       s.winner_id,
       s.selected_concept_id,
       s.player1_id,
       s.player2_id,
       s.player1_lives,
       s.player2_lives,
       s.player1_elo_change,
       s.player2_elo_change,
       s.created_at,
       p1.username AS player1_username,
       p2.username AS player2_username,
       c.name AS selected_concept_name
     FROM sessions s
     JOIN users p1 ON p1.user_id = s.player1_id
     JOIN users p2 ON p2.user_id = s.player2_id
     LEFT JOIN concepts c ON c.concept_id = s.selected_concept_id
     WHERE s.session_id = ?
     LIMIT 1`,
    [sessionId],
  );

  return sessions[0] || null;
};

const getRoundRows = async (sessionId) => {
  const [rounds] = await db.query(
    `SELECT
       r.round_id,
       r.session_id,
       r.round_number,
       r.problem_id,
       r.winner_id,
       r.status,
       r.start_time,
       r.reading_end_time,
       r.end_time,
       p.title AS problem_title,
       p.difficulty,
       p.concept_id,
       c.name AS concept_name
     FROM rounds r
     JOIN problems p ON p.problem_id = r.problem_id
     LEFT JOIN concepts c ON c.concept_id = p.concept_id
     WHERE r.session_id = ?
     ORDER BY r.round_number ASC, r.round_id ASC`,
    [sessionId],
  );

  return rounds;
};

const getSubmissionRows = async (roundIds) => {
  if (!roundIds.length) return [];
  const placeholders = roundIds.map(() => "?").join(",");
  const [submissions] = await db.query(
    `SELECT
       s.submission_id,
       s.round_id,
       s.user_id,
       s.result,
       s.result_data,
       s.submitted_at,
       u.username
     FROM submissions s
     JOIN users u ON u.user_id = s.user_id
     WHERE s.round_id IN (${placeholders})
     ORDER BY s.round_id ASC, s.submitted_at ASC, s.submission_id ASC`,
    roundIds,
  );

  return submissions;
};

const formatSubmission = (submission) => {
  const resultData = parseResultData(submission.result_data);
  return {
    submissionId: submission.submission_id,
    userId: submission.user_id,
    username: submission.username,
    result: submission.result || resultData?.status || "queued",
    status: resultData?.status || submission.result || "queued",
    submittedAt: submission.submitted_at,
    visibleTestsPassed: resultData?.visibleTestsPassed ?? null,
    totalVisibleTests: resultData?.totalVisibleTests ?? null,
    pointsAwarded: resultData?.pointsAwarded ?? null,
  };
};

const formatRound = ({ round, submissions, userId }) => {
  const userSubmission = submissions.find(
    (submission) => Number(submission.user_id) === Number(userId),
  );
  const opponentSubmission = submissions.find(
    (submission) => Number(submission.user_id) !== Number(userId),
  );

  let result = "missed";
  if (Number(round.winner_id) === Number(userId)) {
    result = "won";
  } else if (round.winner_id) {
    result = "lost";
  } else if (round.status !== "ended") {
    result = "pending";
  }

  const note =
    result === "won"
      ? "You solved this round under pressure."
      : result === "lost"
        ? "Your opponent solved this round first."
        : userSubmission
          ? "No player won this round."
          : "No successful submission was recorded for you in this round.";

  return {
    roundId: round.round_id,
    roundNumber: round.round_number,
    status: round.status,
    result,
    note,
    problemId: round.problem_id,
    problemTitle: round.problem_title,
    difficulty: round.difficulty,
    conceptId: round.concept_id,
    conceptName: round.concept_name,
    winnerId: round.winner_id,
    time: {
      start: round.start_time,
      readingEnd: round.reading_end_time,
      end: round.end_time,
    },
    submissions: submissions.map(formatSubmission),
    userSubmission: userSubmission ? formatSubmission(userSubmission) : null,
    opponentSubmission: opponentSubmission ? formatSubmission(opponentSubmission) : null,
  };
};

const getMatchReview = async ({ sessionId, userId, isAdmin = false }) => {
  const session = await getSessionReviewRows(sessionId);
  if (!session) return null;

  const participant = getPlayerSlot(session, userId);
  if (!participant && !isAdmin) {
    return { forbidden: true };
  }

  const perspectiveUserId = participant
    ? Number(userId)
    : Number(session.player1_id);
  const playerSlot = getPlayerSlot(session, perspectiveUserId) || "player1";
  const opponentSlot = playerSlot === "player1" ? "player2" : "player1";

  const roundRows = await getRoundRows(sessionId);
  const submissionRows = await getSubmissionRows(roundRows.map((round) => round.round_id));
  const submissionsByRound = submissionRows.reduce((groups, submission) => {
    const key = Number(submission.round_id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(submission);
    return groups;
  }, new Map());

  const rounds = roundRows.map((round) =>
    formatRound({
      round,
      submissions: submissionsByRound.get(Number(round.round_id)) || [],
      userId: perspectiveUserId,
    }),
  );

  const totals = {
    rounds: rounds.length,
    cleanSolves: rounds.filter((round) => round.result === "won").length,
    wins: rounds.filter((round) => round.result === "won").length,
    losses: rounds.filter((round) => round.result === "lost").length,
    missed: rounds.filter((round) => round.result === "lost" || round.result === "missed").length,
  };

  const result = formatResult({ session, userId: perspectiveUserId });
  const concept =
    session.selected_concept_name ||
    rounds.find((round) => round.conceptName)?.conceptName ||
    "Arena";

  const recommendedPractice = getRecommendedPracticeTarget(
    rounds,
    session.selected_concept_id,
  );
  const focus = buildFocus({ conceptName: concept, result, totals });
  const nextAction = recommendationService.buildMatchPracticeRecommendation({
    conceptId: recommendedPractice?.conceptId,
    conceptName: concept,
    problemId: recommendedPractice?.problemId,
    reason: focus,
  });

  return {
    sessionId: session.session_id,
    status: session.status,
    result,
    message:
      result === "Won"
        ? "You won this match."
        : result === "Draw"
          ? "This match ended in a draw."
          : "You lost this match.",
    concept,
    conceptId: session.selected_concept_id,
    createdAt: session.created_at,
    winnerId: session.winner_id,
    player: formatPlayer(session, playerSlot),
    opponent: formatPlayer(session, opponentSlot),
    totals,
    rounds,
    focus,
    recommendedPractice,
    nextAction,
  };
};

module.exports = {
  getMatchReview,
};
