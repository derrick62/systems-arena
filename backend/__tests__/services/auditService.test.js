jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../config/logger", () => ({
  error: jest.fn(),
}));

const db = require("../../config/database");
const auditService = require("../../services/auditService");

const createRequest = () => ({
  user: { userId: 9 },
  headers: {
    "user-agent": "Jest Browser",
    "x-forwarded-for": "203.0.113.5, 10.0.0.1",
  },
  ip: "127.0.0.1",
  socket: { remoteAddress: "127.0.0.2" },
});

describe("auditService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("records classified admin audit logs without runtime schema introspection", async () => {
    db.query.mockResolvedValueOnce([{ insertId: 1 }]);

    await auditService.recordAdminAction(createRequest(), {
      action: "user.role_update",
      entityType: "user",
      entityId: 42,
      summary: "Changed Ada's role",
      metadata: { previousRole: "viewer", nextRole: "admin" },
    });

    expect(db.query).toHaveBeenCalledTimes(1);
    const [sql, params] = db.query.mock.calls[0];
    expect(sql).not.toMatch(/information_schema/i);
    expect(sql).toContain("category, severity, status");
    expect(params).toEqual([
      9,
      "user.role_update",
      "security",
      "warning",
      "success",
      "user",
      "42",
      "Changed Ada's role",
      JSON.stringify({ previousRole: "viewer", nextRole: "admin" }),
      "203.0.113.5",
      "Jest Browser",
    ]);
  });

  test("lists admin audit logs with classification filters directly from v6 columns", async () => {
    db.query.mockResolvedValueOnce([
      [
        {
          audit_id: 1,
          admin_user_id: 9,
          admin_username: "owner",
          action: "settings.update",
          category: "settings",
          severity: "info",
          status: "success",
          entity_type: "game_settings",
          entity_id: "game_settings",
          summary: "Updated settings",
          metadata: JSON.stringify({ keys: ["rounds_per_match"] }),
          ip_address: "203.0.113.5",
          user_agent: "Jest Browser",
          created_at: "2026-06-29T08:00:00.000Z",
        },
      ],
    ]);

    const rows = await auditService.listAdminActions({
      category: "settings",
      severity: "info",
      status: "success",
      limit: 10,
      offset: 0,
    });

    expect(db.query).toHaveBeenCalledTimes(1);
    const [sql, params] = db.query.mock.calls[0];
    expect(sql).not.toMatch(/information_schema/i);
    expect(sql).toContain("aal.category, aal.severity, aal.status");
    expect(sql).toContain("aal.category = ?");
    expect(sql).toContain("aal.severity = ?");
    expect(sql).toContain("aal.status = ?");
    expect(params).toEqual(["settings", "info", "success", 10, 0]);
    expect(rows[0].metadata).toEqual({ keys: ["rounds_per_match"] });
  });
});
