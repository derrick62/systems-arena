const {
  requireAdminPermission,
  requireAnyAdminPermission,
} = require("../../middleware/adminPermissionMiddleware");

const run = (middleware, user) => {
  const req = { user };
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const next = jest.fn();
  middleware(req, res, next);
  return { res, next };
};

describe("admin permission middleware", () => {
  const users = {
    owner: { is_admin: true, admin_role: "owner" },
    admin: { is_admin: true, admin_role: "admin" },
    content: { is_admin: true, admin_role: "content_manager" },
    support: { is_admin: true, admin_role: "support" },
    viewer: { is_admin: true, admin_role: "viewer" },
  };

  test.each([
    ["owner", "manage_roles", true],
    ["admin", "manage_roles", false],
    ["content", "manage_content", true],
    ["content", "manage_users", false],
    ["support", "manage_users", true],
    ["support", "manage_content", false],
    ["viewer", "view_audit", true],
    ["viewer", "manage_users", false],
  ])("enforces %s permission %s", (role, permission, allowed) => {
    const { res, next } = run(
      requireAdminPermission(permission),
      users[role],
    );
    expect(next).toHaveBeenCalledTimes(allowed ? 1 : 0);
    expect(res.status).toHaveBeenCalledTimes(allowed ? 0 : 1);
  });

  test("rejects inconsistent is_admin and admin_role state", () => {
    const { res, next } = run(requireAdminPermission("view_audit"), {
      is_admin: false,
      admin_role: "viewer",
    });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test("supports analytics access through either user or content permission", () => {
    const middleware = requireAnyAdminPermission(
      "manage_users",
      "manage_content",
    );
    expect(run(middleware, users.content).next).toHaveBeenCalled();
    expect(run(middleware, users.support).next).toHaveBeenCalled();
    expect(run(middleware, users.viewer).next).not.toHaveBeenCalled();
  });
});
