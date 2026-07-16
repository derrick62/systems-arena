jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

const db = require("../../config/database");
const { getRecoveryQueue } = require("../../services/practiceRecoveryService");

describe("practiceRecoveryService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns deterministic recovery items for skipped and unsolved practice", async () => {
    db.query.mockResolvedValueOnce([
      [
        {
          concept_id: 4,
          concept_name: "Loops",
          problem_id: 91,
          problem_title: "Count Even Values",
          difficulty: "Easy",
          status: "skipped",
          attempts: 1,
          skip_count: 1,
          last_skip_reason: "after_attempt",
          last_attempted_at: "2026-06-02 10:00:00",
          recovery_priority: 100,
        },
        {
          concept_id: 4,
          concept_name: "Loops",
          problem_id: 92,
          problem_title: "Find First Match",
          difficulty: "Medium",
          status: "attempted",
          attempts: 4,
          skip_count: 0,
          last_skip_reason: null,
          last_attempted_at: "2026-06-02 09:00:00",
          recovery_priority: 90,
        },
      ],
    ]);

    const items = await getRecoveryQueue({ userId: 7, limit: 3 });

    expect(db.query).toHaveBeenCalledWith(expect.stringContaining("ORDER BY recovery_priority DESC"), [3, 7, 3, 3]);
    expect(items).toEqual([
      expect.objectContaining({
        conceptId: 4,
        problemId: 91,
        route: "/practice/4?problemId=91",
        priority: 100,
        reason: expect.stringContaining("skipped"),
      }),
      expect.objectContaining({
        problemId: 92,
        priority: 90,
        reason: expect.stringContaining("4 attempts"),
      }),
    ]);
  });
});
