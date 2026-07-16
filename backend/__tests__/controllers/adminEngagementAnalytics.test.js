const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/healthService", () => ({
  liveness: jest.fn(),
  readiness: jest.fn(),
}));

const db = require("../../config/database");
const analyticsController = require("../../controllers/admin/analyticsController");

describe("Admin engagement analytics", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns retention, activity, practice time, stuck learners, and transfer signals", async () => {
    db.query
      .mockResolvedValueOnce([[
        {
          active_learners_7d: 4,
          active_learners_30d: 8,
          active_seconds_7d: 7200,
          events_7d: 30,
          solves_7d: 6,
          skips_7d: 2,
          matches_created_7d: 3,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          date: "2026-06-20",
          active_learners: 3,
          events: 12,
          active_seconds: 1800,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          day1_eligible: 10,
          day1_retained: 7,
          day7_eligible: 8,
          day7_retained: 3,
          day30_eligible: 4,
          day30_retained: 1,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          concept_id: 2,
          name: "Loops",
          learners: 5,
          progress_records: 9,
          time_spent_seconds: 3600,
          avg_time_spent_seconds: 400,
          solved_records: 4,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          solved_records: 12,
          avg_time_to_solve_seconds: 540,
          avg_attempts_before_solve: 2.3,
          avg_last_solve_duration_seconds: 180,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          user_id: 7,
          username: "Ada",
          stuck_records: 3,
          failed_attempts: 7,
          skip_events: 2,
          last_activity: "2026-06-20 10:00:00",
          practice_seconds: 2400,
          concepts: "Loops",
        },
      ]])
      .mockResolvedValueOnce([[
        {
          concept_id: 2,
          name: "Loops",
          practice_learners: 6,
          ready_learners: 3,
          arena_learners: 2,
          arena_success_learners: 1,
        },
      ]])
      .mockResolvedValueOnce([[
        {
          user_id: 7,
          username: "Ada",
          last_seen_at: "2026-06-20 10:10:00",
          active_seconds_total: 5000,
          events_7d: 10,
          active_seconds_7d: 1200,
        },
      ]]);

    const req = mockRequest();
    const res = mockResponse();
    const next = mockNext();

    await analyticsController.getEngagementAnalytics(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledTimes(8);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          summary: expect.objectContaining({
            activeLearners7d: 4,
            activeLearners30d: 8,
            activeSeconds7d: 7200,
            solveToSkipRatio: 3,
          }),
          retention: expect.objectContaining({
            day1: { eligible: 10, retained: 7, rate: 70 },
            day7: { eligible: 8, retained: 3, rate: 38 },
            day30: { eligible: 4, retained: 1, rate: 25 },
          }),
          practiceTimeByConcept: [
            expect.objectContaining({
              conceptId: 2,
              name: "Loops",
              timeSpentSeconds: 3600,
            }),
          ],
          solveEfficiency: expect.objectContaining({
            avgTimeToSolveSeconds: 540,
            avgAttemptsBeforeSolve: 2.3,
          }),
          stuckLearners: [
            expect.objectContaining({
              userId: 7,
              failedAttempts: 7,
            }),
          ],
          transferByConcept: [
            expect.objectContaining({
              conceptId: 2,
              readinessRate: 50,
              transferRate: 67,
              arenaSuccessRate: 50,
            }),
          ],
          topActiveLearners: [
            expect.objectContaining({
              userId: 7,
              activeSeconds7d: 1200,
            }),
          ],
          recommendedActions: expect.any(Array),
        }),
      }),
    );
  });
});
