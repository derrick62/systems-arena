const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { compileCpp } = require("./compile");
const { createRunDirectory, cleanupRunDirectory } = require("./filesystem");
const { buildExecutableSource } = require("./harnessAdapter");
const {
  formatStdin,
  normalizeExpectedOutput,
  normalizeOutput,
  sanitizeError,
} = require("./normalize");

const RUN_TIMEOUT_MS = Number(process.env.RUN_TIMEOUT_MS || 3000);
const MAX_OUTPUT_BYTES = Number(process.env.MAX_OUTPUT_BYTES || 10240);
const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};
const MAX_PARALLEL_TESTS = parsePositiveInt(process.env.MAX_PARALLEL_TESTS, 1);

const getProblemFormat = (problem) => problem.problemFormat || problem.problem_format || "function";

const runBinaryForTestCase = ({ binaryFile, runDir, testCase, caseIndex, problemFormat }) =>
  new Promise((resolve) => {
    const normalizedExpected = normalizeExpectedOutput(testCase.expected_output);
    const startedAt = Date.now();
    const args = problemFormat === "function" ? [String(caseIndex)] : [];
    const stdin = problemFormat === "script" ? formatStdin(testCase.input_data) : "";
    const proc = spawn(binaryFile, args, {
      cwd: runDir,
      env: {},
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let outputExceeded = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      proc.kill("SIGKILL");
    }, RUN_TIMEOUT_MS);

    if (stdin) {
      proc.stdin.write(stdin);
    }
    proc.stdin.end();

    proc.stdout.on("data", (data) => {
      stdout += data.toString();
      if (Buffer.byteLength(stdout) > MAX_OUTPUT_BYTES) {
        outputExceeded = true;
        proc.kill("SIGKILL");
      }
    });

    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (exitCode) => {
      clearTimeout(timeout);
      const time = Date.now() - startedAt;
      const output = normalizeOutput(stdout);

      if (timedOut) {
        return resolve({
          passed: false,
          statusId: "TIME_LIMIT_EXCEEDED",
          error: `Execution exceeded ${RUN_TIMEOUT_MS / 1000} second time limit.`,
          input: testCase.input_data || "",
          output,
          expectedOutput: normalizedExpected,
          time,
        });
      }

      if (outputExceeded) {
        return resolve({
          passed: false,
          statusId: "RUNTIME_ERROR",
          error: "Output exceeded limit.",
          input: testCase.input_data || "",
          output: "",
          expectedOutput: normalizedExpected,
          time,
        });
      }

      if (exitCode !== 0 && stderr.trim()) {
        return resolve({
          passed: false,
          statusId: "RUNTIME_ERROR",
          error: sanitizeError(stderr, runDir),
          input: testCase.input_data || "",
          output,
          expectedOutput: normalizedExpected,
          time,
        });
      }

      if (exitCode !== 0) {
        return resolve({
          passed: false,
          statusId: "RUNTIME_ERROR",
          error: `Process exited with code ${exitCode}.`,
          input: testCase.input_data || "",
          output,
          expectedOutput: normalizedExpected,
          time,
        });
      }

      const passed = output === normalizedExpected;

      return resolve({
        passed,
        statusId: passed ? "ACCEPTED" : "WRONG_ANSWER",
        input: testCase.input_data || "",
        output,
        expectedOutput: normalizedExpected,
        time,
      });
    });

    proc.on("error", (error) => {
      clearTimeout(timeout);
      resolve({
        passed: false,
        statusId: "SYSTEM_ERROR",
        error: `Failed to execute compiled binary: ${error.message}`,
        input: testCase.input_data || "",
        output: "",
        expectedOutput: normalizedExpected,
        time: 0,
      });
    });
  });

const getOverallStatus = (results) => {
  const completedResults = results.filter(Boolean);
  if (completedResults.length === 0) return "SYSTEM_ERROR";
  if (completedResults.some((result) => result.statusId === "COMPILATION_ERROR")) return "SYNTAX_ERROR";
  if (completedResults.some((result) => result.statusId === "TIME_LIMIT_EXCEEDED")) return "TIME_LIMIT_EXCEEDED";
  if (completedResults.some((result) => result.statusId === "RUNTIME_ERROR")) return "RUNTIME_ERROR";
  if (completedResults.some((result) => result.statusId === "SYSTEM_ERROR")) return "SYSTEM_ERROR";
  return completedResults.every((result) => result.passed) ? "CORRECT" : "WRONG_ANSWER";
};

const runWithConcurrency = async (items, limit, task) => {
  const results = new Array(items.length);
  let nextIndex = 0;

  const workerCount = Math.min(limit, items.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await task(items[currentIndex], currentIndex);
    }
  });

  await Promise.all(workers);
  return results;
};

