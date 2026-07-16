/**
 * authController.js
 * -----------------
 * Authentication controller handling registration, login, and user progress.
 *
 * Phase 1 change: loginUser now checks disabled_at immediately after password
 * validation. A disabled account receives a 403 with error code ACCOUNT_DISABLED
 * and a human-readable message explaining what happened and what to do next,
 * rather than being issued a token that gets rejected on the first protected
 * request with no visible explanation.
 *
 * @module controllers/authController
 */

const bcrypt = require("bcryptjs");
const userAccountSecurityModel = require("../models/userAccountSecurityModel");
const userIdentityModel = require("../models/userIdentityModel");
const userLifecycleModel = require("../models/userLifecycleModel");
const userProfileSettingsModel = require("../models/userProfileSettingsModel");
const userProgressSummaryModel = require("../models/userProgressSummaryModel");
const jwt = require("../config/jwt");
const config = require("../config/env");
const { AppError } = require("../middleware/errorHandler");
const db = require("../config/database");
const logger = require("../config/logger");
const loginSecurityService = require("../services/loginSecurityService");
const refreshTokenService = require("../services/refreshTokenService");
const passwordResetService = require("../services/passwordResetService");
const accountSecurityService = require("../services/accountSecurityService");
const activityService = require("../services/activityService");
const progressionService = require("../services/progressionService");
const rewardService = require("../services/rewardService");
const recommendationService = require("../services/recommendationService");
const dashboardService = require("../services/dashboardService");
const accountService = require("../services/accountService");
const legalDocumentService = require("../services/legalDocumentService");
const notificationService = require("../services/notificationService");
const emailService = require("../services/emailService");
const auditService = require("../services/auditService");
const userAuthStateModel = require("../models/userAuthStateModel");
const ownerBootstrapService = require("../services/ownerBootstrapService");
const authMiddleware = require("../middleware/authMiddleware");
const {
  clearLegalAcceptanceCache,
} = require("../middleware/legalAcceptanceMiddleware");

const BCRYPT_SALT_ROUNDS = 12;
const ACCESS_TOKEN_EXPIRES_IN =
  process.env.ACCESS_TOKEN_EXPIRES_IN || process.env.JWT_EXPIRES_IN || "15m";
const buildLockoutError = (lockout) =>
  new AppError(
    "Too many failed login attempts. Please wait before trying again.",
    423,
    "LOGIN_LOCKED",
    {
      retry_after_seconds: lockout?.retryAfterSeconds || null,
      locked_until: lockout?.lockedUntil || null,
    },
  );

const recordUserOriginAudit = (req, entry) =>
  auditService.recordAdminAction(
    {
      headers: req.headers || {},
      ip: req.ip,
      socket: req.socket,
      user: null,
    },
    entry,
  );

const generateToken = (user) => {
  return jwt.signToken({
    userId: user.user_id,
    is_admin: Boolean(user.is_admin),
    admin_role: user.admin_role || (user.is_admin ? "admin" : "user"),
    auth_version: Number(user.auth_version || 0),
  }, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });
};

const sanitizeUser = (user) => {
  const progression = progressionService.getProgression(user.total_xp || 0);
  const onboardingCompletedAt = user.onboarding_completed_at || null;
  const termsAcceptedAt = user.terms_accepted_at || null;

  return {
    user_id: user.user_id,
    username: user.username,
    email: user.email,
    is_admin: user.is_admin || false,
    admin_role: user.admin_role || (user.is_admin ? "admin" : "user"),
    auth_version: Number(user.auth_version || 0),
    total_matches: user.total_matches || 0,
    wins: user.wins || 0,
    losses: user.losses || 0,
    elo: user.elo || 1200,
    current_streak: user.current_streak || 0,
    longest_streak: user.longest_streak || 0,
    total_xp: progression.totalXp,
    level: progression.level,
    progression,
    onboarding_completed_at: onboardingCompletedAt,
    terms_accepted_at: termsAcceptedAt,
    onboarding_complete: Boolean(onboardingCompletedAt),
    terms_accepted: Boolean(termsAcceptedAt),
    email_verified: Boolean(user.email_verified),
  };
};

