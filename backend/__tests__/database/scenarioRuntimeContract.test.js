const fs = require("fs");
const path = require("path");

const migration = fs.readFileSync(path.join(__dirname, "../../config/db_versions/working_version/production_v33_scenario_runtime.sql"), "utf8");

describe("scenario runtime migration contract", () => {
  test.each(["scenario_runtimes", "scenario_runtime_services", "scenario_runtime_jobs"])("creates %s", (table) => {
    expect(migration).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, "i"));
  });
  test("isolates one runtime per incident session", () => {
    expect(migration).toContain("uq_scenario_runtime_session");
    expect(migration).toContain("uq_scenario_runtime_identity");
  });
  test("supports deterministic generations and cleanup", () => {
    expect(migration).toMatch(/generation INT UNSIGNED NOT NULL DEFAULT 1/i);
    expect(migration).toContain("idx_scenario_runtime_cleanup");
  });
});
