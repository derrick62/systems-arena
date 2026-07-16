import {
  buildImportBannerMessage,
  getActiveFilterCount,
  getContentSummary,
  getImportBannerFromParams,
  getProblemHealthFlags,
  getProblemRowPresentation,
  getReviewFilters,
  hasHealthIssue,
  removeImportParams,
} from "../../pages/admin/utils/adminProblemsUtils";

const problem = {
  problem_id: 42,
  title: "",
  concept_name: "",
  problem_type: "practice",
  difficulty: "",
  tag_names: "arrays, loops, basics, extra",
  test_case_count: 0,
  visible_test_count: 0,
  secret_test_count: 0,
  hint: "",
  explanation: "",
};

describe("AdminProblems helpers", () => {
  test("builds and removes import notification data", () => {
    const params = new URLSearchParams("imported=3&skipped=2&duplicates=1&concept=7");
    const banner = getImportBannerFromParams(params);

    expect(banner).toEqual({ imported: 3, skipped: 2, duplicates: 1 });
    expect(buildImportBannerMessage(banner)).toBe(
      "3 problems imported · 1 duplicate skipped · 1 skipped due to errors",
    );
    expect(removeImportParams(params).toString()).toBe("concept=7");
  });

  test("detects content health issues and review counts", () => {
    expect(hasHealthIssue(problem, "judge-blockers")).toBe(true);
    expect(hasHealthIssue(problem, "missing-tags")).toBe(false);
    expect(hasHealthIssue(problem, "missing-hint")).toBe(true);

    expect(getProblemHealthFlags(problem).map(([, label]) => label)).toEqual([
      "tests",
      "secret",
      "hint",
      "explanation",
    ]);

    expect(getContentSummary([problem])).toEqual({
      total: 1,
      judgeBlockers: 1,
    });
    expect(getReviewFilters([problem]).find((item) => item.value === "missing-secret").count).toBe(1);
  });

  test("summarizes active filters and row presentation", () => {
    expect(
      getActiveFilterCount({
        filterConcept: "all",
        filterDifficulty: "Easy",
        filterHealth: "all",
        filterType: "practice",
        searchTerm: "array",
      }),
    ).toBe(3);

    expect(getProblemRowPresentation(problem)).toMatchObject({
      conceptName: "—",
      difficulty: "Unknown",
      problemTitle: "Problem #42",
      problemType: "Practice",
      tags: ["arrays", "loops", "basics"],
    });
  });
});
