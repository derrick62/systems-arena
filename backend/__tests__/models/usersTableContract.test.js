const fs = require("fs");
const path = require("path");

jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

const db = require("../../config/database");
const userIdentityModel = require("../../models/userIdentityModel");
const userLifecycleModel = require("../../models/userLifecycleModel");

const schemaPath = path.join(
  __dirname,
  "..",
  "..",
  "config",
  "db_versions",
  "working_version",
  "livecode v6.sql",
);

const getUsersSchemaBlock = () => {
  const schema = fs.readFileSync(schemaPath, "utf8");
  const match = schema.match(/CREATE TABLE IF NOT EXISTS `users` \(([\s\S]*?)\n\) ENGINE=InnoDB/);
  if (!match) throw new Error("Could not find users table schema block.");
  return match[1];
};

describe("users table contract", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("v6 users schema owns only identity, auth, admin, disabled guard, and onboarding fields", () => {
    const usersSchema = getUsersSchemaBlock();
    const keptColumns = [
      "username",
      "email",
      "password",
      "is_admin",
      "admin_role",
      "disabled_at",
      "auth_version",
      "onboarding_completed_at",
      "terms_accepted_at",
    ];
    const removedColumns = [
      "pending_email",
      "email_change_token",
      "email_change_token_expires",
      "email_verified",
      "verification_token",
      "verification_token_expires",
      "disabled_by",
      "disabled_reason",
      "self_deactivated_at",
      "deletion_requested_at",
      "deletion_request_reason",
      "anonymized_at",
      "username_changed_at",
      "username_change_count",
      "current_streak",
      "longest_streak",
      "last_active_date",
      "last_seen_at",
      "active_seconds_total",
      "total_xp",
      "notification_preferences",
      "profile_privacy",
    ];

    keptColumns.forEach((column) => {
      expect(usersSchema).toContain(`\`${column}\``);
    });
    removedColumns.forEach((column) => {
      expect(usersSchema).not.toContain(`\`${column}\``);
    });
  });

  test("v6 schema defines the split user_preferences table for notification and privacy settings", () => {
    const schema = fs.readFileSync(schemaPath, "utf8");

    expect(schema).toContain("CREATE TABLE IF NOT EXISTS `user_preferences`");
    expect(schema).toContain("`notification_preferences` json DEFAULT NULL");
    expect(schema).toContain("`profile_privacy` json DEFAULT NULL");
    expect(schema).toContain("CONSTRAINT `fk_user_preferences_user`");
  });

  test("v6 schema defines the split user_account_security table for account security settings", () => {
    const schema = fs.readFileSync(schemaPath, "utf8");

    expect(schema).toContain("CREATE TABLE IF NOT EXISTS `user_account_security`");
    expect(schema).toContain("`pending_email` varchar(100) DEFAULT NULL");
    expect(schema).toContain("`email_change_token` varchar(128) DEFAULT NULL");
    expect(schema).toContain("`email_verified` tinyint(1) NOT NULL DEFAULT 0");
    expect(schema).toContain("`verification_token` varchar(128) DEFAULT NULL");
    expect(schema).toContain("`username_changed_at` datetime DEFAULT NULL");
    expect(schema).toContain("`username_change_count` int(11) NOT NULL DEFAULT 0");
    expect(schema).toContain("CONSTRAINT `fk_user_account_security_user`");
  });

  test("v6 schema defines the split user_lifecycle table for account lifecycle metadata", () => {
    const schema = fs.readFileSync(schemaPath, "utf8");

    expect(schema).toContain("CREATE TABLE IF NOT EXISTS `user_lifecycle`");
    expect(schema).toContain("`disabled_by` int(11) DEFAULT NULL");
    expect(schema).toContain("`disabled_reason` varchar(255) DEFAULT NULL");
    expect(schema).toContain("`self_deactivated_at` datetime DEFAULT NULL");
    expect(schema).toContain("`deletion_requested_at` datetime DEFAULT NULL");
    expect(schema).toContain("`deletion_request_reason` varchar(255) DEFAULT NULL");
    expect(schema).toContain("`deletion_status` enum('none','requested','approved','rejected','anonymized') NOT NULL DEFAULT 'none'");
    expect(schema).toContain("`anonymized_at` datetime DEFAULT NULL");
    expect(schema).toContain("`deletion_reviewed_at` datetime DEFAULT NULL");
    expect(schema).toContain("`deletion_reviewed_by` int(11) DEFAULT NULL");
    expect(schema).toContain("`deletion_review_note` varchar(255) DEFAULT NULL");
    expect(schema).toContain("`deletion_completed_at` datetime DEFAULT NULL");
    expect(schema).toContain("CONSTRAINT `fk_user_lifecycle_user`");
    expect(schema).toContain("CONSTRAINT `fk_user_lifecycle_disabled_by`");
    expect(schema).toContain("CONSTRAINT `fk_user_lifecycle_deletion_reviewed_by`");
  });

  test("v6 schema defines the split user_activity_summary table for activity rollups", () => {
    const schema = fs.readFileSync(schemaPath, "utf8");

    expect(schema).toContain("CREATE TABLE IF NOT EXISTS `user_activity_summary`");
    expect(schema).toContain("`last_seen_at` datetime DEFAULT NULL");
    expect(schema).toContain("`active_seconds_total` int(11) NOT NULL DEFAULT 0");
    expect(schema).toContain("CONSTRAINT `fk_user_activity_summary_user`");
  });

  test("v6 schema defines the split user_progress_summary table for streak and XP rollups", () => {
    const schema = fs.readFileSync(schemaPath, "utf8");

    expect(schema).toContain("CREATE TABLE IF NOT EXISTS `user_progress_summary`");
    expect(schema).toContain("`current_streak` int(11) NOT NULL DEFAULT 0");
    expect(schema).toContain("`longest_streak` int(11) NOT NULL DEFAULT 0");
    expect(schema).toContain("`last_active_date` date DEFAULT NULL");
    expect(schema).toContain("`total_xp` int(11) NOT NULL DEFAULT 0");
    expect(schema).toContain("CONSTRAINT `fk_user_progress_summary_user`");
  });

  test("v6 schema keeps disabled_at on users as the auth/session guard", () => {
    const usersSchema = getUsersSchemaBlock();
    const schema = fs.readFileSync(schemaPath, "utf8");

    expect(usersSchema).toContain("`disabled_at` datetime DEFAULT NULL");
    expect(schema).toContain("users.disabled_at remains on users");
  });

  test("identity reads the fixed v6 users shape without runtime schema introspection", async () => {
    db.query.mockResolvedValueOnce([[]]);

    await userIdentityModel.findUserById(7);

    const sqlCalls = db.query.mock.calls.map(([sql]) => sql);
    expect(sqlCalls.join("\n")).not.toMatch(/information_schema/i);
    expect(sqlCalls[0]).toContain("u.admin_role");
    expect(sqlCalls[0]).toContain("u.auth_version");
    expect(sqlCalls[0]).toContain("u.onboarding_completed_at");
    expect(sqlCalls[0]).toContain("LEFT JOIN user_lifecycle");
    expect(sqlCalls[0]).toContain("LEFT JOIN user_activity_summary");
    expect(sqlCalls[0]).toContain("LEFT JOIN user_progress_summary");
    expect(sqlCalls[0]).toContain("LEFT JOIN user_preferences");
    expect(sqlCalls[0]).toContain("LEFT JOIN user_account_security");
    expect(sqlCalls[0]).toContain("ul.self_deactivated_at");
    expect(sqlCalls[0]).toContain("ul.deletion_requested_at");
    expect(sqlCalls[0]).toContain("ul.anonymized_at");
    expect(sqlCalls[0]).toContain("COALESCE(uas.email_verified, FALSE)");
    expect(sqlCalls[0]).toContain("up.notification_preferences");
    expect(sqlCalls[0]).toContain("up.profile_privacy");
    expect(sqlCalls[0]).toContain("uact.last_seen_at");
    expect(sqlCalls[0]).toContain("COALESCE(uact.active_seconds_total, 0)");
    expect(sqlCalls[0]).toContain("COALESCE(ups.current_streak, 0)");
    expect(sqlCalls[0]).toContain("COALESCE(ups.total_xp, 0)");
    expect(sqlCalls[0]).not.toContain("u.notification_preferences");
    expect(sqlCalls[0]).not.toContain("u.current_streak");
  });

  test("account lifecycle writes continue to invalidate sessions through auth_version", async () => {
    db.query.mockResolvedValue([{ affectedRows: 1 }]);

    await userLifecycleModel.selfDeactivate(7);
    await userLifecycleModel.requestDeletion(7, "No longer needed");

    const sqlCalls = db.query.mock.calls.map(([sql]) => sql);
    expect(sqlCalls).toHaveLength(4);
    expect(sqlCalls[0]).toContain("disabled_at = COALESCE(disabled_at, NOW())");
    expect(sqlCalls[0]).toContain("auth_version = auth_version + 1");
    expect(sqlCalls[1]).toContain("INSERT INTO user_lifecycle");
    expect(sqlCalls[1]).toContain("self_deactivated_at = VALUES(self_deactivated_at)");
    expect(sqlCalls[2]).toContain("disabled_at = COALESCE(disabled_at, NOW())");
    expect(sqlCalls[2]).toContain("auth_version = auth_version + 1");
    expect(sqlCalls[3]).toContain("INSERT INTO user_lifecycle");
    expect(sqlCalls[3]).toContain("deletion_status");
    expect(sqlCalls[3]).toContain("deletion_request_reason = VALUES(deletion_request_reason)");
  });
});
