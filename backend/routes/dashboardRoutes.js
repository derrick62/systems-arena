const express = require("express");
const router = express.Router();

const dashboardController = require("../controllers/dashboardController");
const authMiddleware = require("../middleware/authMiddleware");

router.get("/summary", authMiddleware, dashboardController.getSummary);
router.get("/history", authMiddleware, dashboardController.getHistory);
router.get("/recovery", authMiddleware, dashboardController.getRecovery);
router.get("/concept-insights", authMiddleware, dashboardController.getConceptInsights);

module.exports = router;
