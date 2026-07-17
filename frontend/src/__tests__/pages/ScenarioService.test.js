jest.mock("../../services/api", () => ({
  __esModule: true,
  default: {
    getDeduped: jest.fn(),
    post: jest.fn(),
  },
}));

import api from "../../services/api";
import {
  abandonIncidentSession,
  getIncidentSession,
  getScenario,
  getScenarioRuntime,
  listActiveIncidentSessions,
  listScenarios,
  startScenarioSession,
  resetScenarioRuntime,
  transitionIncidentSession,
  getEngineeringWorkspace,
  runControlledAction,
  verifyIncidentRecovery,
  getLearnerProgress,
} from "../../services/scenarioService";

describe("scenarioService", () => {
  beforeEach(() => jest.clearAllMocks());

  test("loads the scenario catalogue", async () => {
    api.getDeduped.mockResolvedValue({ data: { data: [{ slug: "worker-queue-outage" }] } });
    await expect(listScenarios()).resolves.toEqual([{ slug: "worker-queue-outage" }]);
    expect(api.getDeduped).toHaveBeenCalledWith("/api/scenarios");
  });

  test("loads a scenario using an encoded slug", async () => {
    api.getDeduped.mockResolvedValue({ data: { data: { slug: "worker queue" } } });
    await getScenario("worker queue");
    expect(api.getDeduped).toHaveBeenCalledWith("/api/scenarios/worker%20queue");
  });

  test("starts a durable incident session", async () => {
    api.post.mockResolvedValue({ data: { data: { publicId: "session-1" } } });
    await expect(startScenarioSession("worker-queue-outage")).resolves.toEqual({ publicId: "session-1" });
    expect(api.post).toHaveBeenCalledWith("/api/scenarios/worker-queue-outage/sessions");
  });

  test("loads a user-owned incident session", async () => {
    api.getDeduped.mockResolvedValue({ data: { data: { publicId: "session-1" } } });
    await getIncidentSession("session-1");
    expect(api.getDeduped).toHaveBeenCalledWith("/api/scenarios/sessions/session-1");
  });

  test("loads resumable sessions", async () => {
    api.getDeduped.mockResolvedValue({ data: { data: [{ publicId: "session-1" }] } });
    await listActiveIncidentSessions();
    expect(api.getDeduped).toHaveBeenCalledWith("/api/scenarios/sessions/active");
  });

  test("requests a lifecycle transition with an idempotency key", async () => {
    api.post.mockResolvedValue({ data: { data: { sessionStatus: "provisioning" } } });
    await transitionIncidentSession("session-1", "provisioning");
    expect(api.post).toHaveBeenCalledWith(
      "/api/scenarios/sessions/session-1/transitions",
      expect.objectContaining({ toStatus: "provisioning", idempotencyKey: expect.stringContaining("transition-provisioning:") }),
    );
  });

  test("abandons a session idempotently", async () => {
    api.post.mockResolvedValue({ data: { data: { sessionStatus: "abandoned" } } });
    await abandonIncidentSession("session-1", "Stopped");
    expect(api.post).toHaveBeenCalledWith(
      "/api/scenarios/sessions/session-1/abandon",
      expect.objectContaining({ reason: "Stopped", idempotencyKey: expect.stringContaining("abandon:") }),
    );
  });

  test("loads the session runtime snapshot", async () => {
    api.getDeduped.mockResolvedValue({ data: { data: { runtimeIdentity: "runtime-1" } } });
    await getScenarioRuntime("session-1");
    expect(api.getDeduped).toHaveBeenCalledWith("/api/scenarios/sessions/session-1/runtime");
  });

  test("resets the runtime to its deterministic initial state", async () => {
    api.post.mockResolvedValue({ data: { data: { generation: 2 } } });
    await resetScenarioRuntime("session-1");
    expect(api.post).toHaveBeenCalledWith("/api/scenarios/sessions/session-1/runtime/reset");
  });

  test("loads and executes only through the controlled workspace API", async () => {
    api.getDeduped.mockResolvedValue({ data: { data: { allowedCommands: ["queue:stats"] } } });
    await getEngineeringWorkspace("session-1");
    expect(api.getDeduped).toHaveBeenCalledWith("/api/scenarios/sessions/session-1/workspace");
    api.post.mockResolvedValue({ data: { data: { rows: [] } } });
    await runControlledAction("session-1","command",{command:"queue:stats"});
    expect(api.post).toHaveBeenCalledWith("/api/scenarios/sessions/session-1/actions",{type:"command",payload:{command:"queue:stats"}});
  });

  test("runs verification and loads competency progress", async () => {
    api.post.mockResolvedValue({ data: { data: { status: "passed" } } });
    await verifyIncidentRecovery("session-1");
    expect(api.post).toHaveBeenCalledWith("/api/scenarios/sessions/session-1/verify",expect.objectContaining({idempotencyKey:expect.stringContaining("verify:")}));
    api.getDeduped.mockResolvedValue({ data: { data: { competencies: [] } } });
    await getLearnerProgress();
    expect(api.getDeduped).toHaveBeenCalledWith("/api/scenarios/progress");
  });
});
