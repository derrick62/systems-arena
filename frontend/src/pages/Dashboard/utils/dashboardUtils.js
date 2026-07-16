export const ELO_TIERS = [
  { name: "Bronze III", minElo: 0 },
  { name: "Bronze II", minElo: 300 },
  { name: "Bronze I", minElo: 600 },
  { name: "Silver III", minElo: 900 },
  { name: "Silver II", minElo: 1200 },
  { name: "Silver I", minElo: 1500 },
  { name: "Gold III", minElo: 1800 },
  { name: "Gold II", minElo: 2100 },
  { name: "Gold I", minElo: 2400 },
  { name: "Platinum", minElo: 2700 },
];

export const LEVEL_TITLES = [
  "Novice",
  "Apprentice",
  "Practitioner",
  "Problem Solver",
  "Arena Regular",
  "Code Strategist",
  "LiveCode Master",
];

export const DEFAULT_STATS = {
  totalMatches: 0,
  wins: 0,
  losses: 0,
  elo: 1200,
  current_streak: 0,
  longest_streak: 0,
  total_xp: 0,
  progression: null,
};

export const numberOr = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

export const clamp = (value, min = 0, max = 100) =>
  Math.min(max, Math.max(min, numberOr(value, min)));

export const normalizeResult = (result) => {
  const normalized = String(result || "draw").toLowerCase();
  if (["win", "loss", "draw"].includes(normalized)) return normalized;
  return "draw";
};

export const getCurrentTier = (elo) => {
  const safeElo = numberOr(elo, 1200);
  let tier = ELO_TIERS[0];

  for (let i = ELO_TIERS.length - 1; i >= 0; i -= 1) {
    if (safeElo >= ELO_TIERS[i].minElo) {
      tier = ELO_TIERS[i];
      break;
    }
  }

  return tier;
};

export const getNextTier = (elo) => {
  const current = getCurrentTier(elo);
  const index = ELO_TIERS.findIndex((tier) => tier.name === current.name);
  return index + 1 < ELO_TIERS.length ? ELO_TIERS[index + 1] : null;
};

export const getTierProgress = (elo) => {
  const safeElo = numberOr(elo, 1200);
  const current = getCurrentTier(safeElo);
  const next = getNextTier(safeElo);

  if (!next) return 100;

  return clamp(
    ((safeElo - current.minElo) / (next.minElo - current.minElo)) * 100,
  );
};

export const getTierClass = (elo) => {
  const tier = getCurrentTier(elo);
  if (tier.name.startsWith("Bronze")) return "tier-bronze";
  if (tier.name.startsWith("Silver")) return "tier-silver";
  if (tier.name.startsWith("Gold")) return "tier-gold";
  return "tier-platinum";
};

export const getReadinessTone = (score) => {
  if (score >= 75) return "ready";
  if (score >= 45) return "building";
  return "foundation";
};

export const getLevelTitle = (level) =>
  LEVEL_TITLES[Math.min(Math.max(numberOr(level, 1) - 1, 0), LEVEL_TITLES.length - 1)] ||
  "LiveCode Master";

export const normalizeProgression = (progression, totalXp = 0) => {
  const safeXp = numberOr(totalXp, 0);
  const level = numberOr(progression?.level, Math.floor(safeXp / 100) + 1);
  const xpInLevel = numberOr(progression?.xpInLevel, safeXp % 100);
  const xpForNextLevel = numberOr(progression?.xpForNextLevel, 100);
  const xpRemaining = Math.max(
    0,
    numberOr(progression?.xpRemaining, xpForNextLevel - xpInLevel),
  );
  const progressPercent = clamp(
    progression?.progressPercent ?? progression?.percentToNext ?? (xpInLevel / xpForNextLevel) * 100,
  );

  return {
    level,
    title: progression?.title || getLevelTitle(level),
    xpInLevel,
    xpForNextLevel,
    xpRemaining,
    progressPercent,
  };
};

export const normalizeStats = (summary = {}) => {
  const stats = summary.stats || summary.progress || summary;

  return {
    totalMatches: numberOr(stats.totalMatches ?? stats.total_matches),
    wins: numberOr(stats.wins),
    losses: numberOr(stats.losses),
    elo: numberOr(stats.elo, 1200),
    current_streak: numberOr(stats.current_streak ?? stats.currentStreak),
    longest_streak: numberOr(stats.longest_streak ?? stats.longestStreak),
    total_xp: numberOr(stats.total_xp ?? stats.totalXp),
    progression: stats.progression || summary.progression || null,
  };
};