const parseCookies = (req) => {
  const header = req.headers?.cookie;
  if (!header) return {};

  return header.split(";").reduce((cookies, part) => {
    const [rawName, ...rawValue] = part.trim().split("=");
    if (!rawName) return cookies;
    cookies[rawName] = decodeURIComponent(rawValue.join("=") || "");
    return cookies;
  }, {});
};

const getRefreshTokenFromRequest = (req) => {
  const cookies = parseCookies(req);
  return (
    cookies[refreshTokenService.REFRESH_TOKEN_COOKIE_NAME] ||
    req.body?.refreshToken ||
    null
  );
};

const appendSetCookie = (res, cookie) => {
  const current = res.getHeader?.("Set-Cookie");
  if (!current) {
    res.setHeader("Set-Cookie", cookie);
  } else if (Array.isArray(current)) {
    res.setHeader("Set-Cookie", [...current, cookie]);
  } else {
    res.setHeader("Set-Cookie", [current, cookie]);
  }
};

const refreshCookieBase = () => {
  const secure = process.env.NODE_ENV === "production";
  return [
    "HttpOnly",
    `Path=/api/auth`,
    secure ? "SameSite=None" : "SameSite=Lax",
    secure ? "Secure" : null,
  ].filter(Boolean);
};

const setRefreshCookie = (res, token) => {
  const maxAge = refreshTokenService.REFRESH_TOKEN_DAYS * 24 * 60 * 60;
  const encoded = encodeURIComponent(token);
  appendSetCookie(
    res,
    [
      `${refreshTokenService.REFRESH_TOKEN_COOKIE_NAME}=${encoded}`,
      `Max-Age=${maxAge}`,
      ...refreshCookieBase(),
    ].join("; "),
  );
};

const clearRefreshCookie = (res) => {
  appendSetCookie(
    res,
    [
      `${refreshTokenService.REFRESH_TOKEN_COOKIE_NAME}=`,
      "Max-Age=0",
      ...refreshCookieBase(),
    ].join("; "),
  );
};

const issueRefreshSession = async (req, res, userId) => {
  const refresh = await refreshTokenService.issueRefreshToken({ req, userId });
  setRefreshCookie(res, refresh.token);
  return refresh;
};

// ==============================
// REGISTER
// ==============================

exports.bootstrapOwner = async (req, res, next) => {
  try {
    const result = await ownerBootstrapService.createInitialOwner({
      req,
      username: req.body.username,
      email: req.body.email,
      password: req.body.password,
      ownerBootstrapToken: req.body.ownerBootstrapToken,
    });

    return res.status(201).json({
      success: true,
      message: "Initial owner account created successfully.",
      data: { user: result.user },
    });
  } catch (error) {
    next(error);
  }
};

