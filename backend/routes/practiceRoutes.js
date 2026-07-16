/**
 * practiceRoutes.js
 * -----------------
 * Routes for practice mode operations.
 * All routes require authentication.
 */

const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const practiceController = require("../controllers/practiceController");
const { submissionLimiter } = require("../middleware/rateLimiter");

// All practice routes require authentication
router.use(authMiddleware);

// Learning path
router.get("/learning-path", practiceController.getLearningPath);

// Recovery queue
router.get("/recovery", practiceController.getRecovery);

// Problems
router.get("/problems/:conceptId", practiceController.getProblems);
router.get("/problem/:problemId", practiceController.getProblemDetail);

// Actions
router.post("/submit", submissionLimiter, practiceController.submitSolution);
router.post("/skip", practiceController.skipProblem);
router.post("/report", practiceController.reportContent);

// Progress
router.get("/progress", practiceController.getProgress);

module.exports = router;
