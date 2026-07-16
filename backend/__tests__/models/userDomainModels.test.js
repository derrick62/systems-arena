jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

const db = require("../../config/database");
const userAccountSecurityModel = require("../../models/userAccountSecurityModel");
const userActivitySummaryModel = require("../../models/userActivitySummaryModel");
const userAdminRoleModel = require("../../models/userAdminRoleModel");
const userAuthStateModel = require("../../models/userAuthStateModel");
const userIdentityModel = require("../../models/userIdentityModel");
const userLifecycleModel = require("../../models/userLifecycleModel");
const userProfileSettingsModel = require("../../models/userProfileSettingsModel");
const userProgressSummaryModel = require("../../models/userProgressSummaryModel");

describe("user domain models", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("userIdentityModel creates users and initializes user_stats", async () => {
    db.query
      .mockResolvedValueOnce([{ insertId: 12 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const user = await userIdentityModel.createUser("ada", "ada@example.com", "hash");

    expect(user).toEqual({ user_id: 12, username: "ada", email: "ada@example.com" });
    expect(db.query.mock.calls[0][0]).toBe("INSERT INTO users (username, email, password) VALUES (?, ?, ?)");
    expect(db.query.mock.calls[1][0]).toBe("INSERT IGNORE INTO user_stats (user_id) VALUES (?)");
  });

  test("userIdentityModel reads the joined profile/stats shape by id", async () => {
    db.query.mockResolvedValueOnce([[{ user_id: 12, username: "ada" }]]);

    const user = await userIdentityModel.findUserById(12);

    expect(user).toEqual({ user_id: 12, username: "ada" });
    expect(db.query.mock.calls[0][0]).toContain("u.admin_role");
    expect(db.query.mock.calls[0][0]).toContain("u.auth_version");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_lifecycle");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_activity_summary");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_progress_summary");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_account_security");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_stats");
  });

  test("userAccountSecurityModel reads account-security fields from the split table", async () => {
    db.query.mockResolvedValueOnce([[{
      pending_email: "ada.new@example.com",
      email_verified: 1,
      username_changed_at: "2026-06-29 10:00:00",
      username_change_count: 2,
    }]]);

    const security = await userAccountSecurityModel.getAccountSecurity(12);

    expect(security.email_verified).toBe(1);
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_account_security");
    expect(db.query.mock.calls[0][0]).toContain("uas.pending_email");
    expect(db.query.mock.calls[0][0]).not.toContain("u.pending_email");
  });

  test("userAccountSecurityModel records username changes in users identity and split security state", async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await userAccountSecurityModel.recordUsernameChange({
      userId: 12,
      username: "AdaNext",
    });

    expect(db.query.mock.calls[0][0]).toContain("UPDATE users");
    expect(db.query.mock.calls[0][0]).toContain("SET username = ?");
    expect(db.query.mock.calls[0][0]).not.toContain("username_change_count");
    expect(db.query.mock.calls[1][0]).toContain("INSERT INTO user_account_security");
    expect(db.query.mock.calls[1][0]).toContain("username_change_count = username_change_count + 1");
  });

  test("userAccountSecurityModel verifies email tokens through the split table", async () => {
    db.query
      .mockResolvedValueOnce([[{ user_id: 12, username: "ada" }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const user = await userAccountSecurityModel.verifyEmailByToken("verify-token");

    expect(user).toEqual({ user_id: 12, username: "ada" });
    expect(db.query.mock.calls[0][0]).toContain("uas.verification_token = ?");
    expect(db.query.mock.calls[0][0]).not.toContain("u.verification_token");
    expect(db.query.mock.calls[1][0]).toContain("INSERT INTO user_account_security");
  });

  test("userAuthStateModel increments auth_version", async () => {
    db.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    await userAuthStateModel.bumpAuthVersion(12);

    expect(db.query).toHaveBeenCalledWith(
      "UPDATE users SET auth_version = auth_version + 1 WHERE user_id = ?",
      [12],
    );
  });

  test("userAdminRoleModel promotes an explicitly authorized user to owner", async () => {
    db.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    const role = await userAdminRoleModel.promoteToOwner(12);

    expect(role).toBe("owner");
    expect(db.query).toHaveBeenCalledWith(
      "UPDATE users SET is_admin = TRUE, admin_role = 'owner' WHERE user_id = ?",
      [12],
    );
  });

  test("userProfileSettingsModel acknowledges onboarding and terms before reloading user", async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([[{ user_id: 12, onboarding_completed_at: new Date() }]]);

    await userProfileSettingsModel.acknowledgeOnboarding(12);

    expect(db.query.mock.calls[0][0]).toContain("onboarding_completed_at = COALESCE");
    expect(db.query.mock.calls[0][0]).toContain("terms_accepted_at = COALESCE");
    expect(db.query.mock.calls[1][0]).toContain("LEFT JOIN user_stats");
  });

  test("userLifecycleModel self-deactivation disables the account and bumps auth_version", async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    await userLifecycleModel.selfDeactivate(12);

    expect(db.query.mock.calls[0][0]).toContain("disabled_at = COALESCE(disabled_at, NOW())");
    expect(db.query.mock.calls[0][0]).toContain("auth_version = auth_version + 1");
    expect(db.query.mock.calls[1][0]).toContain("INSERT INTO user_lifecycle");
    expect(db.query.mock.calls[1][0]).toContain("self_deactivated_at");
  });

  test("userLifecycleModel deletion request disables the account and preserves a bounded reason", async () => {
    db.query
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const longReason = "x".repeat(300);
    await userLifecycleModel.requestDeletion(12, longReason);

    expect(db.query.mock.calls[0][0]).toContain("disabled_at = COALESCE(disabled_at, NOW())");
    expect(db.query.mock.calls[0][0]).toContain("auth_version = auth_version + 1");
    expect(db.query.mock.calls[0][1]).toEqual([12]);
    expect(db.query.mock.calls[1][0]).toContain("INSERT INTO user_lifecycle");
    expect(db.query.mock.calls[1][0]).toContain("deletion_request_reason");
    expect(db.query.mock.calls[1][1]).toEqual([12, "x".repeat(255)]);
  });

  test("userProgressSummaryModel preserves user_stats and split progress writes", async () => {
    db.query
      .mockResolvedValueOnce([[{ total_matches: 2, wins: 1, losses: 1, elo: 1210 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const progress = await userProgressSummaryModel.getUserProgress(12);
    await userProgressSummaryModel.updateStreak(12, 3, "2026-06-29");
    await userProgressSummaryModel.addXp(12, 10);

    expect(progress).toEqual({ totalMatches: 2, wins: 1, losses: 1, elo: 1210, matchHistory: [] });
    expect(db.query.mock.calls[0][0]).toBe("SELECT total_matches, wins, losses, elo FROM user_stats WHERE user_id = ?");
    expect(db.query.mock.calls[1][0]).toContain("INSERT INTO user_progress_summary");
    expect(db.query.mock.calls[2][0]).toContain("INSERT INTO user_progress_summary");
  });

  test("userActivitySummaryModel caps activity duration and updates split activity summary", async () => {
    db.query.mockResolvedValueOnce([{ affectedRows: 1 }]);

    await userActivitySummaryModel.touchUserActivity(12, 999999);

    expect(db.query.mock.calls[0][0]).toContain("INSERT INTO user_activity_summary");
    expect(db.query.mock.calls[0][0]).toContain("active_seconds_total = COALESCE(user_activity_summary.active_seconds_total, 0) + VALUES(active_seconds_total)");
    expect(db.query.mock.calls[0][1]).toEqual([12, 86400]);
  });
});
