jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/practiceRecoveryService", () => ({
  getRecoveryQueue: jest.fn(),
}));

const db = require("../../config/database");
const practiceRecoveryService = require("../../services/practiceRecoveryService");
const recommendationService = require("../../services/recommendationService");

describe("recommendationService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("uses recovery work as the highest priority next action", async () => {
    practiceRecoveryService.getRecoveryQueue.mockResolvedValueOnce([
      {
        conceptId: 4,
        conceptName: "Loops",
        problemId: 91,
        route: "/practice/4?problemId=91",
        reason: "You skipped this before solving.",
      },
    ]);

    const action = await recommendationService.getUserNextAction({ userId: 7 });

    expect(action).toEqual({
      type: "practice_recovery",
      label: "Recover Loops",
      reason: "You skipped this before solving.",
      target: { conceptId: 4, problemId: 91 },
      route: "/practice/4?problemId=91",
      priority: 90,
    });
    expect(db.query).not.toHaveBeenCalled();
  });

  test("falls back to the next incomplete practice concept", async () => {
    practiceRecoveryService.getRecoveryQueue.mockResolvedValueOnce([]);
    db.query.mockResolvedValueOnce([
      [
        {
          concept_id: 2,
          name: "Conditionals",
          practice_problem_count: 5,
          solved: 2,
        },
      ],
    ]);

    const action = await recommendationService.getUserNextAction({ userId: 7 });

    expect(action).toMatchObject({
      type: "practice_continue",
      label: "Continue Conditionals",
      target: { conceptId: 2, problemId: null },
      route: "/practice/2",
      priority: 70,
    });
  });

  test("builds match practice recommendations with the shared shape", () => {
    expect(
      recommendationService.buildMatchPracticeRecommendation({
        conceptId: 4,
        conceptName: "Loops",
        problemId: 92,
        reason: "Missed rounds show where recovery will help most.",
      }),
    ).toEqual({
      type: "practice_recovery",
      label: "Practice Loops",
      reason: "Missed rounds show where recovery will help most.",
      target: { conceptId: 4, problemId: 92 },
      route: "/practice/4?problemId=92",
      priority: 95,
    });
  });
});