exports.registerUser = async (req, res, next) => {
  try {
    const {
      username,
      email,
      password,
      legalAccepted,
      ownerBootstrapToken,
    } = req.body;
    const bootstrapOwner = Boolean(ownerBootstrapToken);

    if (bootstrapOwner) {
      throw new AppError(
        "Use the dedicated initial-owner bootstrap endpoint.",
        400,
        "OWNER_BOOTSTRAP_ENDPOINT_REQUIRED",
      );
    }

    if (legalAccepted !== true) {
      throw new AppError(
        "You must accept the current legal policies before creating an account.",
        400,
        "LEGAL_ACCEPTANCE_REQUIRED",
      );
    }

    const existingUser = await userIdentityModel.findUserByEmail(email);
    if (existingUser) {
      throw new AppError(
        "An account with this email already exists. Please log in instead.",
        409,
        "EMAIL_EXISTS",
      );
    }

    const existingUsername = await userIdentityModel.findUserByUsername(username);
    if (existingUsername) {
      throw new AppError(
        "This username is already taken. Please choose another.",
        409,
        "USERNAME_EXISTS",
      );
    }

    const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
    const hashedPassword = await bcrypt.hash(password, salt);

    const registration = await db.withTransaction(async (connection) => {
      const newUser = await userIdentityModel.createUser(username, email, hashedPassword, connection);
      const acceptedDocuments = await legalDocumentService.recordCurrentAcceptance({
        req,
        userId: newUser.user_id,
        queryRunner: connection,
      });
      return { newUser, acceptedDocuments };
    });

    const { newUser, acceptedDocuments } = registration;
    const adminRole = "user";
    const ownerWasBootstrapped = false;

    const token = generateToken({
      ...newUser,
      is_admin: ownerWasBootstrapped,
      admin_role: adminRole,
      auth_version: 0,
    });
    await issueRefreshSession(req, res, newUser.user_id);
    await activityService.beginSession({ req, userId: newUser.user_id, source: "register" });
    await activityService.recordEvent({
      req,
      userId: newUser.user_id,
      eventType: "register",
      context: "auth",
      metadata: { ownerBootstrap: ownerWasBootstrapped },
    });

    console.log(
      `✅ New user registered: ${newUser.username} (ID: ${newUser.user_id})`,
    );

    const message = ownerWasBootstrapped
      ? "Owner account created successfully."
      : "Account created successfully!";

    const progression = progressionService.getProgression(0);

    return res.status(201).json({
      success: true,
      message,
      token,
      user: {
        user_id: newUser.user_id,
        username: newUser.username,
        email: newUser.email,
        is_admin: ownerWasBootstrapped,
        admin_role: adminRole,
        auth_version: 0,
        total_matches: 0,
        wins: 0,
        losses: 0,
        elo: 1200,
        current_streak: 0,
        longest_streak: 0,
        total_xp: 0,
        level: progression.level,
        progression,
        onboarding_completed_at: null,
        terms_accepted_at: new Date().toISOString(),
        onboarding_complete: false,
        terms_accepted: true,
        legal_acceptances: acceptedDocuments.map((document) => ({
          document_key: document.documentKey,
          version: document.version,
        })),
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Registration failed. Please try again.",
        500,
        "REGISTRATION_FAILED",
      ),
    );
  }
};

// ==============================
// LOGIN (with streak tracking)
// ==============================

exports.loginUser = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;

    const loginField = email || username;
    const rawLogin = String(loginField || "").trim();
    const normalizedLogin = loginSecurityService.normalizeIdentifier(rawLogin);

    const activeLockout = await loginSecurityService.checkLockout(
      req,
      normalizedLogin,
    );
    if (activeLockout) {
      throw buildLockoutError(activeLockout);
    }

    let user;
    if (rawLogin.includes("@")) {
      user = await userIdentityModel.findUserByEmail(normalizedLogin);
    } else {
      user = await userIdentityModel.findUserByUsername(rawLogin);
    }

    if (!user) {
      const failure = await loginSecurityService.recordFailureAndMaybeLock({
        req,
        loginIdentifier: normalizedLogin,
        reason: "unknown_identifier",
      });
      if (failure.locked) {
        await notificationService.notifyAdminsSecurityEvent({
          eventKey: `login_lockout:${normalizedLogin}:${req.ip || "unknown"}`,
          title: "Login lockout triggered",
          message: "Repeated failed login attempts triggered a temporary lockout.",
          metadata: {
            loginIdentifier: normalizedLogin,
            reason: "unknown_identifier",
            failedCount: failure.failedCount,
            lockedUntil: failure.lockedUntil,
          },
        });
        throw buildLockoutError(failure);
      }

      throw new AppError(
        "Invalid username/email or password.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      const failure = await loginSecurityService.recordFailureAndMaybeLock({
        req,
        loginIdentifier: normalizedLogin,
        userId: user.user_id,
        reason: "invalid_password",
      });
      if (failure.locked) {
        await notificationService.notifyAdminsSecurityEvent({
          eventKey: `login_lockout:${user.user_id}:${req.ip || "unknown"}`,
          title: "Account login lockout",
          message: `${user.username || "A user"} was temporarily locked after failed login attempts.`,
          userId: user.user_id,
          metadata: {
            loginIdentifier: normalizedLogin,
            reason: "invalid_password",
            failedCount: failure.failedCount,
            lockedUntil: failure.lockedUntil,
          },
        });
        throw buildLockoutError(failure);
      }

      throw new AppError(
        "Invalid username/email or password.",
        401,
        "INVALID_CREDENTIALS",
      );
    }

    // --------------------------------------------------
    // Disabled account check.
    //
    // Checked after password validation intentionally — we don't want to
    // reveal whether an account exists to someone who doesn't know the
    // password. Only once credentials are confirmed do we tell them the
    // account is disabled and give them a path forward.
    // --------------------------------------------------
    if (user.disabled_at) {
      throw new AppError(
        "Your account has been disabled. If you believe this is a mistake, please contact support.",
        403,
        "ACCOUNT_DISABLED",
      );
    }

    await loginSecurityService.recordSuccess({
      req,
      loginIdentifier: normalizedLogin,
      userId: user.user_id,
    });

    // --------------------------------------------------
    // ✅ STREAK TRACKING: Update login streak on successful auth
    // --------------------------------------------------
    const today = new Date().toISOString().split("T")[0];

    // Safely parse last_active_date - it could be a Date object, string, or null
    let lastActive = null;
    if (user.last_active_date) {
      try {
        const parsed = new Date(user.last_active_date);
        if (!isNaN(parsed.getTime())) {
          lastActive = parsed.toISOString().split("T")[0];
        }
      } catch (e) {
        // If parsing fails, treat as no previous activity
        lastActive = null;
      }
    }

    let newStreak = user.current_streak || 0;

    if (!lastActive) {
      // First ever login
      newStreak = 1;
    } else if (lastActive === today) {
      // Already logged in today - no streak change
      // Keep existing streak
    } else {
      // Check if last login was yesterday
      const yesterday = new Date(Date.now() - 86400000)
        .toISOString()
        .split("T")[0];
      if (lastActive === yesterday) {
        newStreak = (user.current_streak || 0) + 1;
      } else {
        // Streak broken - reset
        newStreak = 1;
      }
    }

    // Only update if streak changed
    if (newStreak !== user.current_streak || lastActive !== today) {
      await userProgressSummaryModel.updateStreak(user.user_id, newStreak, today);
    }

    let awardedLoginXp = 0;

    // Daily login XP (only award once per day)
    if (lastActive !== today) {
      const reward = await rewardService.addRewardEvent({
        userId: user.user_id,
        eventKey: `daily_login:${today}`,
        eventType: "daily_login",
        xpAmount: 5,
        sourceType: "login",
        metadata: { date: today },
      });
      awardedLoginXp += Number(reward?.xpAmount || 0);
    }

    // Streak milestones
    if (newStreak === 7 && user.current_streak !== 7) {
      const reward = await rewardService.addRewardEvent({
        userId: user.user_id,
        eventKey: "login_streak:7",
        eventType: "login_streak_milestone",
        xpAmount: 25,
        sourceType: "login_streak",
        sourceId: 7,
        metadata: { streak: 7 },
      });
      awardedLoginXp += Number(reward?.xpAmount || 0);
    }
    if (newStreak === 30 && user.current_streak !== 30) {
      const reward = await rewardService.addRewardEvent({
        userId: user.user_id,
        eventKey: "login_streak:30",
        eventType: "login_streak_milestone",
        xpAmount: 100,
        sourceType: "login_streak",
        sourceId: 30,
        metadata: { streak: 30 },
      });
      awardedLoginXp += Number(reward?.xpAmount || 0);
    }

    console.log(
      `🔥 Streak for ${user.username}: ${newStreak} days (was ${user.current_streak || 0})`,
    );

    // --------------------------------------------------
    // Generate token and respond
    // --------------------------------------------------
    const token = generateToken(user);
    await issueRefreshSession(req, res, user.user_id);
    await activityService.beginSession({ req, userId: user.user_id, source: "login" });
    await activityService.recordEvent({
      req,
      userId: user.user_id,
      eventType: "login",
      context: "auth",
      metadata: { streak: newStreak, awardedLoginXp },
    });

    console.log(`✅ User logged in: ${user.username} (ID: ${user.user_id})`);

    const responseUser = {
      ...user,
      current_streak: newStreak,
      longest_streak: Math.max(user.longest_streak || 0, newStreak),
      total_xp: (user.total_xp || 0) + awardedLoginXp,
    };

    return res.json({
      success: true,
      message: "Login successful!",
      token,
      user: sanitizeUser(responseUser),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    console.error("Login error:", error);
    return next(
      new AppError("Login failed. Please try again.", 500, "LOGIN_FAILED"),
    );
  }
};

