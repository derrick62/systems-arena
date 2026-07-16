import {
  formatDuration,
  formatRewardType,
  formatStatus,
  getCorrectRate,
  getLowSolveTopics,
  getPracticeSplitTotal,
  getProblemSignal,
  getProblemStats,
  getTopConceptIssues,
  getTopProblemIssues,
  getTotalSubmissions,
  getVisibleAnalyticsProblems,
} from "../../pages/admin/utils/adminAnalyticsUtils";

const problems = [
  {
    problem_id: 1,
    title: "Two Sum",
    concept_name: "Arrays",
    difficulty: "Easy",
    tag_names: "hashmap",
    total_attempts: 10,
    success_rate: 20,
    unique_users: 6,
  },
  {
    problem_id: 2,
    title: "Graph Walk",
    concept_name: "Graphs",
    difficulty: "Hard",
    tag_names: "dfs",
    total_attempts: 3,
    success_rate: 90,
    unique_users: 2,
  },
  {
    problem_id: 3,
    title: "Stack Frames",
    concept_name: "Stacks",
    difficulty: "Medium",
    tag_names: "stack",
    total_attempts: 20,
    success_rate: 70,
    unique_users: 12,
  },
];

describe("AdminAnalytics helpers", () => {
  test("summarizes submissions and formatting", () => {
    const overview = {
      submissionBreakdown: [
        { result: "correct", count: 4 },
        { result: "wrong", count: 6 },
      ],
    };

    expect(getTotalSubmissions(overview)).toBe(10);
    expect(getCorrectRate(overview)).toBe(40);
    expect(formatDuration(3600)).toBe("1h");
    expect(formatDuration(120)).toBe("2m");
    expect(formatRewardType("practice_solved")).toBe("Practice Solved");
    expect(formatStatus("needs_review")).toBe("Needs Review");
  });

  test("classifies and filters problem analytics", () => {
    expect(getProblemSignal(problems[0])).toEqual({
      key: "needs-review",
      label: "Needs review",
    });
    expect(getProblemSignal(problems[1])).toEqual({
      key: "low-sample",
      label: "Low sample",
    });

    expect(getProblemStats(problems)).toMatchObject({
      attempts: 33,
      avgSuccess: 60,
      mostAttempted: "Stack Frames",
      lowestSuccess: "Two Sum",
    });

    expect(
      getVisibleAnalyticsProblems({
        difficultyFilter: "all",
        problemSearch: "graph",
        problemSort: "users",
        problems,
        signalFilter: "all",
      }).map((problem) => problem.problem_id),
    ).toEqual([2]);
  });

  test("summarizes practice and decision issue lists", () => {
    const practiceData = {
      problemBreakdown: [{ count: 2 }, { count: 3 }],
      topTopics: [
        { concept_name: "Loops", attempts: 10, solved: 2 },
        { concept_name: "Arrays", attempts: 10, solved: 8 },
        { concept_name: "Small", attempts: 2, solved: 0 },
      ],
    };
    const decisionData = {
      conceptDiagnostics: [
        { conceptId: 1, status: "healthy" },
        { conceptId: 2, status: "critical" },
        { conceptId: 3, status: "watch" },
      ],
      problemQuality: [
        { problemId: 1, status: "low_sample" },
        { problemId: 2, status: "needs_review" },
        { problemId: 3, status: "healthy" },
      ],
    };

    expect(getPracticeSplitTotal(practiceData)).toBe(5);
    expect(getLowSolveTopics(practiceData).map((topic) => topic.concept_name)).toEqual([
      "Loops",
      "Arrays",
    ]);
    expect(getTopConceptIssues(decisionData).map((item) => item.conceptId)).toEqual([2, 3]);
    expect(getTopProblemIssues(decisionData).map((item) => item.problemId)).toEqual([2]);
  });
});
