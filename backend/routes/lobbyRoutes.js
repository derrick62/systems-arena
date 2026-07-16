/**
 * lobbyRoutes.js
 * --------------
 * API endpoints for lobby operations.
 */

const express = require("express");
const router = express.Router();
const lobbyController = require("../controllers/lobbyController");
const authMiddleware = require("../middleware/authMiddleware");

// Get online players in lobby
router.get("/players", authMiddleware, lobbyController.getPlayers);

// Get lobby stats
router.get("/stats", authMiddleware, lobbyController.getStats);
// Get concepts for challenge selection
router.get("/concepts", authMiddleware, lobbyController.getConcepts);
module.exports = router;