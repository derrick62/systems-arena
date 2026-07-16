const crypto = require("crypto");
const db = require("../config/database");
const userAccountSecurityModel = require("../models/userAccountSecurityModel");
const userPreferencesModel = require("../models/userPreferencesModel");
const { AppError } = require("../middleware/errorHandler");
const dashboardService = require("./dashboardService");
const emailService = require("./emailService");

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 24;
const USERNAME_CHANGE_DAYS = 30;

const DEFAULT_PRIVACY = userPreferencesModel.DEFAULT_PRIVACY;

const parseJson = (value, fallback = {}) => {
  if (!value) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch (error) {
    return fallback;
  }
};

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

const normalizePrivacy = userPreferencesModel.normalizePrivacy;

const validateUsername = (username) => {
  const nextUsername = String(username || "").trim();

  if (
    nextUsername.length < USERNAME_MIN_LENGTH ||
    nextUsername.length > USERNAME_MAX_LENGTH ||
    !/^[a-zA-Z0-9_]+$/.test(nextUsername)
  ) {
    throw new AppError(
      "Username must be 3-24 characters and use only letters, numbers, and underscores.",
      400,
      "INVALID_USERNAME",
    );
  }

  return nextUsername;
};

const getAccountSettings = async (userId) => {
  const [rows] = await db.query(
    `SELECT u.user_id, u.username, u.email,
            uas.pending_email,
            COALESCE(uas.email_verified, FALSE) AS email_verified,
            uas.username_changed_at,
            COALESCE(uas.username_change_count, 0) AS username_change_count,
            up.profile_privacy
       FROM users u
       LEFT JOIN user_account_security uas ON uas.user_id = u.user_id
       LEFT JOIN user_preferences up ON up.user_id = u.user_id
      WHERE u.user_id = ?`,
    [userId],
  );

  const user = rows[0];
  if (!user) {
    throw new AppError("User not found.", 404, "USER_NOT_FOUND");
  }

  return {
    userId: user.user_id,
    username: user.username,
    email: user.email,
    pendingEmail: user.pending_email || null,
    emailVerified: Boolean(user.email_verified),
    usernameChangedAt: user.username_changed_at || null,
    usernameChangeCount: Number(user.username_change_count || 0),
    usernameChangeCooldownDays: USERNAME_CHANGE_DAYS,
    profilePrivacy: normalizePrivacy(parseJson(user.profile_privacy, DEFAULT_PRIVACY)),
  };
};

