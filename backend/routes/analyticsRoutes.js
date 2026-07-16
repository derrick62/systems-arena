/**
 * analyticsRoutes.js
 * ------------------
 * Routes for user analytics (concept mastery, weaknesses).
 */

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const analyticsController = require("../controllers/analyticsController");

router.get("/concepts", authMiddleware, analyticsController.getConceptAnalytics);

module.exports = router;