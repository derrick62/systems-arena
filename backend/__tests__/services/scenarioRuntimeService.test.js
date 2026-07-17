jest.mock("../../models/scenarioRuntimeModel", () => ({
  provisionEmbedded: jest.fn(), findBySessionId: jest.fn(), readSnapshot: jest.fn(),
  resetEmbedded: jest.fn(), teardown: jest.fn(), listCleanupCandidates: jest.fn(),
}));
jest.mock("../../models/scenarioModel", () => ({ findSessionForUser: jest.fn() }));
jest.mock("../../services/scenarioEvidenceService", () => ({ append: jest.fn().mockResolvedValue({ evidenceId: 1 }) }));

const runtimeModel = require("../../models/scenarioRuntimeModel");
const scenarioModel = require("../../models/scenarioModel");
const service = require("../../services/scenarioRuntimeService");

describe("scenarioRuntimeService", () => {
  beforeEach(() => jest.clearAllMocks());

  test("provisions a runtime isolated by incident session", async () => {
    runtimeModel.provisionEmbedded.mockResolvedValue({ scenario_runtime_id: 14 });
    runtimeModel.readSnapshot.mockResolvedValue({ runtimeIdentity: "runtime-a", generation: 1 });
    await expect(service.provision({ incidentSessionId: 9 })).resolves.toEqual({ runtimeIdentity: "runtime-a", generation: 1 });
    expect(runtimeModel.provisionEmbedded).toHaveBeenCalledWith({ incidentSessionId: 9 });
  });

  test("prevents reset outside an investigative state", async () => {
    scenarioModel.findSessionForUser.mockResolvedValue({ incidentSessionId: 9, sessionStatus: "reporting" });
    runtimeModel.findBySessionId.mockResolvedValue({ scenario_runtime_id: 14 });
    await expect(service.resetRuntime({ publicId: "session-a", userId: 42 }))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "RUNTIME_RESET_NOT_ALLOWED" });
  });

  test("recovers a pre-runtime briefing session on resume", async () => {
    const briefing = { incidentSessionId: 9, publicId: "session-a", sessionStatus: "briefing", stateVersion: 1 };
    const provisioning = { ...briefing, sessionStatus: "provisioning", stateVersion: 2 };
    scenarioModel.findSessionForUser.mockResolvedValueOnce(briefing).mockResolvedValueOnce(provisioning);
    scenarioModel.transitionSession = jest.fn().mockResolvedValue(true);
    runtimeModel.findBySessionId.mockResolvedValue(null);
    runtimeModel.provisionEmbedded.mockResolvedValue({ scenario_runtime_id: 14 });
    runtimeModel.readSnapshot.mockResolvedValue({ runtimeIdentity: "runtime-a" });
    await expect(service.getRuntime({ publicId: "session-a", userId: 42 })).resolves.toEqual({ runtimeIdentity: "runtime-a" });
    expect(scenarioModel.transitionSession).toHaveBeenCalledTimes(2);
  });

  test("resets the owned runtime and returns the next generation", async () => {
    scenarioModel.findSessionForUser.mockResolvedValue({ incidentSessionId: 9, sessionStatus: "investigating" });
    runtimeModel.findBySessionId.mockResolvedValue({ scenario_runtime_id: 14 });
    runtimeModel.resetEmbedded.mockResolvedValue(true);
    runtimeModel.readSnapshot.mockResolvedValue({ generation: 2, queue: { queued: 25 } });
    await expect(service.resetRuntime({ publicId: "session-a", userId: 42 })).resolves.toEqual({ generation: 2, queue: { queued: 25 } });
  });

  test("cleans terminal and expired runtime candidates", async () => {
    runtimeModel.listCleanupCandidates.mockResolvedValue([11, 12]);
    runtimeModel.teardown.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await expect(service.cleanupExpired()).resolves.toBe(1);
  });

  test("prevents direct teardown of an active incident", async () => {
    scenarioModel.findSessionForUser.mockResolvedValue({ incidentSessionId: 9, sessionStatus: "investigating" });
    await expect(service.teardownRuntime({ publicId: "session-a", userId: 42 }))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "RUNTIME_TEARDOWN_NOT_ALLOWED" });
    expect(runtimeModel.teardown).not.toHaveBeenCalled();
  });
});
