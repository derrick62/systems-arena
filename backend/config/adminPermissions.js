const ROLE_PERMISSIONS = Object.freeze({
  owner: Object.freeze([
    "manage_roles",
    "manage_users",
    "manage_content",
    "delete_content",
    "manage_settings",
    "view_audit",
  ]),
  admin: Object.freeze([
    "manage_users",
    "manage_content",
    "delete_content",
    "manage_settings",
    "view_audit",
  ]),
  content_manager: Object.freeze(["manage_content", "view_audit"]),
  support: Object.freeze(["manage_users", "view_audit"]),
  viewer: Object.freeze(["view_audit"]),
  user: Object.freeze([]),
});

const ADMIN_ROLES = Object.freeze(
  Object.keys(ROLE_PERMISSIONS).filter((role) => role !== "user"),
);

const normalizeAdminRole = (user = {}) => {
  const role = String(user.admin_role || "").toLowerCase();
  return Object.prototype.hasOwnProperty.call(ROLE_PERMISSIONS, role)
    ? role
    : "user";
};

const isConsistentAdminIdentity = (user = {}) => {
  const role = normalizeAdminRole(user);
  const isAdmin = user.is_admin === true || Number(user.is_admin) === 1;
  return role === "user" ? !isAdmin : isAdmin;
};

const hasAdminPermission = (user, permission) =>
  isConsistentAdminIdentity(user) &&
  ROLE_PERMISSIONS[normalizeAdminRole(user)].includes(permission);

module.exports = {
  ADMIN_ROLES,
  ROLE_PERMISSIONS,
  hasAdminPermission,
  isConsistentAdminIdentity,
  normalizeAdminRole,
};
