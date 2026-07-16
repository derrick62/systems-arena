// services/problemService.js (Improved)

const problemModel = require("../models/problemModel");
const settingsModel = require("../models/settingsModel");

const DEFAULT_DIFFICULTY_SEQUENCE = ["Easy", "Easy", "Medium", "Medium", "Hard"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const FALLBACKS = {
  Easy: ["Medium", "Hard"],
  Medium: ["Easy", "Hard"],
  Hard: ["Medium", "Easy"],
};

exports.getRandomConcept = async () => {
  return await problemModel.getRandomConcept();
};

exports.getProblemsForMatch = async (conceptId, playerIds = []) => {
  const selected = [];
  const selectedIds = new Set();
  const settings = await settingsModel.getAll();
  const sequence = parseDifficultySequence(settings.arena_difficulty_sequence);
  const avoidRecentRepeats = settings.arena_avoid_recent_repeats !== "false";
  const recentIds = avoidRecentRepeats
    ? await problemModel.getRecentCompetitiveProblemIdsForUsers(
        conceptId,
        playerIds,
        60,
      )
    : [];

  for (const difficulty of sequence) {
    await addProblemForSlot({
      conceptId,
      selected,
      selectedIds,
      difficulty,
      recentIds,
    });
  }

  return selected.slice(0, sequence.length).map(({ _matchSlot, ...problem }) => problem);
};

const parseDifficultySequence = (value) => {
  if (!value) return DEFAULT_DIFFICULTY_SEQUENCE;

  const parsed = String(value)
    .split(",")
    .map((item) => item.trim())
    .filter((item) => DIFFICULTIES.includes(item));

  return parsed.length > 0 ? parsed : DEFAULT_DIFFICULTY_SEQUENCE;
};

async function addProblemForSlot({
  conceptId,
  selected,
  selectedIds,
  difficulty,
  recentIds,
}) {
  const candidates = [difficulty, ...(FALLBACKS[difficulty] || [])];

  for (const candidateDifficulty of candidates) {
    const problem = await pickProblem(
      conceptId,
      candidateDifficulty,
      selectedIds,
      recentIds,
    );
    if (problem) {
      selectedIds.add(problem.problem_id);
      selected.push({ ...problem, _matchSlot: difficulty });
      return;
    }
  }

  // If recent-repeat protection leaves the pool too small, retry without it.
  for (const candidateDifficulty of candidates) {
    const problem = await pickProblem(conceptId, candidateDifficulty, selectedIds);
    if (problem) {
      selectedIds.add(problem.problem_id);
      selected.push({ ...problem, _matchSlot: difficulty });
      return;
    }
  }
}

async function pickProblem(
  conceptId,
  difficulty,
  selectedIds,
  recentIds = [],
) {
  const excludeIds = [...new Set([...selectedIds, ...recentIds])];
  const problems = await problemModel.getCompetitionReadyByDifficulty(
    conceptId,
    difficulty,
    1,
    excludeIds,
  );

  return problems[0] || null;
}
