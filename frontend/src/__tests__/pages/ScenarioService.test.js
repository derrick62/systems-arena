jest.mock("../../services/api", () => ({
  __esModule: true,
  default: {
    getDeduped: jest.fn(),
    post: jest.fn(),
  },
}));

import api from "../../services/api";
import { getIncidentSession, getScenario, listScenarios, startScenarioSession } from "../../services/scenarioService";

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
});
