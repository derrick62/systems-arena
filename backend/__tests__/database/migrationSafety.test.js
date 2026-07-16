const path = require("path");
const { spawnSync } = require("child_process");

const scriptPath = path.resolve(
  __dirname,
  "../../scripts/assertMigrationTestDatabase.js",
);

const runGuard = (overrides) =>
  spawnSync(process.execPath, [scriptPath], {
    encoding: "utf8",
    env: {
      ...process.env,
      NODE_ENV: "test",
      CI: "",
      MIGRATION_TEST_ALLOW_LOCAL: "",
      ...overrides,
    },
  });

describe("migration upgrade test database guard", () => {
  test("rejects a non-test database before destructive setup", () => {
    const result = runGuard({ DB_NAME: "live_code", CI: "true" });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Current database: live_code");
  });

  test("requires an explicit CI or local-test opt-in", () => {
    const result = runGuard({ DB_NAME: "live_code_test" });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("MIGRATION_TEST_ALLOW_LOCAL=true");
  });

  test("allows an isolated test database in CI", () => {
    const result = runGuard({ DB_NAME: "live_code_test", CI: "true" });

    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });
});
