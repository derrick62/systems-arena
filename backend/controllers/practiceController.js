/**
 * practiceController.js
 * ---------------------
 * Handles all practice mode API operations.
 * Learning path, problem fetching, submission, and progress tracking.
 *
 * @module controllers/practiceController
 */

const db = require("../config/database");
const executionEngine = require("../services/executionEngineService");
const rewardService = require("../services/rewardService");
const problemExecutionCache = require("../services/problemExecutionCache");
const referenceDataCache = require("../services/referenceDataCache");
const practiceRecoveryService = require("../services/practiceRecoveryService");
const recommendationService = require("../services/recommendationService");
const activityService = require("../services/activityService");
const accountService = require("../services/accountService");
const notificationService = require("../services/notificationService");
const telemetryService = require("../services/telemetryService");
const logger = require("../config/logger");
const {
  buildConceptMastery,
  buildPracticeGuidance,
  buildSkipGuidance,
} = require("../services/conceptMasteryService");
const { AppError } = require("../middleware/errorHandler");

// ==============================
// Learning Path
// ==============================

/**
 * GET /api/practice/learning-path
 * Returns the full curriculum with user progress and unlock status.
 */
exports.getLearningPath = async (req, res, next) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const { levels, topics } = await referenceDataCache.getOrSet(
      "practice:learningPath:published",
      async () => {
        const [[levelRows], [topicRows]] = await Promise.all([
          db.query(
            `SELECT level_id, name, slug, order_num, description
             FROM curriculum_levels 
             ORDER BY order_num ASC`,
          ),
          db.query(
            `SELECT c.concept_id, c.level_id, c.name, c.slug, c.order_num,
                    c.description, c.learning_objectives,
                    c.practice_problem_count, c.competitive_problem_count,
                    c.readiness_threshold_percent, c.readiness_summary,
                    c.is_published
             FROM concepts c
             WHERE c.practice_problem_count > 0 AND c.is_published = TRUE
             ORDER BY c.level_id, c.order_num ASC`,
          ),
        ]);
        return { levels: levelRows, topics: topicRows };
      },
    );

    // Get user progress per topic from existing practice activity.
    const [userProgress] = await db.query(
      `SELECT c.concept_id,
              COALESCE(ucp.problems_attempted, 0) AS problems_attempted,
              COALESCE(ucp.problems_solved, 0) AS problems_solved,
              ucp.completed_at,
              COALESCE(activity.skipped, 0) AS problems_skipped
       FROM concepts c
       LEFT JOIN user_concept_progress ucp
              ON ucp.concept_id = c.concept_id AND ucp.user_id = ?
       LEFT JOIN (
         SELECT p.concept_id,
                COUNT(DISTINCT CASE WHEN upp.status = 'skipped' THEN upp.problem_id END) AS skipped,
                COUNT(DISTINCT CASE WHEN upp.status IN ('skipped', 'attempted') THEN upp.problem_id END) AS recovery_count,
                COALESCE(SUM(CASE WHEN upp.status = 'attempted' THEN upp.attempts ELSE 0 END), 0) AS failed_attempts,
                COUNT(DISTINCT CASE WHEN upp.status <> 'solved' AND upp.attempts >= 3 THEN upp.problem_id END) AS high_attempt_problems
         FROM user_practice_progress upp
         JOIN problems p ON upp.problem_id = p.problem_id
         WHERE upp.user_id = ?
           AND p.problem_type = 'practice'
           AND p.archived_at IS NULL
         GROUP BY p.concept_id
       ) activity ON activity.concept_id = c.concept_id
       WHERE c.practice_problem_count > 0 AND c.is_published = TRUE`,
      [userId, userId],
    );

    // Build progress map
    const progressMap = {};
    userProgress.forEach((p) => {
      progressMap[p.concept_id] = {
        attempted: p.problems_attempted,
        solved: p.problems_solved,
        skipped: p.problems_skipped,
        recoveryCount: p.recovery_count,
        failedAttempts: p.failed_attempts,
        highAttemptProblems: p.high_attempt_problems,
        completed: !!p.completed_at,
      };
    });

    // Calculate unlock status for each level and topic
    let previousLevelCompleted = true; // Level 1 is always unlocked
    let overallSolved = 0;
    let overallTotal = 0;

    const learningPath = levels.map((level) => {
      const levelTopics = topics.filter((t) => t.level_id === level.level_id);

      // Calculate level stats
      let levelSolved = 0;
      let levelTotal = 0;

      // Determine which topics are unlocked
      let previousTopicCompleted = previousLevelCompleted; // First topic unlocked if level is unlocked

      const topicsWithStatus = levelTopics.map((topic, index) => {
        const progress = progressMap[topic.concept_id] || {
          attempted: 0,
          solved: 0,
          completed: false,
        };
        const topicTotal = topic.practice_problem_count;
        const mastery = buildConceptMastery({
          solved: progress.solved,
          attempted: progress.attempted,
          skipped: progress.skipped,
          failedAttempts: progress.failedAttempts,
          highAttemptProblems: progress.highAttemptProblems,
          totalProblems: topicTotal,
          thresholdPercent: topic.readiness_threshold_percent,
        });

        levelSolved += progress.solved;
        levelTotal += topicTotal;
        overallSolved += progress.solved;
        overallTotal += topicTotal;

        // Determine if this topic is unlocked
        let isUnlocked;
        let lockReason = null;

        if (!previousLevelCompleted) {
          isUnlocked = false;
          lockReason = `Complete Level ${level.order_num - 1} to unlock`;
        } else if (index === 0) {
          // First topic in the level - unlocked if level is unlocked
          isUnlocked = previousLevelCompleted;
        } else {
          // Subsequent topics - unlocked if previous topic is completed
          isUnlocked = previousTopicCompleted;
          if (!isUnlocked) {
            lockReason = `Complete "${levelTopics[index - 1].name}" first`;
          }
        }

        // Update previousTopicCompleted for the next iteration
        previousTopicCompleted = progress.completed;

        return {
          concept_id: topic.concept_id,
          name: topic.name,
          slug: topic.slug,
          order_num: topic.order_num,
          description: topic.description,
          learning_objectives: topic.learning_objectives,
          practice_count: topicTotal,
          competitive_count: topic.competitive_problem_count,
          readiness_threshold_percent: topic.readiness_threshold_percent,
          readiness_summary: topic.readiness_summary,
          readiness: buildReadiness(progress.solved, topicTotal, topic.readiness_threshold_percent),
          mastery,
          progress: progress,
          recovery: {
            count: Number(progress.recoveryCount || 0),
            hasRecovery: Number(progress.recoveryCount || 0) > 0,
          },
          is_unlocked: isUnlocked,
          lock_reason: lockReason,
        };
      });

      // Calculate level progress
      const levelProgress =
        levelTotal > 0 ? Math.round((levelSolved / levelTotal) * 100) : 0;

      // Level is unlocked if previous level was completed (at least 50%)
      // For Level 1, it's always unlocked
      const isLevelUnlocked = level.order_num === 1 || previousLevelCompleted;

      // Update previousLevelCompleted for the next level
      // A level is "completed enough" at 50%
      previousLevelCompleted = levelProgress >= 50;

      return {
        level_id: level.level_id,
        name: level.name,
        slug: level.slug,
        order_num: level.order_num,
        description: level.description,
        progress: levelProgress,
        is_unlocked: isLevelUnlocked,
        lock_reason: isLevelUnlocked
          ? null
          : `Complete Level ${level.order_num - 1} (50%+) to unlock`,
        topics: topicsWithStatus,
      };
    });

    const overallProgress =
      overallTotal > 0 ? Math.round((overallSolved / overallTotal) * 100) : 0;
    const nextAction = await recommendationService.getUserNextAction({ userId });
    await activityService.recordEvent({
      req,
      userId,
      eventType: "practice_learning_path_viewed",
      context: "practice",
    });

    return res.json({
      success: true,
      data: {
        levels: learningPath,
        overallProgress,
        totalSolved: overallSolved,
        totalProblems: overallTotal,
        nextAction,
      },
    });
  } catch (error) {
    console.error("Learning path error:", error);
    return next(
      new AppError("Failed to load learning path", 500, "LEARNING_PATH_FAILED"),
    );
  }
};