const exportAccountData = async (userId) => {
  const [
    settings,
    dashboard,
    [activityEvents],
    [notifications],
    [reports],
    [rewardEvents],
    [submissions],
    [practiceProgress],
    [matches],
    [legalAcceptances],
    [securityEvents],
    [refreshSessions],
  ] = await Promise.all([
    getAccountSettings(userId),
    dashboardService.getDashboardSummary(userId),
    db.query(
      `SELECT event_type, context, entity_type, entity_id, duration_seconds, metadata, created_at
       FROM user_activity_events
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 500`,
      [userId],
    ),
    db.query(
      `SELECT notification_id, type, title, message, read_at, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 500`,
      [userId],
    ),
    db.query(
      `SELECT report_id, problem_id, test_case_id, context, category, message, status, created_at, updated_at
       FROM content_reports
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId],
    ),
    db.query(
      `SELECT event_type, xp_amount, points_amount, source_type, source_id, metadata, created_at
       FROM user_reward_events
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 500`,
      [userId],
    ),
    db.query(
      `SELECT submission_id, round_id, problem_id, idempotency_key, code,
              result, result_data, submitted_at
         FROM submissions
        WHERE user_id = ?
        ORDER BY submitted_at DESC`,
      [userId],
    ),
    db.query(
      `SELECT problem_id, status, attempts, last_attempted_at, solved_at,
              time_spent_seconds, skip_count, last_skip_reason,
              last_duration_seconds, last_submitted_code,
              last_submitted_language, accepted_code, accepted_language
         FROM user_practice_progress
        WHERE user_id = ?
        ORDER BY last_attempted_at DESC`,
      [userId],
    ),
    db.query(
      `SELECT session_id, player1_id, player2_id, winner_id, status,
              selected_concept_id, player1_lives, player2_lives,
              player1_elo_change, player2_elo_change, created_at
         FROM sessions
        WHERE player1_id = ? OR player2_id = ?
        ORDER BY created_at DESC`,
      [userId, userId],
    ),
    db.query(
      `SELECT document_key, document_version, accepted_at, ip_address, user_agent
         FROM user_legal_acceptances
        WHERE user_id = ?
        ORDER BY accepted_at DESC`,
      [userId],
    ),
    db.query(
      `SELECT event_type, reason, ip_address, user_agent, metadata, created_at
         FROM login_security_events
        WHERE user_id = ?
        ORDER BY created_at DESC`,
      [userId],
    ),
    db.query(
      `SELECT family_id, created_at, last_used_at, expires_at, revoked_at,
              replaced_by_token_id
         FROM refresh_tokens
        WHERE user_id = ?
        ORDER BY created_at DESC`,
      [userId],
    ),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    account: settings,
    dashboard,
    activityEvents: activityEvents.map((event) => ({
      ...event,
      metadata: parseJson(event.metadata, null),
    })),
    notifications,
    reports,
    rewardEvents: rewardEvents.map((event) => ({
      ...event,
      metadata: parseJson(event.metadata, null),
    })),
    submissions: submissions.map((submission) => ({
      ...submission,
      result_data: parseJson(submission.result_data, null),
    })),
    practiceProgress,
    matches,
    legalAcceptances,
    securityEvents: securityEvents.map((event) => ({
      ...event,
      metadata: parseJson(event.metadata, null),
    })),
    refreshSessions,
  };
};

const getPublicProfile = async ({ viewerId, userId }) => {
  const [rows] = await db.query(
    `SELECT u.user_id, u.username, u.created_at, up.profile_privacy,
            uasum.last_seen_at,
            COALESCE(ups.current_streak, 0) AS current_streak,
            COALESCE(ups.total_xp, 0) AS total_xp,
            COALESCE(us.total_matches, 0) AS total_matches,
            COALESCE(us.wins, 0) AS wins,
            COALESCE(us.losses, 0) AS losses,
            COALESCE(us.elo, 1200) AS elo
       FROM users u
       LEFT JOIN user_preferences up ON up.user_id = u.user_id
       LEFT JOIN user_activity_summary uasum ON uasum.user_id = u.user_id
       LEFT JOIN user_progress_summary ups ON ups.user_id = u.user_id
       LEFT JOIN user_stats us ON us.user_id = u.user_id
       LEFT JOIN user_lifecycle ul ON ul.user_id = u.user_id
      WHERE u.user_id = ?
        AND u.disabled_at IS NULL
        AND ul.anonymized_at IS NULL`,
    [userId],
  );
  const user = rows[0];
  if (!user) throw new AppError("Profile not found.", 404, "PROFILE_NOT_FOUND");
  const privacy = normalizePrivacy(parseJson(user.profile_privacy, DEFAULT_PRIVACY));
  const isSelf = Number(viewerId) === Number(userId);
  if (!privacy.profileVisible && !isSelf) {
    throw new AppError("Profile not found.", 404, "PROFILE_NOT_FOUND");
  }

  return {
    userId: user.user_id,
    username: user.username,
    memberSince: user.created_at,
    ...(privacy.showActivity || isSelf
      ? {
          activity: {
            lastSeenAt: user.last_seen_at,
            currentStreak: Number(user.current_streak || 0),
            totalXp: Number(user.total_xp || 0),
          },
        }
      : {}),
    ...(privacy.showStats || isSelf
      ? {
          stats: {
            totalMatches: Number(user.total_matches || 0),
            wins: Number(user.wins || 0),
            losses: Number(user.losses || 0),
            elo: Number(user.elo || 1200),
          },
        }
      : {}),
  };
};

const changeUsername = async ({ userId, username }) => {
  const nextUsername = validateUsername(username);

  const current = await userAccountSecurityModel.getUsernameChangeState(userId);
  if (!current) throw new AppError("User not found.", 404, "USER_NOT_FOUND");

  if (current.username === nextUsername) {
    throw new AppError("That is already your username.", 400, "USERNAME_UNCHANGED");
  }

  if (current.username_changed_at) {
    const lastChanged = new Date(current.username_changed_at).getTime();
    const cooldownMs = USERNAME_CHANGE_DAYS * 24 * 60 * 60 * 1000;
    if (Date.now() - lastChanged < cooldownMs) {
      throw new AppError(
        `Username can only be changed once every ${USERNAME_CHANGE_DAYS} days.`,
        429,
        "USERNAME_CHANGE_LIMIT",
      );
    }
  }

  const [duplicates] = await db.query(
    "SELECT user_id FROM users WHERE username = ? AND user_id <> ? LIMIT 1",
    [nextUsername, userId],
  );
  if (duplicates.length > 0) {
    throw new AppError("This username is already taken.", 409, "USERNAME_EXISTS");
  }

  await userAccountSecurityModel.recordUsernameChange({
    userId,
    username: nextUsername,
  });

  return getAccountSettings(userId);
};

const requestEmailChange = async ({ userId, email }) => {
  const nextEmail = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
    throw new AppError("A valid email address is required.", 400, "INVALID_EMAIL");
  }

  const [currentRows] = await db.query(
    "SELECT username, email FROM users WHERE user_id = ?",
    [userId],
  );
  const current = currentRows[0];
  if (!current) throw new AppError("User not found.", 404, "USER_NOT_FOUND");

  if (current.email === nextEmail) {
    throw new AppError("That is already your account email.", 400, "EMAIL_UNCHANGED");
  }

  const [duplicates] = await db.query(
    "SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1",
    [nextEmail, userId],
  );
  if (duplicates.length > 0) {
    throw new AppError("An account with this email already exists.", 409, "EMAIL_EXISTS");
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await userAccountSecurityModel.setPendingEmailChange({
    userId,
    pendingEmail: nextEmail,
    token,
    expiresAt: expires,
  });

  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
  const verifyLink = `${frontendUrl}/profile/security?emailChangeToken=${token}`;
  await emailService.sendEmailChangeVerificationEmail({
    to: nextEmail,
    username: current.username,
    verifyLink,
  });

  const result = {
    pendingEmail: nextEmail,
  };
  if (process.env.NODE_ENV !== "production") {
    result.verifyLink = verifyLink;
    result.token = token;
  }
  return result;
};

const confirmEmailChange = async (token) => {
  if (!token) {
    throw new AppError("Verification token is required.", 400, "TOKEN_REQUIRED");
  }

  const user = await userAccountSecurityModel.findPendingEmailChangeByToken(token);
  if (!user) {
    throw new AppError("Invalid or expired email change token.", 400, "INVALID_TOKEN");
  }

  await userAccountSecurityModel.confirmEmailChange({
    userId: user.user_id,
    pendingEmail: user.pending_email,
  });

  return getAccountSettings(user.user_id);
};

const updatePrivacySettings = async ({ userId, settings }) => {
  await userPreferencesModel.updateProfilePrivacy(userId, settings);

  return getAccountSettings(userId);
};

const reportContent = async ({
  userId,
  problemId = null,
  testCaseId = null,
  context = "practice",
  category = "other",
  message,
}) => {
  const cleanMessage = String(message || "").trim();
  if (cleanMessage.length < 5) {
    throw new AppError("Please describe the problem you noticed.", 400, "REPORT_MESSAGE_REQUIRED");
  }

  const allowedContexts = new Set(["practice", "arena", "admin", "other"]);
  const allowedCategories = new Set([
    "problem_statement",
    "test_case",
    "expected_output",
    "hint",
    "solution",
    "other",
  ]);

  const [result] = await db.query(
    `INSERT INTO content_reports
       (user_id, problem_id, test_case_id, context, category, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      problemId ? Number(problemId) : null,
      testCaseId ? Number(testCaseId) : null,
      allowedContexts.has(context) ? context : "other",
      allowedCategories.has(category) ? category : "other",
      cleanMessage.slice(0, 2000),
    ],
  );

  return {
    reportId: result.insertId,
    status: "open",
  };
};

module.exports = {
  changeUsername,
  confirmEmailChange,
  exportAccountData,
  getAccountSettings,
  getPublicProfile,
  reportContent,
  requestEmailChange,
  updatePrivacySettings,
};
