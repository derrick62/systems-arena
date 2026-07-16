/**
 * adminStepUpMiddleware.js
 * ------------------------
 * Requires a recent password-confirmed admin step-up token.
 */

const adminStepUpService = require("../services/adminStepUpService");

const requireAdminStepUp = (req, res, next) => {
  try {
    adminStepUpService.verifyStepUpToken(req);
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  requireAdminStepUp,
};