exports.refreshSession = async (req, res, next) => {
  try {
    const refreshToken = getRefreshTokenFromRequest(req);
    if (!refreshToken) {
      clearRefreshCookie(res);
      throw new AppError(
        "Refresh session is missing. Please log in again.",
        401,
        "REFRESH_TOKEN_MISSING",
      );
    }

    const rotated = await refreshTokenService.rotateRefreshToken({
      req,
      token: refreshToken,
    });

    if (!rotated.ok) {
      clearRefreshCookie(res);
      const code =
        rotated.reason === "reuse_detected"
          ? "REFRESH_TOKEN_REUSE_DETECTED"
          : rotated.reason === "idle_expired"
            ? "SESSION_IDLE_EXPIRED"
          : rotated.reason === "account_disabled"
            ? "ACCOUNT_DISABLED"
            : "REFRESH_TOKEN_INVALID";
      const message =
        rotated.reason === "reuse_detected"
          ? "Your session could not be refreshed safely. Please log in again."
          : rotated.reason === "idle_expired"
            ? "You were signed out due to inactivity. Please log in again."
          : rotated.reason === "account_disabled"
            ? "Your account has been disabled. Please contact support."
            : "Your session has expired. Please log in again.";
      throw new AppError(message, code === "ACCOUNT_DISABLED" ? 403 : 401, code);
    }

    setRefreshCookie(res, rotated.refreshToken);

    const user = await userIdentityModel.findUserById(rotated.userId);
    if (!user) {
      clearRefreshCookie(res);
      throw new AppError(
        "Your account could not be found. Please log in again.",
        401,
        "USER_NOT_FOUND",
      );
    }

    const token = generateToken(user);
    await activityService.touchUserActivity(user.user_id);

    return res.json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to refresh session. Please log in again.",
        401,
        "REFRESH_FAILED",
      ),
    );
  }
};

