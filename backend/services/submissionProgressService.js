let ioInstance = null;

const STAGES = {
  QUEUED: "queued",
  COMPILING: "compiling",
  RUNNING: "running",
  JUDGING: "judging",
  COMPLETE: "complete",
  FAILED: "failed",
};

const STAGE_MESSAGES = {
  [STAGES.QUEUED]: "Submission queued.",
  [STAGES.COMPILING]: "Preparing and compiling your code.",
  [STAGES.RUNNING]: "Running visible and hidden tests.",
  [STAGES.JUDGING]: "Judging results.",
  [STAGES.COMPLETE]: "Submission complete.",
  [STAGES.FAILED]: "Submission failed.",
};

const setIO = (io) => {
  ioInstance = io;
};

const emitProgress = ({ userId, roundId, submissionId, stage, message, meta = {} }) => {
  if (!ioInstance || !userId || !stage) return;

  ioInstance.to(`user:${userId}`).emit("submission:progress", {
    userId,
    roundId,
    submissionId,
    stage,
    message: message || STAGE_MESSAGES[stage] || "Submission updated.",
    timestamp: new Date().toISOString(),
    ...meta,
  });
};

module.exports = {
  STAGES,
  setIO,
  emitProgress,
};
