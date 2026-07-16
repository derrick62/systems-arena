jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/practiceRecoveryService", () => ({
  getRecoveryQueue: jest.fn(),
}));

jest.mock("../../services/recommendationService", () => ({
  getUserNextAction: jest.fn(),
}));

const db = require("../../config/database");
const practiceRecoveryService = require("../../services/practiceRecoveryService");
const recommendationService = require("../../services/recommendationService");
const learnerSupportService = require("../../services/learnerSupportService");

describe("learnerSupportService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("builds expected risk labels from learner signals", () => {
    const labels = learnerSupportService.buildRiskLabels({
      inactiveDays: 9,
      skipEvents: 3,
      failedAttempts: 5,
      arenaAttempted: 4,
      arenaCorrect: 1,
    });

    expect(labels.map((label) => label.key)).toEqual([
      "inactive",
      "repeated_skips",
      "repeated_failures",
      "low_arena_transfer",
    ]);
  });

  test("returns support detail with latest status, timelines, notes, and recovery recommendation", async () => {
    db.query
      .mockResolvedValueOnce([[
        {
          user_id: 7,
          username: "Ada",
          email: "ada@example.com",
          created_at: "2026-06-01 10:00:00",
          last_seen_at: "2026-06-10 10:00:00",
          active_seconds_total: 1200,
          inactive_days: 11,
          skip_events: 2,
          failed_attempts: 5,
          practice_seconds: 900,
          last_activity_at: "2026-06-10 10:00:00",
          arena_attempted: 3,
          arena_correct: 0,
          support_status: "watching",
          latest_note: "Sent recovery plan",
          latest_note_at: "2026-06-11 10:00:00",
        },
      ]])
      .mockResolvedValueOnce([[
        {
          event_id: 44,
          event_type: "practice_problem_skipped",
          context: "practice",
          entity_type: "problem",
          entity_id: "12",
          duration_seconds: 90,
          metadata: JSON.stringify({ conceptId: 2 }),
          created_at: "2026-06-10 10:00:00",
        },
      ]])
      .mockResolvedValueOnce([[
        {
          progress_id: 9,
          status: "skipped",
          attempts: 2,
          skip_count: 2,
          time_spent_seconds: 240,
          last_skip_reason: "after_attempt",
          last_attempted_at: "2026-06-10 10:00:00",
          solved_at: null,
          problem_id: 12,
          problem_title: "Loop Sum",
          difficulty: "easy",
          concept_id: 2,
          concept_name: "Loops",
        },
      ]])
      .mockResolvedValueOnce([[
        {
          note_id: 4,
          user_id: 7,
          admin_user_id: 1,
          admin_username: "Coach",
          status: "watching",
          note: "Sent recovery plan",
          created_at: "2026-06-11 10:00:00",
        },
      ]]);

    practiceRecoveryService.getRecoveryQueue.mockResolvedValue([
      { problemId: 12, problemTitle: "Loop Sum", conceptName: "Loops" },
    ]);
    recommendationService.getUserNextAction.mockResolvedValue({
      type: "practice_recovery",
      label: "Recover Loops",
      reason: "Return to skipped work.",
      route: "/practice/2?problemId=12",
    });

    const detail = await learnerSupportService.getLearnerSupportDetail(7);

    expect(db.query).toHaveBeenCalledTimes(4);
    expect(detail).toEqual(
      expect.objectContaining({
        userId: 7,
        supportStatus: "watching",
        recommendation: expect.objectContaining({ label: "Recover Loops" }),
        riskLabels: expect.arrayContaining([
          expect.objectContaining({ key: "inactive" }),
          expect.objectContaining({ key: "low_arena_transfer" }),
        ]),
        activityTimeline: [
          expect.objectContaining({
            eventId: 44,
            metadata: { conceptId: 2 },
          }),
        ],
        practiceTimeline: [
          expect.objectContaining({
            problemTitle: "Loop Sum",
          }),
        ],
        supportNotes: [
          expect.objectContaining({
            status: "watching",
          }),
        ],
      }),
    );
  });

  test("intervention queue excludes disabled and anonymized learners before scoring", async () => {
    db.query.mockResolvedValueOnce([[
      {
        user_id: 7,
        username: "Ada",
        email: "ada@example.com",
        created_at: "2026-06-01 10:00:00",
        last_seen_at: "2026-06-01 10:00:00",
        active_seconds_total: 1200,
        inactive_days: 14,
        skip_events: 0,
        failed_attempts: 0,
        practice_seconds: 0,
        last_activity_at: "2026-06-01 10:00:00",
        arena_attempted: 0,
        arena_correct: 0,
        support_status: "open",
        latest_note: null,
        latest_note_at: null,
      },
    ]]);

    const queue = await learnerSupportService.getInterventionQueue({ limit: 5 });

    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_lifecycle");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_activity_summary");
    expect(db.query.mock.calls[0][0]).toContain("u.disabled_at IS NULL");
    expect(db.query.mock.calls[0][0]).toContain("uact.last_seen_at");
    expect(db.query.mock.calls[0][0]).toContain("COALESCE(uact.active_seconds_total, 0)");
    expect(db.query.mock.calls[0][0]).toContain("ul.anonymized_at IS NULL");
    expect(queue).toEqual([
      expect.objectContaining({
        userId: 7,
        riskLabels: [expect.objectContaining({ key: "inactive" })],
      }),
    ]);
  });

  test("adds support note with normalized status and trimmed note", async () => {
    db.query.mockResolvedValueOnce([{ insertId: 99 }]);

    const result = await learnerSupportService.addSupportNote({
      userId: 7,
      adminUserId: 1,
      status: "resolved",
      note: "  Followed up  ",
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO learner_support_notes"),
      [7, 1, "resolved", "Followed up"],
    );
    expect(result).toEqual(
      expect.objectContaining({
        noteId: 99,
        status: "resolved",
        note: "Followed up",
      }),
    );
  });
});
