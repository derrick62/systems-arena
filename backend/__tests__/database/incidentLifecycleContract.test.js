const fs = require("fs");
const path = require("path");

const migration = fs.readFileSync(
  path.join(__dirname, "../../config/db_versions/working_version/production_v32_incident_lifecycle.sql"),
  "utf8",
);

describe("incident lifecycle migration contract", () => {
  test("reconciles duplicate active sessions before enforcing uniqueness", () => {
    expect(migration).toMatch(/UPDATE incident_sessions duplicate_session/i);
    expect(migration.indexOf("UPDATE incident_sessions duplicate_session")).toBeLessThan(migration.indexOf("ADD UNIQUE KEY uq_incident_sessions_active_scenario"));
  });

  test("adds optimistic state versioning and active-session uniqueness", () => {
    expect(migration).toMatch(/ADD COLUMN state_version/i);
    expect(migration).toMatch(/GENERATED ALWAYS AS/i);
    expect(migration).toContain("uq_incident_sessions_active_scenario");
  });

  test("creates an idempotent lifecycle timeline", () => {
    expect(migration).toMatch(/CREATE TABLE IF NOT EXISTS incident_session_events/i);
    expect(migration).toContain("uq_incident_event_idempotency");
    expect(migration).toContain("idx_incident_events_timeline");
  });
});
