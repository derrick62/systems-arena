const FALLBACK_THRESHOLDS = [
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

const FALLBACK_TITLES = [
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

const normalizeXp = (value) => {
  const xp = Number(value);
  return Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0;
};

const getFallbackThreshold = (level) => {
  const normalizedLevel = Math.max(1, Math.floor(Number(level) || 1));
  const preset = FALLBACK_THRESHOLDS[normalizedLevel - 1];
  if (preset !== undefined) return preset;

  let threshold = FALLBACK_THRESHOLDS[FALLBACK_THRESHOLDS.length - 1];
  for (
    let currentLevel = FALLBACK_THRESHOLDS.length + 1;
    currentLevel <= normalizedLevel;
    currentLevel += 1
  ) {
    threshold += 850 + (currentLevel - FALLBACK_THRESHOLDS.length - 1) * 150;
  }
  return threshold;
};

const getFallbackTitle = (level) =>
  FALLBACK_TITLES.find((entry) => level >= entry.minLevel).title;

export const buildFallbackProgression = (totalXp = 0) => {
  const xp = normalizeXp(totalXp);
  let level = 1;
  while (xp >= getFallbackThreshold(level + 1)) {
    level += 1;
  }

  const currentLevelXp = getFallbackThreshold(level);
  const nextLevelXp = getFallbackThreshold(level + 1);
  const xpIntoLevel = xp - currentLevelXp;
  const xpForNextLevel = Math.max(1, nextLevelXp - currentLevelXp);

  return {
    level,
    title: getFallbackTitle(level),
    totalXp: xp,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpForNextLevel,
    xpRemaining: Math.max(0, nextLevelXp - xp),
    progressPercent: Math.min(100, Math.round((xpIntoLevel / xpForNextLevel) * 100)),
  };
};

export const normalizeProgression = (progression, totalXp = 0) => {
  const fallback = buildFallbackProgression(totalXp);
  if (!progression || typeof progression !== "object") return fallback;

  const level = Math.max(1, Math.floor(Number(progression.level) || fallback.level));
  const currentLevelXp = normalizeXp(progression.currentLevelXp ?? fallback.currentLevelXp);
  const nextLevelXp = Math.max(
    currentLevelXp + 1,
    normalizeXp(progression.nextLevelXp ?? fallback.nextLevelXp),
  );
  const total = normalizeXp(progression.totalXp ?? totalXp);
  const xpForNextLevel = Math.max(
    1,
    Number(progression.xpForNextLevel) || nextLevelXp - currentLevelXp,
  );
  const xpIntoLevel = Math.max(0, Number(progression.xpIntoLevel) || total - currentLevelXp);

  return {
    ...fallback,
    ...progression,
    level,
    title: progression.title || fallback.title,
    totalXp: total,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpForNextLevel,
    xpRemaining: Math.max(0, Number(progression.xpRemaining) || nextLevelXp - total),
    progressPercent: Math.min(
      100,
      Math.max(0, Math.round(Number(progression.progressPercent) || fallback.progressPercent)),
    ),
  };
};