exports.logoutUser = async (req, res, next) => {
  try {
    const refreshToken = getRefreshTokenFromRequest(req);
    if (refreshToken) {
      await refreshTokenService.revokeToken(refreshToken);
    }
    const userId = req.user?.userId || null;
    if (userId) {
      await activityService.recordEvent({
        req,
        userId,
        eventType: "logout",
        context: "auth",
      });
      await activityService.endOpenSessions({ userId, endedReason: "logout" });
    }
    clearRefreshCookie(res);
    return res.json({ success: true, message: "Logged out successfully." });
  } catch (error) {
    clearRefreshCookie(res);
    return next(new AppError("Logout failed.", 500, "LOGOUT_FAILED"));
  }
};

exports.getCurrentUser = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const user = await userIdentityModel.findUserById(userId);
    if (!user) {
      throw new AppError("User not found.", 404, "USER_NOT_FOUND");
    }

    return res.json({
      success: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to load current user.", 500, "CURRENT_USER_FAILED"),
    );
  }
};

exports.logoutAllDevices = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    await refreshTokenService.revokeUserRefreshTokens(userId);
    await userAuthStateModel.bumpAuthVersion(userId);
    authMiddleware.clearAuthStateCacheForUser(userId);
    await activityService.recordEvent({
      req,
      userId,
      eventType: "logout_all_devices",
      context: "account",
    });
    await activityService.endOpenSessions({ userId, endedReason: "logout_all_devices" });
    clearRefreshCookie(res);

    return res.json({
      success: true,
      message: "All sessions have been signed out.",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to sign out all sessions.", 500, "LOGOUT_ALL_FAILED"));
  }
};

