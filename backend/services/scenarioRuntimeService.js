const runtimeModel = require("../models/scenarioRuntimeModel");
const scenarioModel = require("../models/scenarioModel");
const { AppError } = require("../middleware/errorHandler");
const scenarioEvidenceService = require("./scenarioEvidenceService");

const requireOwnedSession = async ({ publicId, userId }) => {
  const session = await scenarioModel.findSessionForUser({ publicId, userId });
  if (!session) throw new AppError("Incident session not found.", 404, "INCIDENT_SESSION_NOT_FOUND");
  return session;
};

const provision = async (session) => {
  const runtime = await runtimeModel.provisionEmbedded({ incidentSessionId: session.incidentSessionId });
  return runtimeModel.readSnapshot(runtime.scenario_runtime_id);
};

const getRuntime = async ({ publicId, userId }) => {
  let session = await requireOwnedSession({ publicId, userId });
  let runtime = await runtimeModel.findBySessionId(session.incidentSessionId);
  if (!runtime && ["briefing", "provisioning"].includes(session.sessionStatus)) {
    if (session.sessionStatus === "briefing") {
      await scenarioModel.transitionSession({ session, toStatus: "provisioning", actorType: "system", actorUserId: userId, reason: "Provisioning recovered while resuming the incident.", idempotencyKey: `runtime:provision:${session.publicId}` });
      session = await requireOwnedSession({ publicId, userId });
    }
    const snapshot = await provision(session);
    if (session.sessionStatus === "provisioning") {
      await scenarioModel.transitionSession({ session, toStatus: "investigating", actorType: "system", actorUserId: userId, reason: "Recovered scenario runtime is ready.", idempotencyKey: `runtime:ready:${session.publicId}` });
    }
    return snapshot;
  }
  if (!runtime) throw new AppError("Scenario runtime has not been provisioned.", 404, "SCENARIO_RUNTIME_NOT_FOUND");
  return runtimeModel.readSnapshot(runtime.scenario_runtime_id);
};

const resetRuntime = async ({ publicId, userId }) => {
  const session = await requireOwnedSession({ publicId, userId });
  const runtime = await runtimeModel.findBySessionId(session.incidentSessionId);
  if (!runtime) throw new AppError("Scenario runtime has not been provisioned.", 404, "SCENARIO_RUNTIME_NOT_FOUND");
  if (!["investigating", "mitigating", "verifying"].includes(session.sessionStatus)) {
    throw new AppError("Runtime cannot be reset in the current incident state.", 409, "RUNTIME_RESET_NOT_ALLOWED");
  }
  await runtimeModel.resetEmbedded(runtime.scenario_runtime_id);
  const snapshot = await runtimeModel.readSnapshot(runtime.scenario_runtime_id);
  await scenarioEvidenceService.append({
    runtimeId: runtime.scenario_runtime_id, userId, publicId, category: "system_event",
    source: "platform", severity: "info", message: `Runtime reset completed; generation ${snapshot.generation} restored.`,
    correlationId: `runtime-generation-${snapshot.generation}`, metadata: { generation: snapshot.generation },
  });
  return snapshot;
};

const teardownRuntime = async ({ publicId, userId }) => {
  const session = await requireOwnedSession({ publicId, userId });
  if (!["abandoned", "expired", "provision_failed", "evaluated"].includes(session.sessionStatus)) {
    throw new AppError("Active incident runtimes must be abandoned before teardown.", 409, "RUNTIME_TEARDOWN_NOT_ALLOWED");
  }
  const runtime = await runtimeModel.findBySessionId(session.incidentSessionId);
  if (!runtime) return { destroyed: false };
  return { destroyed: await runtimeModel.teardown(runtime.scenario_runtime_id) };
};

const cleanupExpired = async () => {
  const candidates = await runtimeModel.listCleanupCandidates();
  const results = await Promise.all(candidates.map((runtimeId) => runtimeModel.teardown(runtimeId)));
  return results.filter(Boolean).length;
};

module.exports = { provision, getRuntime, resetRuntime, teardownRuntime, cleanupExpired };
