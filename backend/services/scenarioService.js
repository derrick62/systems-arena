const crypto = require("crypto");
const scenarioModel = require("../models/scenarioModel");
const scenarioRuntimeService = require("./scenarioRuntimeService");
const { AppError } = require("../middleware/errorHandler");

const TRANSITIONS = Object.freeze({
  briefing: new Set(["provisioning", "abandoned"]),
  provisioning: new Set(["investigating", "provision_failed", "abandoned"]),
  investigating: new Set(["mitigating", "abandoned"]),
  mitigating: new Set(["investigating", "verifying", "abandoned"]),
  verifying: new Set(["investigating", "reporting", "abandoned"]),
  reporting: new Set(["evaluating", "abandoned"]),
  evaluating: new Set(["evaluated"]),
});

const listScenarios = () => scenarioModel.listPublished();

const getScenario = async (slug) => {
  const scenario = await scenarioModel.findPublishedBySlug(String(slug || "").trim());
  if (!scenario) throw new AppError("Scenario not found.", 404, "SCENARIO_NOT_FOUND");
  return scenario;
};

const startSession = async ({ slug, userId }) => {
  const scenario = await getScenario(slug);
  const started = await scenarioModel.createOrReuseSession({
    publicId: crypto.randomUUID(),
    userId,
    scenarioId: scenario.scenarioId,
    versionId: scenario.versionId,
  });
  let session = await scenarioModel.findSessionForUser({ publicId: started.publicId, userId });
  if (session.sessionStatus === "briefing") {
    await scenarioModel.transitionSession({ session, toStatus: "provisioning", actorType: "system", actorUserId: userId, reason: "Scenario runtime provisioning started.", idempotencyKey: `runtime:provision:${session.publicId}` });
    session = await scenarioModel.findSessionForUser({ publicId: started.publicId, userId });
  }
  try {
    const runtime = await scenarioRuntimeService.provision(session);
    if (session.sessionStatus === "provisioning") {
      await scenarioModel.transitionSession({ session, toStatus: "investigating", actorType: "system", actorUserId: userId, reason: "Scenario runtime is ready.", idempotencyKey: `runtime:ready:${session.publicId}` });
    }
    return { ...(await scenarioModel.findSessionForUser({ publicId: started.publicId, userId })), runtime, reused: started.reused };
  } catch (error) {
    if (session.sessionStatus === "provisioning") {
      await scenarioModel.transitionSession({ session, toStatus: "provision_failed", actorType: "system", actorUserId: userId, reason: String(error.message || "Runtime provisioning failed.").slice(0, 500), idempotencyKey: `runtime:failed:${session.publicId}` });
    }
    throw new AppError("Scenario runtime could not be provisioned.", 503, "SCENARIO_PROVISION_FAILED");
  }
};

const getSession = async ({ publicId, userId }) => {
  let session = await scenarioModel.findSessionForUser({ publicId, userId });
  if (!session) throw new AppError("Incident session not found.", 404, "INCIDENT_SESSION_NOT_FOUND");
  if (scenarioModel.ACTIVE_STATUSES.includes(session.sessionStatus) && session.expiresAt && new Date(session.expiresAt).getTime() <= Date.now()) {
    await scenarioModel.transitionSession({ session, toStatus: "expired", actorType: "system", actorUserId: userId, reason: "Session expiry time elapsed.", idempotencyKey: `expire:${session.publicId}` });
    session = await scenarioModel.findSessionForUser({ publicId, userId });
  }
  return session;
};

const listActiveSessions = async (userId) => scenarioModel.listActiveForUser(userId);

const transitionSession = async ({ publicId, userId, toStatus, reason, idempotencyKey }) => {
  if (!idempotencyKey || String(idempotencyKey).trim().length < 8) {
    throw new AppError("A stable idempotency key is required.", 400, "IDEMPOTENCY_KEY_REQUIRED");
  }
  const session = await getSession({ publicId, userId });
  const prior = await scenarioModel.findEventByIdempotencyKey({ incidentSessionId: session.incidentSessionId, idempotencyKey: String(idempotencyKey).trim() });
  if (prior) return { ...(await scenarioModel.findSessionForUser({ publicId, userId })), idempotentReplay: true };
  if (!TRANSITIONS[session.sessionStatus]?.has(toStatus)) {
    throw new AppError(`Cannot transition from ${session.sessionStatus} to ${toStatus}.`, 409, "INVALID_INCIDENT_TRANSITION");
  }
  const updated = await scenarioModel.transitionSession({
    session,
    toStatus,
    actorType: "learner",
    actorUserId: userId,
    reason: typeof reason === "string" ? reason.trim().slice(0, 500) : null,
    idempotencyKey: String(idempotencyKey).trim().slice(0, 100),
  });
  if (!updated) throw new AppError("Incident state changed. Reload and retry.", 409, "INCIDENT_STATE_CONFLICT");
  return { ...(await scenarioModel.findSessionForUser({ publicId, userId })), idempotentReplay: false };
};

const abandonSession = async ({ publicId, userId, reason, idempotencyKey }) => {
  const result = await transitionSession({ publicId, userId, toStatus: "abandoned", reason, idempotencyKey });
  await scenarioRuntimeService.teardownRuntime({ publicId, userId });
  return result;
};

module.exports = { TRANSITIONS, listScenarios, getScenario, startSession, getSession, listActiveSessions, transitionSession, abandonSession };