export const getApiPayload = (response) => response?.data?.data || response?.data || {};

export const getRecoveryItems = (summary) => {
  if (Array.isArray(summary?.recoveryItems)) return summary.recoveryItems;
  if (Array.isArray(summary?.recovery)) return summary.recovery;
  if (Array.isArray(summary?.recovery?.items)) return summary.recovery.items;
  return [];
};

export const getDashboardViewModel = ({
  activeMatch,
  conceptAnalytics,
  dashboardSummary,
  matchHistory,
  practiceStats,
  recoveryItems,
  sharedNextAction,
  stats,
}) => {
  const currentTier = getCurrentTier(stats.elo);
  const nextTier = getNextTier(stats.elo);
  const tierProgress = getTierProgress(stats.elo);
  const progression = normalizeProgression(stats.progression, stats.total_xp);

  const solvedPractice = numberOr(practiceStats?.solved);
  const attemptedPractice = numberOr(practiceStats?.totalEngaged ?? practiceStats?.attempted);
  const conceptsCompleted = numberOr(practiceStats?.conceptsCompleted);
  const focusArea =
    dashboardSummary?.focusArea ||
    conceptAnalytics?.weakest ||
    conceptAnalytics?.focusArea ||
    null;
  const recommendedCount = numberOr(
    conceptAnalytics?.recommendedProblems?.length ?? dashboardSummary?.recommendedCount,
  );
  const primaryRecovery = recoveryItems[0] || null;
  const recentForm = matchHistory.slice(0, 5).map((match) => normalizeResult(match.result));
  const recentWins = recentForm.filter((result) => result === "win").length;
  const winRate =
    stats.totalMatches > 0 ? Math.round((stats.wins / stats.totalMatches) * 100) : 0;

  const trainingFocus =
    focusArea?.name || (conceptsCompleted > 0 ? "your next concept" : "programming fundamentals");

  const computedReadinessScore = Math.min(
    100,
    Math.round(solvedPractice * 8 + conceptsCompleted * 18 + Math.min(stats.totalMatches, 10) * 2),
  );
  const readinessScore = clamp(
    dashboardSummary?.readiness?.score ?? dashboardSummary?.readinessScore ?? computedReadinessScore,
  );
  const readinessLabel =
    dashboardSummary?.readiness?.label ||
    dashboardSummary?.readinessLabel ||
    (readinessScore >= 75
      ? "Competition Ready"
      : readinessScore >= 45
        ? "Almost Ready"
        : "Build Fundamentals");
  const readinessTone = getReadinessTone(readinessScore);

  const nextMilestone =
    progression.xpRemaining > 0
      ? `${progression.xpRemaining} XP to Level ${progression.level + 1}`
      : "Next level reached";

  const heroTone = activeMatch
    ? "hero-live"
    : primaryRecovery
      ? "hero-recovery"
      : readinessScore >= 60
        ? "hero-compete"
        : "hero-practice";

  const heroDescription = activeMatch
    ? "Rejoin the arena and finish the match."
    : primaryRecovery
      ? "Repair the weakest signal before pushing forward."
      : readinessScore >= 60
        ? "You are ready for a stronger arena test."
        : "Build one focused signal before competing.";

  const isEmptyState =
    !activeMatch && stats.totalMatches === 0 && attemptedPractice === 0;

  const statsBarItems = [
    {
      label: "Level",
      value: `L${progression.level}`,
      detail: progression.title,
    },
    {
      label: "Rank",
      value: currentTier.name,
      detail: `${stats.elo} ELO`,
    },
    {
      label: "Readiness",
      value: `${readinessScore}%`,
      detail: readinessLabel,
    },
    {
      label: "Win rate",
      value: `${winRate}%`,
      detail: `${stats.wins}W · ${stats.losses}L`,
    },
    {
      label: "XP",
      value: stats.total_xp,
      detail: nextMilestone,
    },
  ];

  return {
    attemptedPractice,
    currentTier,
    focusArea,
    heroDescription,
    heroTone,
    isEmptyState,
    nextMilestone,
    nextTier,
    primaryRecovery,
    readinessLabel,
    readinessScore,
    readinessTone,
    recentForm,
    recentWins,
    recommendedCount,
    sharedNextAction,
    statsBarItems,
    tierProgress,
    trainingFocus,
  };
};