const runTestCaseIndexes = async ({
  indexes,
  binaryFile,
  runDir,
  testCases,
  problemFormat,
}) => {
  const indexedResults = await runWithConcurrency(
    indexes,
    MAX_PARALLEL_TESTS,
    (index) =>
      runBinaryForTestCase({
        binaryFile,
        runDir,
        testCase: testCases[index],
        caseIndex: index,
        problemFormat,
      }),
  );

  return indexes.reduce((acc, testCaseIndex, resultIndex) => {
    acc[testCaseIndex] = indexedResults[resultIndex];
    return acc;
  }, {});
};

const runCppSubmission = async ({ code, problem, testCases, options = {}, correlationId }) => {
  const startedAt = Date.now();
  const runDir = createRunDirectory();
  const sourceFile = path.join(runDir, "solution.cpp");
  const binaryFile = path.join(runDir, process.platform === "win32" ? "solution.exe" : "solution");
  const problemFormat = getProblemFormat(problem);
  const failFastOnVisibleFailure = options.failFastOnVisibleFailure !== false;

  try {
    const source = buildExecutableSource({ code, problem, testCases });
    fs.writeFileSync(sourceFile, source, { encoding: "utf8", mode: 0o600 });

    const compileResult = await compileCpp({ sourceFile, binaryFile, runDir });

    if (!compileResult.success) {
      return {
        status: "SYNTAX_ERROR",
        results: [],
        testsPassed: 0,
        testsTotal: testCases.length,
        secretTestsPassed: 0,
        secretTestsTotal: testCases.filter((testCase) => testCase.is_secret).length,
        totalTime: (Date.now() - startedAt) / 1000,
        error: compileResult.error,
        timings: {
          totalMs: Date.now() - startedAt,
          compileMs: compileResult.compileMs,
          runMs: 0,
          engine: "isolated_cpp",
        },
        correlationId,
      };
    }

    const runStartedAt = Date.now();
    const rawResults = new Array(testCases.length);
    const visibleIndexes = [];
    const secretIndexes = [];

    testCases.forEach((testCase, index) => {
      if (testCase.is_secret) {
        secretIndexes.push(index);
      } else {
        visibleIndexes.push(index);
      }
    });

    const initialIndexes = visibleIndexes.length > 0 ? visibleIndexes : secretIndexes;
    Object.assign(
      rawResults,
      await runTestCaseIndexes({
        indexes: initialIndexes,
        binaryFile,
        runDir,
        testCases,
        problemFormat,
      }),
    );

    const visibleFailed =
      visibleIndexes.length > 0 &&
      visibleIndexes.some((index) => rawResults[index] && !rawResults[index].passed);
    const skippedSecret = Boolean(
      failFastOnVisibleFailure &&
        visibleFailed &&
        secretIndexes.length > 0,
    );

    if (!skippedSecret && visibleIndexes.length > 0 && secretIndexes.length > 0) {
      Object.assign(
        rawResults,
        await runTestCaseIndexes({
          indexes: secretIndexes,
          binaryFile,
          runDir,
          testCases,
          problemFormat,
        }),
      );
    }

    const runMs = Date.now() - runStartedAt;
    const visibleResults = rawResults
      .filter((result, index) => result && !testCases[index].is_secret)
      .map((result) => ({ ...result, isSecret: false }));
    const secretResults = rawResults
      .filter((result, index) => result && testCases[index].is_secret)
      .map((result) => ({ ...result, isSecret: true }));
    const allResults = [...visibleResults, ...secretResults];
    const testsPassed = allResults.filter((result) => result.passed).length;
    const secretTestsPassed = secretResults.filter((result) => result.passed).length;

    return {
      status: getOverallStatus(allResults),
      results: visibleResults,
      testsPassed,
      testsTotal: allResults.length,
      secretTestsPassed,
      secretTestsTotal: secretResults.length,
      totalTime: (Date.now() - startedAt) / 1000,
      timings: {
        totalMs: Date.now() - startedAt,
        compileMs: compileResult.compileMs,
        runMs,
        testCount: allResults.length,
        visibleTestCount: visibleResults.length,
        secretTestCount: secretResults.length,
        skippedSecretTestCount: skippedSecret ? secretIndexes.length : 0,
        failFastOnVisibleFailure,
        maxParallelTests: MAX_PARALLEL_TESTS,
        engine: "isolated_cpp",
      },
      correlationId,
    };
  } catch (error) {
    return {
      status: "SYSTEM_ERROR",
      code: "RUNNER_SYSTEM_ERROR",
      error: sanitizeError(error.message || "Runner failed.", runDir),
      results: [],
      testsPassed: 0,
      testsTotal: testCases.length,
      secretTestsPassed: 0,
      secretTestsTotal: testCases.filter((testCase) => testCase.is_secret).length,
      totalTime: (Date.now() - startedAt) / 1000,
      correlationId,
    };
  } finally {
    cleanupRunDirectory(runDir);
  }
};

module.exports = {
  runCppSubmission,
};
