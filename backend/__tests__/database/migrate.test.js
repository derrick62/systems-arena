const {
  applyMigration,
  checksumSql,
  compareMigrationFileNames,
  getPendingMigrations,
  splitSqlStatements,
  validateMigrationSet,
} = require("../../database/migrate");

describe("database migration runner", () => {
  test("normalizes line endings before checksumming", () => {
    expect(checksumSql("SELECT 1;\r\nSELECT 2;\r\n")).toBe(
      checksumSql("SELECT 1;\nSELECT 2;\n"),
    );
  });

  test("orders production migrations numerically", () => {
    const files = ["production_v28_last.sql", "production_v9_first.sql"];
    expect(files.sort(compareMigrationFileNames)).toEqual([
      "production_v9_first.sql",
      "production_v28_last.sql",
    ]);
  });

  test("does not split semicolons inside SQL strings or comments", () => {
    const statements = splitSqlStatements(`
      INSERT INTO example (value) VALUES ('a;b');
      -- comment; stays attached
      UPDATE example SET value = "c;d";
    `);
    expect(statements).toHaveLength(2);
    expect(statements[0]).toContain("'a;b'");
    expect(statements[1]).toContain('"c;d"');
  });

  test("accepts a continuous, non-empty production migration sequence", () => {
    expect(() =>
      validateMigrationSet([
        { id: "production_v18_one.sql", sql: "SELECT 1;" },
        { id: "production_v19_two.sql", sql: "SELECT 2;" },
      ]),
    ).not.toThrow();
  });

  test("rejects empty, duplicate, and gapped migration sets", () => {
    expect(() => validateMigrationSet([])).toThrow("No migration files");
    expect(() =>
      validateMigrationSet([
        { id: "production_v18_one.sql", sql: "SELECT 1;" },
        { id: "production_v18_two.sql", sql: "SELECT 2;" },
      ]),
    ).toThrow("duplicated");
    expect(() =>
      validateMigrationSet([
        { id: "production_v18_one.sql", sql: "SELECT 1;" },
        { id: "production_v20_three.sql", sql: "SELECT 3;" },
      ]),
    ).toThrow("gap");
  });

  test("fails when an applied active migration file disappears", () => {
    const migrations = [
      {
        id: "production_v18_one.sql",
        sql: "SELECT 1;",
        checksum: "one",
      },
      {
        id: "production_v19_two.sql",
        sql: "SELECT 2;",
        checksum: "two",
      },
    ];
    const applied = new Map([
      ["production_v18_one.sql", { checksum: "one" }],
      ["production_v19_missing.sql", { checksum: "missing" }],
    ]);

    expect(() => getPendingMigrations(migrations, applied)).toThrow(
      "missing from the active migration directory",
    );
  });

  test("resumes a partial migration after its last checkpointed statement", async () => {
    const sql = "SELECT 1; SELECT 2;";
    const statements = splitSqlStatements(sql);
    const query = jest.fn(async (statement) => {
      if (String(statement).includes("FROM schema_migration_statements")) {
        return [
          [
            {
              statement_index: 1,
              statement_checksum: checksumSql(statements[0]),
            },
          ],
        ];
      }
      return [[], []];
    });

    await applyMigration(
      { query },
      {
        id: "production_v18_checkpoint.sql",
        sql,
        checksum: checksumSql(sql),
      },
    );

    expect(query).not.toHaveBeenCalledWith(statements[0]);
    expect(query).toHaveBeenCalledWith(statements[1]);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO schema_migration_statements"),
      expect.arrayContaining(["production_v18_checkpoint.sql", 2]),
    );
  });
});