// ==============================
// Practice Problems
// ==============================

/**
 * GET /api/practice/problems/:conceptId
 * Returns all practice problems for a concept, ordered for learning progression.
 */
exports.getProblems = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const { conceptId } = req.params;

    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    // Get concept info
    const [concepts] = await db.query(
      "SELECT concept_id, name, slug, description, learning_objectives, readiness_threshold_percent, readiness_summary FROM concepts WHERE concept_id = ?",
      [conceptId],
    );

    if (concepts.length === 0) {
      throw new AppError("Concept not found", 404, "NOT_FOUND");
    }

    // Get practice problems for this concept, ordered by type and order
    const [problems] = await db.query(
      `SELECT p.problem_id, p.title, p.description, p.difficulty,
                    p.practice_type, p.order_num, p.hint, p.explanation,
                    p.estimated_time_sec, p.xp_reward, p.points,
                    p.learning_goal, p.pattern_type, p.cognitive_level,
                    p.hint_level, p.is_assessment, p.variant_group,
                    COALESCE(tags.tag_names, '') AS tag_names
             FROM problems p
             LEFT JOIN (
               SELECT pt.problem_id, GROUP_CONCAT(t.name ORDER BY pt.is_primary DESC, t.name SEPARATOR ', ') AS tag_names
               FROM problem_tags pt
               JOIN tags t ON pt.tag_id = t.tag_id
               GROUP BY pt.problem_id
             ) tags ON p.problem_id = tags.problem_id
             WHERE p.concept_id = ? AND p.problem_type = 'practice' AND p.archived_at IS NULL
             ORDER BY FIELD(p.practice_type, 'guided', 'practice'), p.order_num ASC`,
      [conceptId],
    );

    // Get user progress for these problems
    const [userProgress] = await db.query(
      `SELECT problem_id, status, attempts, solved_at
             FROM user_practice_progress
             WHERE user_id = ? AND problem_id IN (SELECT problem_id FROM problems WHERE concept_id = ? AND problem_type = 'practice' AND archived_at IS NULL)`,
      [userId, conceptId],
    );

    const progressMap = {};
    userProgress.forEach((p) => {
      progressMap[p.problem_id] = {
        status: p.status,
        attempts: p.attempts,
        solved_at: p.solved_at,
      };
    });

    // Attach progress to each problem
    const conceptProgress = {
      solved: userProgress.filter((p) => p.status === "solved").length,
      attempted: userProgress.filter((p) =>
        ["attempted", "solved", "skipped"].includes(p.status),
      ).length,
      skipped: userProgress.filter((p) => p.status === "skipped").length,
      failedAttempts: userProgress
        .filter((p) => p.status === "attempted")
        .reduce((sum, p) => sum + (Number(p.attempts) || 0), 0),
      highAttemptProblems: userProgress.filter(
        (p) => p.status !== "solved" && Number(p.attempts) >= 3,
      ).length,
    };
    const mastery = buildConceptMastery({
      ...conceptProgress,
      totalProblems: problems.length,
      thresholdPercent: concepts[0].readiness_threshold_percent,
    });

    const problemsWithProgress = problems.map((p) => ({
      ...p,
      user_progress: progressMap[p.problem_id] || null,
      learning_cue: buildPracticeGuidance({
        problem: { ...p, concept_name: concepts[0].name },
        mastery,
      }),
    }));
    await activityService.recordEvent({
      req,
      userId,
      eventType: "practice_concept_opened",
      context: "practice",
      entityType: "concept",
      entityId: conceptId,
      metadata: { problemCount: problems.length },
    });

    return res.json({
      success: true,
      data: {
        concept: concepts[0],
        mastery,
        problems: problemsWithProgress,
        total: problems.length,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    console.error("Get problems error:", error);
    return next(
      new AppError("Failed to load problems", 500, "PROBLEMS_FAILED"),
    );
  }
};

/**
 * GET /api/practice/problem/:problemId
 * Returns a single practice problem with full details and test cases.
 */
exports.getProblemDetail = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const { problemId } = req.params;

    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    // Get problem details
    const [problems] = await db.query(
      `SELECT p.*, c.name AS concept_name,
                    c.readiness_threshold_percent,
                    COALESCE(tags.tag_names, '') AS tag_names
             FROM problems p
             JOIN concepts c ON p.concept_id = c.concept_id
             LEFT JOIN (
               SELECT pt.problem_id, GROUP_CONCAT(t.name ORDER BY pt.is_primary DESC, t.name SEPARATOR ', ') AS tag_names
               FROM problem_tags pt
               JOIN tags t ON pt.tag_id = t.tag_id
               GROUP BY pt.problem_id
             ) tags ON p.problem_id = tags.problem_id
             WHERE p.problem_id = ? AND p.problem_type = 'practice' AND p.archived_at IS NULL`,
      [problemId],
    );

    if (problems.length === 0) {
      throw new AppError("Problem not found", 404, "NOT_FOUND");
    }

    const problem = problems[0];
    await activityService.recordEvent({
      req,
      userId,
      eventType: "practice_problem_opened",
      context: "practice",
      entityType: "problem",
      entityId: problemId,
      metadata: { conceptId: problem.concept_id },
    });

    // Get user progress for this problem
    const [progress] = await db.query(
      `SELECT status, attempts, solved_at, time_spent_seconds,
                    last_submitted_code, last_submitted_language,
                    accepted_code, accepted_language
             FROM user_practice_progress
             WHERE user_id = ? AND problem_id = ?`,
      [userId, problemId],
    );

    // Get test cases
    const [testCases] = await db.query(
      "SELECT test_case_id, input_data, expected_output FROM test_cases WHERE problem_id = ?",
      [problemId],
    );

    const [conceptStats] = await db.query(
      `SELECT
          COUNT(DISTINCT CASE WHEN upp.status = 'solved' THEN upp.problem_id END) AS solved,
          COUNT(DISTINCT CASE WHEN upp.status IN ('attempted', 'solved', 'skipped') THEN upp.problem_id END) AS attempted,
          COUNT(DISTINCT CASE WHEN upp.status = 'skipped' THEN upp.problem_id END) AS skipped,
          COALESCE(SUM(CASE WHEN upp.status = 'attempted' THEN upp.attempts ELSE 0 END), 0) AS failed_attempts,
          COUNT(DISTINCT CASE WHEN upp.status <> 'solved' AND upp.attempts >= 3 THEN upp.problem_id END) AS high_attempt_problems,
          COUNT(DISTINCT p.problem_id) AS total_problems
       FROM problems p
       LEFT JOIN user_practice_progress upp
              ON upp.problem_id = p.problem_id AND upp.user_id = ?
       WHERE p.concept_id = ?
         AND p.problem_type = 'practice'
         AND p.archived_at IS NULL`,
      [userId, problem.concept_id],
    );

    const mastery = buildConceptMastery({
      solved: conceptStats[0]?.solved,
      attempted: conceptStats[0]?.attempted,
      skipped: conceptStats[0]?.skipped,
      failedAttempts: conceptStats[0]?.failed_attempts,
      highAttemptProblems: conceptStats[0]?.high_attempt_problems,
      totalProblems: conceptStats[0]?.total_problems,
      thresholdPercent: problem.readiness_threshold_percent,
    });

    return res.json({
      success: true,
      data: {
        problem: {
          ...problem,
          user_progress: progress[0] || null,
          mastery,
          learning_cue: buildPracticeGuidance({
            problem,
            mastery,
            attemptNumber: progress[0]?.attempts || 1,
          }),
        },
        testCases: testCases,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to load problem", 500, "PROBLEM_FAILED"));
  }
};

// ==============================
// Submit Practice Solution
// ==============================

/**
 * POST /api/practice/submit
 * Submit code for a practice problem. Returns detailed feedback.
 */
exports.submitSolution = async (req, res, next) => {
  const requestStartedAt = Date.now();
  try {
    const userId = req.user?.userId;
    const { problemId, code, language, timeSpentSeconds } = req.body;
    const durationSeconds = Math.max(
      0,
      Math.min(parseInt(timeSpentSeconds || 0, 10) || 0, 86400),
    );

    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    if (!problemId || !code) {
      throw new AppError(
        "Problem ID and code are required",
        400,
        "MISSING_FIELDS",
      );
    }

    const problemLoadStartedAt = Date.now();
    const problem = await problemExecutionCache.getProblem(problemId);
    const problemLoadMs = Date.now() - problemLoadStartedAt;

    if (!problem || problem.problem_type !== "practice") {
      throw new AppError("Problem not found", 404, "NOT_FOUND");
    }

    // --------------------------------------------------
    // Execute the code - route by language
    // --------------------------------------------------
    const lang = executionEngine.normalizeLanguage(language || "cpp");
    if (!executionEngine.isLanguageSupported(lang)) {
      return res.status(400).json({
        success: false,
        code: "unsupported_language",
        message: executionEngine.unsupportedLanguageResult(lang).message,
      });
    }

    const executionStartedAt = Date.now();
    const executionResult = await executionEngine.run(
      code,
      problemId,
      lang,
      userId,
    );
    const executionMs = Date.now() - executionStartedAt;

    // Determine result
    const isCorrect = executionResult.status === "CORRECT";
    const resultStatus = isCorrect ? "solved" : "attempted";

    // Update or insert progress
    const progressStartedAt = Date.now();
    const [existing] = await db.query(
      "SELECT progress_id, status, attempts FROM user_practice_progress WHERE user_id = ? AND problem_id = ?",
      [userId, problemId],
    );

    if (existing.length > 0) {
      const nextStoredStatus =
        existing[0].status === "solved" && resultStatus !== "solved"
          ? "solved"
          : resultStatus;

      await db.query(
        `UPDATE user_practice_progress 
                 SET status = ?, attempts = attempts + 1, 
                     last_attempted_at = NOW(),
                     solved_at = IF(? = 'solved', NOW(), solved_at),
                     time_spent_seconds = time_spent_seconds + ?,
                     last_duration_seconds = ?,
                     last_submitted_code = ?,
                     last_submitted_language = ?,
                     accepted_code = IF(? = 'solved', ?, accepted_code),
          accepted_language = IF(? = 'solved', ?, accepted_language)
                 WHERE user_id = ? AND problem_id = ?`,
        [
          nextStoredStatus,
          resultStatus,
          durationSeconds,
          durationSeconds,
          code,
          lang,
          resultStatus,
          code,
          resultStatus,
          lang,
          userId,
          problemId,
        ],
      );
    } else {
      await db.query(
        `INSERT INTO user_practice_progress
         (user_id, problem_id, status, attempts, solved_at, time_spent_seconds,
          last_duration_seconds, last_submitted_code, last_submitted_language,
          accepted_code, accepted_language)
         VALUES (?, ?, ?, 1, IF(? = 'solved', NOW(), NULL), ?, ?, ?, ?, IF(? = 'solved', ?, NULL), IF(? = 'solved', ?, NULL))`,
        [
          userId,
          problemId,
          resultStatus,
          resultStatus,
          durationSeconds,
          durationSeconds,
          code,
          lang,
          resultStatus,
          code,
          resultStatus,
          lang,
        ],
      );
    }

    const progressWriteMs = Date.now() - progressStartedAt;

    const rewardEvents = [];
    const postJudgeTasks = [
      updateConceptProgress(userId, problem.concept_id),
    ];

    if (isCorrect) {
      postJudgeTasks.push(
        rewardService.awardPracticeSolve({
          userId,
          problem,
        }),
        rewardService.awardAchievement({
          userId,
          achievementId: rewardService.ACHIEVEMENTS.firstPracticeSolve.id,
          sourceType: "problem",
          sourceId: problem.problem_id,
          metadata: {
            problemId: problem.problem_id,
            title: problem.title,
          },
        }),
      );
    }

    const postJudgeStartedAt = Date.now();
    const [conceptProgress, solveReward, solveAchievement] =
      await Promise.all(postJudgeTasks);
    const postJudgeMs = Date.now() - postJudgeStartedAt;

    if (solveReward) rewardEvents.push(solveReward);
    if (solveAchievement) rewardEvents.push(solveAchievement);

    if (conceptProgress.reward) rewardEvents.push(conceptProgress.reward);
    if (conceptProgress.completed) {
      const conceptAchievement = await rewardService.awardAchievement({
        userId,
        achievementId: rewardService.ACHIEVEMENTS.firstConceptMastered.id,
        sourceType: "concept",
        sourceId: problem.concept_id,
        metadata: { conceptId: problem.concept_id },
      });
      if (conceptAchievement) rewardEvents.push(conceptAchievement);
    }

    // Build detailed feedback
    const previousAttempts = existing[0]?.attempts || 0;
    const mastery = buildConceptMastery({
      solved: conceptProgress.solved,
      attempted: conceptProgress.attempted,
      skipped: conceptProgress.skipped,
      failedAttempts: conceptProgress.failedAttempts,
      highAttemptProblems: conceptProgress.highAttemptProblems,
      totalProblems: conceptProgress.totalProblems,
      thresholdPercent: problem.readiness_threshold_percent,
    });

    const feedback = buildPracticeFeedback(
      executionResult,
      { ...problem, attempts_for_feedback: previousAttempts + 1 },
      isCorrect,
      mastery,
    );

    const apiMs = Date.now() - requestStartedAt;

    logger.info(
      {
        userId,
        problemId,
        language: lang,
        status: executionResult.status,
        correct: isCorrect,
        timings: {
          apiMs,
          problemLoadMs,
          executionMs,
          progressWriteMs,
          postJudgeMs,
          execution: executionResult.timings || null,
        },
      },
      "Practice submission processed",
    );
    await activityService.recordEvent({
      req,
      userId,
      eventType: isCorrect ? "practice_problem_solved" : "practice_submit",
      context: "practice",
      entityType: "problem",
      entityId: problemId,
      durationSeconds,
      metadata: {
        conceptId: problem.concept_id,
        language: lang,
        status: executionResult.status,
        correct: isCorrect,
        apiMs,
        executionMs,
      },
    });
    await telemetryService.recordTiming({
      eventType: telemetryService.METRIC_EVENTS.practiceSubmitApi,
      context: "practice",
      entityType: "problem",
      entityId: problemId,
      userId,
      durationMs: apiMs,
      status: resultStatus,
      reason: executionResult.status,
      metadata: {
        conceptId: problem.concept_id,
        language: lang,
        correct: isCorrect,
        timings: {
          apiMs,
          problemLoadMs,
          executionMs,
          progressWriteMs,
          postJudgeMs,
          execution: executionResult.timings || null,
        },
      },
    });

    return res.json({
      success: true,
      data: {
        correct: isCorrect,
        status: resultStatus,
        feedback: feedback,
        mastery,
        rewards: rewardEvents,
        executionResult: isCorrect
          ? {
              testsPassed: executionResult.testsPassed,
              testsTotal: executionResult.testsTotal,
              totalTime: executionResult.totalTime,
              timings: {
                apiMs,
                execution: executionResult.timings || null,
              },
            }
          : executionResult,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    console.error("Submit error:", error);
    return next(
      new AppError("Failed to process submission", 500, "SUBMIT_FAILED"),
    );
  }
};
/**
 * POST /api/practice/skip
 * Skip a practice problem.
 */
exports.skipProblem = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const { problemId, timeSpentSeconds, skipReason } = req.body;
    const durationSeconds = Math.max(
      0,
      Math.min(parseInt(timeSpentSeconds || 0, 10) || 0, 86400),
    );
    const normalizedSkipReason = ["before_attempt", "after_attempt"].includes(
      skipReason,
    )
      ? skipReason
      : null;

    if (!userId || !problemId) {
      throw new AppError("Missing required fields", 400, "MISSING_FIELDS");
    }

    // Get the problem to find its concept
    const [problems] = await db.query(
      "SELECT concept_id FROM problems WHERE problem_id = ?",
      [problemId],
    );

    if (problems.length === 0) {
      throw new AppError("Problem not found", 404, "NOT_FOUND");
    }

    // Mark as skipped
    const [existing] = await db.query(
      "SELECT progress_id, status FROM user_practice_progress WHERE user_id = ? AND problem_id = ?",
      [userId, problemId],
    );

    if (existing.length > 0) {
      await db.query(
        `UPDATE user_practice_progress
         SET status = IF(status = 'solved', status, 'skipped'),
             last_attempted_at = NOW(),
             time_spent_seconds = time_spent_seconds + ?,
             last_duration_seconds = ?,
             skip_count = skip_count + 1,
             last_skip_reason = ?
         WHERE user_id = ? AND problem_id = ?`,
        [durationSeconds, durationSeconds, normalizedSkipReason, userId, problemId],
      );
    } else {
      await db.query(
        `INSERT INTO user_practice_progress
         (user_id, problem_id, status, attempts, time_spent_seconds, last_duration_seconds, skip_count, last_skip_reason)
         VALUES (?, ?, 'skipped', 0, ?, ?, 1, ?)`,
        [userId, problemId, durationSeconds, durationSeconds, normalizedSkipReason],
      );
    }

    // Update concept progress
    const conceptProgress = await updateConceptProgress(userId, problems[0].concept_id);
    await activityService.recordEvent({
      req,
      userId,
      eventType: "practice_problem_skipped",
      context: "practice",
      entityType: "problem",
      entityId: problemId,
      durationSeconds,
      metadata: {
        conceptId: problems[0].concept_id,
        skipReason: normalizedSkipReason,
      },
    });
    const mastery = buildConceptMastery({
      solved: conceptProgress.solved,
      attempted: conceptProgress.attempted,
      skipped: conceptProgress.skipped,
      failedAttempts: conceptProgress.failedAttempts,
      highAttemptProblems: conceptProgress.highAttemptProblems,
      totalProblems: conceptProgress.totalProblems,
    });

    return res.json({
      success: true,
      message: "Problem skipped",
      data: {
        mastery,
        feedback: buildSkipGuidance({ mastery }),
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    console.error("Skip problem error:", {
      message: error.message,
      code: error.code,
    });
    return next(
      new AppError("Failed to skip problem", 500, "SKIP_FAILED"),
    );
  }
};

exports.reportContent = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const report = await accountService.reportContent({
      userId,
      problemId: req.body?.problemId,
      testCaseId: req.body?.testCaseId,
      context: req.body?.context || "practice",
      category: req.body?.category,
      message: req.body?.message,
    });

    await activityService.recordEvent({
      req,
      userId,
      eventType: "content_report_created",
      context: "practice",
      entityType: "problem",
      entityId: req.body?.problemId || null,
      metadata: {
        reportId: report.reportId,
        category: req.body?.category || "other",
      },
    });
    await notificationService.notifyAdminsContentReport({
      reportId: report.reportId,
      userId,
      problemId: req.body?.problemId || null,
      category: req.body?.category || "other",
    });

    return res.status(201).json({
      success: true,
      message: "Thanks. The issue has been sent for review.",
      data: report,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to report this issue.", 500, "CONTENT_REPORT_FAILED"));
  }
};

// ==============================
// Progress
// ==============================

/**
 * GET /api/practice/progress
 * Returns overall practice stats for the user.
 */
exports.getProgress = async (req, res, next) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const [stats] = await db.query(
      `SELECT 
                COUNT(DISTINCT CASE WHEN status = 'solved' THEN problem_id END) AS solved,
                COUNT(DISTINCT CASE WHEN status = 'attempted' THEN problem_id END) AS attempted,
                COUNT(DISTINCT CASE WHEN status = 'skipped' THEN problem_id END) AS skipped,
                COUNT(DISTINCT problem_id) AS total_engaged
             FROM user_practice_progress
             WHERE user_id = ?`,
      [userId],
    );

    const [conceptsCompleted] = await db.query(
      "SELECT COUNT(*) AS count FROM user_concept_progress WHERE user_id = ? AND completed_at IS NOT NULL",
      [userId],
    );

    return res.json({
      success: true,
      data: {
        solved: stats[0].solved || 0,
        attempted: stats[0].attempted || 0,
        skipped: stats[0].skipped || 0,
        totalEngaged: stats[0].total_engaged || 0,
        conceptsCompleted: conceptsCompleted[0].count || 0,
      },
    });
  } catch (error) {
    return next(
      new AppError("Failed to load progress", 500, "PROGRESS_FAILED"),
    );
  }
};

// ==============================
// Recovery
// ==============================

/**
 * GET /api/practice/recovery
 * Returns the top practice problems worth revisiting.
 */
exports.getRecovery = async (req, res, next) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const items = await practiceRecoveryService.getRecoveryQueue({
      userId,
      limit: 3,
    });

    return res.json({
      success: true,
      data: {
        items,
        total: items.length,
      },
    });
  } catch (error) {
    return next(
      new AppError("Failed to load recovery practice", 500, "RECOVERY_FAILED"),
    );
  }
};

// ==============================
// Helpers
// ==============================

/**
 * Update the user's concept progress after a problem interaction.
 */
async function updateConceptProgress(userId, conceptId) {
  // Count solved and attempted for this concept
  const [counts] = await db.query(
    `SELECT 
            COUNT(CASE WHEN upp.status = 'solved' THEN 1 END) AS solved,
            COUNT(CASE WHEN upp.status IN ('attempted', 'solved', 'skipped') THEN 1 END) AS attempted,
            COUNT(CASE WHEN upp.status = 'skipped' THEN 1 END) AS skipped,
            COALESCE(SUM(CASE WHEN upp.status = 'attempted' THEN upp.attempts ELSE 0 END), 0) AS failed_attempts,
            COUNT(CASE WHEN upp.status <> 'solved' AND upp.attempts >= 3 THEN 1 END) AS high_attempt_problems
         FROM user_practice_progress upp
         JOIN problems p ON upp.problem_id = p.problem_id
         WHERE upp.user_id = ? AND p.concept_id = ? AND p.problem_type = 'practice'`,
    [userId, conceptId],
  );

  const solved = counts[0].solved || 0;
  const attempted = counts[0].attempted || 0;
  const skipped = counts[0].skipped || 0;
  const failedAttempts = counts[0].failed_attempts || 0;
  const highAttemptProblems = counts[0].high_attempt_problems || 0;

  // Get total practice problems for this concept
  const [total] = await db.query(
    "SELECT practice_problem_count FROM concepts WHERE concept_id = ?",
    [conceptId],
  );

  const totalProblems = total[0]?.practice_problem_count || 0;
  const isCompleted = totalProblems > 0 && solved >= totalProblems;

  // Upsert concept progress
  await db.query(
    `INSERT INTO user_concept_progress (user_id, concept_id, problems_attempted, problems_solved, completed_at)
         VALUES (?, ?, ?, ?, IF(?, NOW(), NULL))
         ON DUPLICATE KEY UPDATE
         problems_attempted = VALUES(problems_attempted),
         problems_solved = VALUES(problems_solved),
         completed_at = IF(VALUES(completed_at) IS NOT NULL, NOW(), completed_at)`,
    [userId, conceptId, attempted, solved, isCompleted],
  );

  const reward = isCompleted
    ? await rewardService.awardConceptCompletion({ userId, conceptId })
    : null;

  return {
    attempted,
    solved,
    skipped,
    failedAttempts,
    highAttemptProblems,
    totalProblems,
    completed: isCompleted,
    reward,
  };
}

/**
 * Build detailed feedback for practice mode.
 * Unlike competitive mode, practice shows detailed information to help learning.
 */
function buildPracticeFeedback(executionResult, problem, isCorrect, mastery = null) {
  const guidance = buildPracticeGuidance({
    problem,
    mastery,
    attemptNumber: problem.attempts_for_feedback || 1,
  });

  if (isCorrect) {
    return {
      type: "correct",
      title: "Clean Solve",
      message: "Your solution passed all test cases.",
      details: `Execution time: ${executionResult.totalTime || 0}ms across ${executionResult.testsTotal} test cases.`,
      explanation: problem.explanation || null,
      nextStep: guidance.afterSolve,
      guidance,
    };
  }

  // Wrong answer - find the first failed test case
  if (executionResult.status === "WRONG_ANSWER" && executionResult.results) {
    const failedTest = executionResult.results.find((r) => !r.passed);
    return {
      type: "wrong",
      title: "Logic Check",
      message: "Your solution didn't pass all test cases.",
      details: failedTest
        ? `Test case failed:\nInput: ${failedTest.input || "N/A"}\nExpected: ${failedTest.expected || "N/A"}\nYour output: ${failedTest.output || "N/A"}`
        : "Check your logic and try again.",
      hint: shouldRevealHint(problem, problem.attempts_for_feedback || 1)
        ? problem.hint || null
        : null,
      hintLocked: !shouldRevealHint(problem, problem.attempts_for_feedback || 1),
      nextStep: guidance.afterMiss,
      guidance,
    };
  }

  // Runtime or syntax error
  if (
    executionResult.status === "RUNTIME_ERROR" ||
    executionResult.status === "SYNTAX_ERROR"
  ) {
    return {
      type: "error",
      title: "Code Error",
      message: executionResult.error || "There was an error running your code.",
      details: "Check for typos, missing variables, or incorrect syntax.",
      hint: shouldRevealHint(problem, problem.attempts_for_feedback || 1)
        ? problem.hint || null
        : null,
      hintLocked: !shouldRevealHint(problem, problem.attempts_for_feedback || 1),
      nextStep: "Fix the error first, then rerun the visible cases before submitting again.",
      guidance,
    };
  }

  // Timeout
  if (executionResult.status === "TIME_LIMIT_EXCEEDED") {
    return {
      type: "timeout",
      title: "Time Limit Exceeded",
      message: "Your code took too long to run.",
      details: "Check for infinite loops or very slow operations.",
      hint: shouldRevealHint(problem, problem.attempts_for_feedback || 1)
        ? problem.hint || null
        : null,
      hintLocked: !shouldRevealHint(problem, problem.attempts_for_feedback || 1),
      nextStep: "Look for repeated work or a loop that never reaches its stopping condition.",
      guidance,
    };
  }

  // Fallback
  return {
    type: "error",
    title: "Something went wrong",
    message: "An unexpected error occurred.",
    details: null,
    hint: shouldRevealHint(problem, problem.attempts_for_feedback || 1)
      ? problem.hint || null
      : null,
    hintLocked: !shouldRevealHint(problem, problem.attempts_for_feedback || 1),
    nextStep: "Reread the prompt and rerun the visible cases before trying again.",
    guidance,
  };
}

function buildReadiness(solved, total, thresholdPercent = 80) {
  const threshold = thresholdPercent || 80;
  const percent = total > 0 ? Math.round((solved / total) * 100) : 0;
  return {
    percent,
    thresholdPercent: threshold,
    isReady: percent >= threshold,
    remaining: Math.max(Math.ceil((threshold / 100) * total) - solved, 0),
  };
}

function shouldRevealHint(problem, attempts) {
  if (!problem.hint) return false;
  if (problem.is_assessment || problem.hint_level === "none") return false;
  if (problem.hint_level === "light") return attempts >= 2;
  if (problem.hint_level === "medium") return attempts >= 1;
  return true;
}

// ==============================
// Exports
// ==============================

module.exports = {
  getLearningPath: exports.getLearningPath,
  getProblems: exports.getProblems,
  getProblemDetail: exports.getProblemDetail,
  submitSolution: exports.submitSolution,
  skipProblem: exports.skipProblem,
  reportContent: exports.reportContent,
  getProgress: exports.getProgress,
  getRecovery: exports.getRecovery,
};

