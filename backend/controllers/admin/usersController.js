/**
 * usersController.js
 * ------------------
 * Admin user listing, detail, role, admin-status, and account-disable actions.
 */

const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const db = require("../../config/database");
const notificationService = require("../../services/notificationService");
const refreshTokenService = require("../../services/refreshTokenService");
const jwt = require("../../config/jwt");
const authMiddleware = require("../../middleware/authMiddleware");
const {
  ACCESS_TOKEN_EXPIRES_IN,
  ADMIN_ROLE_LABELS,
  VALID_ADMIN_ROLES,
  assertPermission,
  getAdminRole,
  recordAudit,
} = require("./adminControllerUtils");
const { AppError } = require("../../middleware/errorHandler");

const getOwnerCount = async () => {
  const [rows] = await db.query(
    "SELECT COUNT(*) AS count FROM users WHERE admin_role = 'owner'",
  );
  return Number(rows[0]?.count || 0);
};

const parsePaging = (query = {}) => ({
  limit: Math.min(parseInt(query.limit || "25", 10) || 25, 100),
  offset: Math.max(parseInt(query.offset || "0", 10) || 0, 0),
});

const pagingMeta = ({ limit, offset, rowCount }) => ({
  limit,
  offset,
  count: Math.min(rowCount, limit),
  hasMore: rowCount > limit,
});

const normalizeReviewNote = (note) =>
  typeof note === "string" && note.trim() ? note.trim().slice(0, 255) : null;

const disconnectUserSockets = (req, userId, payload = null) => {
  const io = req.app.get("io");
  if (!io) return;

  if (payload) {
    io.to(`user:${userId}`).emit("account:disabled", payload);
  }
  io.in(`user:${userId}`).disconnectSockets(true);
};

const getUsers = async (req, res, next) => {
  try {
    const paging = parsePaging(req.query);
    const filters = [];
    const params = [];

    if (String(req.query.search || "").trim()) {
      const search = `%${String(req.query.search).trim()}%`;
      filters.push("(u.username LIKE ? OR u.email LIKE ?)");
      params.push(search, search);
    }
    if (req.query.role === "admin") filters.push("u.is_admin = TRUE");
    if (req.query.role === "owner") filters.push("u.admin_role = 'owner'");
    if (req.query.role === "content") filters.push("u.admin_role = 'content_manager'");
    if (req.query.role === "support") filters.push("u.admin_role = 'support'");
    if (req.query.role === "viewer") filters.push("u.admin_role = 'viewer'");
    if (req.query.role === "user") filters.push("u.is_admin = FALSE");
    if (req.query.status === "active") filters.push("u.disabled_at IS NULL");
    if (req.query.status === "disabled") filters.push("u.disabled_at IS NOT NULL");

    const sortSql = {
      matches: "COALESCE(us.total_matches, 0) DESC",
      wins: "COALESCE(us.wins, 0) DESC",
      "win-rate": "(COALESCE(us.wins, 0) / NULLIF(COALESCE(us.total_matches, 0), 0)) DESC",
      newest: "u.created_at DESC",
    }[req.query.sort] || "u.created_at DESC";

    const [users] = await db.query(
      `SELECT u.user_id, u.username, u.email, u.is_admin, u.admin_role, u.created_at,
                    u.disabled_at,
                    ul.disabled_by,
                    ul.disabled_reason,
                    ul.self_deactivated_at,
                    ul.deletion_requested_at,
                    ul.deletion_status,
                    ul.deletion_reviewed_at,
                    ul.deletion_completed_at,
                    ul.anonymized_at,
                    uact.last_seen_at,
                    COALESCE(uact.active_seconds_total, 0) AS active_seconds_total,
                    COALESCE(us.total_matches, 0) as total_matches,
                    COALESCE(us.wins, 0) as wins,
                    COALESCE(us.losses, 0) as losses
             FROM users u
             LEFT JOIN user_lifecycle ul ON ul.user_id = u.user_id
             LEFT JOIN user_activity_summary uact ON uact.user_id = u.user_id
             LEFT JOIN user_stats us ON u.user_id = us.user_id
             ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""}
             ORDER BY ${sortSql}
             LIMIT ? OFFSET ?`,
      [...params, paging.limit + 1, paging.offset],
    );
    return res.json({
      success: true,
      data: users.slice(0, paging.limit),
      meta: pagingMeta({ ...paging, rowCount: users.length }),
    });
  } catch (error) {
    console.error("Get users error:", error);
    return next(new AppError("Failed to fetch users", 500, "USERS_FAILED"));
  }
};