exports.selfDeactivate = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    await userLifecycleModel.selfDeactivate(userId);
    await refreshTokenService.revokeUserRefreshTokens(userId);
    await activityService.recordEvent({
      req,
      userId,
      eventType: "self_deactivate",
      context: "account",
    });
    const user = await userIdentityModel.findUserById(userId);
    await notificationService.notifyAdminsUserSelfDeactivated({
      userId,
      username: user?.username || null,
      email: user?.email || null,
    });
    await recordUserOriginAudit(req, {
      action: "user.self_deactivate",
      category: "security",
      severity: "warning",
      entityType: "user",
      entityId: userId,
      summary: `User ${user?.username || userId} self-deactivated their account`,
    });
    await activityService.endOpenSessions({ userId, endedReason: "self_deactivate" });
    clearRefreshCookie(res);

    const io = req.app.get("io");
    if (io) {
      io.in(`user:${userId}`).disconnectSockets(true);
    }

    return res.json({
      success: true,
      message: "Your account has been deactivated.",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to deactivate account.", 500, "SELF_DEACTIVATE_FAILED"));
  }
};

exports.requestAccountDeletion = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 255)
        : null;

    await userLifecycleModel.requestDeletion(userId, reason);
    await refreshTokenService.revokeUserRefreshTokens(userId);
    await activityService.recordEvent({
      req,
      userId,
      eventType: "account_deletion_requested",
      context: "account",
      metadata: reason ? { reason } : null,
    });
    const user = await userIdentityModel.findUserById(userId);
    await notificationService.notifyAdminsAccountDeletionRequest({
      userId,
      username: user?.username || null,
      email: user?.email || null,
      reason,
    });
    await recordUserOriginAudit(req, {
      action: "user.deletion_request",
      category: "security",
      severity: "warning",
      entityType: "user",
      entityId: userId,
      summary: `User ${user?.username || userId} requested account deletion`,
      metadata: reason ? { reason } : null,
    });
    await activityService.endOpenSessions({ userId, endedReason: "deletion_requested" });
    clearRefreshCookie(res);

    const io = req.app.get("io");
    if (io) {
      io.in(`user:${userId}`).disconnectSockets(true);
    }

    return res.json({
      success: true,
      message: "Your account deletion request has been recorded.",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to request account deletion.", 500, "DELETE_REQUEST_FAILED"));
  }
};

exports.getAccountSettings = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const settings = await accountService.getAccountSettings(userId);
    return res.json({ success: true, data: settings });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to load account settings.", 500, "ACCOUNT_SETTINGS_FAILED"));
  }
};

exports.exportAccountData = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const data = await accountService.exportAccountData(userId);
    const filename = `livecode-account-${userId}-${new Date().toISOString().slice(0, 10)}.json`;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.json(data);
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to export account data.", 500, "ACCOUNT_EXPORT_FAILED"));
  }
};

exports.changeUsername = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const settings = await accountService.changeUsername({
      userId,
      username: req.body?.username,
    });
    const user = await userIdentityModel.findUserById(userId);

    return res.json({
      success: true,
      message: "Username updated.",
      data: settings,
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to update username.", 500, "USERNAME_CHANGE_FAILED"));
  }
};

exports.requestEmailChange = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const result = await accountService.requestEmailChange({
      userId,
      email: req.body?.email,
    });

    return res.json({
      success: true,
      message: "Check the new email address to confirm this change.",
      pendingEmail: result.pendingEmail,
      ...(process.env.NODE_ENV === "development" && {
        verifyLink: result.verifyLink,
        token: result.token,
      }),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to request email change.", 500, "EMAIL_CHANGE_REQUEST_FAILED"));
  }
};

