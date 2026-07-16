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

describe("Admin decision analytics", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns learning, quality, arena, intervention, and performance signals", async () => {
    const lastActivity = new Date("2026-06-01T10:00:00Z");

    db.query
      .mockResolvedValueOnce([
        [
          {
            active_learners_7d: 4,
            practice_engagements: 12,
            solved_problems: 7,
            skipped_problems: 2,
            avg_attempts_before_solve: 2.4,
            stuck_problem_records: 1,
            concept_completions: 3,
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            concept_id: 2,
            name: "Loops",
            engaged_learners: 5,
            engagements: 10,
            solved: 4,
            skipped: 3,
            stuck_records: 2,
            avg_attempts: 4.2,
            time_spent_seconds: 1500,
            ready_learners: 2,
            concept_learners: 5,
            arena_success_users: 1,
            arena_attempt_users: 4,
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            problem_id: 12,
            title: "Loop Sum",
            problem_type: "practice",
            difficulty: "Easy",
            concept_name: "Loops",
            practice_attempts: 8,
            practice_solved: 3,
            practice_skipped: 2,
            first_attempt_solves: 1,
            arena_attempts: 5,
            arena_correct: 1,
            wrong_count: 3,
            runtime_error_count: 1,
            hidden_failures: 2,
            hidden_checked: 3,
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            total_matches: 6,
            active_matches: 1,
            completed_matches: 5,
            draws: 1,
            avg_match_seconds: 180,
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            last_second_submissions: 3,
            last_second_correct: 1,
            last_second_unresolved: 1,
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            user_id: 7,
            username: "Ada",
            engaged_problems: 5,
            solved: 1,
            skipped: 2,
            failed_attempts: 6,
            last_activity: lastActivity,
            arena_correct: 0,
            arena_attempted: 2,
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            submission_id: 99,
            problem_id: 12,
            title: "Loop Sum",
            result_data: JSON.stringify({
              queueMs: 120,
              executionMs: 950,
              judge: {
                timings: {
                  runnerRoundTripMs: 800,
                  compileMs: 300,
                  runMs: 200,
                },
              },
            }),
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          { event_type: "match_creation", count: 4 },
          { event_type: "socket_delivery_ack", count: 9 },
          { event_type: "socket_disconnect", count: 2 },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            event_type: "match_creation",
            duration_ms: 900,
            metadata: JSON.stringify({ source: "http" }),
          },
          {
            event_type: "match_creation",
            duration_ms: 1400,
            metadata: JSON.stringify({ source: "socket_challenge" }),
          },
          {
            event_type: "socket_delivery_ack",
            duration_ms: 120,
            metadata: JSON.stringify({ event: "match:start_countdown" }),
          },
          {
            event_type: "socket_disconnect",
            reason: "transport close",
            metadata: JSON.stringify({ hadSession: true }),
          },
          {
            event_type: "practice_submit_api",
            entity_id: "12",
            duration_ms: 1800,
            metadata: JSON.stringify({ conceptId: 2, language: "cpp" }),
          },
        ],
      ]);

    const req = mockRequest();
    const res = mockResponse();
    const next = mockNext();

    await analyticsController.getDecisionAnalytics(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledTimes(9);
    expect(db.query.mock.calls[1][0]).toContain("LEFT JOIN (");
    expect(db.query.mock.calls[2][0]).toContain("GROUP BY problem_id");
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          learningHealth: expect.objectContaining({
            activeLearners7d: 4,
            solveRate: 58,
            skipRate: 17,
          }),
          conceptDiagnostics: [
            expect.objectContaining({
              conceptId: 2,
              name: "Loops",
              readinessRate: 40,
              arenaTransferSuccess: 25,
            }),
          ],
          problemQuality: [
            expect.objectContaining({
              problemId: 12,
              title: "Loop Sum",
              totalAttempts: 13,
              hiddenFailureRate: 67,
            }),
          ],
          arenaOperations: expect.objectContaining({
            totalMatches: 6,
            lastSecondSubmissions: 3,
            lastSecondUnresolved: 1,
          }),
          learnerInterventions: [
            expect.objectContaining({
              userId: 7,
              username: "Ada",
              failedAttempts: 6,
            }),
          ],
          systemPerformance: expect.objectContaining({
            queueMs: { p50: 120, p95: 120 },
            runnerRoundTripMs: { p50: 800, p95: 800 },
            instrumentationGaps: expect.arrayContaining([
              "practice submit API timings are logged but not yet stored for dashboard aggregation",
            ]),
            telemetry: expect.objectContaining({
              matchCreation: { sampleSize: 2, p50: 900, p95: 1400 },
              socketDelivery: { sampleSize: 1, p50: 120, p95: 120 },
              disconnectReasons: [
                expect.objectContaining({
                  reason: "transport close",
                  count: 1,
                }),
              ],
              slowPracticeByProblem: [
                expect.objectContaining({
                  problemId: "12",
                  conceptId: 2,
                  p95: 1800,
                }),
              ],
            }),
            slowestProblems: [
              expect.objectContaining({
                problemId: 12,
                avgExecutionMs: 950,
              }),
            ],
          }),
        }),
      }),
    );
  });
});
