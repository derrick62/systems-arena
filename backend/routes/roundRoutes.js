// routes/roundRoutes.js

const express = require("express");
const router = express.Router();
const roundController = require("../controllers/roundController");

router.get("/:roundId/state", roundController.getRoundState);

module.exports = router;