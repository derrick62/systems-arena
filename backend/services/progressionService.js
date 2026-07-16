/**
 * Progression levels are derived from total_xp so XP stays the single source
 * of truth. Keep this service pure: no database writes, no timestamps.
 */

const LEVEL_THRESHOLDS = [
  0,
  100,
  250,
  500,
  850,
  1300,
  1850,
  2500,
  3250,
  4100,
];

const LEVEL_TITLES = [
  { minLevel: 15, title: "LiveCode Master" },
  { minLevel: 13, title: "Systems Thinker" },
  { minLevel: 11, title: "Arena Contender" },
  { minLevel: 9, title: "Code Strategist" },
  { minLevel: 7, title: "Algorithm Apprentice" },
  { minLevel: 5, title: "Debug Tactician" },
  { minLevel: 4, title: "Problem Solver" },
  { minLevel: 3, title: "Logic Builder" },
  { minLevel: 2, title: "Syntax Scout" },
  { minLevel: 1, title: "Novice" },
];

const normalizeXp = (totalXp) => {
  const parsed = Number(totalXp);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.floor(parsed);
};

const getLevelThreshold = (level) => {
  const normalizedLevel = Math.max(1, Math.floor(Number(level) || 1));
  const preset = LEVEL_THRESHOLDS[normalizedLevel - 1];
  if (preset !== undefined) return preset;

  const lastPresetLevel = LEVEL_THRESHOLDS.length;
  const lastThreshold = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
  let threshold = lastThreshold;

  for (let currentLevel = lastPresetLevel + 1; currentLevel <= normalizedLevel; currentLevel += 1) {
    const previousGap = 850 + (currentLevel - lastPresetLevel - 1) * 150;
    threshold += previousGap;
  }

  return threshold;
};

const getTitleForLevel = (level) => {
  const normalizedLevel = Math.max(1, Math.floor(Number(level) || 1));
  return LEVEL_TITLES.find((entry) => normalizedLevel >= entry.minLevel).title;
};

const getProgression = (totalXp) => {
  const xp = normalizeXp(totalXp);
  let level = 1;

  while (xp >= getLevelThreshold(level + 1)) {
    level += 1;
  }

  const currentLevelXp = getLevelThreshold(level);
  const nextLevelXp = getLevelThreshold(level + 1);
  const xpIntoLevel = xp - currentLevelXp;
  const xpForNextLevel = Math.max(1, nextLevelXp - currentLevelXp);
  const xpRemaining = Math.max(0, nextLevelXp - xp);

  return {
    level,
    title: getTitleForLevel(level),
    totalXp: xp,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpForNextLevel,
    xpRemaining,
    progressPercent: Math.min(100, Math.round((xpIntoLevel / xpForNextLevel) * 100)),
  };
};

module.exports = {
  LEVEL_THRESHOLDS,
  getLevelThreshold,
  getProgression,
  getTitleForLevel,
};
