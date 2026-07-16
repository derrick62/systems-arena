const ROLE_PERMISSIONS = {
  owner: [
    "manage_roles",
    "manage_users",
    "manage_content",
    "delete_content",
    "manage_settings",
    "view_audit",
  ],
  admin: [
    "manage_users",
    "manage_content",
    "delete_content",
    "manage_settings",
    "view_audit",
  ],
  content_manager: ["manage_content", "view_audit"],
  support: ["manage_users", "view_audit"],
  viewer: ["view_audit"],
  user: [],
};

export const ADMIN_ACCESS_PERMISSIONS = [
  "manage_roles",
  "manage_users",
  "manage_content",
  "delete_content",
  "manage_settings",
  "view_audit",
];

export const getAdminRole = (user) => {
  if (user?.admin_role) return user.admin_role;
  return user?.is_admin === true || user?.is_admin === 1 ? "admin" : "user";
};

export const getAdminPermissions = (user) =>
  ROLE_PERMISSIONS[getAdminRole(user)] || [];

export const hasAdminPermission = (user, permission) =>
  getAdminPermissions(user).includes(permission);

export const hasAnyAdminPermission = (user, permissions) =>
  permissions.some((permission) => hasAdminPermission(user, permission));

export const canAccessAdmin = (user) =>
  hasAnyAdminPermission(user, ADMIN_ACCESS_PERMISSIONS);

export const canViewAnalytics = (user) =>
  hasAnyAdminPermission(user, ["manage_users", "manage_content"]);

export const canViewOperations = (user) =>
  hasAdminPermission(user, "manage_settings");
