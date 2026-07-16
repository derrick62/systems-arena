const {
  getQueryMetrics,
  normalizeSql,
  recordQuery,
  runWithQueryMetrics,
} = require("../../services/queryPerformanceService");

describe("queryPerformanceService", () => {
  test("normalizes equivalent queries and reports duplicate work", () => {
    runWithQueryMetrics(() => {
      recordQuery({ sql: "SELECT * FROM users WHERE user_id = 12", durationMs: 3 });
      recordQuery({ sql: " SELECT  *  FROM users WHERE user_id = 99 ", durationMs: 4 });

      const metrics = getQueryMetrics();
      expect(metrics.count).toBe(2);
      expect(metrics.durationMs).toBe(7);
      expect(metrics.duplicateGroups).toEqual([
        expect.objectContaining({ count: 2, durationMs: 7 }),
      ]);
    });
  });

  test("does not retain literal values in normalized SQL", () => {
    expect(normalizeSql("SELECT * FROM users WHERE email = 'person@example.com' AND id = 42"))
      .toBe("SELECT * FROM users WHERE email = ? AND id = ?");
  });
});
