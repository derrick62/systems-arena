jest.mock("../../services/scenarioService", () => ({
  listScenarios: jest.fn(),
  getScenario: jest.fn(),
  startSession: jest.fn(),
  getSession: jest.fn(),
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
});
