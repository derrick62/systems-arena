const { AppError } = require("../../middleware/errorHandler");

const normalizeProblemTitle = (title) => String(title || "").trim().toLowerCase();

const duplicateProblemError = () =>
  new AppError(
    "A problem with this title already exists for the selected concept and type.",
    409,
    "DUPLICATE_PROBLEM",
  );

const isProblemIdentityDuplicateError = (error) =>
  error?.code === "ER_DUP_ENTRY" &&
  String(error?.message || "").includes("unique_problem_identity");

const resolveProblemFormat = (problemFormat, functionSignature) => {
  if (problemFormat) return problemFormat;
  return functionSignature ? "function" : "script";
};

const validateProblemFormat = (problemFormat, functionSignature) => {
  if (problemFormat && !["script", "function"].includes(problemFormat)) {
    throw new AppError(
      "problem_format must be 'script' or 'function'",
      400,
      "VALIDATION_ERROR",
    );
  }

  if (problemFormat === "function" && !functionSignature) {
    throw new AppError(
      "function_signature is required for function-format problems",
      400,
      "VALIDATION_ERROR",
    );
  }
};

const collectImportQualityWarnings = (problem, resolvedProblemFormat) => {
  const warnings = [];
  const testCases = Array.isArray(problem.test_cases) ? problem.test_cases : [];
  const visibleCount = testCases.filter((tc) => !tc.is_secret).length;
  const secretCount = testCases.filter((tc) => tc.is_secret).length;

  if (testCases.length === 0) warnings.push("No test cases provided");
  if (visibleCount === 0) warnings.push("No visible test case");
  if (secretCount === 0) warnings.push("No secret test case");
  if (!Array.isArray(problem.tags) || problem.tags.length === 0) warnings.push("No tags provided");
  if (!problem.hint) warnings.push("No hint provided");
  if (!problem.explanation) warnings.push("No explanation provided");
  if (!problem.learning_goal) warnings.push("No learning goal provided");
  if (resolvedProblemFormat === "function" && !problem.function_signature) {
    warnings.push("Function problem has no function_signature");
  }

  return warnings;
};

const parsePaging = (query = {}) => ({
  limit: Math.min(parseInt(query.limit || "25", 10) || 25, 100),
  offset: Math.max(parseInt(query.offset || "0", 10) || 0, 0),
});

const pagingMeta = ({ limit, offset, rowCount }) => ({
  limit,
  offset,
  count: Math.min(rowCount, limit),
  hasMore: rowCount > limit,
});

const slugifyTag = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const normalizeTags = (tags) => {
  if (!tags) return [];

  const rawTags = Array.isArray(tags)
    ? tags
    : String(tags)
        .split(",")
        .map((tag) => tag.trim());

  const seen = new Set();
  return rawTags
    .map((tag) => String(tag || "").trim())
    .filter(Boolean)
    .filter((tag) => {
      const slug = slugifyTag(tag);
      if (!slug || seen.has(slug)) return false;
      seen.add(slug);
      return true;
    });
};

const parsePositiveInt = (value, fallback) => {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const defaultQualityForDifficulty = (difficulty) => {
  if (difficulty === "Hard") {
    return { estimated_time_sec: 900, xp_reward: 35, points: 350 };
  }

  if (difficulty === "Medium") {
    return { estimated_time_sec: 600, xp_reward: 20, points: 200 };
  }

  return { estimated_time_sec: 300, xp_reward: 10, points: 100 };
};

const resolveCurriculumMetadata = ({
  learning_goal,
  pattern_type,
  cognitive_level,
  hint_level,
  is_assessment,
  problem_type,
  practice_type,
  difficulty,
}) => {
  const validCognitiveLevels = ["recall", "apply", "combine", "transfer"];
  const validHintLevels = ["none", "light", "medium", "strong"];
  const resolvedProblemType = problem_type || "competitive";
  const resolvedPracticeType = practice_type || "practice";

  return {
    learning_goal: learning_goal?.trim() || null,
    pattern_type: pattern_type?.trim() || null,
    cognitive_level: validCognitiveLevels.includes(cognitive_level)
      ? cognitive_level
      : resolvedProblemType === "competitive"
        ? "transfer"
        : resolvedPracticeType === "guided"
          ? "recall"
          : difficulty === "Hard"
            ? "combine"
            : "apply",
    hint_level: validHintLevels.includes(hint_level)
      ? hint_level
      : resolvedProblemType === "competitive"
        ? "none"
        : resolvedPracticeType === "guided"
          ? "strong"
          : difficulty === "Hard"
            ? "light"
            : "medium",
    is_assessment: Boolean(is_assessment || resolvedProblemType === "competitive"),
  };
};

module.exports = {
  collectImportQualityWarnings,
  defaultQualityForDifficulty,
  duplicateProblemError,
  isProblemIdentityDuplicateError,
  normalizeProblemTitle,
  normalizeTags,
  pagingMeta,
  parsePaging,
  parsePositiveInt,
  resolveCurriculumMetadata,
  resolveProblemFormat,
  slugifyTag,
  validateProblemFormat,
};
