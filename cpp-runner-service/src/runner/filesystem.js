const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const createRunDirectory = () => {
  const runId = `livecode_cpp_${crypto.randomUUID()}`;
  const runDir = path.join(os.tmpdir(), runId);
  fs.mkdirSync(runDir, { recursive: true, mode: 0o700 });
  return runDir;
};

const cleanupRunDirectory = (runDir) => {
  if (!runDir) return;
  try {
    fs.rmSync(runDir, { recursive: true, force: true });
  } catch (error) {
    console.warn(`cleanup failed for ${runDir}: ${error.message}`);
  }
};

module.exports = {
  createRunDirectory,
  cleanupRunDirectory,
};
