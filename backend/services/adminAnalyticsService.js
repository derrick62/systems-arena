const db = require("../config/database");
const rewardAnalyticsService = require("./adminAnalytics/rewardAnalyticsService");
const telemetryService = require("./telemetryService");

const DECISION_TELEMETRY_GAPS = [
  {
    eventType: telemetryService.METRIC_EVENTS.matchCreation,
    message: "match creation latency is not persisted yet",
  },
  {
    eventType: telemetryService.METRIC_EVENTS.socketDeliveryAck,
    message: "socket delivery latency is not persisted yet",
  },
  {
    eventType: telemetryService.METRIC_EVENTS.socketDisconnect,
    message: "disconnect reason counts need explicit event logging",
  },
  {
    eventType: telemetryService.METRIC_EVENTS.practiceSubmitApi,
    message: "practice submit API timings are logged but not yet stored for dashboard aggregation",
  },
];

const buildInstrumentationGaps = (metricCounts = {}) =>
  DECISION_TELEMETRY_GAPS
    .filter((gap) => toNumber(metricCounts[gap.eventType]) === 0)
    .map((gap) => gap.message);

const toNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

const percent = (part, total) => {
  const denominator = Math.max(toNumber(total), 1);
  return Math.round((toNumber(part) / denominator) * 100);
};

const percentile = (values, p) => {
  const sorted = values.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[index]);
};

const parseMetricMetadata = (value) => {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return {};
  }
};

const timingSummary = (rows) => {
  const values = rows.map((row) => row.duration_ms);
  return {
    sampleSize: values.filter((value) => Number.isFinite(Number(value))).length,
    p50: percentile(values, 50),
    p95: percentile(values, 95),
  };
};

