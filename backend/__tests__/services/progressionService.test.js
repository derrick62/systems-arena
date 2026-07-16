const progressionService = require("../../services/progressionService");

describe("progressionService", () => {
  test("starts new players at level 1", () => {
    expect(progressionService.getProgression(0)).toEqual(
      expect.objectContaining({
        level: 1,
        title: "Novice",
        totalXp: 0,
        currentLevelXp: 0,
        nextLevelXp: 100,
        xpRemaining: 100,
        progressPercent: 0,
      }),
    );
  });

  test("calculates level progress from total XP", () => {
    expect(progressionService.getProgression(150)).toEqual(
      expect.objectContaining({
        level: 2,
        title: "Syntax Scout",
        totalXp: 150,
        currentLevelXp: 100,
        nextLevelXp: 250,
        xpIntoLevel: 50,
        xpForNextLevel: 150,
        xpRemaining: 100,
        progressPercent: 33,
      }),
    );
  });

  test("handles higher levels beyond the preset table", () => {
    const progression = progressionService.getProgression(7000);

    expect(progression.level).toBeGreaterThan(10);
    expect(progression.nextLevelXp).toBeGreaterThan(progression.currentLevelXp);
    expect(progression.progressPercent).toBeGreaterThanOrEqual(0);
    expect(progression.progressPercent).toBeLessThanOrEqual(100);
  });

  test("normalizes invalid XP safely", () => {
    expect(progressionService.getProgression(-20).totalXp).toBe(0);
    expect(progressionService.getProgression("not-xp").level).toBe(1);
  });
});
