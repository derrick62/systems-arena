const auditService = require("../../services/auditService");
const { AppError } = require("../../middleware/errorHandler");
const {
  hasAdminPermission,
  normalizeAdminRole,
} = require("../../config/adminPermissions");

const ACCESS_TOKEN_EXPIRES_IN = process.env.ACCESS_TOKEN_EXPIRES_IN || "15m";

const ADMIN_ROLE_LABELS = {
  owner: "Owner",
  admin: "Admin",
  content_manager: "Content Manager",
  support: "Support",
  viewer: "Viewer",
  user: "User",
};

const VALID_ADMIN_ROLES = new Set(Object.keys(ADMIN_ROLE_LABELS));

const getAdminRole = (req) => normalizeAdminRole(req.user);

const assertPermission = (req, permission) => {
  if (!hasAdminPermission(req.user, permission)) {
    throw new AppError(
      "You do not have permission to perform this admin action.",
      403,
      "ADMIN_PERMISSION_DENIED",
    );
  }
};

const recordAudit = (req, entry) => auditService.recordAdminAction(req, entry);

module.exports = {
  ACCESS_TOKEN_EXPIRES_IN,
  ADMIN_ROLE_LABELS,
  VALID_ADMIN_ROLES,
  assertPermission,
  getAdminRole,
  recordAudit,
};
