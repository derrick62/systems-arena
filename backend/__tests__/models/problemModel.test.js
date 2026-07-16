const db = require("../../config/database");
const problemModel = require("../../models/problemModel");

jest.mock("../../config/database");

describe("Problem Model", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("getRecentCompetitiveProblemIdsForUsers", () => {
    test("uses MySQL 8.4 compatible grouping for recent competitive problems", async () => {
      db.query.mockResolvedValueOnce([[{ problem_id: 9 }, { problem_id: 4 }]]);

      const result = await problemModel.getRecentCompetitiveProblemIdsForUsers(
        4,
        [2, 4],
        60,
      );

      const [sql, params] = db.query.mock.calls[0];

      expect(result).toEqual([9, 4]);
      expect(sql).not.toMatch(/SELECT\s+DISTINCT/i);
      expect(sql).toContain("GROUP BY sp.problem_id");
      expect(sql).toContain("ORDER BY last_used_at DESC, last_session_id DESC");
      expect(params).toEqual([4, 2, 4, 2, 4, 60]);
    });

    test("returns an empty list without querying when user ids are missing", async () => {
      const result = await problemModel.getRecentCompetitiveProblemIdsForUsers(
        4,
        [],
        60,
      );

      expect(result).toEqual([]);
      expect(db.query).not.toHaveBeenCalled();
    });
  });
});
