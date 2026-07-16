/**
 * executionRoutes.js
 * ------------------
 * Preview execution routes. These never create submissions or update progress.
 */

const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { executionPreviewLimiter } = require("../middleware/rateLimiter");
const executionController = require("../controllers/executionController");

const router = express.Router();

router.post("/run", authMiddleware, executionPreviewLimiter, executionController.runPreview);

module.exports = router;
