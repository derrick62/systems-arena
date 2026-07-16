export const getTotalSubmissions = (overview) =>
  (overview?.submissionBreakdown || []).reduce(
    (sum, item) => sum + Number(item.count || 0),
    0,
  );

export const getCorrectRate = (overview) => {
  const total = getTotalSubmissions(overview);
  if (!total) return 0;
  const correct = (overview?.submissionBreakdown || []).find(
    (item) => item.result === "correct",
  )?.count;
  return Math.round((Number(correct || 0) / total) * 100);
};

export const getProblemSignal = (problem) => {
  const attempts = Number(problem.total_attempts || 0);
  const successRate = Number(problem.success_rate || 0);

  if (attempts < 5) return { key: "low-sample", label: "Low sample" };
  if (successRate < 35) return { key: "needs-review", label: "Needs review" };
  if (successRate > 85) return { key: "high-pass", label: "High pass rate" };
  return { key: "balanced", label: "Balanced" };
};

export const getProblemStats = (problems) => {
  const attempts = problems.reduce(
    (sum, problem) => sum + Number(problem.total_attempts || 0),
    0,
  );
  const attemptedProblems = problems.filter(
    (problem) => Number(problem.total_attempts || 0) > 0,
  );
  const avgSuccess = attemptedProblems.length
    ? Math.round(
        attemptedProblems.reduce(
          (sum, problem) => sum + Number(problem.success_rate || 0),
          0,
        ) / attemptedProblems.length,
      )
    : 0;
  const mostAttempted = [...problems].sort(
    (a, b) => Number(b.total_attempts || 0) - Number(a.total_attempts || 0),
  )[0];
  const lowestSuccess = [...attemptedProblems].sort(
    (a, b) => Number(a.success_rate || 0) - Number(b.success_rate || 0),
  )[0];

  return {
    attempts,
    avgSuccess,
    mostAttempted: mostAttempted?.title || "No data",
    lowestSuccess: lowestSuccess?.title || "No data",
  };
};

export const getVisibleAnalyticsProblems = ({
  difficultyFilter,
  problemSearch,
  problemSort,
  problems,
  signalFilter,
}) => {
  const query = problemSearch.trim().toLowerCase();

  return problems
    .filter((problem) => {
      if (!query) return true;
      return [
        problem.title,
        problem.concept_name,
        problem.difficulty,
        problem.tag_names,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    })
    .filter(
      (problem) =>
        difficultyFilter === "all" ||
        String(problem.difficulty || "").toLowerCase() === difficultyFilter,
    )
    .filter(
      (problem) =>
        signalFilter === "all" || getProblemSignal(problem).key === signalFilter,
    )
    .sort((a, b) => {
      if (problemSort === "success-low") {
        return Number(a.success_rate || 0) - Number(b.success_rate || 0);
      }
      if (problemSort === "success-high") {
        return Number(b.success_rate || 0) - Number(a.success_rate || 0);
      }
      if (problemSort === "users") {
        return Number(b.unique_users || 0) - Number(a.unique_users || 0);
      }
      return Number(b.total_attempts || 0) - Number(a.total_attempts || 0);
    });
};

export const getTopSubmissionResult = (overview) =>
  [...(overview?.submissionBreakdown || [])].sort(
    (a, b) => Number(b.count || 0) - Number(a.count || 0),
  )[0];

export const getPracticeSplitTotal = (practiceData) =>
  (practiceData?.problemBreakdown || []).reduce(
    (sum, item) => sum + Number(item.count || 0),
    0,
  );

export const getLowSolveTopics = (practiceData) =>
  [...(practiceData?.topTopics || [])]
    .filter((topic) => Number(topic.attempts || 0) >= 5)
    .sort((a, b) => {
      const aRate = Number(a.solved || 0) / Math.max(Number(a.attempts || 0), 1);
      const bRate = Number(b.solved || 0) / Math.max(Number(b.attempts || 0), 1);
      return aRate - bRate;
    })
    .slice(0, 3);

export const formatDuration = (seconds) => {
  const value = Number(seconds || 0);
  if (value >= 3600) return `${Math.round(value / 3600)}h`;
  if (value >= 60) return `${Math.round(value / 60)}m`;
  return `${value}s`;
};

export const formatRewardType = (type = "") =>
  String(type)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

export const formatStatus = (status = "") =>
  String(status || "watch")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

export const statusClass = (status) => `decision-status status-${status || "watch"}`;

export const getTopConceptIssues = (decisionData) =>
  [...(decisionData?.conceptDiagnostics || [])]
    .filter((item) => item.status !== "healthy")
    .sort((a, b) => {
      const rank = { critical: 0, needs_review: 1, watch: 2, healthy: 3 };
      return (rank[a.status] ?? 2) - (rank[b.status] ?? 2);
    })
    .slice(0, 6);

export const getTopProblemIssues = (decisionData) =>
  [...(decisionData?.problemQuality || [])]
    .filter((item) => item.status !== "healthy" && item.status !== "low_sample")
    .sort((a, b) => {
      const rank = { needs_review: 0, watch: 1, low_sample: 2, healthy: 3 };
      return (rank[a.status] ?? 2) - (rank[b.status] ?? 2);
    })
    .slice(0, 6);
