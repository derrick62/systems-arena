const fs = require("fs");
const path = require("path");

const migration = fs.readFileSync(
  path.join(__dirname, "../../config/db_versions/working_version/production_v31_scenario_domain.sql"),
  "utf8",
);

describe("scenario domain migration contract", () => {
  test.each([
    "competencies",
    "scenarios",
    "scenario_versions",
    "scenario_version_competencies",
    "scenario_services",
    "scenario_artifacts",
    "scenario_hints",
    "incident_sessions",
  ])("creates %s", (table) => {
    expect(migration).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, "i"));
  });

  test("binds sessions to an immutable scenario version", () => {
    expect(migration).toMatch(/scenario_version_id INT UNSIGNED NOT NULL/i);
    expect(migration).toMatch(/fk_incident_sessions_version/i);
  });

  test("installs the first published scenario", () => {
    expect(migration).toContain("worker-queue-outage");
    expect(migration).toContain("worker-queue-outage-v1");
  });
});