exports.confirmEmailChange = async (req, res, next) => {
  try {
    const settings = await accountService.confirmEmailChange(req.body?.token);
    const user = await userIdentityModel.findUserById(settings.userId);

    return res.json({
      success: true,
      message: "Email address updated.",
      data: settings,
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to confirm email change.", 500, "EMAIL_CHANGE_CONFIRM_FAILED"));
  }
};

exports.updatePrivacySettings = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const settings = await accountService.updatePrivacySettings({
      userId,
      settings: req.body?.profilePrivacy || req.body,
    });

    return res.json({
      success: true,
      message: "Privacy settings saved.",
      data: settings,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to save privacy settings.", 500, "PRIVACY_SETTINGS_FAILED"));
  }
};

exports.acknowledgeOnboarding = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    }

    const termsAccepted = req.body?.termsAccepted !== false;
    const onboardingCompleted = req.body?.onboardingCompleted !== false;

    if (!termsAccepted) {
      throw new AppError(
        "Terms acknowledgement is required before continuing.",
        400,
        "TERMS_REQUIRED",
      );
    }

    const user = await userProfileSettingsModel.acknowledgeOnboarding(userId, {
      onboardingCompleted,
      termsAccepted,
    });

    return res.json({
      success: true,
      message: "Onboarding acknowledgement saved.",
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to save onboarding acknowledgement.",
        500,
        "ONBOARDING_ACK_FAILED",
      ),
    );
  }
};

exports.getPublicProfile = async (req, res, next) => {
  try {
    const profile = await accountService.getPublicProfile({
      viewerId: req.user?.userId,
      userId: req.params.id,
    });
    return res.json({ success: true, data: profile });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to load profile.", 500, "PROFILE_LOAD_FAILED"));
  }
};

exports.acceptCurrentLegalDocuments = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    const acceptedDocuments = await legalDocumentService.recordCurrentAcceptance({
      req,
      userId,
    });
    clearLegalAcceptanceCache(userId);
    return res.json({
      success: true,
      acceptedDocuments: acceptedDocuments.map((document) => ({
        documentKey: document.documentKey,
        version: document.version,
      })),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to record legal acceptance.",
        500,
        "LEGAL_ACCEPTANCE_FAILED",
      ),
    );
  }
};

// ==============================
// PROGRESS (with ELO + practice stats)
// ==============================

exports.getUserProgress = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId)
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");

    const progress = await dashboardService.getUserProgressSummary(userId);
    if (!progress) throw new AppError("User not found.", 404, "USER_NOT_FOUND");

    return res.json({
      success: true,
      data: progress,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to load progress.", 500, "PROGRESS_FAILED"),
    );
  }
};

// ==============================
// ACTIVE MATCH
// ==============================

exports.getActiveMatch = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId)
      throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");

    const [sessions] = await db.query(
      `SELECT s.session_id, s.status, s.player1_lives, s.player2_lives,
              s.player1_id, s.player2_id,
              p1.username AS player1_name, p2.username AS player2_name,
              c.name AS concept_name,
              (SELECT COUNT(*) FROM rounds WHERE session_id = s.session_id) AS total_rounds,
              (SELECT COUNT(*) FROM rounds WHERE session_id = s.session_id AND status = 'ended') AS completed_rounds,
              (SELECT round_number FROM rounds WHERE session_id = s.session_id AND status IN ('reading', 'coding', 'waiting') ORDER BY round_number ASC LIMIT 1) AS current_round
       FROM sessions s
       JOIN users p1 ON s.player1_id = p1.user_id
       JOIN users p2 ON s.player2_id = p2.user_id
       LEFT JOIN concepts c ON s.selected_concept_id = c.concept_id
       WHERE s.status = 'active'
       AND (s.player1_id = ? OR s.player2_id = ?)
       LIMIT 1`,
      [userId, userId],
    );

    if (sessions.length === 0) {
      return res.json({ success: true, data: null });
    }

    const session = sessions[0];
    const isSolo = session.player1_id === session.player2_id;

    return res.json({
      success: true,
      data: {
        sessionId: session.session_id,
        opponent: isSolo
          ? "Practice Mode"
          : session.player1_id === userId
            ? session.player2_name
            : session.player1_name,
        myLives:
          session.player1_id === userId
            ? session.player1_lives
            : session.player2_lives,
        opponentLives:
          session.player1_id === userId
            ? session.player2_lives
            : session.player1_lives,
        currentRound: session.current_round || 1,
        totalRounds: session.total_rounds,
        completedRounds: session.completed_rounds,
        concept: session.concept_name,
        solo: isSolo,
      },
    });
  } catch (error) {
    console.error("Active match error:", error);
    return next(
      new AppError("Failed to check active match", 500, "ACTIVE_MATCH_FAILED"),
    );
  }
};

