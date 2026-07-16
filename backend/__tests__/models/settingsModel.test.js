jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/referenceDataCache", () => ({
  getOrSet: jest.fn((key, loader) => loader()),
  invalidate: jest.fn(),
}));

const db = require("../../config/database");
const settingsModel = require("../../models/settingsModel");

describe("settingsModel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("hydrates default setting rows without mutating schema", async () => {
    for (let index = 0; index < settingsModel.DEFAULT_SETTINGS.length; index += 1) {
      db.query.mockResolvedValueOnce([{ affectedRows: 1 }]);
    }

    await settingsModel.ensureSettingsDefaults();

    const sqlCalls = db.query.mock.calls.map(([sql]) => sql);
    expect(sqlCalls.join("\n")).not.toMatch(/CREATE TABLE|ALTER TABLE|ADD COLUMN/i);
    expect(sqlCalls).toHaveLength(settingsModel.DEFAULT_SETTINGS.length);
    expect(sqlCalls[0]).toContain("INSERT IGNORE INTO game_settings");
  });
});
