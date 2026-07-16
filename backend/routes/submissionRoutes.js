/**
 * submissionRoutes.js
 * -------------------
 * Routes for official competitive submissions.
 *
 * POST /submit
 *   Creates or recovers one official submission attempt.
 *
 * GET /:submissionId/status
 *   Lets Arena recover queued/completed submission results if a socket event
 *   was missed.
 */

const express = require("express");
const router = express.Router();

const submissionController = require("../controllers/submissionController");
const authMiddleware = require("../middleware/authMiddleware");
const { submissionLimiter } = require("../middleware/rateLimiter");

router.post("/submit", authMiddleware, submissionLimiter, submissionController.submitCode);

router.get(
  "/:submissionId/status",
  authMiddleware,
  submissionController.getSubmissionStatus,
);

module.exports = router;
