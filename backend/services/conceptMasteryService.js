const clampPercent = (value) => Math.max(0, Math.min(100, Number(value) || 0));

const buildConceptMastery = ({
  solved = 0,
  attempted = 0,
  skipped = 0,
  failedAttempts = 0,
  highAttemptProblems = 0,
  arenaWins = 0,
  arenaLosses = 0,
  totalProblems = 0,
  thresholdPercent = 80,
} = {}) => {
  const total = Math.max(Number(totalProblems) || 0, 0);
  const solvedCount = Math.max(Number(solved) || 0, 0);
  const attemptedCount = Math.max(Number(attempted) || 0, 0);
  const skippedCount = Math.max(Number(skipped) || 0, 0);
  const failedAttemptCount = Math.max(Number(failedAttempts) || 0, 0);
  const highAttemptCount = Math.max(Number(highAttemptProblems) || 0, 0);
  const arenaWinCount = Math.max(Number(arenaWins) || 0, 0);
  const arenaLossCount = Math.max(Number(arenaLosses) || 0, 0);
  const readinessTarget = clampPercent(thresholdPercent || 80);
  const solvedPercent = total > 0 ? Math.round((solvedCount / total) * 100) : 0;
  const requiredSolves = total > 0 ? Math.ceil((readinessTarget / 100) * total) : 0;
  const remainingToReady = Math.max(requiredSolves - solvedCount, 0);
  const skipPenalty = Math.min(18, skippedCount * 6);
  const failedPenalty = Math.min(18, failedAttemptCount * 3);
  const highAttemptPenalty = Math.min(14, highAttemptCount * 7);
  const arenaAdjustment = Math.max(-10, Math.min(10, arenaWinCount * 4 - arenaLossCount * 3));
  const score = clampPercent(
    solvedPercent - skipPenalty - failedPenalty - highAttemptPenalty + arenaAdjustment,
  );
  const riskSignals = [];

  if (skippedCount > 0) {
    riskSignals.push(
      `${skippedCount} skipped problem${skippedCount === 1 ? "" : "s"} still need recovery.`,
    );
  }
  if (failedAttemptCount >= 2) {
    riskSignals.push(
      `${failedAttemptCount} failed attempt${failedAttemptCount === 1 ? "" : "s"} suggest the logic is not stable yet.`,
    );
  }
  if (highAttemptCount > 0) {
    riskSignals.push(
      `${highAttemptCount} problem${highAttemptCount === 1 ? "" : "s"} took repeated attempts.`,
    );
  }
  if (arenaLossCount > arenaWinCount) {
    riskSignals.push("Recent arena evidence shows this concept still needs pressure practice.");
  }

  let status = "not_started";
  let label = "Not Started";
  let reason = "Start this concept with the first guided practice problem.";
  let nextAction = "Start with the first guided practice problem.";

  if (
    total > 0 &&
    solvedCount >= total &&
    skippedCount === 0 &&
    highAttemptCount === 0 &&
    failedAttemptCount <= 1
  ) {
    status = "mastered";
    label = "Mastered";
    reason = `Mastered because you solved all ${total} practice problems with no active recovery signals.`;
    nextAction = arenaLossCount > arenaWinCount
      ? "Pressure test this concept in Arena again."
      : "Use Arena to keep this concept sharp under pressure.";
  } else if (remainingToReady === 0 && solvedCount > 0 && score >= 70) {
    status = "strong";
    label = "Strong";
    reason =
      riskSignals.length > 0
        ? `Strong because you reached the readiness target, but recovery signals remain.`
        : `Strong because you solved ${solvedCount} of ${total} practice problems.`;
    nextAction =
      riskSignals.length > 0
        ? "Clear the recovery items before calling this mastered."
        : "Try this concept in Arena or solve one harder practice variant.";
  } else if (attemptedCount > 0 || skippedCount > 0 || solvedCount > 0) {
    status = "practicing";
    label = "Practicing";
    reason = remainingToReady > 0
      ? `Solve ${remainingToReady} more to reach arena readiness.`
      : "Keep practicing until this concept feels stable.";
    nextAction =
      riskSignals.length > 0
        ? "Return to the recovery problems before moving on."
        : "Continue the next unsolved practice problem.";
  }

  return {
    status,
    label,
    summary: reason,
    reason,
    nextAction,
    riskSignals,
    score,
    solvedPercent,
    readinessTarget,
    remainingToReady,
    solved: solvedCount,
    attempted: attemptedCount,
    skipped: skippedCount,
    failedAttempts: failedAttemptCount,
    highAttemptProblems: highAttemptCount,
    arenaWins: arenaWinCount,
    arenaLosses: arenaLossCount,
    totalProblems: total,
  };
};

const buildPracticeGuidance = ({ problem = {}, mastery = null, attemptNumber = 1 } = {}) => {
  const pattern = problem.pattern_type || "the core pattern";
  const conceptName = problem.concept_name || "this concept";
  const attempts = Math.max(Number(attemptNumber) || 1, 1);
  const masteryLabel = mastery?.label || "Practicing";

  return {
    concept: conceptName,
    masteryLabel,
    focus: problem.learning_goal || `Use ${pattern} deliberately, then test your reasoning.`,
    beforeSubmit: [
      "Name the pattern you are using before changing code.",
      "Run the visible cases and compare each output with the expected result.",
      "Submit when the logic works for the general case, not only the sample.",
    ],
    afterMiss:
      attempts >= 2
        ? "Slow down and trace one failing case by hand before editing again."
        : "Check the failed case, identify the branch or loop that produced it, then retry.",
    afterSolve:
      mastery?.remainingToReady > 0
        ? `Good solve. ${mastery.remainingToReady} more to reach arena readiness for ${conceptName}.`
        : `Good solve. ${conceptName} is ready for arena pressure when you want to test it.`,
  };
};

const buildSkipGuidance = ({ mastery = null } = {}) => ({
  type: "skip",
  title: "Marked for Recovery",
  message: "This problem has been saved as a recovery target.",
  nextStep:
    mastery?.remainingToReady > 0
      ? `Return to it after one easier solve. ${mastery.remainingToReady} more solved problems will move this concept toward arena readiness.`
      : "Return to this problem when you are reviewing the concept.",
});

module.exports = {
  buildConceptMastery,
  buildPracticeGuidance,
  buildSkipGuidance,
};
