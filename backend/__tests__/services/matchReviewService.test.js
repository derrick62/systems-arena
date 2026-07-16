jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

const db = require("../../config/database");
const { getMatchReview } = require("../../services/matchReviewService");

describe("matchReviewService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockCompletedMatchQueries = () => {
    db.query
      .mockResolvedValueOnce([
        [
          {
            session_id: 12,
            status: "completed",
            winner_id: 2,
            selected_concept_id: 4,
            player1_id: 2,
            player2_id: 5,
            player1_lives: 2,
            player2_lives: 0,
            player1_elo_change: 16,
            player2_elo_change: -16,
            created_at: "2026-06-02 10:00:00",
            player1_username: "Ada",
            player2_username: "Grace",
            selected_concept_name: "Loops",
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            round_id: 31,
            session_id: 12,
            round_number: 1,
            problem_id: 91,
            winner_id: 2,
            status: "ended",
            start_time: "2026-06-02 10:01:00",
            reading_end_time: "2026-06-02 10:01:10",
            end_time: "2026-06-02 10:01:50",
            problem_title: "Count Even Values",
            difficulty: "Easy",
            concept_id: 4,
            concept_name: "Loops",
          },
          {
            round_id: 32,
            session_id: 12,
            round_number: 2,
            problem_id: 92,
            winner_id: 5,
            status: "ended",
            start_time: "2026-06-02 10:02:00",
            reading_end_time: "2026-06-02 10:02:10",
            end_time: "2026-06-02 10:02:55",
            problem_title: "Find First Match",
            difficulty: "Medium",
            concept_id: 4,
            concept_name: "Loops",
          },
        ],
      ])
      .mockResolvedValueOnce([
        [
          {
            submission_id: 101,
            round_id: 31,
            user_id: 2,
            username: "Ada",
            result: "correct",
            result_data: JSON.stringify({
              status: "correct",
              visibleTestsPassed: 3,
              totalVisibleTests: 3,
              pointsAwarded: 120,
            }),
            submitted_at: "2026-06-02 10:01:40",
          },
          {
            submission_id: 102,
            round_id: 32,
            user_id: 2,
            username: "Ada",
            result: "wrong",
            result_data: JSON.stringify({ status: "wrong" }),
            submitted_at: "2026-06-02 10:02:30",
          },
          {
            submission_id: 103,
            round_id: 32,
            user_id: 5,
            username: "Grace",
            result: "correct",
            result_data: JSON.stringify({ status: "correct" }),
            submitted_at: "2026-06-02 10:02:35",
          },
        ],
      ]);
  };

  test("builds a participant-focused durable match review", async () => {
    mockCompletedMatchQueries();

    const review = await getMatchReview({ sessionId: 12, userId: 2 });

    expect(review).toMatchObject({
      sessionId: 12,
      status: "completed",
      result: "Won",
      concept: "Loops",
      winnerId: 2,
      player: { userId: 2, username: "Ada", won: true },
      opponent: { userId: 5, username: "Grace", won: false },
      totals: { rounds: 2, cleanSolves: 1, wins: 1, losses: 1, missed: 1 },
      recommendedPractice: {
        conceptId: 4,
        problemId: 92,
        route: "/practice/4?problemId=92",
      },
      nextAction: {
        type: "practice_recovery",
        label: "Practice Loops",
        target: { conceptId: 4, problemId: 92 },
        route: "/practice/4?problemId=92",
      },
    });
    expect(review.rounds[0]).toMatchObject({
      roundNumber: 1,
      result: "won",
      problemTitle: "Count Even Values",
      userSubmission: { result: "correct", visibleTestsPassed: 3 },
    });
    expect(review.rounds[1]).toMatchObject({
      roundNumber: 2,
      result: "lost",
      problemTitle: "Find First Match",
      opponentSubmission: { result: "correct" },
    });
  });

  test("rejects non-participant review access unless admin", async () => {
    mockCompletedMatchQueries();

    const review = await getMatchReview({ sessionId: 12, userId: 99 });

    expect(review).toEqual({ forbidden: true });
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  test("allows admin review using player one perspective", async () => {
    mockCompletedMatchQueries();

    const review = await getMatchReview({
      sessionId: 12,
      userId: 99,
      isAdmin: true,
    });

    expect(review.result).toBe("Won");
    expect(review.player.userId).toBe(2);
    expect(review.rounds).toHaveLength(2);
  });
});
