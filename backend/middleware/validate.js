/**
 * validate.js
 * -----------
 * Request validation middleware using express-validator.
 *
 * Provides pre-built validation chains for common routes.
 * Each middleware validates the request body and returns
 * consistent 400 error responses on failure.
 *
 * Usage:
 *   router.post("/register", authValidation.register, authController.registerUser);
 *
 * @module middleware/validate
 */

const { body, validationResult } = require("express-validator");

// ==============================
// Validation Result Handler
// ==============================

/**
 * Middleware that checks for validation errors.
 * If errors exist, returns 400 with formatted error messages.
 * If no errors, calls next().
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next function
 * @returns {void}
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    // Extract just the error messages, grouped by field
    const fieldErrors = {};
    errors.array().forEach((err) => {
      if (!fieldErrors[err.path]) {
        fieldErrors[err.path] = [];
      }
      fieldErrors[err.path].push(err.msg);
    });

    return res.status(400).json({
      success: false,
      message: "Validation failed. Please check your input.",
      error: "VALIDATION_ERROR",
      fields: fieldErrors,
    });
  }

  next();
};

// ==============================
// Common Validation Rules
// ==============================

/**
 * Username validation rules:
 *   - Required
 *   - 3-50 characters
 *   - Alphanumeric + underscores only
 */
const usernameRule = body("username")
  .trim()
  .notEmpty()
  .withMessage("Username is required")
  .isLength({ min: 3, max: 50 })
  .withMessage("Username must be between 3 and 50 characters")
  .matches(/^[a-zA-Z0-9_]+$/)
  .withMessage("Username can only contain letters, numbers, and underscores");

/**
 * Email validation rules:
 *   - Required
 *   - Valid email format
 *   - Normalized (lowercase, trimmed)
 */
const emailRule = body("email")
  .trim()
  .notEmpty()
  .withMessage("Email is required")
  .isEmail()
  .withMessage("Please provide a valid email address")
  .normalizeEmail();

/**
 * Password validation rules:
 *   - Required
 *   - Minimum 8 characters
 *   - Must contain at least one uppercase, one lowercase, one number
 */
const passwordRule = body("password")
  .notEmpty()
  .withMessage("Password is required")
  .isLength({ min: 8 })
  .withMessage("Password must be at least 8 characters long")
  .matches(/[A-Z]/)
  .withMessage("Password must contain at least one uppercase letter")
  .matches(/[a-z]/)
  .withMessage("Password must contain at least one lowercase letter")
  .matches(/[0-9]/)
  .withMessage("Password must contain at least one number");

// ==============================
// Route-Specific Validation Chains
// ==============================

/**
 * Validation chain for user registration.
 * Validates: username, email, password
 */
const register = [
  usernameRule,
  emailRule,
  passwordRule,
  body("ownerBootstrapToken")
    .not()
    .exists()
    .withMessage("Use the dedicated initial-owner bootstrap command"),
  body("legalAccepted")
    .custom((value) => value === true)
    .withMessage("You must accept the current legal policies before creating an account"),
  handleValidationErrors,
];

const bootstrapOwner = [
  usernameRule,
  emailRule,
  passwordRule,
  body("ownerBootstrapToken")
    .isString()
    .withMessage("Owner bootstrap token is required")
    .isLength({ min: 32, max: 256 })
    .withMessage("Owner bootstrap token must be between 32 and 256 characters"),
  body("legalAccepted")
    .custom((value) => value === true)
    .withMessage("You must accept the current legal policies before creating an account"),
  handleValidationErrors,
];

/**
 * Validation chain for user login.
 * Accepts either username or email, plus password.
 */
const login = [
  body("username")
    .optional()
    .trim()
    .isLength({ min: 3 })
    .withMessage("Username must be at least 3 characters"),
  body("email")
    .optional()
    .trim()
    .isEmail()
    .withMessage("Please provide a valid email address"),
  body("password").notEmpty().withMessage("Password is required"),
  // Custom check: at least one of username or email must be provided
  body().custom((value, { req }) => {
    if (!req.body.username && !req.body.email) {
      throw new Error("Please provide a username or email");
    }
    return true;
  }),
  handleValidationErrors,
];

const forgotPassword = [
  emailRule,
  handleValidationErrors,
];

const resetPassword = [
  body("token")
    .trim()
    .notEmpty()
    .withMessage("Reset token is required")
    .isLength({ min: 32, max: 256 })
    .withMessage("Reset token is invalid"),
  passwordRule,
  handleValidationErrors,
];

const changePassword = [
  body("currentPassword")
    .notEmpty()
    .withMessage("Current password is required"),
  body("newPassword")
    .notEmpty()
    .withMessage("New password is required")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long")
    .matches(/[A-Z]/)
    .withMessage("Password must contain at least one uppercase letter")
    .matches(/[a-z]/)
    .withMessage("Password must contain at least one lowercase letter")
    .matches(/[0-9]/)
    .withMessage("Password must contain at least one number"),
  handleValidationErrors,
];

/**
 * Validation chain for code submission.
 * Validates: userId, roundId, code
 */
const submitCode = [
  body("userId")
    .notEmpty()
    .withMessage("User ID is required")
    .isInt({ min: 1 })
    .withMessage("Invalid user ID"),
  body("roundId")
    .notEmpty()
    .withMessage("Round ID is required")
    .isInt({ min: 1 })
    .withMessage("Invalid round ID"),
  body("code")
    .notEmpty()
    .withMessage("Code submission cannot be empty")
    .isLength({ max: 10000 })
    .withMessage("Code must be under 10,000 characters"),
  handleValidationErrors,
];

/**
 * Validation chain for match creation.
 * Validates: opponentId (optional, for competitive mode), mode
 */
const createMatch = [
  body("mode")
    .optional()
    .isIn(["competitive", "solo"])
    .withMessage("Mode must be 'competitive' or 'solo'"),
  body("opponentId")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Invalid opponent ID"),
  handleValidationErrors,
];

/**
 * Validation chain for matchmaking join.
 * Validates: userId, mode
 */
const joinMatchmaking = [
  body("userId")
    .notEmpty()
    .withMessage("User ID is required")
    .isInt({ min: 1 })
    .withMessage("Invalid user ID"),
  body("mode")
    .optional()
    .isIn(["competitive", "solo"])
    .withMessage("Mode must be 'competitive' or 'solo'"),
  handleValidationErrors,
];

// ==============================
// Exports
// ==============================

module.exports = {
  register,
  bootstrapOwner,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  submitCode,
  createMatch,
  joinMatchmaking,
};
