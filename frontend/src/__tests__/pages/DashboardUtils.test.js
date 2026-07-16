import {
  clamp,
  getCurrentTier,
  getDashboardViewModel,
  getNextTier,
  getRecoveryItems,
  getTierClass,
  getTierProgress,
  normalizeProgression,
  normalizeResult,
  normalizeStats,
  numberOr,
} from "../../pages/Dashboard/utils/dashboardUtils";

describe("Dashboard pure helpers", () => {
  test("normalizes numbers, ranges, and match results", () => {
    expect(numberOr("42")).toBe(42);
    expect(numberOr("nope", 7)).toBe(7);
    expect(clamp(140)).toBe(100);
    expect(clamp(-5)).toBe(0);
    expect(normalizeResult("WIN")).toBe("win");
    expect(normalizeResult("abandoned")).toBe("draw");
  });

  test("calculates rank tier state", () => {
    expect(getCurrentTier(1250).name).toBe("Silver II");
    expect(getNextTier(1250).name).toBe("Silver I");
    expect(getTierProgress(1250)).toBeCloseTo(16.66, 1);
    expect(getTierClass(2000)).toBe("tier-gold");
  });

  test("normalizes progression and stats from flexible payloads", () => {
    expect(normalizeProgression(null, 250)).toMatchObject({
      level: 3,
      title: "Practitioner",
      xpInLevel: 50,
    });

    expect(
      normalizeStats({
        stats: {
          total_matches: 4,
          wins: 3,
          losses: 1,
          totalXp: 900,
        },
      }),
    ).toMatchObject({
      totalMatches: 4,
      wins: 3,
      losses: 1,
      total_xp: 900,
    });
  });

  test("normalizes recovery item shapes", () => {
    expect(getRecoveryItems({ recoveryItems: [{ id: 1 }] })).toEqual([{ id: 1 }]);
    expect(getRecoveryItems({ recovery: [{ id: 2 }] })).toEqual([{ id: 2 }]);
    expect(getRecoveryItems({ recovery: { items: [{ id: 3 }] } })).toEqual([{ id: 3 }]);
    expect(getRecoveryItems({})).toEqual([]);
  });

  test("builds dashboard view model for empty and recovery states", () => {
    const empty = getDashboardViewModel({
      activeMatch: null,
      conceptAnalytics: null,
      dashboardSummary: null,
      matchHistory: [],
      practiceStats: { solved: 0, totalEngaged: 0, conceptsCompleted: 0 },
      recoveryItems: [],
      sharedNextAction: null,
      stats: normalizeStats({ totalMatches: 0, elo: 1200 }),
    });

    expect(empty.isEmptyState).toBe(true);
    expect(empty.trainingFocus).toBe("programming fundamentals");
    expect(empty.readinessTone).toBe("foundation");

    const recovery = getDashboardViewModel({
      activeMatch: null,
      conceptAnalytics: { focusArea: { name: "Loops", accuracy: 45 } },
      dashboardSummary: null,
      matchHistory: [{ result: "win" }, { result: "loss" }],
      practiceStats: { solved: 2, totalEngaged: 3, conceptsCompleted: 1 },
      recoveryItems: [{ conceptName: "Loops", route: "/practice/4" }],
      sharedNextAction: null,
      stats: normalizeStats({ totalMatches: 5, wins: 3, losses: 2, elo: 1250 }),
    });

    expect(recovery.isEmptyState).toBe(false);
    expect(recovery.primaryRecovery).toMatchObject({ conceptName: "Loops" });
    expect(recovery.recentWins).toBe(1);
    expect(recovery.statsBarItems.map((item) => item.label)).toContain("Readiness");
  });
});
