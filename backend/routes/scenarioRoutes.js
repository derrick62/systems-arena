const express = require("express");
const scenarioController = require("../controllers/scenarioController");

const router = express.Router();

router.get("/", scenarioController.listScenarios);
router.get("/sessions/active", scenarioController.listActiveSessions);
router.get("/progress", scenarioController.getProgress);
router.get("/sessions/:publicId", scenarioController.getSession);
router.post("/sessions/:publicId/transitions", scenarioController.transitionSession);
router.post("/sessions/:publicId/abandon", scenarioController.abandonSession);
router.get("/sessions/:publicId/runtime", scenarioController.getRuntime);
router.post("/sessions/:publicId/runtime/reset", scenarioController.resetRuntime);
router.post("/sessions/:publicId/runtime/teardown", scenarioController.teardownRuntime);
router.get("/sessions/:publicId/evidence", scenarioController.listEvidence);
router.get("/sessions/:publicId/workspace", scenarioController.getWorkspace);
router.post("/sessions/:publicId/actions", scenarioController.runAction);
router.get("/sessions/:publicId/notebook", scenarioController.getNotebook);
router.post("/sessions/:publicId/notebook/hypotheses", scenarioController.addHypothesis);
router.post("/sessions/:publicId/notebook/hypotheses/:hypothesisId/status", scenarioController.updateHypothesis);
router.post("/sessions/:publicId/notebook/notes", scenarioController.addNote);
router.post("/sessions/:publicId/notebook/evidence", scenarioController.attachEvidence);
router.post("/sessions/:publicId/notebook/hints", scenarioController.useHint);
router.post("/sessions/:publicId/verify", scenarioController.verifyRecovery);
router.post("/sessions/:publicId/report", scenarioController.submitReport);
router.get("/:slug", scenarioController.getScenario);
router.post("/:slug/sessions", scenarioController.startSession);

module.exports = router;
