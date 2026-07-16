/**
 * submissionWorker.js
 * -------------------
 * Runs queued competitive submissions.
 */

const { Worker } = require("bullmq");
const config = require("../config/env");
const logger = require("../config/logger");
const {
  QUEUE_NAME,
  connection,
} = require("../queues/submissionQueue");
const submissionService = require("../services/submissionService");

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    return submissionService.processSubmissionJob(job.data);
  },
  {
    connection,
    concurrency: config.queue.submissionConcurrency,
  },
);

worker.on("completed", (job) => {
  logger.info({ jobId: job.id }, "Submission job completed");
});

worker.on("failed", (job, err) => {
  logger.error({ jobId: job?.id, err }, "Submission job failed");
});

logger.info(
  { queue: QUEUE_NAME, concurrency: config.queue.submissionConcurrency },
  "Submission worker started",
);

module.exports = worker;