const parseRewardMetadata = (metadata) => {
  if (!metadata) return {};
  if (typeof metadata === "object") return metadata;
  try {
    return JSON.parse(metadata);
  } catch (error) {
    return {};
  }
};

/**
 * GET /api/admin/users/:id
 * Get detailed info for a single user including match history.
 *
 * Phase 1 change: now selects disabled_at alongside the other user fields.
 */
const getUserDetail = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Get user with stats
    const [users] = await db.query(
      `SELECT u.user_id, u.username, u.email, u.is_admin, u.admin_role, u.created_at,
                    u.disabled_at,
                    ul.disabled_by,
                    ul.disabled_reason,
                    ul.self_deactivated_at,
                    ul.deletion_requested_at,
                    ul.deletion_request_reason,
                    ul.deletion_status,
                    ul.deletion_reviewed_at,
                    ul.deletion_reviewed_by,
                    ul.deletion_review_note,
                    ul.deletion_completed_at,
                    ul.anonymized_at,
                    uact.last_seen_at,
                    COALESCE(uact.active_seconds_total, 0) AS active_seconds_total,
                    COALESCE(ups.total_xp, 0) AS total_xp,
                    COALESCE(us.total_matches, 0) as total_matches,
                    COALESCE(us.wins, 0) as wins,
                    COALESCE(us.losses, 0) as losses,
                    COALESCE(us.elo, 1200) as elo
             FROM users u
             LEFT JOIN user_lifecycle ul ON ul.user_id = u.user_id
             LEFT JOIN user_activity_summary uact ON uact.user_id = u.user_id
             LEFT JOIN user_progress_summary ups ON ups.user_id = u.user_id
             LEFT JOIN user_stats us ON u.user_id = us.user_id
             WHERE u.user_id = ?`,
      [id],
    );

    if (users.length === 0) {
      throw new AppError("User not found", 404, "NOT_FOUND");
    }

    const user = users[0];

    // Get match history
    const [matches] = await db.query(
      `SELECT s.session_id, s.status, s.winner_id, s.created_at,
                    p1.username AS player1_name, p2.username AS player2_name,
                    CASE 
                        WHEN s.winner_id = ? THEN 'win'
                        WHEN s.winner_id IS NULL THEN 'draw'
                        ELSE 'loss'
                    END AS result
             FROM sessions s
             JOIN users p1 ON s.player1_id = p1.user_id
             JOIN users p2 ON s.player2_id = p2.user_id
             WHERE s.status = 'completed'
             AND (s.player1_id = ? OR s.player2_id = ?)
             ORDER BY s.created_at DESC
             LIMIT 20`,
      [id, id, id],
    );

    const [rewardTotals] = await db.query(
      `SELECT COALESCE(SUM(xp_amount), 0) AS xp_awarded,
              COALESCE(SUM(points_amount), 0) AS points_awarded,
              COUNT(*) AS event_count,
              SUM(CASE WHEN event_type = 'achievement_unlock' THEN 1 ELSE 0 END) AS achievement_count
         FROM user_reward_events
        WHERE user_id = ?`,
      [id],
    );

    const [rewardBreakdown] = await db.query(
      `SELECT event_type,
              COUNT(*) AS event_count,
              COALESCE(SUM(xp_amount), 0) AS xp_awarded,
              COALESCE(SUM(points_amount), 0) AS points_awarded
         FROM user_reward_events
        WHERE user_id = ?
        GROUP BY event_type
        ORDER BY event_type ASC`,
      [id],
    );

    const [rewardEvents] = await db.query(
      `SELECT event_id, event_key, event_type, xp_amount, points_amount,
              source_type, source_id, metadata, created_at
         FROM user_reward_events
        WHERE user_id = ?
        ORDER BY created_at DESC, event_id DESC
        LIMIT 25`,
      [id],
    );

    const [activityEvents] = await db.query(
      `SELECT event_id, event_type, context, entity_type, entity_id,
              duration_seconds, metadata, created_at
         FROM user_activity_events
        WHERE user_id = ?
        ORDER BY created_at DESC, event_id DESC
        LIMIT 25`,
      [id],
    );

    return res.json({
      success: true,
      data: {
        ...user,
        matchHistory: matches,
        rewardLedger: {
          totals: {
            xpAwarded: Number(rewardTotals[0]?.xp_awarded || 0),
            pointsAwarded: Number(rewardTotals[0]?.points_awarded || 0),
            eventCount: Number(rewardTotals[0]?.event_count || 0),
            achievementCount: Number(rewardTotals[0]?.achievement_count || 0),
          },
          breakdown: rewardBreakdown.map((item) => ({
            eventType: item.event_type,
            eventCount: Number(item.event_count || 0),
            xpAwarded: Number(item.xp_awarded || 0),
            pointsAwarded: Number(item.points_awarded || 0),
          })),
          recentEvents: rewardEvents.map((event) => ({
            eventId: event.event_id,
            eventKey: event.event_key,
            eventType: event.event_type,
            xpAmount: Number(event.xp_amount || 0),
            pointsAmount: Number(event.points_amount || 0),
            sourceType: event.source_type,
            sourceId: event.source_id,
            metadata: parseRewardMetadata(event.metadata),
            createdAt: event.created_at,
          })),
        },
        activity: {
          recentEvents: activityEvents.map((event) => ({
            eventId: event.event_id,
            eventType: event.event_type,
            context: event.context,
            entityType: event.entity_type,
            entityId: event.entity_id,
            durationSeconds: Number(event.duration_seconds || 0),
            metadata:
              typeof event.metadata === "string" && event.metadata
                ? JSON.parse(event.metadata)
                : event.metadata,
            createdAt: event.created_at,
          })),
        },
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to fetch user details", 500, "USER_DETAIL_FAILED"),
    );
  }
};

