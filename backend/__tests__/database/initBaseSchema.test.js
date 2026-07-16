const {
  REQUIRED_BASE_TABLES,
  evaluateDatabaseState,
  targetDatabaseSql,
} = require("../../database/init-base-schema");

describe("clean database installer", () => {
  test("targets the configured database instead of hardcoded live_code", () => {
    const sql = targetDatabaseSql(
      "CREATE DATABASE IF NOT EXISTS live_code; USE live_code; SELECT 1;",
      "live_code_test",
    );

    expect(sql).toContain("CREATE DATABASE IF NOT EXISTS `live_code_test`");
    expect(sql).toContain("USE `live_code_test`");
    expect(sql).not.toMatch(/USE\s+live_code\s*;/i);
  });

  test("installs into an empty database", () => {
    expect(evaluateDatabaseState(new Set())).toEqual({
      action: "install",
      missingTables: [],
    });
  });

  test("preserves a complete existing database", () => {
    expect(evaluateDatabaseState(new Set(REQUIRED_BASE_TABLES))).toEqual({
      action: "skip",
      missingTables: [],
    });
  });

  test("fails closed for a partial existing database", () => {
    const state = evaluateDatabaseState(new Set(["users", "problems"]));
    expect(state.action).toBe("fail");
    expect(state.missingTables).toContain("schema_migrations");
  });
});
