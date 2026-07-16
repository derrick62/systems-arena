/**
 * matchRoutes.js
 * --------------
 * Routes for match creation and state management.
 */

const express = require("express");
const router = express.Router();
const matchController = require("../controllers/matchController");
const authMiddleware = require("../middleware/authMiddleware");

// Create match after countdown
router.post("/create", authMiddleware, matchController.createMatch);

// Recover the authenticated user's current active match, if any
router.get("/active", authMiddleware, matchController.getActiveMatch);

// Get match state for arena
router.get("/:sessionId/state", authMiddleware, matchController.getMatchState);

// Get durable completed match review/reflection
router.get("/:sessionId/review", authMiddleware, matchController.getMatchReview);

// Forfeit match
router.post("/:sessionId/forfeit", authMiddleware, matchController.forfeitMatch);

module.exports = router;
