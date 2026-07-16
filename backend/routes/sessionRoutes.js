// routes/sessionRoutes.js

const express = require("express");
const router = express.Router();
const sessionController = require("../controllers/sessionController");

router.get("/:id", sessionController.getSession);

module.exports = router;