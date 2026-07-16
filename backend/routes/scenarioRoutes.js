const express = require("express");
const scenarioController = require("../controllers/scenarioController");

const router = express.Router();

router.get("/", scenarioController.listScenarios);
router.get("/sessions/active", scenarioController.listActiveSessions);
router.get("/sessions/:publicId", scenarioController.getSession);
router.post("/sessions/:publicId/transitions", scenarioController.transitionSession);
router.post("/sessions/:publicId/abandon", scenarioController.abandonSession);
router.get("/sessions/:publicId/runtime", scenarioController.getRuntime);
router.post("/sessions/:publicId/runtime/reset", scenarioController.resetRuntime);
router.post("/sessions/:publicId/runtime/teardown", scenarioController.teardownRuntime);
router.get("/:slug", scenarioController.getScenario);
router.post("/:slug/sessions", scenarioController.startSession);

module.exports = router;
