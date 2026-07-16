/**
 * adminMiddleware.js
 * ------------------
 * Middleware that verifies the authenticated user has admin privileges.
 * Must be used AFTER authMiddleware in the route chain.
 *
 * Usage:
 *   router.get("/admin/stats", authMiddleware, adminMiddleware, adminSystemController.getStats);
 *
 * On success: proceeds to next middleware/controller
 * On failure: returns 403 Forbidden
 *
 * @module middleware/adminMiddleware
 */

/**
 * Admin authorization middleware.
 *
 * Checks that req.user exists and has is_admin = true.
 * This middleware assumes authMiddleware has already run
 * and attached the decoded JWT payload to req.user.
 *
 * @param {Object} req - Express request object (req.user from authMiddleware)
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 */
const {
    ADMIN_ROLES,
    isConsistentAdminIdentity,
    normalizeAdminRole,
} = require("../config/adminPermissions");

const adminMiddleware = (req, res, next) => {
    // Verify user is authenticated (authMiddleware should have run)
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: "Authentication required.",
            error: "AUTH_REQUIRED",
        });
    }

    // Verify user has admin privileges
    const role = normalizeAdminRole(req.user);

    if (!ADMIN_ROLES.includes(role) || !isConsistentAdminIdentity(req.user)) {
        return res.status(403).json({
            success: false,
            message: "Admin access required. You do not have permission.",
            error: "FORBIDDEN",
        });
    }

    console.log(`🔧 Admin access: User ${req.user.userId} (${role})`);
    next();
};

module.exports = adminMiddleware;
