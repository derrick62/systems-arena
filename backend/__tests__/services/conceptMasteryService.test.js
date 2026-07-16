const {
  buildConceptMastery,
  buildPracticeGuidance,
  buildSkipGuidance,
} = require("../../services/conceptMasteryService");

describe("conceptMasteryService", () => {
  test("labels untouched concepts as not started", () => {
    const mastery = buildConceptMastery({ totalProblems: 5 });

    expect(mastery).toMatchObject({
      status: "not_started",
      label: "Not Started",
      solvedPercent: 0,
      remainingToReady: 4,
    });
  });

  test("labels readiness and mastery from existing progress counts", () => {
    expect(
      buildConceptMastery({
        solved: 4,
        attempted: 5,
        skipped: 1,
        totalProblems: 5,
        thresholdPercent: 80,
      }),
    ).toMatchObject({
      status: "strong",
      label: "Strong",
      solvedPercent: 80,
      remainingToReady: 0,
      reason: expect.stringContaining("readiness"),
    });

    expect(
      buildConceptMastery({
        solved: 5,
        attempted: 5,
        totalProblems: 5,
        thresholdPercent: 80,
      }),
    ).toMatchObject({
      status: "mastered",
      label: "Mastered",
      solvedPercent: 100,
      remainingToReady: 0,
    });
  });

  test("does not overstate mastery when recovery signals remain", () => {
    const mastery = buildConceptMastery({
      solved: 5,
      attempted: 5,
      skipped: 1,
      failedAttempts: 3,
      highAttemptProblems: 1,
      totalProblems: 5,
    });

    expect(mastery).toMatchObject({
      status: "strong",
      label: "Strong",
      remainingToReady: 0,
    });
    expect(mastery.score).toBeLessThan(100);
    expect(mastery.riskSignals.length).toBeGreaterThan(0);
    expect(mastery.nextAction).toContain("recovery");
  });

  test("builds practical feedback guidance", () => {
    const mastery = buildConceptMastery({
      solved: 2,
      attempted: 3,
      totalProblems: 5,
      thresholdPercent: 80,
    });
    const guidance = buildPracticeGuidance({
      problem: {
        concept_name: "Loops",
        learning_goal: "Use loop boundaries correctly.",
      },
      mastery,
      attemptNumber: 2,
    });
    const skipGuidance = buildSkipGuidance({ mastery });

    expect(guidance.focus).toBe("Use loop boundaries correctly.");
    expect(guidance.afterMiss).toContain("trace");
    expect(guidance.beforeSubmit).toHaveLength(3);
    expect(skipGuidance.nextStep).toContain("2 more solved");
  });
});
