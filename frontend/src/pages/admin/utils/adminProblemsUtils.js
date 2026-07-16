export const ADMIN_PROBLEMS_PAGE_SIZE = 15;

export const getInitialImportReport = () => {
  try {
    const raw = sessionStorage.getItem("admin.lastImportReport");
    if (!raw) return null;
    sessionStorage.removeItem("admin.lastImportReport");
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
};

export const getImportBannerFromParams = (searchParams) => {
  const imported = parseInt(searchParams.get("imported"), 10);
  const skipped = parseInt(searchParams.get("skipped"), 10);
  const duplicates = parseInt(searchParams.get("duplicates"), 10);

  if (Number.isNaN(imported)) return null;

  return {
    imported,
    skipped: Number.isNaN(skipped) ? 0 : skipped,
    duplicates: Number.isNaN(duplicates) ? 0 : duplicates,
  };
};

export const removeImportParams = (searchParams) => {
  const cleaned = new URLSearchParams(searchParams);
  cleaned.delete("imported");
  cleaned.delete("skipped");
  cleaned.delete("duplicates");
  return cleaned;
};

export const buildImportBannerMessage = (banner) => {
  const parts = [`${banner.imported} problem${banner.imported === 1 ? "" : "s"} imported`];

  if (banner.duplicates > 0) {
    parts.push(`${banner.duplicates} duplicate${banner.duplicates === 1 ? "" : "s"} skipped`);
  }

  const otherSkipped = banner.skipped - banner.duplicates;
  if (otherSkipped > 0) {
    parts.push(`${otherSkipped} skipped due to errors`);
  }

  return parts.join(" · ");
};

export const hasHealthIssue = (problem, issue) => {
  if (issue === "missing-tests") return Number(problem.test_case_count || 0) === 0;
  if (issue === "missing-secret") return Number(problem.secret_test_count || 0) === 0;
  if (issue === "judge-blockers") {
    return (
      Number(problem.test_case_count || 0) === 0 ||
      Number(problem.secret_test_count || 0) === 0
    );
  }
  if (issue === "missing-tags") return !String(problem.tag_names || "").trim();
  if (issue === "missing-hint") return !String(problem.hint || "").trim();
  if (issue === "missing-explanation") {
    return !String(problem.explanation || "").trim();
  }
  return false;
};

export const problemHasAnyIssue = (problem) =>
  [
    "missing-tests",
    "missing-secret",
    "missing-tags",
    "missing-hint",
    "missing-explanation",
  ].some((issue) => hasHealthIssue(problem, issue));

export const getContentSummary = (problems) => ({
  total: problems.length,
  judgeBlockers: problems.filter((problem) =>
    ["missing-tests", "missing-secret"].some((issue) => hasHealthIssue(problem, issue)),
  ).length,
});

export const getReviewFilters = (problems) => {
  const contentSummary = getContentSummary(problems);

  return [
    { label: "All", value: "all", count: contentSummary.total },
    { label: "Judge blockers", value: "judge-blockers", count: contentSummary.judgeBlockers },
    {
      label: "Missing secret",
      value: "missing-secret",
      count: problems.filter((problem) => hasHealthIssue(problem, "missing-secret")).length,
    },
    {
      label: "Missing tags",
      value: "missing-tags",
      count: problems.filter((problem) => hasHealthIssue(problem, "missing-tags")).length,
    },
    {
      label: "Missing teaching",
      value: "missing-explanation",
      count: problems.filter((problem) => hasHealthIssue(problem, "missing-explanation")).length,
    },
  ];
};

export const getActiveFilterCount = ({
  filterConcept,
  filterDifficulty,
  filterHealth,
  filterType,
  searchTerm,
}) =>
  [
    filterConcept !== "all",
    filterDifficulty !== "all",
    filterType !== "all",
    filterHealth !== "all",
    Boolean(searchTerm.trim()),
  ].filter(Boolean).length;

export const getProblemHealthFlags = (problem) =>
  [
    ["missing-tests", "tests"],
    ["missing-secret", "secret"],
    ["missing-tags", "tags"],
    ["missing-hint", "hint"],
    ["missing-explanation", "explanation"],
  ].filter(([issue]) => hasHealthIssue(problem, issue));

export const getProblemRowPresentation = (problem) => {
  const problemTitle =
    String(problem.title || "").trim() || `Problem #${problem.problem_id}`;
  const conceptName = String(problem.concept_name || "").trim() || "—";
  const problemType = problem.problem_type === "practice" ? "Practice" : "Competitive";
  const difficulty = String(problem.difficulty || "").trim() || "Unknown";
  const tags = (problem.tag_names || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 3);

  return {
    conceptName,
    difficulty,
    problemTitle,
    problemType,
    tags,
  };
};
