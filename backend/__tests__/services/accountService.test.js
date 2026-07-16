jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../services/dashboardService", () => ({
  getDashboardSummary: jest.fn(),
}));

jest.mock("../../services/emailService", () => ({
  sendEmailChangeVerificationEmail: jest.fn(),
}));

const db = require("../../config/database");
const dashboardService = require("../../services/dashboardService");
const emailService = require("../../services/emailService");
const accountService = require("../../services/accountService");

describe("accountService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.FRONTEND_URL = "http://localhost:3000";
    dashboardService.getDashboardSummary.mockResolvedValue({
      progress: { username: "Ada" },
    });
  });

  test("loads account settings with normalized privacy defaults", async () => {
    db.query.mockResolvedValueOnce([[{
      user_id: 7,
      username: "Ada",
      email: "ada@example.com",
      pending_email: null,
      email_verified: 1,
      username_changed_at: null,
      username_change_count: 0,
      profile_privacy: JSON.stringify({ profileVisible: false, showActivity: true }),
    }]]);

    const settings = await accountService.getAccountSettings(7);

    expect(settings).toEqual(
      expect.objectContaining({
        userId: 7,
        username: "Ada",
        email: "ada@example.com",
        emailVerified: true,
        profilePrivacy: {
          profileVisible: false,
          showActivity: true,
          showStats: true,
        },
      }),
    );
  });

  test("changes username when valid and outside the cooldown", async () => {
    db.query
      .mockResolvedValueOnce([[{ username: "Ada", username_changed_at: null }]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[{
        user_id: 7,
        username: "Ada_Lovelace",
        email: "ada@example.com",
        pending_email: null,
        email_verified: 1,
        username_changed_at: "2026-06-21 10:00:00",
        username_change_count: 1,
        profile_privacy: null,
      }]]);

    const settings = await accountService.changeUsername({
      userId: 7,
      username: "Ada_Lovelace",
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("SET username = ?"),
      ["Ada_Lovelace", 7],
    );
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO user_account_security"),
      [7],
    );
    expect(settings.username).toBe("Ada_Lovelace");
  });

  test("enforces username cooldown", async () => {
    db.query.mockResolvedValueOnce([[{
      username: "Ada",
      username_changed_at: new Date().toISOString(),
    }]]);

    await expect(
      accountService.changeUsername({ userId: 7, username: "AdaNext" }),
    ).rejects.toMatchObject({ errorCode: "USERNAME_CHANGE_LIMIT" });

    expect(db.query).toHaveBeenCalledTimes(1);
  });

  test("requests an email change with a verification token", async () => {
    db.query
      .mockResolvedValueOnce([[{ username: "Ada", email: "ada@example.com" }]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const result = await accountService.requestEmailChange({
      userId: 7,
      email: "ADA.NEW@EXAMPLE.COM",
    });

    expect(result.pendingEmail).toBe("ada.new@example.com");
    expect(result.verifyLink).toContain("/profile/security?emailChangeToken=");
    expect(emailService.sendEmailChangeVerificationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "ada.new@example.com",
        username: "Ada",
      }),
    );
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO user_account_security"),
      expect.arrayContaining([7, "ada.new@example.com", expect.any(String), expect.any(Date)]),
    );
  });

  test("confirms an email change and marks the new email verified", async () => {
    db.query
      .mockResolvedValueOnce([[{ user_id: 7, pending_email: "ada.new@example.com" }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[{
        user_id: 7,
        username: "Ada",
        email: "ada.new@example.com",
        pending_email: null,
        email_verified: 1,
        username_changed_at: null,
        username_change_count: 0,
        profile_privacy: null,
      }]]);

    const settings = await accountService.confirmEmailChange("raw-token");

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("SET email = ?"),
      ["ada.new@example.com", 7],
    );
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO user_account_security"),
      [7],
    );
    expect(settings.email).toBe("ada.new@example.com");
    expect(settings.emailVerified).toBe(true);
  });

  test("saves privacy settings with normalized booleans", async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[{
        user_id: 7,
        username: "Ada",
        email: "ada@example.com",
        pending_email: null,
        email_verified: 1,
        username_changed_at: null,
        username_change_count: 0,
        profile_privacy: JSON.stringify({
          profileVisible: false,
          showActivity: true,
          showStats: false,
        }),
      }]]);

    const settings = await accountService.updatePrivacySettings({
      userId: 7,
      settings: {
        profileVisible: false,
        showActivity: true,
        showStats: false,
      },
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO user_preferences"),
      [7, JSON.stringify({ profileVisible: false, showActivity: true, showStats: false })],
    );
    expect(settings.profilePrivacy.showStats).toBe(false);
  });

  test("exports account data with profile privacy preserved", async () => {
    db.query
      .mockResolvedValueOnce([[{
        user_id: 7,
        username: "Ada",
        email: "ada@example.com",
        pending_email: null,
        email_verified: 1,
        username_changed_at: null,
        username_change_count: 0,
        profile_privacy: JSON.stringify({
          profileVisible: false,
          showActivity: false,
          showStats: true,
        }),
      }]])
      .mockResolvedValueOnce([[{
        event_type: "login",
        context: "auth",
        entity_type: null,
        entity_id: null,
        duration_seconds: null,
        metadata: null,
        created_at: "2026-06-29 12:00:00",
      }]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]])
      .mockResolvedValueOnce([[]]);

    const exportData = await accountService.exportAccountData(7);

    expect(exportData.account.profilePrivacy).toEqual({
      profileVisible: false,
      showActivity: false,
      showStats: true,
    });
    expect(exportData.dashboard).toEqual({ progress: { username: "Ada" } });
    expect(exportData).toEqual(
      expect.objectContaining({
        submissions: [],
        practiceProgress: [],
        matches: [],
        legalAcceptances: [],
        securityEvents: [],
        refreshSessions: [],
      }),
    );
  });

  test("enforces public profile privacy fields", async () => {
    db.query.mockResolvedValueOnce([[
      {
        user_id: 7,
        username: "Ada",
        created_at: "2026-01-01",
        profile_privacy: JSON.stringify({
          profileVisible: true,
          showActivity: false,
          showStats: true,
        }),
        total_matches: 12,
        wins: 8,
        losses: 4,
        elo: 1350,
      },
    ]]);

    const profile = await accountService.getPublicProfile({ viewerId: 9, userId: 7 });

    expect(profile.activity).toBeUndefined();
    expect(profile.stats).toEqual({ totalMatches: 12, wins: 8, losses: 4, elo: 1350 });
  });

  test("stores content reports with safe defaults", async () => {
    db.query.mockResolvedValueOnce([{ insertId: 22 }]);

    const report = await accountService.reportContent({
      userId: 7,
      problemId: 42,
      context: "unexpected",
      category: "test_case",
      message: "Visible test case output appears wrong.",
    });

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO content_reports"),
      [7, 42, null, "other", "test_case", "Visible test case output appears wrong."],
    );
    expect(report).toEqual({ reportId: 22, status: "open" });
  });
});
