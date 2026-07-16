jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../config/logger", () => ({
  warn: jest.fn(),
}));

const db = require("../../config/database");
const logger = require("../../config/logger");
const telemetryService = require("../../services/telemetryService");

describe("telemetryService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("records a system event metric with normalized fields", async () => {
    db.query.mockResolvedValueOnce([{ insertId: 42 }]);

    const id = await telemetryService.recordTiming({
      eventType: telemetryService.METRIC_EVENTS.practiceSubmitApi,
      context: "practice",
      entityType: "problem",
      entityId: 12,
      userId: 7,
      durationMs: 123.7,
      status: "solved",
      reason: "CORRECT",
      metadata: { conceptId: 3 },
    });

    expect(id).toBe(42);
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO system_event_metrics"),
      expect.arrayContaining([
        "practice_submit_api",
        "practice",
        "problem",
        "12",
        7,
        null,
        null,
        null,
        null,
        124,
        "solved",
        "CORRECT",
        JSON.stringify({ conceptId: 3 }),
      ]),
    );
  });

  test("fails softly when metric persistence is unavailable", async () => {
    db.query.mockRejectedValueOnce(new Error("table missing"));

    const id = await telemetryService.recordMetric({
      eventType: telemetryService.METRIC_EVENTS.matchCreation,
      userId: 1,
    });

    expect(id).toBeNull();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "match_creation",
      }),
      "Failed to record system event metric",
    );
  });

  test("loads metric counts by event type", async () => {
    db.query.mockResolvedValueOnce([
      [
        { event_type: "match_creation", count: "2" },
        { event_type: "socket_disconnect", count: 1 },
      ],
    ]);

    const counts = await telemetryService.getMetricCounts([
      telemetryService.METRIC_EVENTS.matchCreation,
      telemetryService.METRIC_EVENTS.socketDisconnect,
    ]);

    expect(counts).toEqual({
      match_creation: 2,
      socket_disconnect: 1,
    });
  });
});