/**
 * PUT /api/admin/users/:id/toggle-admin
 * Promote or demote a user to/from admin.
 */
const toggleAdmin = async (req, res, next) => {
  try {
    assertPermission(req, "manage_roles");
    const { id } = req.params;
    const adminUserId = req.user.userId;

    // Prevent self-demotion
    if (parseInt(id) === adminUserId) {
      throw new AppError(
        "You cannot change your own admin status",
        400,
        "SELF_DEMOTE",
      );
    }

    // Get current status
    const [users] = await db.query(
      "SELECT user_id, username, is_admin, admin_role, auth_version FROM users WHERE user_id = ?",
      [id],
    );
    if (users.length === 0) {
      throw new AppError("User not found", 404, "NOT_FOUND");
    }

    if (users[0].admin_role === "owner") {
      throw new AppError(
        "Owner accounts cannot be changed from this action",
        400,
        "OWNER_PROTECTED",
      );
    }

    const newStatus = !users[0].is_admin;

    const nextRole = newStatus ? "admin" : "user";
    await db.query(
      "UPDATE users SET is_admin = ?, admin_role = ?, auth_version = auth_version + 1 WHERE user_id = ?",
      [newStatus, nextRole, id],
    );

    const nextAuthVersion = Number(users[0].auth_version || 0) + 1;
    authMiddleware.clearAuthStateCacheForUser(id);
    const nextToken = jwt.signToken({
      userId: Number(id),
      is_admin: newStatus,
      admin_role: nextRole,
      auth_version: nextAuthVersion,
    }, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });

    const action = newStatus ? "promoted to admin" : "demoted from admin";
    console.log(`👤 User ${users[0].username} (ID: ${id}) ${action}`);
    await recordAudit(req, {
      action: "user.toggle_admin",
      entityType: "user",
      entityId: id,
      summary: `User ${users[0].username} ${action}`,
      metadata: {
        is_admin: newStatus,
        admin_role: nextRole,
        previous_auth_version: Number(users[0].auth_version || 0),
        new_auth_version: nextAuthVersion,
      },
    });

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${id}`).emit("account:role_updated", {
        message: `Your role was updated to ${ADMIN_ROLE_LABELS[nextRole]}.`,
        admin_role: nextRole,
        is_admin: newStatus,
        auth_version: nextAuthVersion,
        token: nextToken,
      });
    }
    await notificationService.notifyAccountUpdated({
      userId: id,
      title: "Account role updated",
      message: `Your role was updated to ${ADMIN_ROLE_LABELS[nextRole]}.`,
      metadata: {
        eventId: `toggle_admin:${Date.now()}`,
        adminRole: nextRole,
        isAdmin: newStatus,
      },
    });

    return res.json({
      success: true,
      message: `User ${action}`,
      data: {
        user_id: id,
        is_admin: newStatus,
        admin_role: nextRole,
        auth_version: nextAuthVersion,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to update admin status", 500, "TOGGLE_ADMIN_FAILED"),
    );
  }
};

/**
 * PUT /api/admin/users/:id/role
 * Assign an explicit admin role. Owner-only.
 */
const updateUserRole = async (req, res, next) => {
  try {
    assertPermission(req, "manage_roles");

    const { id } = req.params;
    const adminUserId = req.user.userId;
    const nextRole = String(req.body?.role || "").trim();

    if (!VALID_ADMIN_ROLES.has(nextRole)) {
      throw new AppError("Invalid admin role", 400, "INVALID_ADMIN_ROLE");
    }

    if (parseInt(id, 10) === Number(adminUserId)) {
      throw new AppError(
        "You cannot change your own role",
        400,
        "SELF_ROLE_CHANGE",
      );
    }

    const [users] = await db.query(
      "SELECT user_id, username, is_admin, admin_role, auth_version FROM users WHERE user_id = ?",
      [id],
    );

    if (users.length === 0) {
      throw new AppError("User not found", 404, "NOT_FOUND");
    }

    const currentRole = users[0].admin_role || (users[0].is_admin ? "admin" : "user");

    if (currentRole === "owner" && nextRole !== "owner") {
      const ownerCount = await getOwnerCount();
      if (ownerCount <= 1) {
        throw new AppError(
          "At least one owner account must remain",
          400,
          "LAST_OWNER_PROTECTED",
        );
      }
    }

    const nextIsAdmin = nextRole !== "user";
    await db.query(
      "UPDATE users SET admin_role = ?, is_admin = ?, auth_version = auth_version + 1 WHERE user_id = ?",
      [nextRole, nextIsAdmin, id],
    );

    const nextAuthVersion = Number(users[0].auth_version || 0) + 1;
    authMiddleware.clearAuthStateCacheForUser(id);
    const nextToken = jwt.signToken({
      userId: Number(id),
      is_admin: nextIsAdmin,
      admin_role: nextRole,
      auth_version: nextAuthVersion,
    }, { expiresIn: ACCESS_TOKEN_EXPIRES_IN });

    await recordAudit(req, {
      action: "user.role_update",
      entityType: "user",
      entityId: id,
      summary: `Changed ${users[0].username}'s role from ${ADMIN_ROLE_LABELS[currentRole] || currentRole} to ${ADMIN_ROLE_LABELS[nextRole]}`,
      metadata: {
        previous_role: currentRole,
        new_role: nextRole,
        is_admin: nextIsAdmin,
        previous_auth_version: Number(users[0].auth_version || 0),
        new_auth_version: nextAuthVersion,
      },
    });

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${id}`).emit("account:role_updated", {
        message: `Your role was updated to ${ADMIN_ROLE_LABELS[nextRole]}.`,
        admin_role: nextRole,
        is_admin: nextIsAdmin,
        auth_version: nextAuthVersion,
        token: nextToken,
      });
    }
    await notificationService.notifyAccountUpdated({
      userId: id,
      title: "Account role updated",
      message: `Your role was updated to ${ADMIN_ROLE_LABELS[nextRole]}.`,
      metadata: {
        eventId: `role_update:${Date.now()}`,
        adminRole: nextRole,
        previousRole: currentRole,
      },
    });

    return res.json({
      success: true,
      message: `Role updated to ${ADMIN_ROLE_LABELS[nextRole]}`,
      data: {
        user_id: Number(id),
        admin_role: nextRole,
        is_admin: nextIsAdmin,
        auth_version: nextAuthVersion,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError("Failed to update user role", 500, "ROLE_UPDATE_FAILED"),
    );
  }
};

/**
 * PUT /api/admin/users/:id/toggle-disable
 * Enable or disable a user account.
 */
const toggleDisable = async (req, res, next) => {
  try {
    assertPermission(req, "manage_users");
    const { id } = req.params;
    const adminUserId = req.user.userId;
    const disabledReason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 255)
        : "Disabled by an administrator.";

    // Prevent self-disable
    if (parseInt(id) === adminUserId) {
      throw new AppError(
        "You cannot disable your own account",
        400,
        "SELF_DISABLE",
      );
    }

    const [users] = await db.query(
      "SELECT user_id, username, admin_role FROM users WHERE user_id = ?",
      [id],
    );
    if (users.length === 0) {
      throw new AppError("User not found", 404, "NOT_FOUND");
    }

    if (users[0].admin_role === "owner" && getAdminRole(req) !== "owner") {
      throw new AppError(
        "Only an owner can disable another owner account",
        403,
        "OWNER_PROTECTED",
      );
    }

    // Toggle: if currently active, set disabled_at; if disabled, clear it
    const [statusCheck] = await db.query(
      "SELECT disabled_at, auth_version FROM users WHERE user_id = ?",
      [id],
    );

    const isDisabled = statusCheck[0].disabled_at !== null;
    const newDisabledAt = isDisabled ? null : new Date();
    const newDisabledBy = isDisabled ? null : adminUserId;
    const newDisabledReason = isDisabled ? null : disabledReason;

    await db.query(
      "UPDATE users SET disabled_at = ?, auth_version = auth_version + 1 WHERE user_id = ?",
      [newDisabledAt, id],
    );
    await db.query(
      `INSERT INTO user_lifecycle
         (user_id, disabled_by, disabled_reason)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         disabled_by = VALUES(disabled_by),
         disabled_reason = VALUES(disabled_reason)`,
      [id, newDisabledBy, newDisabledReason],
    );

    const action = isDisabled ? "enabled" : "disabled";
    const nextAuthVersion = Number(statusCheck[0].auth_version || 0) + 1;
    authMiddleware.clearAuthStateCacheForUser(id);

    if (!isDisabled) {
      await notificationService.notifyAccountUpdated({
        userId: id,
        title: "Account disabled",
        message: newDisabledReason || "Your account was disabled by an administrator.",
        metadata: {
          eventId: `account_disabled:${Date.now()}`,
          disabledBy: adminUserId,
        },
      });
      const io = req.app.get("io");
      if (io) {
        const payload = {
          message: "Your account has been disabled. Please contact support.",
          reason: newDisabledReason,
          auth_version: nextAuthVersion,
        };
        io.to(`user:${id}`).emit("account:disabled", payload);
        io.in(`user:${id}`).disconnectSockets(true);
      }
    } else {
      await notificationService.notifyAccountUpdated({
        userId: id,
        title: "Account enabled",
        message: "Your account access was restored.",
        metadata: {
          eventId: `account_enabled:${Date.now()}`,
          enabledBy: adminUserId,
        },
      });
    }

    console.log(`👤 User ${users[0].username} (ID: ${id}) ${action}`);
    await recordAudit(req, {
      action: "user.toggle_disable",
      entityType: "user",
      entityId: id,
      summary: `User ${users[0].username} ${action}`,
        metadata: {
          disabled: !isDisabled,
          disabled_by: newDisabledBy,
          disabled_reason: newDisabledReason,
          previous_auth_version: Number(statusCheck[0].auth_version || 0),
          new_auth_version: nextAuthVersion,
        },
      });

    return res.json({
      success: true,
      message: `User account ${action}`,
      data: {
        user_id: id,
        disabled: !isDisabled,
        disabled_at: newDisabledAt,
        disabled_by: newDisabledBy,
        disabled_reason: newDisabledReason,
        auth_version: nextAuthVersion,
      },
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(
      new AppError(
        "Failed to update account status",
        500,
        "TOGGLE_DISABLE_FAILED",
      ),
    );
  }
};

const getDeletionRequests = async (req, res, next) => {
  try {
    assertPermission(req, "manage_users");
    const paging = parsePaging(req.query);
    const status = String(req.query.status || "requested").trim();
    const allowedStatuses = new Set(["requested", "approved", "rejected", "anonymized", "all"]);
    const filters = ["ul.deletion_requested_at IS NOT NULL"];
    const params = [];

    if (allowedStatuses.has(status) && status !== "all") {
      filters.push("ul.deletion_status = ?");
      params.push(status);
    } else if (!allowedStatuses.has(status)) {
      filters.push("ul.deletion_status = 'requested'");
    }

    const [requests] = await db.query(
      `SELECT u.user_id, u.username, u.email, u.is_admin, u.admin_role, u.disabled_at,
              ul.deletion_requested_at, ul.deletion_request_reason, ul.deletion_status,
              ul.deletion_reviewed_at, ul.deletion_reviewed_by, ul.deletion_review_note,
              ul.deletion_completed_at, ul.anonymized_at,
              reviewer.username AS reviewed_by_username,
              COALESCE(us.total_matches, 0) AS total_matches,
              COALESCE(us.wins, 0) AS wins,
              COALESCE(us.losses, 0) AS losses
         FROM user_lifecycle ul
         JOIN users u ON u.user_id = ul.user_id
         LEFT JOIN users reviewer ON reviewer.user_id = ul.deletion_reviewed_by
         LEFT JOIN user_stats us ON us.user_id = u.user_id
        WHERE ${filters.join(" AND ")}
        ORDER BY ul.deletion_requested_at DESC, u.user_id DESC
        LIMIT ? OFFSET ?`,
      [...params, paging.limit + 1, paging.offset],
    );

    return res.json({
      success: true,
      data: requests.slice(0, paging.limit),
      meta: pagingMeta({ ...paging, rowCount: requests.length }),
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to fetch deletion requests", 500, "DELETION_QUEUE_FAILED"));
  }
};

const reviewDeletionRequest = async (req, res, next) => {
  try {
    assertPermission(req, "manage_users");
    const { id } = req.params;
    const action = String(req.params.action || "").trim().toLowerCase();
    const adminUserId = req.user.userId;
    const note = normalizeReviewNote(req.body?.note);

    if (!["approve", "anonymize", "reject", "resolve"].includes(action)) {
      throw new AppError("Invalid deletion review action", 400, "INVALID_DELETION_ACTION");
    }

    if (Number(id) === Number(adminUserId) && action !== "reject" && action !== "resolve") {
      throw new AppError("You cannot anonymize your own account", 400, "SELF_DELETION_REVIEW");
    }

    const [users] = await db.query(
      `SELECT u.user_id, u.username, u.email, u.password, u.admin_role, u.auth_version,
              u.disabled_at, ul.deletion_requested_at, ul.deletion_status
         FROM users u
         LEFT JOIN user_lifecycle ul ON ul.user_id = u.user_id
        WHERE u.user_id = ?`,
      [id],
    );

    const target = users[0];
    if (!target) {
      throw new AppError("User not found", 404, "NOT_FOUND");
    }
    if (target.admin_role === "owner" && getAdminRole(req) !== "owner") {
      throw new AppError("Only an owner can review another owner account", 403, "OWNER_PROTECTED");
    }
    if (!target.deletion_requested_at) {
      throw new AppError("This user has no deletion request to review", 400, "NO_DELETION_REQUEST");
    }

    const isAnonymize = action === "approve" || action === "anonymize";
    const previousAuthVersion = Number(target.auth_version || 0);
    let responseData;

    if (isAnonymize) {
      const deletedUsername = `deleted_user_${id}`;
      const deletedEmail = `deleted_user_${id}@deleted.livecode.local`;
      const deletedPassword = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 12);

      await db.withTransaction(async (connection) => {
        await connection.query(
          `UPDATE users
              SET username = ?, email = ?, password = ?,
                  disabled_at = COALESCE(disabled_at, NOW()),
                  auth_version = auth_version + 1
            WHERE user_id = ?`,
          [deletedUsername, deletedEmail, deletedPassword, id],
        );
        await connection.query(
          `INSERT INTO user_lifecycle
             (user_id, deletion_status, deletion_reviewed_at, deletion_reviewed_by,
              deletion_review_note, deletion_completed_at, anonymized_at, disabled_reason)
           VALUES (?, 'anonymized', NOW(), ?, ?, NOW(), NOW(), 'Account anonymized after deletion approval.')
           ON DUPLICATE KEY UPDATE
             deletion_status = 'anonymized',
             deletion_reviewed_at = VALUES(deletion_reviewed_at),
             deletion_reviewed_by = VALUES(deletion_reviewed_by),
             deletion_request_reason = NULL,
             deletion_review_note = VALUES(deletion_review_note),
             deletion_completed_at = VALUES(deletion_completed_at),
             anonymized_at = VALUES(anonymized_at),
             disabled_reason = VALUES(disabled_reason)`,
          [id, adminUserId, "Deletion approved and identity anonymized."],
        );
        await connection.query(
          `UPDATE user_account_security
              SET pending_email = NULL,
                  email_change_token = NULL,
                  email_change_token_expires = NULL,
                  verification_token = NULL,
                  verification_token_expires = NULL,
                  email_verified = FALSE
            WHERE user_id = ?`,
          [id],
        );
        await connection.query("DELETE FROM user_preferences WHERE user_id = ?", [id]);
        await connection.query("UPDATE submissions SET code = NULL WHERE user_id = ?", [id]);
        await connection.query(
          `UPDATE user_practice_progress
              SET last_submitted_code = NULL,
                  accepted_code = NULL
            WHERE user_id = ?`,
          [id],
        );
        await connection.query("DELETE FROM notifications WHERE user_id = ?", [id]);
        await connection.query("DELETE FROM refresh_tokens WHERE user_id = ?", [id]);
        await connection.query(
          `UPDATE user_legal_acceptances
              SET ip_address = NULL, user_agent = NULL
            WHERE user_id = ?`,
          [id],
        );
        await connection.query(
          `UPDATE login_security_events
              SET login_identifier = ?, ip_address = NULL,
                  user_agent = NULL, metadata = NULL
            WHERE user_id = ?`,
          [deletedUsername, id],
        );
        await connection.query(
          `UPDATE user_activity_events
              SET metadata = NULL, ip_address = NULL, user_agent = NULL
            WHERE user_id = ?`,
          [id],
        );
        await connection.query(
          `UPDATE system_event_metrics
              SET user_id = NULL, socket_id = NULL, metadata = NULL
            WHERE user_id = ?`,
          [id],
        );
        await connection.query(
          `UPDATE content_reports
              SET message = '[redacted after account deletion]', admin_notes = NULL
            WHERE user_id = ?`,
          [id],
        );
        await connection.query(
          `UPDATE admin_audit_logs
              SET admin_user_id = NULL, metadata = NULL,
                  ip_address = NULL, user_agent = NULL,
                  summary = 'Anonymized account-related audit event'
            WHERE admin_user_id = ?
               OR (entity_type = 'user' AND entity_id = ?)`,
          [id, String(id)],
        );
        await connection.query("DELETE FROM password_reset_tokens WHERE user_id = ?", [id]);
        await connection.query("DELETE FROM user_active_sessions WHERE user_id = ?", [id]);
        await connection.query(
          "UPDATE learner_support_notes SET admin_user_id = NULL WHERE admin_user_id = ?",
          [id],
        );
        await connection.query("DELETE FROM learner_support_notes WHERE user_id = ?", [id]);
      });

      await refreshTokenService.revokeUserRefreshTokens(id);
      const nextAuthVersion = previousAuthVersion + 1;
      authMiddleware.clearAuthStateCacheForUser(id);
      disconnectUserSockets(req, id, {
        message: "Your account deletion request was approved.",
        reason: "Account anonymized after deletion approval.",
        auth_version: nextAuthVersion,
      });

      await recordAudit(req, {
        action: "user.deletion_anonymize",
        category: "security",
        severity: "critical",
        entityType: "user",
        entityId: id,
        summary: `Approved deletion request and anonymized user ${id}`,
        metadata: {
          reviewed_by: adminUserId,
          previous_auth_version: previousAuthVersion,
          new_auth_version: nextAuthVersion,
        },
      });

      responseData = {
        user_id: Number(id),
        deletion_status: "anonymized",
        username: deletedUsername,
        email: deletedEmail,
        auth_version: nextAuthVersion,
      };
    } else {
      await db.withTransaction(async (connection) => {
        await connection.query(
          "UPDATE users SET disabled_at = NULL, auth_version = auth_version + 1 WHERE user_id = ?",
          [id],
        );
        await connection.query(
          `INSERT INTO user_lifecycle
             (user_id, deletion_status, deletion_reviewed_at, deletion_reviewed_by,
              deletion_review_note, deletion_completed_at, disabled_reason)
           VALUES (?, 'rejected', NOW(), ?, ?, NULL, NULL)
           ON DUPLICATE KEY UPDATE
             deletion_status = 'rejected',
             deletion_reviewed_at = VALUES(deletion_reviewed_at),
             deletion_reviewed_by = VALUES(deletion_reviewed_by),
             deletion_review_note = VALUES(deletion_review_note),
             deletion_completed_at = NULL,
             disabled_reason = NULL`,
          [id, adminUserId, note],
        );
      });

      await refreshTokenService.revokeUserRefreshTokens(id);
      const nextAuthVersion = previousAuthVersion + 1;
      authMiddleware.clearAuthStateCacheForUser(id);
      await notificationService.notifyAccountUpdated({
        userId: id,
        title: "Deletion request reviewed",
        message: "Your account deletion request was closed and your access was restored.",
        metadata: {
          eventId: `deletion_rejected:${Date.now()}`,
          reviewedBy: adminUserId,
        },
      });
      await recordAudit(req, {
        action: "user.deletion_reject",
        category: "security",
        severity: "warning",
        entityType: "user",
        entityId: id,
        summary: `Rejected deletion request for ${target.username}`,
        metadata: {
          reviewed_by: adminUserId,
          note,
          previous_auth_version: previousAuthVersion,
          new_auth_version: nextAuthVersion,
        },
      });

      responseData = {
        user_id: Number(id),
        deletion_status: "rejected",
        disabled_at: null,
        auth_version: nextAuthVersion,
      };
    }

    return res.json({
      success: true,
      message: isAnonymize ? "Deletion request approved and account anonymized." : "Deletion request closed and access restored.",
      data: responseData,
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Failed to review deletion request", 500, "DELETION_REVIEW_FAILED"));
  }
};

// ==============================
// Bulk Import
// ==============================

/**
 * POST /api/admin/problems/bulk
 * Import multiple problems from a JSON array.
 *
 * Phase 1 change: duplicate detection added. Before inserting, each problem
 * is checked against existing problems with the same title (case-insensitive)
 * and the same resolved concept_id. Duplicates are counted separately from
 * validation errors so the caller can distinguish "already exists" from
 * "malformed data". The response now includes a `duplicates` field alongside
 * `imported` and `skipped`.
 *
 * Expected format:
 * [
 *   {
 *     "title": "Problem Name",
 *     "description": "Problem description...",
 *     "difficulty": "Easy",
 *     "concept_name": "Arrays",
 *     "test_cases": [
 *       { "input_data": "{\"nums\":[2,7,11,15],\"target\":9}", "expected_output": "[0,1]" },
 *       { "input_data": "{\"nums\":[3,2,4],\"target\":6}", "expected_output": "[1,2]" }
 *     ]
 *   }
 * ]
 */

module.exports = {
  getUsers,
  getDeletionRequests,
  getUserDetail,
  reviewDeletionRequest,
  toggleAdmin,
  updateUserRole,
  toggleDisable,
};
