const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

jest.mock("../../config/database", () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
}));

jest.mock("../../config/jwt", () => ({
  signToken: jest.fn(() => "next-access-token"),
}));

jest.mock("../../middleware/authMiddleware", () =>
  Object.assign(jest.fn(), {
    clearAuthStateCacheForUser: jest.fn(),
  }),
);

jest.mock("../../services/auditService", () => ({
  recordAdminAction: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("../../services/notificationService", () => ({
  notifyAccountUpdated: jest.fn().mockResolvedValue(null),
}));

jest.mock("../../services/refreshTokenService", () => ({
  revokeUserRefreshTokens: jest.fn().mockResolvedValue(undefined),
}));

const db = require("../../config/database");
const jwt = require("../../config/jwt");
const authMiddleware = require("../../middleware/authMiddleware");
const auditService = require("../../services/auditService");
const notificationService = require("../../services/notificationService");
const refreshTokenService = require("../../services/refreshTokenService");
const usersController = require("../../controllers/admin/usersController");

const adminUser = {
  userId: 7,
  user_id: 7,
  username: "operator",
  is_admin: true,
  admin_role: "owner",
};

describe("admin usersController", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    db.withTransaction.mockImplementation(async (callback) => callback({ query: db.query }));
  });

  test("lists users with paging metadata", async () => {
    db.query.mockResolvedValueOnce([
      [
        {
          user_id: 1,
          username: "ada",
          email: "ada@example.com",
          is_admin: 0,
          admin_role: "user",
          disabled_at: null,
          disabled_by: null,
          disabled_reason: null,
          self_deactivated_at: null,
          deletion_requested_at: null,
          anonymized_at: null,
        },
      ],
    ]);

    const req = mockRequest({ user: adminUser, query: { limit: "10", offset: "0" } });
    const res = mockResponse();
    const next = mockNext();

    await usersController.getUsers(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[0][0]).toContain("FROM users u");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_lifecycle");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_activity_summary");
    expect(db.query.mock.calls[0][0]).toContain("ul.disabled_by");
    expect(db.query.mock.calls[0][0]).toContain("uact.last_seen_at");
    expect(db.query.mock.calls[0][0]).toContain("COALESCE(uact.active_seconds_total, 0)");
    expect(db.query.mock.calls[0][0]).toContain("ul.self_deactivated_at");
    expect(db.query.mock.calls[0][0]).toContain("ul.deletion_requested_at");
    expect(db.query.mock.calls[0][0]).toContain("ul.anonymized_at");
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: [
        {
          user_id: 1,
          username: "ada",
          email: "ada@example.com",
          is_admin: 0,
          admin_role: "user",
          disabled_at: null,
          disabled_by: null,
          disabled_reason: null,
          self_deactivated_at: null,
          deletion_requested_at: null,
          anonymized_at: null,
        },
      ],
      meta: { limit: 10, offset: 0, count: 1, hasMore: false },
    });
  });

  test("loads user detail with stats and recent matches", async () => {
    db.query
      .mockResolvedValueOnce([
        [
          {
            user_id: 1,
            username: "ada",
            email: "ada@example.com",
            is_admin: 0,
            admin_role: "user",
            total_matches: 2,
            wins: 1,
            losses: 1,
            elo: 1210,
            disabled_at: null,
            disabled_by: null,
            disabled_reason: null,
            self_deactivated_at: null,
            deletion_requested_at: "2026-06-20 10:00:00",
            deletion_request_reason: "No longer needed",
            anonymized_at: null,
          },
        ],
      ])
      .mockResolvedValueOnce([[{ session_id: 44 }]])
      .mockResolvedValueOnce([[{ xp_awarded: 10, points_awarded: 100, event_count: 1, achievement_count: 0 }]])
      .mockResolvedValueOnce([[{ event_type: "practice_solve", event_count: 1, xp_awarded: 10, points_awarded: 100 }]])
      .mockResolvedValueOnce([[{
        event_id: 5,
        event_key: "practice:1",
        event_type: "practice_solve",
        xp_amount: 10,
        points_amount: 100,
        source_type: "problem",
        source_id: "1",
        metadata: JSON.stringify({ problemId: 1 }),
        created_at: "2026-06-29T08:00:00.000Z",
      }]])
      .mockResolvedValueOnce([[{
        event_id: 8,
        event_type: "practice_view",
        context: "practice",
        entity_type: "problem",
        entity_id: "1",
        duration_seconds: 30,
        metadata: JSON.stringify({ problemId: 1 }),
        created_at: "2026-06-29T08:00:00.000Z",
      }]]);

    const req = mockRequest({ user: adminUser, params: { id: "1" } });
    const res = mockResponse();
    const next = mockNext();

    await usersController.getUserDetail(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_lifecycle");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_activity_summary");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN user_progress_summary");
    expect(db.query.mock.calls[0][0]).toContain("ul.deletion_request_reason");
    expect(db.query.mock.calls[0][0]).toContain("uact.last_seen_at");
    expect(db.query.mock.calls[0][0]).toContain("COALESCE(ups.total_xp, 0)");
    expect(db.query.mock.calls[0][0]).toContain("ul.anonymized_at");
    expect(res.json.mock.calls[0][0].success).toBe(true);
    expect(res.json.mock.calls[0][0].data.username).toBe("ada");
    expect(res.json.mock.calls[0][0].data.deletion_request_reason).toBe("No longer needed");
    expect(res.json.mock.calls[0][0].data.matchHistory).toEqual([{ session_id: 44 }]);
    expect(res.json.mock.calls[0][0].data.rewardLedger.totals.xpAwarded).toBe(10);
    expect(res.json.mock.calls[0][0].data.rewardLedger.recentEvents[0].metadata).toEqual({ problemId: 1 });
    expect(res.json.mock.calls[0][0].data.activity.recentEvents[0].durationSeconds).toBe(30);
  });

  test("updates user role, bumps auth_version, emits token, and audits", async () => {
    const io = {
      to: jest.fn(() => ({ emit: jest.fn() })),
    };
    db.query
      .mockResolvedValueOnce([[{ user_id: 2, username: "grace", is_admin: 0, admin_role: "user", auth_version: 3 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const req = mockRequest({
      user: adminUser,
      params: { id: "2" },
      body: { role: "admin" },
      app: { get: jest.fn(() => io) },
    });
    const res = mockResponse();
    const next = mockNext();

    await usersController.updateUserRole(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[1][0]).toContain("auth_version = auth_version + 1");
    expect(authMiddleware.clearAuthStateCacheForUser).toHaveBeenCalledWith("2");
    expect(jwt.signToken).toHaveBeenCalledWith(
      { userId: 2, is_admin: true, admin_role: "admin", auth_version: 4 },
      { expiresIn: expect.any(String) },
    );
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      req,
      expect.objectContaining({ action: "user.role_update", entityId: "2" }),
    );
    expect(notificationService.notifyAccountUpdated).toHaveBeenCalled();
    expect(res.json.mock.calls[0][0].data.auth_version).toBe(4);
  });

  test("toggles admin status and preserves auth invalidation", async () => {
    db.query
      .mockResolvedValueOnce([[{ user_id: 2, username: "grace", is_admin: 0, admin_role: "user", auth_version: 5 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const req = mockRequest({ user: adminUser, params: { id: "2" } });
    const res = mockResponse();
    const next = mockNext();

    await usersController.toggleAdmin(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[1][0]).toContain("auth_version = auth_version + 1");
    expect(res.json.mock.calls[0][0].data).toEqual({
      user_id: "2",
      is_admin: true,
      admin_role: "admin",
      auth_version: 6,
    });
  });

  test("disables a user, notifies, disconnects sockets, and bumps auth_version", async () => {
    const disconnectSockets = jest.fn();
    const emit = jest.fn();
    const io = {
      to: jest.fn(() => ({ emit })),
      in: jest.fn(() => ({ disconnectSockets })),
    };
    db.query
      .mockResolvedValueOnce([[{ user_id: 2, username: "grace", admin_role: "user" }]])
      .mockResolvedValueOnce([[{ disabled_at: null, auth_version: 8 }]])
      .mockResolvedValueOnce([{ affectedRows: 1 }]);

    const req = mockRequest({
      user: adminUser,
      params: { id: "2" },
      body: { reason: "Policy violation" },
      app: { get: jest.fn(() => io) },
    });
    const res = mockResponse();
    const next = mockNext();

    await usersController.toggleDisable(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[2][0]).toContain("auth_version = auth_version + 1");
    expect(db.query.mock.calls[3][0]).toContain("INSERT INTO user_lifecycle");
    expect(db.query.mock.calls[3][0]).toContain("disabled_by = VALUES(disabled_by)");
    expect(notificationService.notifyAccountUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "2", title: "Account disabled" }),
    );
    expect(disconnectSockets).toHaveBeenCalledWith(true);
    expect(res.json.mock.calls[0][0].data.auth_version).toBe(9);
  });

  test("lists account deletion requests for admin review", async () => {
    db.query.mockResolvedValueOnce([
      [
        {
          user_id: 2,
          username: "grace",
          email: "grace@example.com",
          deletion_status: "requested",
          deletion_requested_at: "2026-07-09 10:00:00",
          total_matches: 4,
        },
      ],
    ]);

    const req = mockRequest({ user: adminUser, query: { status: "requested" } });
    const res = mockResponse();
    const next = mockNext();

    await usersController.getDeletionRequests(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.query.mock.calls[0][0]).toContain("FROM user_lifecycle ul");
    expect(db.query.mock.calls[0][0]).toContain("ul.deletion_status = ?");
    expect(db.query.mock.calls[0][0]).toContain("LEFT JOIN users reviewer");
    expect(res.json.mock.calls[0][0].data[0].username).toBe("grace");
  });

  test("anonymizes an approved deletion request and preserves the user row", async () => {
    const disconnectSockets = jest.fn();
    const io = {
      to: jest.fn(() => ({ emit: jest.fn() })),
      in: jest.fn(() => ({ disconnectSockets })),
    };
    db.query
      .mockResolvedValueOnce([[
        {
          user_id: 2,
          username: "grace",
          email: "grace@example.com",
          password: "hash",
          admin_role: "user",
          auth_version: 3,
          disabled_at: new Date(),
          deletion_requested_at: "2026-07-09 10:00:00",
          deletion_status: "requested",
        },
      ]])
      .mockResolvedValue([{ affectedRows: 1 }]);

    const req = mockRequest({
      user: adminUser,
      params: { id: "2", action: "anonymize" },
      body: { note: "Verified request" },
      app: { get: jest.fn(() => io) },
    });
    const res = mockResponse();
    const next = mockNext();

    await usersController.reviewDeletionRequest(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(db.withTransaction).toHaveBeenCalled();
    const sqlCalls = db.query.mock.calls.map(([sql]) => sql).join("\n");
    expect(sqlCalls).toContain("UPDATE users");
    expect(sqlCalls).toContain("username = ?");
    expect(sqlCalls).toContain("deletion_status = 'anonymized'");
    expect(sqlCalls).toContain("DELETE FROM notifications WHERE user_id = ?");
    expect(sqlCalls).toContain("DELETE FROM user_active_sessions WHERE user_id = ?");
    expect(refreshTokenService.revokeUserRefreshTokens).toHaveBeenCalledWith("2");
    expect(authMiddleware.clearAuthStateCacheForUser).toHaveBeenCalledWith("2");
    expect(disconnectSockets).toHaveBeenCalledWith(true);
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      req,
      expect.objectContaining({ action: "user.deletion_anonymize", severity: "critical" }),
    );
    expect(res.json.mock.calls[0][0].data.username).toBe("deleted_user_2");
  });

  test("rejects a deletion request and restores access", async () => {
    db.query
      .mockResolvedValueOnce([[
        {
          user_id: 2,
          username: "grace",
          email: "grace@example.com",
          admin_role: "user",
          auth_version: 4,
          disabled_at: new Date(),
          deletion_requested_at: "2026-07-09 10:00:00",
          deletion_status: "requested",
        },
      ]])
      .mockResolvedValue([{ affectedRows: 1 }]);

    const req = mockRequest({
      user: adminUser,
      params: { id: "2", action: "reject" },
      body: { note: "Duplicate request" },
    });
    const res = mockResponse();
    const next = mockNext();

    await usersController.reviewDeletionRequest(req, res, next);

    expect(next).not.toHaveBeenCalled();
    const sqlCalls = db.query.mock.calls.map(([sql]) => sql).join("\n");
    expect(sqlCalls).toContain("disabled_at = NULL");
    expect(sqlCalls).toContain("deletion_status = 'rejected'");
    expect(notificationService.notifyAccountUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "2", title: "Deletion request reviewed" }),
    );
    expect(refreshTokenService.revokeUserRefreshTokens).toHaveBeenCalledWith("2");
    expect(res.json.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        user_id: 2,
        deletion_status: "rejected",
        disabled_at: null,
        auth_version: 5,
      }),
    );
  });
});
