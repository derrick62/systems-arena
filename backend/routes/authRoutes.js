/**
 * authRoutes.js
 * -------------
 * Defines authentication-related API endpoints.
 */

const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");
const { authLimiter, ownerBootstrapLimiter } = require("../middleware/rateLimiter");
const validate = require("../middleware/validate");

// Public routes
router.post("/register", authLimiter, validate.register, authController.registerUser);
router.post(
  "/bootstrap-owner",
  ownerBootstrapLimiter,
  validate.bootstrapOwner,
  authController.bootstrapOwner,
);
router.post("/login", authLimiter, validate.login, authController.loginUser);
router.post("/refresh", authLimiter, authController.refreshSession);
router.post("/logout", authController.logoutUser);
router.post("/verify-email", authLimiter, authController.verifyEmail);
router.post("/email-change/confirm", authLimiter, authController.confirmEmailChange);
router.post(
  "/logout-all",
  authMiddleware,
  authController.logoutAllDevices,
);
router.post(
  "/deactivate",
  authMiddleware,
  authController.selfDeactivate,
);
router.post(
  "/delete-request",
  authMiddleware,
  authController.requestAccountDeletion,
);
router.post(
  "/change-password",
  authLimiter,
  authMiddleware,
  validate.changePassword,
  authController.changePassword,
);
router.post(
  "/resend-verification",
  authLimiter,
  authMiddleware,
  authController.resendVerification,
);
router.get("/account/settings", authMiddleware, authController.getAccountSettings);
router.get("/public-profile/:id", authMiddleware, authController.getPublicProfile);
router.get("/account/export", authMiddleware, authController.exportAccountData);
router.put("/account/username", authMiddleware, authController.changeUsername);
router.post(
  "/account/email-change",
  authLimiter,
  authMiddleware,
  authController.requestEmailChange,
);
router.put("/account/privacy", authMiddleware, authController.updatePrivacySettings);
router.post("/legal/accept", authMiddleware, authController.acceptCurrentLegalDocuments);

// Protected routes (require authentication)
router.get("/me", authMiddleware, authController.getCurrentUser);
router.patch("/onboarding", authMiddleware, authController.acknowledgeOnboarding);
router.get("/progress", authMiddleware, authController.getUserProgress);
router.get("/active-match", authMiddleware, authController.getActiveMatch);
router.post(
  "/forgot-password",
  authLimiter,
  validate.forgotPassword,
  authController.forgotPassword,
);
router.get("/verify-reset-token/:token", authController.verifyResetToken);
router.post(
  "/reset-password",
  authLimiter,
  validate.resetPassword,
  authController.resetPassword,
);
module.exports = router;
