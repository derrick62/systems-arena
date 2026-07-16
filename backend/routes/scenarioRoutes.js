const express = require("express");
const scenarioController = require("../controllers/scenarioController");

const router = express.Router();

router.get("/", scenarioController.listScenarios);
router.get("/sessions/:publicId", scenarioController.getSession);
router.get("/:slug", scenarioController.getScenario);
router.post("/:slug/sessions", scenarioController.startSession);

module.exports = router;
