/**
 * submissionQueue.js
 * ------------------
 * BullMQ queue wiring for competitive submissions.
 *
 * Important:
 * BullMQ custom job IDs should not contain ":" because BullMQ uses ":" inside
 * Redis keys. Arena idempotency keys may contain ":" for readability, so this
 * file converts them into safe BullMQ job IDs.
 *
 * This does NOT change the original idempotency key stored in MySQL.
 * It only changes the Redis/BullMQ job identifier.
 */

const { Queue, QueueEvents } = require("bullmq");
const IORedis = require("ioredis");
const config = require("../config/env");
const logger = require("../config/logger");
const submissionProgressService = require("../services/submissionProgressService");

const QUEUE_NAME = "submissions";

const isInline = config.queue.driver === "inline";
let registeredIO = null;
let connection;
let submissionQueue;

if (isInline) {
  const jobs = new Map();
  connection = {
    ping: async () => "INLINE",
    quit: async () => {},
    disconnect: () => {},
  };
  submissionQueue = {
    getJob: async (jobId) => jobs.get(String(jobId)) || null,
    close: async () => {},
    _jobs: jobs,
  };
} else {
  connection = new IORedis({
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password || undefined,
    maxRetriesPerRequest: null,
  });

  submissionQueue = new Queue(QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 1,
      removeOnComplete: 500,
      removeOnFail: 500,
    },
  });
}

/**
 * Convert any idempotency key into a BullMQ-safe job ID.
 */
const toSafeJobId = (value) => {
  return String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 160);
};

/**
 * Add a submission job safely.
 *
 * If the same idempotency key is retried, this returns the existing BullMQ job
 * instead of trying to enqueue a duplicate.
 */
const addSubmissionJob = async (payload) => {
  const jobId = payload.idempotencyKey
    ? toSafeJobId(payload.idempotencyKey)
    : `submission-${payload.submissionId}`;

  const existingJob = await submissionQueue.getJob(jobId);
  if (existingJob) {
    return existingJob;
  }

  if (isInline) {
    const job = { id: jobId, data: payload, status: "waiting" };
    submissionQueue._jobs.set(jobId, job);

    setImmediate(async () => {
      job.status = "active";
      try {
        // Lazy loading avoids a submissionService -> queue circular dependency.
        const submissionService = require("../services/submissionService");
        const result = await submissionService.processSubmissionJob(payload);
        job.status = "completed";
        job.returnvalue = result;
        emitCompletedResult(registeredIO, result);
      } catch (error) {
        job.status = "failed";
        job.failedReason = error.message;
        emitFailedResult(registeredIO, job, error.message);
        logger.error({ err: error, jobId }, "Inline submission job failed");
      }
    });

    return job;
  }

  const job = await submissionQueue.add("execute-submission", payload, {
    jobId,
  });

  return job;
};

const getSubmissionQueueHealth = async () => {
  if (isInline) {
    const counts = { waiting: 0, active: 0, delayed: 0, completed: 0, failed: 0 };
    for (const job of submissionQueue._jobs.values()) {
      if (Object.prototype.hasOwnProperty.call(counts, job.status)) counts[job.status] += 1;
    }
    return {
      driver: "inline",
      counts,
      workers: { count: 1, running: [{ id: "inline", name: "inline", address: "in-process" }] },
    };
  }

  const [counts, workers] = await Promise.all([
    submissionQueue.getJobCounts(
      "waiting",
      "active",
      "delayed",
      "completed",
      "failed",
    ),
    submissionQueue.getWorkers().catch((error) => {
      logger.warn({ err: error }, "Unable to inspect submission queue workers");
      return [];
    }),
  ]);

  return {
    counts,
    workers: {
      count: workers.length,
      running: workers.map((worker) => ({
        id: worker.id,
        name: worker.name,
        address: worker.addr,
      })),
    },
  };
};

const emitCompletedResult = (io, result) => {
  if (!result || !io) return;
  const deliveredAtEpochMs = Date.now();
  io.to(`user:${result.userId}`).emit("submission:result", {
    ...result.response,
    performance: {
      ...(result.response?.performance || {}),
      resultDeliveryMs: result.completedAtEpochMs
        ? Math.max(0, deliveredAtEpochMs - result.completedAtEpochMs)
        : null,
    },
    userId: result.userId,
    roundId: result.roundId,
    submissionId: result.submissionId || result.response?.submissionId,
  });
  logger.info({
    submissionId: result.submissionId || result.response?.submissionId,
    userId: result.userId,
    roundId: result.roundId,
    resultDeliveryMs: result.completedAtEpochMs
      ? Math.max(0, deliveredAtEpochMs - result.completedAtEpochMs)
      : null,
  }, "Submission result delivered to Socket.io");
  if (result.response?.roundResult) {
    io.to(`session:${result.response.roundResult.sessionId}`).emit(
      "match:round_ended",
      result.response.roundResult,
    );
  }
};

const emitFailedResult = (io, job, failedReason) => {
  if (!job?.data?.userId || !io) return;
  submissionProgressService.emitProgress({
    userId: job.data.userId,
    roundId: job.data.roundId,
    submissionId: job.data.submissionId,
    stage: submissionProgressService.STAGES.FAILED,
    message: failedReason || "Submission execution failed.",
  });
  io.to(`user:${job.data.userId}`).emit("submission:result", {
    status: "error",
    userId: job.data.userId,
    roundId: job.data.roundId,
    submissionId: job.data.submissionId,
    message: failedReason || "Submission execution failed.",
  });
};

const registerSubmissionQueueEvents = (io) => {
  registeredIO = io;
  if (isInline) {
    return { close: async () => {} };
  }
  const events = new QueueEvents(QUEUE_NAME, { connection });

  events.on("completed", async ({ returnvalue }) => {
    if (!returnvalue || !io) return;

    let result = returnvalue;

    if (typeof returnvalue === "string") {
      try {
        result = JSON.parse(returnvalue);
      } catch (error) {
        logger.error({ err: error }, "Failed to parse submission job result");
        return;
      }
    }

    /**
     * Emit identity with the result so Arena can ignore stale socket results
     * from old rounds or late queue completions.
     */
    emitCompletedResult(io, result);
  });

  events.on("failed", async ({ jobId, failedReason }) => {
    logger.error({ jobId, failedReason }, "Submission queue job failed");

    try {
      const job = await submissionQueue.getJob(jobId);
      if (!job?.data?.userId || !io) return;

      emitFailedResult(io, job, failedReason);
    } catch (error) {
      logger.error(
        { err: error, jobId },
        "Failed to notify user of failed submission job",
      );
    }
  });

  return events;
};

module.exports = {
  QUEUE_NAME,
  isInline,
  connection,
  submissionQueue,
  addSubmissionJob,
  getSubmissionQueueHealth,
  registerSubmissionQueueEvents,
};
