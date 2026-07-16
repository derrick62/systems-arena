jest.mock("../../services/scenarioService", () => ({
  listScenarios: jest.fn(),
  getScenario: jest.fn(),
  startSession: jest.fn(),
  getSession: jest.fn(),
  listActiveSessions: jest.fn(),
  transitionSession: jest.fn(),
  abandonSession: jest.fn(),
}));

const scenarioService = require("../../services/scenarioService");
const scenarioController = require("../../controllers/scenarioController");

const response = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe("scenarioController", () => {
  beforeEach(() => jest.clearAllMocks());

  test("lists published scenarios", async () => {
    scenarioService.listScenarios.mockResolvedValue([{ slug: "worker-queue-outage" }]);
    const res = response();
    await scenarioController.listScenarios({}, res, jest.fn());
    expect(res.json).toHaveBeenCalledWith({ success: true, data: [{ slug: "worker-queue-outage" }] });
  });

  test("loads a scenario by slug", async () => {
    scenarioService.getScenario.mockResolvedValue({ slug: "worker-queue-outage", version: 1 });
    const res = response();
    await scenarioController.getScenario({ params: { slug: "worker-queue-outage" } }, res, jest.fn());
    expect(scenarioService.getScenario).toHaveBeenCalledWith("worker-queue-outage");
    expect(res.json).toHaveBeenCalledWith({ success: true, data: expect.objectContaining({ version: 1 }) });
  });

  test("creates a version-bound incident session", async () => {
    scenarioService.startSession.mockResolvedValue({ publicId: "session-1", scenarioVersionId: 7, status: "briefing" });
    const res = response();
    await scenarioController.startSession(
      { params: { slug: "worker-queue-outage" }, user: { userId: 42 } },
      res,
      jest.fn(),
    );
    expect(scenarioService.startSession).toHaveBeenCalledWith({ slug: "worker-queue-outage", userId: 42 });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test("requires authentication to create a session", async () => {
    const next = jest.fn();
    await scenarioController.startSession({ params: { slug: "worker-queue-outage" } }, response(), next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401, errorCode: "AUTH_REQUIRED" }));
  });

  test("lists the learner's active sessions", async () => {
    scenarioService.listActiveSessions.mockResolvedValue([{ publicId: "session-1" }]);
    const res = response();
    await scenarioController.listActiveSessions({ user: { userId: 42 } }, res, jest.fn());
    expect(scenarioService.listActiveSessions).toHaveBeenCalledWith(42);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: [{ publicId: "session-1" }] });
  });

  test("transitions a session with an idempotency key", async () => {
    scenarioService.transitionSession.mockResolvedValue({ publicId: "session-1", sessionStatus: "investigating" });
    const res = response();
    await scenarioController.transitionSession({
      params: { publicId: "session-1" }, user: { userId: 42 },
      body: { toStatus: "investigating", reason: "Runtime ready", idempotencyKey: "transition-123" },
    }, res, jest.fn());
    expect(scenarioService.transitionSession).toHaveBeenCalledWith(expect.objectContaining({
      publicId: "session-1", userId: 42, toStatus: "investigating", idempotencyKey: "transition-123",
    }));
  });

  test("abandons a session explicitly", async () => {
    scenarioService.abandonSession.mockResolvedValue({ publicId: "session-1", sessionStatus: "abandoned" });
    const res = response();
    await scenarioController.abandonSession({
      params: { publicId: "session-1" }, user: { userId: 42 },
      body: { reason: "Stopping for now", idempotencyKey: "abandon-123" },
    }, res, jest.fn());
    expect(scenarioService.abandonSession).toHaveBeenCalledWith(expect.objectContaining({ publicId: "session-1", userId: 42 }));
  });
});
