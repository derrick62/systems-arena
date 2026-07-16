const { hasAdminPermission } = require("../config/adminPermissions");

const deny = (res) =>
  res.status(403).json({
    success: false,
    message: "You do not have permission to perform this admin action.",
    error: "ADMIN_PERMISSION_DENIED",
  });

const requireAdminPermission = (permission) => (req, res, next) => {
  if (!hasAdminPermission(req.user, permission)) return deny(res);
  return next();
};

const requireAnyAdminPermission = (...permissions) => (req, res, next) => {
  if (!permissions.some((permission) => hasAdminPermission(req.user, permission))) {
    return deny(res);
  }
  return next();
};

module.exports = {
  requireAdminPermission,
  requireAnyAdminPermission,
};