// ==============================
// PASSWORD RESET
// ==============================

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    const reset = await passwordResetService.requestPasswordReset({
      req,
      email,
    });

    const message = "If that email exists, a reset link has been sent.";

    if (process.env.NODE_ENV === "development") {
      return res.json({
        success: true,
        message,
        ...(reset.resetLink && { resetLink: reset.resetLink }),
        ...(reset.token && { token: reset.token }),
      });
    }

    return res.json({
      success: true,
      message,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error({ err: error }, "Password reset request failed");
    return res.json({
      success: true,
      message: "If that email exists, a reset link has been sent.",
    });
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const { currentPassword, newPassword } = req.body;

    await accountSecurityService.changePassword({
      userId,
      currentPassword,
      newPassword,
    });

    clearRefreshCookie(res);

    return res.json({
      success: true,
      message: "Password changed successfully. Please log in again.",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to change password.",
        500,
        "CHANGE_PASSWORD_FAILED",
      ),
    );
  }
};

exports.verifyResetToken = async (req, res, next) => {
  try {
    const { token } = req.params;
    const valid = await passwordResetService.verifyResetToken(token);
    return res.json({ success: true, valid });
  } catch (error) {
    return next(
      new AppError("Failed to verify token", 500, "VERIFY_TOKEN_FAILED"),
    );
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    await passwordResetService.resetPassword({ token, password });

    return res.json({
      success: true,
      message: "Password reset successfully. You can now log in.",
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to reset password", 500, "RESET_PASSWORD_FAILED"),
    );
  }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token)
      throw new AppError(
        "Verification token is required",
        400,
        "VALIDATION_ERROR",
      );
    const user = await userAccountSecurityModel.verifyEmailByToken(token);
    if (!user)
      throw new AppError(
        "Invalid or expired verification token.",
        400,
        "INVALID_TOKEN",
      );
    console.log(`✅ Email verified for user: ${user.username}`);
    return res.json({ success: true, message: "Email verified successfully!" });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to verify email", 500, "VERIFY_EMAIL_FAILED"),
    );
  }
};

exports.resendVerification = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId)
      throw new AppError("Authentication required", 401, "AUTH_REQUIRED");
    const verification = await userAccountSecurityModel.createVerificationToken(userId);
    if (!verification)
      throw new AppError("User not found", 404, "NOT_FOUND");
    const { email, token } = verification;
    const verifyLink = `${process.env.FRONTEND_URL || "http://localhost:3000"}/verify-email/${token}`;
    await emailService.sendVerificationEmail({
      to: email,
      username: verification.username,
      verifyLink,
    });
    if (process.env.NODE_ENV === "development") {
      return res.json({
        success: true,
        message: "Verification link generated",
        verifyLink,
        token,
      });
    }
    return res.json({ success: true, message: "Verification email sent." });
  } catch (error) {
    if (error?.errorCode === "ALREADY_VERIFIED") {
      return next(new AppError("Email is already verified", 400, "ALREADY_VERIFIED"));
    }
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to resend verification", 500, "RESEND_FAILED"),
    );
  }
};
