const scenarioService = require("../services/scenarioService");
const { AppError } = require("../middleware/errorHandler");
const scenarioRuntimeService = require("../services/scenarioRuntimeService");
const scenarioEvidenceService = require("../services/scenarioEvidenceService");
const learnerIncidentService = require("../services/learnerIncidentService");

const respond = (res, data, status = 200) => res.status(status).json({ success: true, data });

exports.listScenarios = async (req, res, next) => {
  try {
    return respond(res, await scenarioService.listScenarios());
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load scenarios.", 500, "SCENARIO_LIST_FAILED"));
  }
};

exports.getScenario = async (req, res, next) => {
  try {
    return respond(res, await scenarioService.getScenario(req.params.slug));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load scenario.", 500, "SCENARIO_READ_FAILED"));
  }
};

exports.startSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.startSession({ slug: req.params.slug, userId }), 201);
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to start incident session.", 500, "INCIDENT_SESSION_START_FAILED"));
  }
};

exports.getSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.getSession({ publicId: req.params.publicId, userId }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load incident session.", 500, "INCIDENT_SESSION_READ_FAILED"));
  }
};

exports.listActiveSessions = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.listActiveSessions(userId));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load active incident sessions.", 500, "ACTIVE_INCIDENT_SESSIONS_FAILED"));
  }
};

exports.transitionSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.transitionSession({
      publicId: req.params.publicId,
      userId,
      toStatus: String(req.body?.toStatus || "").trim(),
      reason: req.body?.reason,
      idempotencyKey: req.body?.idempotencyKey,
    }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to transition incident session.", 500, "INCIDENT_TRANSITION_FAILED"));
  }
};

exports.abandonSession = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioService.abandonSession({
      publicId: req.params.publicId,
      userId,
      reason: req.body?.reason,
      idempotencyKey: req.body?.idempotencyKey,
    }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to abandon incident session.", 500, "INCIDENT_ABANDON_FAILED"));
  }
};

exports.getRuntime = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioRuntimeService.getRuntime({ publicId: req.params.publicId, userId }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load scenario runtime.", 500, "SCENARIO_RUNTIME_READ_FAILED"));
  }
};

exports.resetRuntime = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioRuntimeService.resetRuntime({ publicId: req.params.publicId, userId }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to reset scenario runtime.", 500, "SCENARIO_RUNTIME_RESET_FAILED"));
  }
};

exports.teardownRuntime = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioRuntimeService.teardownRuntime({ publicId: req.params.publicId, userId }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to tear down scenario runtime.", 500, "SCENARIO_RUNTIME_TEARDOWN_FAILED"));
  }
};

exports.listEvidence = async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    if (!userId) throw new AppError("Authentication required.", 401, "AUTH_REQUIRED");
    return respond(res, await scenarioEvidenceService.list({ publicId: req.params.publicId, userId, query: req.query }));
  } catch (error) {
    return next(error instanceof AppError ? error : new AppError("Failed to load runtime evidence.", 500, "SCENARIO_EVIDENCE_READ_FAILED"));
  }
};

const learnerHandler = (operation, input) => async (req,res,next) => { try { const userId=req.user?.userId; if(!userId) throw new AppError("Authentication required.",401,"AUTH_REQUIRED"); return respond(res,await operation(input(req,userId))); } catch(error){ return next(error instanceof AppError?error:new AppError("Learner incident operation failed.",500,"LEARNER_INCIDENT_OPERATION_FAILED")); } };
exports.getWorkspace=learnerHandler(learnerIncidentService.workspace,(req,userId)=>({publicId:req.params.publicId,userId}));
exports.runAction=learnerHandler(learnerIncidentService.action,(req,userId)=>({publicId:req.params.publicId,userId,type:req.body?.type,payload:req.body?.payload}));
exports.getNotebook=learnerHandler(learnerIncidentService.notebook,(req,userId)=>({publicId:req.params.publicId,userId}));
exports.addHypothesis=learnerHandler(learnerIncidentService.addHypothesis,(req,userId)=>({publicId:req.params.publicId,userId,...req.body}));
exports.updateHypothesis=learnerHandler(learnerIncidentService.updateHypothesis,(req,userId)=>({publicId:req.params.publicId,userId,hypothesisId:req.params.hypothesisId,status:req.body?.status}));
exports.addNote=learnerHandler(learnerIncidentService.addNote,(req,userId)=>({publicId:req.params.publicId,userId,...req.body}));
exports.attachEvidence=learnerHandler(learnerIncidentService.attachEvidence,(req,userId)=>({publicId:req.params.publicId,userId,...req.body}));
exports.useHint=learnerHandler(learnerIncidentService.useHint,(req,userId)=>({publicId:req.params.publicId,userId,...req.body}));
exports.verifyRecovery=learnerHandler(learnerIncidentService.verify,(req,userId)=>({publicId:req.params.publicId,userId,idempotencyKey:req.body?.idempotencyKey}));
exports.submitReport=learnerHandler(learnerIncidentService.submitReport,(req,userId)=>({publicId:req.params.publicId,userId,report:req.body||{}}));
exports.getProgress=learnerHandler(learnerIncidentService.progress,(req,userId)=>userId);
