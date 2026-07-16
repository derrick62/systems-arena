jest.mock("../../models/scenarioModel", () => ({
  ACTIVE_STATUSES: ["briefing", "investigating"],
  listPublished: jest.fn(),
  findPublishedBySlug: jest.fn(),
  createOrReuseSession: jest.fn(),
  findSessionForUser: jest.fn(),
  listActiveForUser: jest.fn(),
  findEventByIdempotencyKey: jest.fn(),
  transitionSession: jest.fn(),
}));
jest.mock("../../services/scenarioRuntimeService", () => ({
  provision: jest.fn(),
  teardownRuntime: jest.fn(),
}));

const scenarioModel = require("../../models/scenarioModel");
const scenarioService = require("../../services/scenarioService");
const scenarioRuntimeService = require("../../services/scenarioRuntimeService");

describe("scenarioService lifecycle", () => {
  beforeEach(() => jest.clearAllMocks());

  test("starts or reuses the active scenario session", async () => {
    scenarioModel.findPublishedBySlug.mockResolvedValue({ scenarioId: 3, versionId: 7 });
    scenarioModel.createOrReuseSession.mockResolvedValue({ publicId: "existing", reused: true });
    scenarioModel.findSessionForUser.mockResolvedValue({ incidentSessionId: 9, publicId: "existing", sessionStatus: "investigating" });
    scenarioRuntimeService.provision.mockResolvedValue({ runtimeIdentity: "runtime-1" });
    await expect(scenarioService.startSession({ slug: "queue", userId: 42 })).resolves.toEqual(expect.objectContaining({ publicId: "existing", reused: true }));
    expect(scenarioModel.createOrReuseSession).toHaveBeenCalledWith(expect.objectContaining({ userId: 42, scenarioId: 3, versionId: 7 }));
  });

  test("applies a legal transition and returns refreshed state", async () => {
    const session = { incidentSessionId: 9, publicId: "session-1", sessionStatus: "briefing", stateVersion: 1 };
    scenarioModel.findSessionForUser.mockResolvedValueOnce(session).mockResolvedValueOnce({ ...session, sessionStatus: "provisioning", stateVersion: 2 });
    scenarioModel.findEventByIdempotencyKey.mockResolvedValue(null);
    scenarioModel.transitionSession.mockResolvedValue(true);
    const result = await scenarioService.transitionSession({ publicId: "session-1", userId: 42, toStatus: "provisioning", idempotencyKey: "transition-123" });
    expect(result).toEqual(expect.objectContaining({ sessionStatus: "provisioning", idempotentReplay: false }));
  });

  test("rejects an illegal transition", async () => {
    scenarioModel.findSessionForUser.mockResolvedValue({ incidentSessionId: 9, publicId: "session-1", sessionStatus: "briefing", stateVersion: 1 });
    scenarioModel.findEventByIdempotencyKey.mockResolvedValue(null);
    await expect(scenarioService.transitionSession({ publicId: "session-1", userId: 42, toStatus: "evaluated", idempotencyKey: "transition-123" }))
      .rejects.toMatchObject({ statusCode: 409, errorCode: "INVALID_INCIDENT_TRANSITION" });
  });

  test("replays an already-recorded transition without another write", async () => {
    const session = { incidentSessionId: 9, publicId: "session-1", sessionStatus: "provisioning", stateVersion: 2 };
    scenarioModel.findSessionForUser.mockResolvedValue(session);
    scenarioModel.findEventByIdempotencyKey.mockResolvedValue({ incident_event_id: 1 });
    const result = await scenarioService.transitionSession({ publicId: "session-1", userId: 42, toStatus: "provisioning", idempotencyKey: "transition-123" });
    expect(result.idempotentReplay).toBe(true);
    expect(scenarioModel.transitionSession).not.toHaveBeenCalled();
  });

  test("abandons through the same transition rules", async () => {
    const session = { incidentSessionId: 9, publicId: "session-1", sessionStatus: "investigating", stateVersion: 2 };
    scenarioModel.findSessionForUser.mockResolvedValueOnce(session).mockResolvedValueOnce({ ...session, sessionStatus: "abandoned" });
    scenarioModel.findEventByIdempotencyKey.mockResolvedValue(null);
    scenarioModel.transitionSession.mockResolvedValue(true);
    scenarioRuntimeService.teardownRuntime.mockResolvedValue({ destroyed: true });
    await scenarioService.abandonSession({ publicId: "session-1", userId: 42, reason: "Done", idempotencyKey: "abandon-123" });
    expect(scenarioModel.transitionSession).toHaveBeenCalledWith(expect.objectContaining({ toStatus: "abandoned" }));
    expect(scenarioRuntimeService.teardownRuntime).toHaveBeenCalledWith({ publicId: "session-1", userId: 42 });
  });
});