const buildOperationalTelemetry = (metricRows = []) => {
  const byEvent = metricRows.reduce((groups, row) => {
    if (!groups[row.event_type]) groups[row.event_type] = [];
    groups[row.event_type].push(row);
    return groups;
  }, {});

  const disconnectReasonMap = new Map();
  for (const row of byEvent[telemetryService.METRIC_EVENTS.socketDisconnect] || []) {
    const reason = row.reason || "unknown";
    disconnectReasonMap.set(reason, (disconnectReasonMap.get(reason) || 0) + 1);
  }

  const practiceProblemMap = new Map();
  const practiceConceptMap = new Map();
  for (const row of byEvent[telemetryService.METRIC_EVENTS.practiceSubmitApi] || []) {
    const metadata = parseMetricMetadata(row.metadata);
    const duration = toNumber(row.duration_ms);
    if (!duration) continue;

    const problemId = row.entity_id || "unknown";
    const problemItem = practiceProblemMap.get(problemId) || {
      problemId,
      conceptId: metadata.conceptId || null,
      title: `Problem ${problemId}`,
      count: 0,
      durations: [],
    };
    problemItem.count += 1;
    problemItem.durations.push(duration);
    practiceProblemMap.set(problemId, problemItem);

    const conceptId = metadata.conceptId || "unknown";
    const conceptItem = practiceConceptMap.get(conceptId) || {
      conceptId,
      count: 0,
      durations: [],
    };
    conceptItem.count += 1;
    conceptItem.durations.push(duration);
    practiceConceptMap.set(conceptId, conceptItem);
  }

  const formatPracticeItem = (item) => ({
    ...item,
    avgMs: Math.round(
      item.durations.reduce((sum, value) => sum + value, 0) /
        Math.max(item.durations.length, 1),
    ),
    p95: percentile(item.durations, 95),
    durations: undefined,
  });

  return {
    matchCreation: timingSummary(byEvent[telemetryService.METRIC_EVENTS.matchCreation] || []),
    socketDelivery: timingSummary(byEvent[telemetryService.METRIC_EVENTS.socketDeliveryAck] || []),
    disconnectReasons: Array.from(disconnectReasonMap.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    slowPracticeByProblem: Array.from(practiceProblemMap.values())
      .map(formatPracticeItem)
      .sort((a, b) => b.p95 - a.p95)
      .slice(0, 6),
    slowPracticeByConcept: Array.from(practiceConceptMap.values())
      .map(formatPracticeItem)
      .sort((a, b) => b.p95 - a.p95)
      .slice(0, 6),
  };
};

const pickStatus = (score) => {
  if (score >= 80) return "healthy";
  if (score >= 60) return "watch";
  if (score >= 35) return "needs_review";
  return "critical";
};

const parseResultData = (value) => {
  if (!value) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
};

const buildConceptStatus = ({ solveRate, skipRate, arenaTransferSuccess, avgAttempts }) => {
  if (skipRate >= 35 || solveRate < 35 || arenaTransferSuccess < 25 || avgAttempts >= 5) {
    return "needs_review";
  }
  if (skipRate >= 20 || solveRate < 55 || arenaTransferSuccess < 45 || avgAttempts >= 3.5) {
    return "watch";
  }
  return "healthy";
};

const buildConceptAction = (status, concept) => {
  if (status === "needs_review") {
    if (toNumber(concept.skipRate) >= 35) return "Review instructions and add a guided bridge problem before independent practice.";
    if (toNumber(concept.arenaTransferSuccess) < 25) return "Add transfer-focused practice before sending learners into Arena.";
    return "Reduce difficulty jump and inspect the highest-friction problems in this concept.";
  }
  if (status === "watch") return "Monitor next cohort and review problems with low first-attempt success.";
  return "Keep current sequence; this concept is behaving within expected range.";
};

const buildProblemStatus = ({ totalAttempts, firstAttemptPassRate, skipRate, hiddenFailureRate, errorRate }) => {
  if (totalAttempts < 5) return "low_sample";
  if (hiddenFailureRate >= 45 || skipRate >= 30 || firstAttemptPassRate < 25 || errorRate >= 45) {
    return "needs_review";
  }
  if (hiddenFailureRate >= 25 || skipRate >= 15 || firstAttemptPassRate < 45 || errorRate >= 25) {
    return "watch";
  }
  return "healthy";
};

const buildProblemAction = (status, problem) => {
  if (status === "low_sample") return "Wait for more attempts before making content decisions.";
  if (status === "needs_review") {
    if (toNumber(problem.hiddenFailureRate) >= 45) return "Inspect hidden tests for harsh edge cases or unclear prompt requirements.";
    if (toNumber(problem.skipRate) >= 30) return "Rewrite the prompt or add scaffolding; learners are opting out.";
    if (toNumber(problem.errorRate) >= 45) return "Check starter code, expected input shape, and syntax guidance.";
    return "Review difficulty, examples, and feedback for this problem.";
  }
  if (status === "watch") return "Compare visible tests against common failed submissions.";
  return "No immediate action needed.";
};

const getProblemAnalytics = async () => {
    const [problems] = await db.query(
      `SELECT 
                p.problem_id, p.title, p.difficulty, p.problem_type,
                p.estimated_time_sec, p.xp_reward, p.points,
                p.learning_goal, p.pattern_type, p.cognitive_level,
                p.hint_level, p.is_assessment, p.variant_group,
                c.name AS concept_name,
                COALESCE(tags.tag_names, '') AS tag_names,
                COUNT(s.submission_id) AS total_attempts,
                SUM(CASE WHEN s.result = 'correct' THEN 1 ELSE 0 END) AS correct_count,
                COUNT(DISTINCT s.user_id) AS unique_users,
                CASE 
                    WHEN COUNT(s.submission_id) > 0 
                    THEN ROUND(SUM(CASE WHEN s.result = 'correct' THEN 1 ELSE 0 END) / COUNT(s.submission_id) * 100, 1)
                    ELSE 0 
                END AS success_rate
             FROM problems p
             LEFT JOIN submissions s ON p.problem_id = s.problem_id
             LEFT JOIN concepts c ON p.concept_id = c.concept_id
             LEFT JOIN (
               SELECT pt.problem_id, GROUP_CONCAT(t.name ORDER BY pt.is_primary DESC, t.name SEPARATOR ', ') AS tag_names
               FROM problem_tags pt
               JOIN tags t ON pt.tag_id = t.tag_id
               GROUP BY pt.problem_id
             ) tags ON p.problem_id = tags.problem_id
             GROUP BY p.problem_id, p.title, p.difficulty, p.problem_type,
                      p.estimated_time_sec, p.xp_reward, p.points,
                      p.learning_goal, p.pattern_type, p.cognitive_level,
                      p.hint_level, p.is_assessment, p.variant_group,
                      c.name, tags.tag_names
             ORDER BY total_attempts DESC`,
    );

  return problems;
};

const getAnalyticsOverview = async () => {
    // Total matches over time (last 7 days)
    const [dailyMatches] = await db.query(
      `SELECT DATE(created_at) AS date, COUNT(*) AS count
             FROM sessions
             WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
             GROUP BY DATE(created_at)
             ORDER BY date ASC`,
    );

    // Submissions by result type
    const [submissionBreakdown] = await db.query(
      `SELECT result, COUNT(*) AS count
             FROM submissions
             GROUP BY result`,
    );

    // Most active users
    const [topUsers] = await db.query(
      `SELECT u.username, COUNT(s.session_id) AS matches_played
             FROM users u
             JOIN sessions s ON (u.user_id = s.player1_id OR u.user_id = s.player2_id)
             WHERE s.status = 'completed'
             GROUP BY u.user_id, u.username
             ORDER BY matches_played DESC
             LIMIT 10`,
    );

    // Average match duration (approximated)
    const [avgMatch] = await db.query(
      `SELECT 
                COUNT(*) AS total_completed,
                ROUND(AVG(TIMESTAMPDIFF(SECOND, created_at, 
                    (SELECT MAX(submitted_at) FROM submissions WHERE round_id IN 
                        (SELECT round_id FROM rounds WHERE session_id = sessions.session_id)
                    )
                )), 0) AS avg_duration_seconds
             FROM sessions
             WHERE status = 'completed'`,
    );

    // Difficulty distribution
    const [difficultyDist] = await db.query(
      `SELECT difficulty, COUNT(*) AS count
             FROM problems
             GROUP BY difficulty`,
    );

  return {
        dailyMatches,
        submissionBreakdown,
        topUsers,
        avgMatchDuration: avgMatch[0]?.avg_duration_seconds || 0,
        totalCompleted: avgMatch[0]?.total_completed || 0,
        difficultyDistribution: difficultyDist,
      };
};

const getDecisionAnalytics = async () => {
    const [
      learningRows,
      conceptRows,
      problemRows,
      arenaRows,
      lastSecondRows,
      interventionRows,
      timingRows,
      telemetryMetricCounts,
      telemetryMetricRows,
    ] = await Promise.all([
      db.query(
        `SELECT
            COUNT(DISTINCT CASE WHEN upp.last_attempted_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN upp.user_id END) AS active_learners_7d,
            COUNT(*) AS practice_engagements,
            SUM(CASE WHEN upp.status = 'solved' THEN 1 ELSE 0 END) AS solved_problems,
            SUM(CASE WHEN upp.status = 'skipped' THEN 1 ELSE 0 END) AS skipped_problems,
            COALESCE(ROUND(AVG(CASE WHEN upp.status = 'solved' THEN upp.attempts END), 1), 0) AS avg_attempts_before_solve,
            SUM(CASE WHEN upp.status <> 'solved' AND upp.attempts >= 3 THEN 1 ELSE 0 END) AS stuck_problem_records,
            (SELECT COUNT(*) FROM user_concept_progress WHERE completed_at IS NOT NULL) AS concept_completions
         FROM user_practice_progress upp`,
      ),
      db.query(
        `SELECT
            c.concept_id,
            c.name,
            c.practice_problem_count,
            c.competitive_problem_count,
            c.readiness_threshold_percent,
            COALESCE(practice.engaged_learners, 0) AS engaged_learners,
            COALESCE(practice.engagements, 0) AS engagements,
            COALESCE(practice.solved, 0) AS solved,
            COALESCE(practice.skipped, 0) AS skipped,
            COALESCE(practice.stuck_records, 0) AS stuck_records,
            COALESCE(practice.avg_attempts, 0) AS avg_attempts,
            COALESCE(practice.time_spent_seconds, 0) AS time_spent_seconds,
            COALESCE(readiness.ready_learners, 0) AS ready_learners,
            COALESCE(readiness.concept_learners, 0) AS concept_learners,
            COALESCE(arena.arena_success_users, 0) AS arena_success_users,
            COALESCE(arena.arena_attempt_users, 0) AS arena_attempt_users
         FROM concepts c
         LEFT JOIN (
           SELECT
             p.concept_id,
             COUNT(DISTINCT upp.user_id) AS engaged_learners,
             COUNT(upp.progress_id) AS engagements,
             SUM(CASE WHEN upp.status = 'solved' THEN 1 ELSE 0 END) AS solved,
             SUM(CASE WHEN upp.status = 'skipped' THEN 1 ELSE 0 END) AS skipped,
             SUM(CASE WHEN upp.status <> 'solved' AND upp.attempts >= 3 THEN 1 ELSE 0 END) AS stuck_records,
             COALESCE(ROUND(AVG(NULLIF(upp.attempts, 0)), 1), 0) AS avg_attempts,
             COALESCE(SUM(upp.time_spent_seconds), 0) AS time_spent_seconds
           FROM problems p
           LEFT JOIN user_practice_progress upp ON upp.problem_id = p.problem_id
           WHERE p.problem_type = 'practice'
             AND p.archived_at IS NULL
           GROUP BY p.concept_id
         ) practice ON practice.concept_id = c.concept_id
         LEFT JOIN (
           SELECT
             ucp.concept_id,
             COUNT(DISTINCT ucp.user_id) AS concept_learners,
             COUNT(DISTINCT CASE
               WHEN ucp.problems_solved >= CEIL(c2.practice_problem_count * c2.readiness_threshold_percent / 100)
               THEN ucp.user_id END
             ) AS ready_learners
           FROM user_concept_progress ucp
           JOIN concepts c2 ON c2.concept_id = ucp.concept_id
           GROUP BY ucp.concept_id
         ) readiness ON readiness.concept_id = c.concept_id
         LEFT JOIN (
           SELECT
             p.concept_id,
             COUNT(DISTINCT CASE WHEN s.result = 'correct' THEN s.user_id END) AS arena_success_users,
             COUNT(DISTINCT s.user_id) AS arena_attempt_users
           FROM problems p
           LEFT JOIN submissions s ON s.problem_id = p.problem_id
           WHERE p.problem_type = 'competitive'
             AND p.archived_at IS NULL
           GROUP BY p.concept_id
         ) arena ON arena.concept_id = c.concept_id
         WHERE c.practice_problem_count > 0 OR c.competitive_problem_count > 0
         ORDER BY engagements DESC, c.name ASC
         LIMIT 30`,
      ),
      db.query(
        `SELECT
            p.problem_id,
            p.title,
            p.problem_type,
            p.difficulty,
            c.name AS concept_name,
            COALESCE(practice.practice_attempts, 0) AS practice_attempts,
            COALESCE(practice.practice_solved, 0) AS practice_solved,
            COALESCE(practice.practice_skipped, 0) AS practice_skipped,
            COALESCE(practice.first_attempt_solves, 0) AS first_attempt_solves,
            COALESCE(arena.arena_attempts, 0) AS arena_attempts,
            COALESCE(arena.arena_correct, 0) AS arena_correct,
            COALESCE(arena.wrong_count, 0) AS wrong_count,
            COALESCE(arena.runtime_error_count, 0) AS runtime_error_count,
            COALESCE(arena.hidden_failures, 0) AS hidden_failures,
            COALESCE(arena.hidden_checked, 0) AS hidden_checked
         FROM problems p
         LEFT JOIN concepts c ON c.concept_id = p.concept_id
         LEFT JOIN (
           SELECT
             problem_id,
             COUNT(progress_id) AS practice_attempts,
             SUM(CASE WHEN status = 'solved' THEN 1 ELSE 0 END) AS practice_solved,
             SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) AS practice_skipped,
             SUM(CASE WHEN attempts = 1 AND status = 'solved' THEN 1 ELSE 0 END) AS first_attempt_solves
           FROM user_practice_progress
           GROUP BY problem_id
         ) practice ON practice.problem_id = p.problem_id
         LEFT JOIN (
           SELECT
             problem_id,
             COUNT(submission_id) AS arena_attempts,
             SUM(CASE WHEN result = 'correct' THEN 1 ELSE 0 END) AS arena_correct,
             SUM(CASE WHEN result = 'wrong' THEN 1 ELSE 0 END) AS wrong_count,
             SUM(CASE WHEN result = 'runtime_error' THEN 1 ELSE 0 END) AS runtime_error_count,
             SUM(CASE
               WHEN result_data IS NOT NULL
                AND JSON_VALID(result_data)
                AND COALESCE(JSON_EXTRACT(result_data, '$.judge.secretTestsTotal'), 0) > 0
                AND COALESCE(JSON_EXTRACT(result_data, '$.judge.secretTestsPassed'), 0)
                    < COALESCE(JSON_EXTRACT(result_data, '$.judge.secretTestsTotal'), 0)
               THEN 1 ELSE 0 END
             ) AS hidden_failures,
             COUNT(CASE
               WHEN result_data IS NOT NULL
                AND JSON_VALID(result_data)
                AND COALESCE(JSON_EXTRACT(result_data, '$.judge.secretTestsTotal'), 0) > 0
               THEN 1 END
             ) AS hidden_checked
           FROM submissions
           GROUP BY problem_id
         ) arena ON arena.problem_id = p.problem_id
         WHERE p.archived_at IS NULL
         HAVING practice_attempts + arena_attempts > 0
         ORDER BY (hidden_failures + practice_skipped + runtime_error_count) DESC,
                  (practice_attempts + arena_attempts) DESC
         LIMIT 40`,
      ),
      db.query(
        `SELECT
            COUNT(*) AS total_matches,
            SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_matches,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_matches,
            SUM(CASE WHEN winner_id IS NULL AND status = 'completed' THEN 1 ELSE 0 END) AS draws,
            COALESCE(ROUND(AVG(TIMESTAMPDIFF(SECOND, created_at, (
              SELECT MAX(r.end_time) FROM rounds r WHERE r.session_id = sessions.session_id
            ))), 0), 0) AS avg_match_seconds
         FROM sessions`,
      ),
      db.query(
        `SELECT
            COUNT(*) AS last_second_submissions,
            SUM(CASE WHEN s.result = 'correct' THEN 1 ELSE 0 END) AS last_second_correct,
            SUM(CASE WHEN r.status = 'ended' AND s.result IS NULL THEN 1 ELSE 0 END) AS last_second_unresolved
         FROM submissions s
         JOIN rounds r ON r.round_id = s.round_id
         WHERE s.submitted_at <= r.end_time
           AND s.submitted_at >= DATE_SUB(r.end_time, INTERVAL 10 SECOND)`,
      ),
      db.query(
        `SELECT
            u.user_id,
            u.username,
            COUNT(upp.progress_id) AS engaged_problems,
            SUM(CASE WHEN upp.status = 'solved' THEN 1 ELSE 0 END) AS solved,
            SUM(CASE WHEN upp.status = 'skipped' THEN 1 ELSE 0 END) AS skipped,
            COALESCE(SUM(CASE WHEN upp.status <> 'solved' THEN upp.attempts ELSE 0 END), 0) AS failed_attempts,
            MAX(upp.last_attempted_at) AS last_activity,
            COUNT(DISTINCT CASE WHEN s.result = 'correct' THEN s.problem_id END) AS arena_correct,
            COUNT(DISTINCT s.problem_id) AS arena_attempted
         FROM users u
         JOIN user_practice_progress upp ON upp.user_id = u.user_id
         LEFT JOIN submissions s ON s.user_id = u.user_id
         GROUP BY u.user_id, u.username
         HAVING failed_attempts >= 4 OR skipped >= 2 OR DATEDIFF(NOW(), last_activity) >= 7
         ORDER BY failed_attempts DESC, skipped DESC, last_activity ASC
         LIMIT 20`,
      ),
      db.query(
        `SELECT
            s.submission_id,
            s.problem_id,
            p.title,
            s.result_data
         FROM submissions s
         LEFT JOIN problems p ON p.problem_id = s.problem_id
         WHERE s.result_data IS NOT NULL
         ORDER BY s.submitted_at DESC
         LIMIT 500`,
      ),
      telemetryService.getMetricCounts(
        DECISION_TELEMETRY_GAPS.map((gap) => gap.eventType),
      ),
      telemetryService.getRecentMetrics(
        DECISION_TELEMETRY_GAPS.map((gap) => gap.eventType),
        1500,
      ),
    ]);

    const learning = learningRows[0][0] || {};
    const practiceEngagements = toNumber(learning.practice_engagements);
    const learningSolveRate = percent(learning.solved_problems, practiceEngagements);
    const learningSkipRate = percent(learning.skipped_problems, practiceEngagements);
    const learningStatus = pickStatus(
      learningSolveRate - Math.min(30, learningSkipRate) - Math.min(25, toNumber(learning.stuck_problem_records)),
    );

    const conceptDiagnostics = conceptRows[0].map((row) => {
      const engagements = toNumber(row.engagements);
      const solveRate = percent(row.solved, engagements);
      const skipRate = percent(row.skipped, engagements);
      const readinessRate = percent(row.ready_learners, row.concept_learners);
      const arenaTransferSuccess = percent(row.arena_success_users, row.arena_attempt_users);
      const avgAttempts = toNumber(row.avg_attempts);
      const status = buildConceptStatus({
        solveRate,
        skipRate,
        arenaTransferSuccess,
        avgAttempts,
      });

      return {
        conceptId: row.concept_id,
        name: row.name,
        engagedLearners: toNumber(row.engaged_learners),
        solveRate,
        averageAttempts: avgAttempts,
        skipRate,
        timeSpentSeconds: toNumber(row.time_spent_seconds),
        readinessRate,
        arenaTransferSuccess,
        stuckRecords: toNumber(row.stuck_records),
        status,
        action: buildConceptAction(status, {
          skipRate,
          arenaTransferSuccess,
        }),
      };
    });

    const problemQuality = problemRows[0].map((row) => {
      const practiceAttempts = toNumber(row.practice_attempts);
      const arenaAttempts = toNumber(row.arena_attempts);
      const totalAttempts = practiceAttempts + arenaAttempts;
      const firstAttemptPassRate = percent(row.first_attempt_solves, practiceAttempts);
      const skipRate = percent(row.practice_skipped, practiceAttempts);
      const wrongAnswerRate = percent(row.wrong_count, arenaAttempts);
      const errorRate = percent(row.runtime_error_count, arenaAttempts);
      const hiddenFailureRate = percent(row.hidden_failures, row.hidden_checked);
      const status = buildProblemStatus({
        totalAttempts,
        firstAttemptPassRate,
        skipRate,
        hiddenFailureRate,
        errorRate,
      });

      return {
        problemId: row.problem_id,
        title: row.title,
        conceptName: row.concept_name,
        problemType: row.problem_type,
        difficulty: row.difficulty,
        totalAttempts,
        firstAttemptPassRate,
        wrongAnswerRate,
        runtimeErrorRate: errorRate,
        hiddenFailureRate,
        skipRate,
        status,
        action: buildProblemAction(status, { hiddenFailureRate, skipRate, errorRate }),
      };
    });

    const parsedTimings = timingRows[0]
      .map((row) => ({
        row,
        data: parseResultData(row.result_data),
      }))
      .filter(({ data }) => data);

    const queueValues = parsedTimings.map(({ data }) => data.queueMs);
    const executionValues = parsedTimings.map(({ data }) => data.executionMs);
    const runnerValues = parsedTimings.map(({ data }) => data.judge?.timings?.runnerRoundTripMs);
    const compileValues = parsedTimings.map(({ data }) => data.judge?.timings?.compileMs);
    const runValues = parsedTimings.map(({ data }) => data.judge?.timings?.runMs);

    const problemTimingMap = new Map();
    for (const { row, data } of parsedTimings) {
      const executionMs = toNumber(data.executionMs);
      if (!executionMs) continue;
      const item = problemTimingMap.get(row.problem_id) || {
        problemId: row.problem_id,
        title: row.title || "Unknown problem",
        count: 0,
        totalExecutionMs: 0,
      };
      item.count += 1;
      item.totalExecutionMs += executionMs;
      problemTimingMap.set(row.problem_id, item);
    }

    const slowestProblems = Array.from(problemTimingMap.values())
      .map((item) => ({
        ...item,
        avgExecutionMs: Math.round(item.totalExecutionMs / Math.max(item.count, 1)),
      }))
      .sort((a, b) => b.avgExecutionMs - a.avgExecutionMs)
      .slice(0, 8);

    const arena = arenaRows[0][0] || {};
    const lastSecond = lastSecondRows[0][0] || {};
    const queueP95 = percentile(queueValues, 95);
    const executionP95 = percentile(executionValues, 95);
    const arenaStatus =
      queueP95 > 3000 || executionP95 > 8000 || toNumber(lastSecond.last_second_unresolved) > 0
        ? "needs_review"
        : "healthy";

    const interventions = interventionRows[0].map((row) => {
      const arenaAttempted = toNumber(row.arena_attempted);
      const arenaSuccessRate = percent(row.arena_correct, arenaAttempted);
      const reasons = [];
      if (toNumber(row.failed_attempts) >= 4) reasons.push("many failed attempts");
      if (toNumber(row.skipped) >= 2) reasons.push("repeated skips");
      if (arenaAttempted > 0 && arenaSuccessRate < 30) reasons.push("low Arena transfer");
      if (row.last_activity) reasons.push(`last active ${new Date(row.last_activity).toISOString().slice(0, 10)}`);

      return {
        userId: row.user_id,
        username: row.username,
        solved: toNumber(row.solved),
        skipped: toNumber(row.skipped),
        failedAttempts: toNumber(row.failed_attempts),
        arenaSuccessRate,
        reasons,
        action:
          toNumber(row.failed_attempts) >= 6
            ? "Assign a guided recovery problem and review recent submissions."
            : "Check the learner's current concept and offer targeted practice.",
      };
    });

    const instrumentationGaps = buildInstrumentationGaps(telemetryMetricCounts);
    const operationalTelemetry = buildOperationalTelemetry(telemetryMetricRows);

  return {
        generatedAt: new Date().toISOString(),
        learningHealth: {
          status: learningStatus,
          activeLearners7d: toNumber(learning.active_learners_7d),
          practiceAttempts: practiceEngagements,
          solvedProblems: toNumber(learning.solved_problems),
          skippedProblems: toNumber(learning.skipped_problems),
          conceptCompletions: toNumber(learning.concept_completions),
          stuckLearners: toNumber(learning.stuck_problem_records),
          avgAttemptsBeforeSolve: toNumber(learning.avg_attempts_before_solve),
          solveRate: learningSolveRate,
          skipRate: learningSkipRate,
          action:
            learningStatus === "healthy"
              ? "Keep monitoring concept-level weak spots."
              : "Prioritize concepts and learners flagged below before adding more content.",
        },
        conceptDiagnostics,
        problemQuality,
        arenaOperations: {
          status: arenaStatus,
          totalMatches: toNumber(arena.total_matches),
          activeMatches: toNumber(arena.active_matches),
          completedMatches: toNumber(arena.completed_matches),
          draws: toNumber(arena.draws),
          avgMatchSeconds: toNumber(arena.avg_match_seconds),
          lastSecondSubmissions: toNumber(lastSecond.last_second_submissions),
          lastSecondCorrect: toNumber(lastSecond.last_second_correct),
          lastSecondUnresolved: toNumber(lastSecond.last_second_unresolved),
          action:
            arenaStatus === "healthy"
              ? "Arena timing looks acceptable from stored data."
              : "Inspect queue/execution p95 and unresolved last-second submissions.",
        },
        learnerInterventions: interventions,
        systemPerformance: {
          status: queueP95 > 3000 || executionP95 > 8000 ? "needs_review" : "watch",
          sampleSize: parsedTimings.length,
          queueMs: { p50: percentile(queueValues, 50), p95: queueP95 },
          executionMs: { p50: percentile(executionValues, 50), p95: executionP95 },
          runnerRoundTripMs: { p50: percentile(runnerValues, 50), p95: percentile(runnerValues, 95) },
          compileMs: { p50: percentile(compileValues, 50), p95: percentile(compileValues, 95) },
          runMs: { p50: percentile(runValues, 50), p95: percentile(runValues, 95) },
          slowestProblems,
          telemetry: operationalTelemetry,
          instrumentationGaps,
          action:
            parsedTimings.length === 0
              ? "Collect more judged submissions with timing payloads."
              : "Use p95 values and slowest problems to choose runner, test, or DB fixes.",
        },
      };
};

const getPracticeAnalytics = async () => {
    // Overall practice stats
    const [overall] = await db.query(
      `SELECT 
                COUNT(DISTINCT user_id) AS active_users,
                COUNT(DISTINCT problem_id) AS problems_attempted,
                SUM(CASE WHEN status = 'solved' THEN 1 ELSE 0 END) AS problems_solved,
                SUM(CASE WHEN status = 'skipped' THEN 1 ELSE 0 END) AS problems_skipped,
                COALESCE(SUM(time_spent_seconds), 0) AS total_time_spent_seconds,
                COALESCE(ROUND(AVG(NULLIF(time_spent_seconds, 0)), 0), 0) AS avg_time_spent_seconds,
                COALESCE(SUM(skip_count), 0) AS total_skips
             FROM user_practice_progress`,
    );

    // Concepts completed
    const [conceptsCompleted] = await db.query(
      "SELECT COUNT(*) AS count FROM user_concept_progress WHERE completed_at IS NOT NULL",
    );

    // Most practiced topics
    const [topTopics] = await db.query(
      `SELECT c.name AS concept_name, COUNT(upp.problem_id) AS attempts,
                    SUM(CASE WHEN upp.status = 'solved' THEN 1 ELSE 0 END) AS solved
             FROM user_practice_progress upp
             JOIN problems p ON upp.problem_id = p.problem_id
             JOIN concepts c ON p.concept_id = c.concept_id
             WHERE p.problem_type = 'practice'
             GROUP BY c.concept_id, c.name
             ORDER BY attempts DESC
             LIMIT 5`,
    );

    // Practice vs competitive problem counts
    const [problemBreakdown] = await db.query(
      `SELECT problem_type, COUNT(*) AS count
             FROM problems
             GROUP BY problem_type`,
    );

    const [struggleSignals] = await db.query(
      `SELECT p.problem_id, p.title, c.name AS concept_name,
              COUNT(upp.progress_id) AS engaged_users,
              SUM(CASE WHEN upp.status = 'solved' THEN 1 ELSE 0 END) AS solved_users,
              SUM(CASE WHEN upp.status = 'skipped' THEN 1 ELSE 0 END) AS skipped_users,
              COALESCE(ROUND(AVG(NULLIF(upp.time_spent_seconds, 0)), 0), 0) AS avg_time_spent_seconds,
              COALESCE(SUM(upp.skip_count), 0) AS skip_events
       FROM problems p
       JOIN concepts c ON p.concept_id = c.concept_id
       LEFT JOIN user_practice_progress upp ON p.problem_id = upp.problem_id
       WHERE p.problem_type = 'practice'
       GROUP BY p.problem_id, p.title, c.name
       HAVING engaged_users > 0
       ORDER BY skip_events DESC, avg_time_spent_seconds DESC
       LIMIT 10`,
    );

  return {
        activeUsers: overall[0].active_users || 0,
        problemsAttempted: overall[0].problems_attempted || 0,
        problemsSolved: overall[0].problems_solved || 0,
        problemsSkipped: overall[0].problems_skipped || 0,
        totalTimeSpentSeconds: overall[0].total_time_spent_seconds || 0,
        avgTimeSpentSeconds: overall[0].avg_time_spent_seconds || 0,
        totalSkips: overall[0].total_skips || 0,
        conceptsCompleted: conceptsCompleted[0].count || 0,
        topTopics,
        problemBreakdown,
        struggleSignals,
      };
};

const getEngagementAnalytics = async () => {
  const [
    activityRows,
    dailyActiveRows,
    retentionRows,
    practiceTimeByConcept,
    solveEfficiencyRows,
    stuckLearners,
    transferRows,
    topActiveLearners,
  ] = await Promise.all([
    db.query(
      `SELECT
          COUNT(DISTINCT CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN uae.user_id END) AS active_learners_7d,
          COUNT(DISTINCT CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN uae.user_id END) AS active_learners_30d,
          COALESCE(SUM(CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN uae.duration_seconds ELSE 0 END), 0) AS active_seconds_7d,
          COUNT(CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN uae.event_id END) AS events_7d,
          COUNT(CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND uae.event_type = 'practice_problem_solved' THEN uae.event_id END) AS solves_7d,
          COUNT(CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND uae.event_type = 'practice_problem_skipped' THEN uae.event_id END) AS skips_7d,
          COUNT(CASE WHEN uae.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) AND uae.event_type = 'arena_match_created' THEN uae.event_id END) AS matches_created_7d
       FROM user_activity_events uae`,
    ),
    db.query(
      `SELECT DATE(created_at) AS date,
              COUNT(DISTINCT user_id) AS active_learners,
              COUNT(*) AS events,
              COALESCE(SUM(duration_seconds), 0) AS active_seconds
       FROM user_activity_events
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
    ),
    db.query(
      `SELECT
          COUNT(CASE WHEN u.created_at <= DATE_SUB(NOW(), INTERVAL 1 DAY) THEN 1 END) AS day1_eligible,
          COUNT(DISTINCT CASE
            WHEN u.created_at <= DATE_SUB(NOW(), INTERVAL 1 DAY)
             AND a1.user_id IS NOT NULL THEN u.user_id END
          ) AS day1_retained,
          COUNT(CASE WHEN u.created_at <= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) AS day7_eligible,
          COUNT(DISTINCT CASE
            WHEN u.created_at <= DATE_SUB(NOW(), INTERVAL 7 DAY)
             AND a7.user_id IS NOT NULL THEN u.user_id END
          ) AS day7_retained,
          COUNT(CASE WHEN u.created_at <= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) AS day30_eligible,
          COUNT(DISTINCT CASE
            WHEN u.created_at <= DATE_SUB(NOW(), INTERVAL 30 DAY)
             AND a30.user_id IS NOT NULL THEN u.user_id END
          ) AS day30_retained
       FROM users u
       LEFT JOIN user_activity_events a1
              ON a1.user_id = u.user_id
             AND a1.created_at >= DATE_ADD(u.created_at, INTERVAL 1 DAY)
             AND a1.created_at < DATE_ADD(u.created_at, INTERVAL 2 DAY)
       LEFT JOIN user_activity_events a7
              ON a7.user_id = u.user_id
             AND a7.created_at >= DATE_ADD(u.created_at, INTERVAL 7 DAY)
             AND a7.created_at < DATE_ADD(u.created_at, INTERVAL 8 DAY)
       LEFT JOIN user_activity_events a30
              ON a30.user_id = u.user_id
             AND a30.created_at >= DATE_ADD(u.created_at, INTERVAL 30 DAY)
             AND a30.created_at < DATE_ADD(u.created_at, INTERVAL 31 DAY)`,
    ),
    db.query(
      `SELECT c.concept_id, c.name,
              COUNT(DISTINCT upp.user_id) AS learners,
              COUNT(upp.progress_id) AS progress_records,
              COALESCE(SUM(upp.time_spent_seconds), 0) AS time_spent_seconds,
              COALESCE(ROUND(AVG(NULLIF(upp.time_spent_seconds, 0)), 0), 0) AS avg_time_spent_seconds,
              SUM(CASE WHEN upp.status = 'solved' THEN 1 ELSE 0 END) AS solved_records
       FROM user_practice_progress upp
       JOIN problems p ON p.problem_id = upp.problem_id
       JOIN concepts c ON c.concept_id = p.concept_id
       WHERE p.problem_type = 'practice'
       GROUP BY c.concept_id, c.name
       ORDER BY time_spent_seconds DESC, learners DESC
       LIMIT 12`,
    ),
    db.query(
      `SELECT
          COUNT(*) AS solved_records,
          COALESCE(ROUND(AVG(NULLIF(time_spent_seconds, 0)), 0), 0) AS avg_time_to_solve_seconds,
          COALESCE(ROUND(AVG(NULLIF(attempts, 0)), 1), 0) AS avg_attempts_before_solve,
          COALESCE(ROUND(AVG(NULLIF(last_duration_seconds, 0)), 0), 0) AS avg_last_solve_duration_seconds
       FROM user_practice_progress
       WHERE status = 'solved'`,
    ),
    db.query(
      `SELECT u.user_id, u.username,
              COUNT(upp.progress_id) AS stuck_records,
              COALESCE(SUM(CASE WHEN upp.status <> 'solved' THEN upp.attempts ELSE 0 END), 0) AS failed_attempts,
              COALESCE(SUM(upp.skip_count), 0) AS skip_events,
              MAX(upp.last_attempted_at) AS last_activity,
              COALESCE(SUM(upp.time_spent_seconds), 0) AS practice_seconds,
              GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') AS concepts
       FROM users u
       JOIN user_practice_progress upp ON upp.user_id = u.user_id
       JOIN problems p ON p.problem_id = upp.problem_id
       LEFT JOIN concepts c ON c.concept_id = p.concept_id
       WHERE upp.status <> 'solved'
       GROUP BY u.user_id, u.username
       HAVING failed_attempts >= 4 OR skip_events >= 2 OR practice_seconds >= 1800
       ORDER BY failed_attempts DESC, skip_events DESC, practice_seconds DESC
       LIMIT 12`,
    ),
    db.query(
      `SELECT c.concept_id, c.name,
              COALESCE(practice.practice_learners, 0) AS practice_learners,
              COALESCE(practice.ready_learners, 0) AS ready_learners,
              COALESCE(arena.arena_learners, 0) AS arena_learners,
              COALESCE(arena.arena_success_learners, 0) AS arena_success_learners
       FROM concepts c
       LEFT JOIN (
         SELECT ucp.concept_id,
                COUNT(DISTINCT ucp.user_id) AS practice_learners,
                COUNT(DISTINCT CASE
                  WHEN ucp.problems_solved >= CEIL(c2.practice_problem_count * c2.readiness_threshold_percent / 100)
                  THEN ucp.user_id END
                ) AS ready_learners
         FROM user_concept_progress ucp
         JOIN concepts c2 ON c2.concept_id = ucp.concept_id
         GROUP BY ucp.concept_id
       ) practice ON practice.concept_id = c.concept_id
       LEFT JOIN (
         SELECT p.concept_id,
                COUNT(DISTINCT s.user_id) AS arena_learners,
                COUNT(DISTINCT CASE WHEN s.result = 'correct' THEN s.user_id END) AS arena_success_learners
         FROM submissions s
         JOIN problems p ON p.problem_id = s.problem_id
         WHERE p.problem_type = 'competitive'
         GROUP BY p.concept_id
       ) arena ON arena.concept_id = c.concept_id
       WHERE COALESCE(practice.practice_learners, 0) > 0
          OR COALESCE(arena.arena_learners, 0) > 0
       ORDER BY arena_success_learners DESC, ready_learners DESC, c.name ASC
       LIMIT 12`,
    ),
    db.query(
      `SELECT u.user_id, u.username,
              uact.last_seen_at,
              COALESCE(uact.active_seconds_total, 0) AS active_seconds_total,
              COUNT(uae.event_id) AS events_7d,
              COALESCE(SUM(uae.duration_seconds), 0) AS active_seconds_7d
       FROM users u
       LEFT JOIN user_activity_summary uact
              ON uact.user_id = u.user_id
       LEFT JOIN user_activity_events uae
              ON uae.user_id = u.user_id
             AND uae.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
       WHERE uact.last_seen_at IS NOT NULL
       GROUP BY u.user_id, u.username,
                uact.last_seen_at,
                COALESCE(uact.active_seconds_total, 0)
       ORDER BY active_seconds_7d DESC, uact.last_seen_at DESC
       LIMIT 10`,
    ),
  ]);

  const activity = activityRows[0][0] || {};
  const retention = retentionRows[0][0] || {};
  const solveEfficiency = solveEfficiencyRows[0][0] || {};

  const retentionMetric = (retained, eligible) => ({
    eligible: toNumber(eligible),
    retained: toNumber(retained),
    rate: percent(retained, eligible),
  });

  const transferByConcept = transferRows[0].map((row) => ({
    conceptId: row.concept_id,
    name: row.name,
    practiceLearners: toNumber(row.practice_learners),
    readyLearners: toNumber(row.ready_learners),
    arenaLearners: toNumber(row.arena_learners),
    arenaSuccessLearners: toNumber(row.arena_success_learners),
    readinessRate: percent(row.ready_learners, row.practice_learners),
    transferRate: percent(row.arena_learners, row.ready_learners),
    arenaSuccessRate: percent(row.arena_success_learners, row.arena_learners),
  }));

  const stuck = stuckLearners[0].map((row) => ({
    userId: row.user_id,
    username: row.username,
    stuckRecords: toNumber(row.stuck_records),
    failedAttempts: toNumber(row.failed_attempts),
    skipEvents: toNumber(row.skip_events),
    practiceSeconds: toNumber(row.practice_seconds),
    lastActivity: row.last_activity,
    concepts: row.concepts || "",
  }));

  const actions = [];
  if (percent(activity.active_learners_7d, activity.active_learners_30d) < 50 && toNumber(activity.active_learners_30d) > 0) {
    actions.push("Investigate weekly activation; fewer than half of 30-day active learners returned this week.");
  }
  if (retentionMetric(retention.day7_retained, retention.day7_eligible).rate < 35 && toNumber(retention.day7_eligible) >= 5) {
    actions.push("Improve first-week onboarding; day-7 retention is below target.");
  }
  if (stuck.length > 0) {
    actions.push("Review the stuck learner queue and assign recovery practice.");
  }
  if (transferByConcept.some((item) => item.readyLearners >= 3 && item.arenaSuccessRate < 35)) {
    actions.push("Add transfer-focused practice for concepts with weak Arena success.");
  }
  if (actions.length === 0) {
    actions.push("Keep monitoring retention, stuck learners, and transfer rates as sample sizes grow.");
  }

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      activeLearners7d: toNumber(activity.active_learners_7d),
      activeLearners30d: toNumber(activity.active_learners_30d),
      activeSeconds7d: toNumber(activity.active_seconds_7d),
      events7d: toNumber(activity.events_7d),
      solves7d: toNumber(activity.solves_7d),
      skips7d: toNumber(activity.skips_7d),
      matchesCreated7d: toNumber(activity.matches_created_7d),
      solveToSkipRatio: Number((toNumber(activity.solves_7d) / Math.max(toNumber(activity.skips_7d), 1)).toFixed(1)),
    },
    retention: {
      day1: retentionMetric(retention.day1_retained, retention.day1_eligible),
      day7: retentionMetric(retention.day7_retained, retention.day7_eligible),
      day30: retentionMetric(retention.day30_retained, retention.day30_eligible),
    },
    dailyActive: dailyActiveRows[0].map((row) => ({
      date: row.date,
      activeLearners: toNumber(row.active_learners),
      events: toNumber(row.events),
      activeSeconds: toNumber(row.active_seconds),
    })),
    practiceTimeByConcept: practiceTimeByConcept[0].map((row) => ({
      conceptId: row.concept_id,
      name: row.name,
      learners: toNumber(row.learners),
      progressRecords: toNumber(row.progress_records),
      timeSpentSeconds: toNumber(row.time_spent_seconds),
      avgTimeSpentSeconds: toNumber(row.avg_time_spent_seconds),
      solvedRecords: toNumber(row.solved_records),
    })),
    solveEfficiency: {
      solvedRecords: toNumber(solveEfficiency.solved_records),
      avgTimeToSolveSeconds: toNumber(solveEfficiency.avg_time_to_solve_seconds),
      avgAttemptsBeforeSolve: toNumber(solveEfficiency.avg_attempts_before_solve),
      avgLastSolveDurationSeconds: toNumber(solveEfficiency.avg_last_solve_duration_seconds),
    },
    stuckLearners: stuck,
    transferByConcept,
    topActiveLearners: topActiveLearners[0].map((row) => ({
      userId: row.user_id,
      username: row.username,
      lastSeenAt: row.last_seen_at,
      activeSecondsTotal: toNumber(row.active_seconds_total),
      events7d: toNumber(row.events_7d),
      activeSeconds7d: toNumber(row.active_seconds_7d),
    })),
    recommendedActions: actions,
  };
};

module.exports = {
  getProblemAnalytics,
  getAnalyticsOverview,
  getDecisionAnalytics,
  getPracticeAnalytics,
  getEngagementAnalytics,
  getRewardAnalytics: rewardAnalyticsService.getRewardAnalytics,
};
