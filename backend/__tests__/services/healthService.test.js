jest.mock("axios");
jest.mock("../../config/database", () => ({
  healthCheck: jest.fn(),
}));
jest.mock("../../queues/submissionQueue", () => ({
  connection: {
    ping: jest.fn(),
  },
  getSubmissionQueueHealth: jest.fn(),
}));

const axios = require("axios");
const db = require("../../config/database");
const {
  connection,
  getSubmissionQueueHealth,
} = require("../../queues/submissionQueue");
const config = require("../../config/env");
const healthService = require("../../services/healthService");

describe("healthService", () => {
  const originalExecution = { ...config.execution };

  test("reports the running release in liveness responses", () => {
    const originalRelease = process.env.RENDER_GIT_COMMIT;
    process.env.RENDER_GIT_COMMIT = "commit-under-test";

    expect(healthService.liveness()).toEqual(
      expect.objectContaining({
        status: "alive",
        release: "commit-under-test",
      }),
    );

    if (originalRelease === undefined) {
      delete process.env.RENDER_GIT_COMMIT;
    } else {
      process.env.RENDER_GIT_COMMIT = originalRelease;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
    config.execution.engine = "piston";
    config.execution.providerOrder = ["piston", "isolated_cpp", "native_cpp"];
    db.healthCheck.mockResolvedValue({
      healthy: true,
      message: "Database is connected",
    });
    connection.ping.mockResolvedValue("PONG");
    axios.get.mockResolvedValue({
      data: [
        {
          language: "cpp",
          version: "10.2.0",
          aliases: ["cpp", "g++"],
        },
      ],
    });
    getSubmissionQueueHealth.mockResolvedValue({
      counts: {
        waiting: 0,
        active: 0,
        delayed: 0,
        completed: 5,
        failed: 0,
      },
      workers: {
        count: 1,
        running: [{ id: "worker-1", name: "submissions" }],
      },
    });
  });

  afterEach(() => {
    config.execution.engine = originalExecution.engine;
    config.execution.providerOrder = originalExecution.providerOrder;
  });

  test("reports ready when dependencies are healthy", async () => {
    const result = await healthService.readiness();

    expect(result.status).toBe("ready");
    expect(result.checks.database.healthy).toBe(true);
    expect(result.checks.redis.healthy).toBe(true);
    expect(result.checks.piston.healthy).toBe(true);
    expect(result.checks.executionProviders.healthy).toBe(true);
    expect(result.checks.executionProviders.availableProviders).toEqual(["piston"]);
    expect(result.checks.queue.healthy).toBe(true);
    expect(result.checks.worker.healthy).toBe(true);
    expect(result.checks.isolatedCppRunner).toBeUndefined();
  });

  test("reports not_ready when Piston lacks the required C++ runtime", async () => {
    axios.get.mockResolvedValue({
      data: [{ language: "python", version: "3.10.0", aliases: ["py"] }],
    });

    const result = await healthService.readiness();

    expect(result.status).toBe("not_ready");
    expect(result.checks.piston.healthy).toBe(false);
    expect(result.checks.executionProviders.healthy).toBe(false);
    expect(result.checks.piston.message).toMatch(/cpp 10\.2\.0 is missing/i);
  });

  test("marks the queue degraded when failed jobs are retained", async () => {
    getSubmissionQueueHealth.mockResolvedValue({
      counts: {
        waiting: 0,
        active: 0,
        delayed: 0,
        completed: 5,
        failed: 2,
      },
      workers: {
        count: 1,
        running: [{ id: "worker-1", name: "submissions" }],
      },
    });

    const result = await healthService.readiness();

    expect(result.status).toBe("ready");
    expect(result.checks.queue.healthy).toBe(true);
    expect(result.checks.queue.degraded).toBe(true);
    expect(result.checks.queue.message).toMatch(/2 failed submission jobs/i);
  });

  test("reports worker failure when jobs are pending and no worker is visible", async () => {
    getSubmissionQueueHealth.mockResolvedValue({
      counts: {
        waiting: 3,
        active: 0,
        delayed: 0,
        completed: 0,
        failed: 0,
      },
      workers: {
        count: 0,
        running: [],
      },
    });

    const result = await healthService.readiness();

    expect(result.status).toBe("not_ready");
    expect(result.checks.worker.healthy).toBe(false);
    expect(result.checks.worker.message).toMatch(/no submission worker visible/i);
  });

  test("checks isolated C++ runner when auto provider order includes it", async () => {
    config.execution.engine = "auto";
    config.execution.providerOrder = ["piston", "isolated_cpp"];
    axios.get.mockImplementation((url) => {
      if (url.includes("/runtimes")) {
        return Promise.resolve({
          data: [
            {
              language: "cpp",
              version: "10.2.0",
              aliases: ["cpp", "g++"],
            },
          ],
        });
      }

      if (url.includes("/health/ready")) {
        return Promise.resolve({
          status: 200,
          data: { status: "ready" },
        });
      }

      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const result = await healthService.readiness();

    expect(result.status).toBe("ready");
    expect(result.checks.executionProviders.healthy).toBe(true);
    expect(result.checks.isolatedCppRunner.healthy).toBe(true);
    expect(result.checks.isolatedCppRunner.message).toMatch(/reachable/i);
  });

  test("reports ready in auto mode when Piston is down but isolated C++ runner is healthy", async () => {
    config.execution.engine = "auto";
    config.execution.providerOrder = ["piston", "isolated_cpp"];
    axios.get.mockImplementation((url) => {
      if (url.includes("/runtimes")) {
        return Promise.reject(new Error("connect ECONNREFUSED piston"));
      }

      if (url.includes("/health/ready")) {
        return Promise.resolve({
          status: 200,
          data: { status: "ready" },
        });
      }

      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const result = await healthService.readiness();

    expect(result.status).toBe("ready");
    expect(result.checks.piston.healthy).toBe(false);
    expect(result.checks.isolatedCppRunner.healthy).toBe(true);
    expect(result.checks.executionProviders.healthy).toBe(true);
    expect(result.checks.executionProviders.degraded).toBe(true);
    expect(result.checks.executionProviders.availableProviders).toEqual(["isolatedCppRunner"]);
  });

  test("reports not_ready in auto mode when all configured execution providers are unavailable", async () => {
    config.execution.engine = "auto";
    config.execution.providerOrder = ["piston", "isolated_cpp"];
    axios.get.mockRejectedValue(new Error("all execution providers unavailable"));

    const result = await healthService.readiness();

    expect(result.status).toBe("not_ready");
    expect(result.checks.executionProviders.healthy).toBe(false);
    expect(result.checks.executionProviders.availableProviders).toEqual([]);
  });

  test("reports not_ready when configured isolated C++ runner is unavailable", async () => {
    config.execution.engine = "isolated_cpp";
    axios.get.mockImplementation((url) => {
      if (url.includes("/runtimes")) {
        return Promise.resolve({
          data: [
            {
              language: "cpp",
              version: "10.2.0",
              aliases: ["cpp", "g++"],
            },
          ],
        });
      }

      if (url.includes("/health/ready")) {
        return Promise.reject(new Error("connect ECONNREFUSED 127.0.0.1:4010"));
      }

      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    const result = await healthService.readiness();

    expect(result.status).toBe("not_ready");
    expect(result.checks.isolatedCppRunner.healthy).toBe(false);
    expect(result.checks.executionProviders.healthy).toBe(false);
    expect(result.checks.isolatedCppRunner.message).toMatch(/ECONNREFUSED/i);
  });
});
