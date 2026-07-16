const { spawn } = require("child_process");
const { sanitizeError } = require("./normalize");

const GPP_PATH = process.env.GPP_PATH || (process.platform === "win32" ? "g++.exe" : "g++");
const COMPILE_TIMEOUT_MS = Number(process.env.COMPILE_TIMEOUT_MS || 10000);

const compileCpp = ({ sourceFile, binaryFile, runDir }) =>
  new Promise((resolve) => {
    const startedAt = Date.now();
    const args = [
      sourceFile,
      "-o",
      binaryFile,
      "-std=c++17",
      "-O2",
      "-Wall",
    ];

    if (process.platform === "win32") {
      args.push("-static");
    }

    const proc = spawn(GPP_PATH, args, {
      cwd: runDir,
      windowsHide: true,
    });

    let stderr = "";
    let timedOut = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      proc.kill("SIGKILL");
    }, COMPILE_TIMEOUT_MS);

    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (exitCode) => {
      clearTimeout(timeout);
      const compileMs = Date.now() - startedAt;

      if (timedOut) {
        return resolve({
          success: false,
          statusId: "COMPILATION_ERROR",
          error: `Compilation timed out (${COMPILE_TIMEOUT_MS / 1000} second limit).`,
          compileMs,
        });
      }

      if (exitCode !== 0) {
        return resolve({
          success: false,
          statusId: "COMPILATION_ERROR",
          error: sanitizeError(stderr || `Compilation failed with exit code ${exitCode}.`, runDir),
          compileMs,
        });
      }

      return resolve({ success: true, compileMs });
    });

    proc.on("error", (error) => {
      clearTimeout(timeout);
      resolve({
        success: false,
        statusId: "COMPILATION_ERROR",
        error: `Failed to start compiler: ${error.message}.`,
        compileMs: Date.now() - startedAt,
      });
    });
  });

module.exports = {
  compileCpp,
};
