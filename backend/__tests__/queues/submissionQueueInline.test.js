describe("inline submission queue", () => {
  beforeEach(() => {
    jest.resetModules();
  });

  test("deduplicates jobs and emits the same completion contract without Redis", async () => {
    const processSubmissionJob = jest.fn().mockResolvedValue({
      userId: 7,
      roundId: 11,
      submissionId: 13,
      response: {
        status: "accepted",
        roundResult: { sessionId: 17 },
      },
    });
    jest.doMock("../../config/env", () => ({ queue: { driver: "inline" } }));
    jest.doMock("../../services/submissionService", () => ({ processSubmissionJob }));

    const queue = require("../../queues/submissionQueue");
    const emit = jest.fn();
    const io = { to: jest.fn(() => ({ emit })) };
    queue.registerSubmissionQueueEvents(io);

    const payload = {
      submissionId: 13,
      userId: 7,
      roundId: 11,
      idempotencyKey: "arena:7:11",
    };
    const first = await queue.addSubmissionJob(payload);
    const duplicate = await queue.addSubmissionJob(payload);
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));

    expect(duplicate).toBe(first);
    expect(processSubmissionJob).toHaveBeenCalledTimes(1);
    expect(io.to).toHaveBeenCalledWith("user:7");
    expect(io.to).toHaveBeenCalledWith("session:17");
    expect(emit).toHaveBeenCalledWith(
      "submission:result",
      expect.objectContaining({ userId: 7, roundId: 11, submissionId: 13 }),
    );
  });
});
