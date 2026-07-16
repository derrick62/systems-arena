jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

const db = require("../../config/database");
const notificationModel = require("../../models/notificationModel");

describe("notificationModel", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("create returns null when idempotent insert is ignored", async () => {
    db.query.mockResolvedValueOnce([{ affectedRows: 0 }]);

    await expect(
      notificationModel.create({
        userId: 1,
        eventKey: "match_result:1:1",
        type: "match_result",
        title: "Match complete",
      }),
    ).resolves.toBeNull();

    expect(db.query).toHaveBeenCalledTimes(1);
  });

  test("listForUser excludes expired notifications by default", async () => {
    db.query.mockResolvedValueOnce([
      [
        {
          notification_id: 5,
          user_id: 1,
          event_key: "achievement:first:1",
          type: "achievement_unlocked",
          title: "Achievement unlocked",
          message: "First solve",
          action_url: "/profile",
          metadata: JSON.stringify({ achievementId: "first" }),
          read_at: null,
          expires_at: null,
          created_at: "2026-06-20T12:00:00.000Z",
        },
      ],
    ]);

    const rows = await notificationModel.listForUser({ userId: 1, limit: 100 });

    expect(db.query.mock.calls[0][0]).toContain(
      "AND (expires_at IS NULL OR expires_at > NOW())",
    );
    expect(db.query.mock.calls[0][1]).toEqual([1, 100, 0]);
    expect(rows[0]).toMatchObject({
      notificationId: 5,
      metadata: { achievementId: "first" },
    });
  });

  test("getPreferences returns defaults through the user preferences access path", async () => {
    db.query.mockResolvedValueOnce([[{ notification_preferences: null, profile_privacy: null }]]);

    const preferences = await notificationModel.getPreferences(7);

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("LEFT JOIN user_preferences"),
      [7],
    );
    expect(preferences).toEqual(notificationModel.DEFAULT_PREFERENCES);
  });

  test("updatePreferences normalizes categories and writes to user_preferences", async () => {
    db.query.mockResolvedValue([{ affectedRows: 1 }]);

    const preferences = await notificationModel.updatePreferences(7, {
      match: false,
      system: false,
      extra: false,
    });

    expect(preferences).toEqual({
      challenge: true,
      match: false,
      achievement: true,
      practice: true,
      system: false,
      account: true,
    });
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO user_preferences"),
      [7, JSON.stringify(preferences)],
    );
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  test("getUsersForAudience returns normalized preferences from the split table", async () => {
    db.query
      .mockResolvedValueOnce([[{
        user_id: 7,
        notification_preferences: JSON.stringify({ match: false }),
      }]])
      .mockResolvedValueOnce([[{
        user_id: 1,
        notification_preferences: JSON.stringify({ account: false }),
      }]])
      .mockResolvedValueOnce([[{
        user_id: 2,
        notification_preferences: null,
      }]])
      .mockResolvedValueOnce([[{
        user_id: 3,
        notification_preferences: JSON.stringify({ practice: false }),
      }]]);

    const singleUser = await notificationModel.getUsersForAudience({
      audience: "user",
      userId: 7,
    });
    const admins = await notificationModel.getUsersForAudience({ audience: "admins" });
    const activeCompetitors = await notificationModel.getUsersForAudience({
      audience: "active_competitors",
    });
    const allUsers = await notificationModel.getUsersForAudience({ audience: "all" });

    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_preferences");
    expect(db.query.mock.calls[1][0]).toContain("LEFT JOIN user_preferences");
    expect(db.query.mock.calls[2][0]).toContain("LEFT JOIN user_preferences");
    expect(db.query.mock.calls[3][0]).toContain("LEFT JOIN user_preferences");
    expect(db.query.mock.calls[0][0]).toContain("u.disabled_at IS NULL");
    expect(db.query.mock.calls[1][0]).toContain("u.disabled_at IS NULL");
    expect(db.query.mock.calls[2][0]).toContain("u.disabled_at IS NULL");
    expect(db.query.mock.calls[3][0]).toContain("u.disabled_at IS NULL");
    expect(singleUser[0].preferences.match).toBe(false);
    expect(admins[0].preferences.account).toBe(false);
    expect(activeCompetitors[0].preferences).toEqual(notificationModel.DEFAULT_PREFERENCES);
    expect(allUsers[0].preferences.practice).toBe(false);
  });
});
