/**
 * cppRunner.js
 * ------------
 * C++ execution engine using local g++ compiler.
 *
 * Features:
 *   - Compiles with g++ (C++17, optimized)
 *   - Runs compiled binary with test case input via stdin
 *   - Parallel test case execution
 *   - Timeout protection (3 seconds per test case)
 *   - Output size limiting (10KB max)
 *   - Error sanitization for user-friendly messages
 *   - Secret test case support
 *   - Temp file cleanup
 *
 * Requirements:
 *   - g++ must be installed and in PATH
 *   - Windows: Install MinGW-w64 from https://winlibs.com/
 *   - macOS: xcode-select --install
 *   - Linux: sudo apt install g++
 *
 * @module execution_engine/cppRunner
 */

const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const crypto = require("crypto");
const problemModel = require("../models/problemModel");
const { normalizeExpectedOutput } = require("../utils/testCaseUtils");
const {
    formatStdin,
    normalizeOutput,
    sanitizeExecutionError,
} = require("../shared/execution/normalize.js");

// ==============================
// Configuration
// ==============================

/** Path to g++ compiler */
const GPP_PATH = process.platform === "win32" ? "g++.exe" : "g++";

/** Compilation timeout in milliseconds */
const COMPILE_TIMEOUT_MS = 10000;

/** Execution timeout per test case in milliseconds */
const RUN_TIMEOUT_MS = 3000;

/** Maximum parallel test case executions per submission */
const MAX_PARALLEL = 5;

/** Maximum stdout output size in bytes (prevents infinite output loops) */
const MAX_OUTPUT_BYTES = 10240;

// ==============================
// Main Entry Point
// ==============================

/**
 * Execute C++ code against a problem's test cases.
 *
 * @param {string} code - User's C++ source code
 * @param {number} problemId - Problem ID to fetch test cases for
 * @param {number} [userId] - User ID (unused, kept for interface compatibility)
 * @returns {Promise<Object>} Execution result
 */
const run = async (code, problemId, userId, options = {}) => {
    const correlationId = crypto.randomUUID();
    const executionStartTime = Date.now();

    console.log(`[${correlationId}] ✦ C++ Runner: problem=${problemId}`);

    // --------------------------------------------------
    // Step 1: Create temp directory
    // --------------------------------------------------
    const runId = `cpp_${crypto.randomUUID().substring(0, 8)}`;
    const runDir = path.join(os.tmpdir(), runId);

    try {
        fs.mkdirSync(runDir, { recursive: true });
    } catch (error) {
        return {
            status: "SYSTEM_ERROR",
            error: "Failed to create execution environment.",
            correlationId,
        };
    }

    const sourceFile = path.join(runDir, "solution.cpp");
    const binaryFile = path.join(runDir, process.platform === "win32" ? "solution.exe" : "solution");

    // Write source code to file
    try {
        fs.writeFileSync(sourceFile, code, "utf-8");
    } catch (error) {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (e) {}
        return {
            status: "SYSTEM_ERROR",
            error: "Failed to write source file.",
            correlationId,
        };
    }

    // --------------------------------------------------
    // Step 2: Compile with g++
    // --------------------------------------------------
    console.log(`[${correlationId}] Compiling...`);
    const compileResult = await compile(sourceFile, binaryFile, correlationId);

    if (!compileResult.success) {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (e) {}

        const sanitizedError = sanitizeError(compileResult.error);

        // Return compilation error as SYNTAX_ERROR for all test cases
        return {
            status: "SYNTAX_ERROR",
            results: [],
            testsPassed: 0,
            testsTotal: 0,
            secretTestsPassed: 0,
            secretTestsTotal: 0,
            totalTime: (Date.now() - executionStartTime) / 1000,
            error: sanitizedError,
            correlationId,
        };
    }

    console.log(`[${correlationId}] ✅ Compilation successful`);

    // --------------------------------------------------
    // Step 3: Fetch test cases
    // --------------------------------------------------
    let testCases;
    try {
        testCases = await problemModel.getTestCases(problemId);
    } catch (error) {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (e) {}
        return {
            status: "SYSTEM_ERROR",
            error: "Failed to load test cases.",
            correlationId,
        };
    }

    if (!testCases || testCases.length === 0) {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (e) {}
        return {
            status: "SYSTEM_ERROR",
            error: "No test cases found for this problem.",
            correlationId,
        };
    }

    const includeSecret = options.includeSecret !== false;
    const visibleLimit = Number.isInteger(options.visibleLimit)
        ? Math.max(options.visibleLimit, 1)
        : null;
    const visibleCases = testCases
        .filter((tc) => !tc.is_secret)
        .slice(0, visibleLimit || undefined);
    const secretCases = includeSecret ? testCases.filter((tc) => tc.is_secret) : [];
    const allCases = [...visibleCases, ...secretCases];

    console.log(
        `[${correlationId}] Test cases: ${visibleCases.length} visible + ${secretCases.length} secret`
    );

    if (allCases.length === 0) {
        try { fs.rmSync(runDir, { recursive: true, force: true }); } catch (e) {}
        return {
            status: "SYSTEM_ERROR",
            error: includeSecret
                ? "No test cases found for this problem."
                : "No visible test cases found for preview run.",
            correlationId,
        };
    }

    // --------------------------------------------------
    // Step 4: Execute test cases in parallel batches
    // --------------------------------------------------
    const results = [];

    for (let i = 0; i < allCases.length; i += MAX_PARALLEL) {
        const batch = allCases.slice(i, i + MAX_PARALLEL);
        const batchResults = await Promise.all(
            batch.map((testCase) => runTestCase(binaryFile, testCase, runDir, correlationId))
        );
        results.push(...batchResults);
    }

    // --------------------------------------------------
    // Step 5: Clean up temp directory
    // --------------------------------------------------
    try {
        fs.rmSync(runDir, { recursive: true, force: true });
    } catch (e) {
        console.warn(`[${correlationId}] Cleanup warning: ${e.message}`);
    }

    // --------------------------------------------------
    // Step 6: Process results
    // --------------------------------------------------
    const visibleResults = results
        .slice(0, visibleCases.length)
        .map((r) => ({ ...r, isSecret: false }));

    const secretResults = results
        .slice(visibleCases.length)
        .map((r) => ({ ...r, isSecret: true }));

    const allResults = [...visibleResults, ...secretResults];
    const testsPassed = allResults.filter((r) => r.passed).length;
    const secretPassed = secretResults.filter((r) => r.passed).length;
    const totalTime = allResults.reduce((sum, r) => sum + (r.time || 0), 0);

    // Determine overall status (priority order)
    let overallStatus;
    if (allResults.some((r) => r.statusId === "COMPILATION_ERROR")) {
        overallStatus = "SYNTAX_ERROR";
    } else if (allResults.some((r) => r.statusId === "TIME_LIMIT_EXCEEDED")) {
        overallStatus = "TIME_LIMIT_EXCEEDED";
    } else if (allResults.some((r) => r.statusId === "RUNTIME_ERROR")) {
        overallStatus = "RUNTIME_ERROR";
    } else if (testsPassed === allCases.length) {
        overallStatus = "CORRECT";
    } else {
        overallStatus = "WRONG_ANSWER";
    }

    const executionTime = (Date.now() - executionStartTime) / 1000;

    console.log(
        `[${correlationId}] ✦ Complete | ${overallStatus} | ${testsPassed}/${allCases.length} passed ` +
        `(${secretPassed}/${secretCases.length} secret) | ${executionTime.toFixed(2)}s`
    );

    return {
        status: overallStatus,
        results: visibleResults,
        testsPassed,
        testsTotal: allCases.length,
        secretTestsPassed: secretPassed,
        secretTestsTotal: secretCases.length,
        totalTime: executionTime,
        timings: {
            totalMs: Date.now() - executionStartTime,
            testCount: allResults.length,
            visibleTestCount: visibleResults.length,
            secretTestCount: secretResults.length,
            engine: "native_cpp",
        },
        correlationId,
    };
};

// ==============================
// Compilation
// ==============================

/**
 * Compile C++ source code with local g++.
 *
 * @param {string} sourceFile - Path to the .cpp file
 * @param {string} binaryFile - Path for the compiled binary
 * @param {string} correlationId - Tracing ID for logging
 * @returns {Promise<{success: boolean, error?: string}>}
 */
const compile = (sourceFile, binaryFile, correlationId) => {
    return new Promise((resolve) => {
        const args = [
            sourceFile,
            "-o", binaryFile,
            "-std=c++17",      // Use C++17 standard
            "-O2",             // Optimization level 2
            "-Wall",           // Show all warnings
        ];

        // Static linking on Windows for portability
        if (process.platform === "win32") {
            args.push("-static");
        }

        console.log(`[${correlationId}] Running: ${GPP_PATH} ${args.join(" ")}`);

        const proc = spawn(GPP_PATH, args);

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

            if (timedOut) {
                return resolve({
                    success: false,
                    error: "Compilation timed out (10 second limit).",
                });
            }

            if (exitCode !== 0) {
                // Clean up error message - remove full file paths
                const cleanError = stderr
                    .replace(new RegExp(sourceFile.replace(/\\/g, "\\\\"), "g"), "solution.cpp")
                    .trim();

                return resolve({
                    success: false,
                    error: cleanError || `Compilation failed with exit code ${exitCode}.`,
                });
            }

            resolve({ success: true });
        });

        proc.on("error", (err) => {
            clearTimeout(timeout);
            resolve({
                success: false,
                error: `Failed to start compiler: ${err.message}. Is g++ installed? Run: g++ --version`,
            });
        });
    });
};

// ==============================
// Test Case Execution
// ==============================

/**
 * Run the compiled binary against a single test case.
 *
 * @param {string} binaryFile - Path to compiled binary
 * @param {Object} testCase - { input_data, expected_output, is_secret }
 * @param {string} runDir - Temp directory for input files
 * @param {string} correlationId - Tracing ID for logging
 * @returns {Promise<Object>} Test case result
 */
const runTestCase = (binaryFile, testCase, runDir, correlationId) => {
    return new Promise((resolve) => {
        const normalizedExpected = normalizeExpectedOutput(testCase.expected_output);
        const stdin = formatStdin(testCase.input_data);
        const startTime = Date.now();

        const proc = spawn(binaryFile, [], {
            cwd: runDir,
            env: {},           // Empty environment for isolation
            windowsHide: true, // Hide console window on Windows
        });

        let stdout = "";
        let stderr = "";
        let timedOut = false;

        // Set timeout
        const timeout = setTimeout(() => {
            timedOut = true;
            proc.kill("SIGKILL");
        }, RUN_TIMEOUT_MS);

        // Send input via stdin
        if (stdin) {
            proc.stdin.write(stdin);
        }
        proc.stdin.end();

        // Capture stdout with size limit
        proc.stdout.on("data", (data) => {
            stdout += data.toString();
            if (stdout.length > MAX_OUTPUT_BYTES) {
                proc.kill("SIGKILL");
            }
        });

        // Capture stderr
        proc.stderr.on("data", (data) => {
            stderr += data.toString();
        });

        proc.on("close", (exitCode) => {
            clearTimeout(timeout);
            const executionTime = Date.now() - startTime;
            const output = normalizeOutput(stdout);

            // Timeout
            if (timedOut) {
                return resolve({
                    passed: false,
                    statusId: "TIME_LIMIT_EXCEEDED",
                    error: `Execution exceeded ${RUN_TIMEOUT_MS / 1000} second time limit.`,
                    output,
                    expectedOutput: normalizedExpected,
                    time: executionTime,
                });
            }

            // Output size exceeded
            if (stdout.length > MAX_OUTPUT_BYTES) {
                return resolve({
                    passed: false,
                    statusId: "RUNTIME_ERROR",
                    error: "Output exceeded 10KB limit (possible infinite loop).",
                    output: "",
                    expectedOutput: normalizedExpected,
                    time: executionTime,
                });
            }

            // Runtime error (stderr present with non-zero exit)
            if (exitCode !== 0 && stderr.trim()) {
                return resolve({
                    passed: false,
                    statusId: "RUNTIME_ERROR",
                    error: sanitizeError(stderr),
                    output,
                    expectedOutput: normalizedExpected,
                    time: executionTime,
                });
            }

            // Crash without error message (segfault, etc.)
            if (exitCode !== 0 && !stderr.trim()) {
                return resolve({
                    passed: false,
                    statusId: "RUNTIME_ERROR",
                    error: `Process crashed with exit code ${exitCode}.`,
                    output,
                    expectedOutput: normalizedExpected,
                    time: executionTime,
                });
            }

            // Normal execution - compare output
            const passed = output === normalizedExpected;

            resolve({
                passed,
                statusId: passed ? "ACCEPTED" : "WRONG_ANSWER",
                output,
                expectedOutput: normalizedExpected,
                time: executionTime,
            });
        });

        proc.on("error", (err) => {
            clearTimeout(timeout);
            resolve({
                passed: false,
                statusId: "SYSTEM_ERROR",
                error: `Failed to execute: ${err.message}`,
                output: "",
                expectedOutput: normalizedExpected,
                time: 0,
            });
        });
    });
};

// ==============================
// Helper Functions
// ==============================

/**
 * Format stdin from JSON test case input data.
 *
 * Test cases are stored as JSON like: {"a": 5, "b": 10}
 * This converts them to plain text the program can read via cin/scanf.
 *
 * @param {string} inputData - JSON string from test case
 * @returns {string} Formatted stdin text
 */
// formatStdin is shared with Piston and the isolated C++ runner.

/**
 * Sanitize error messages for user display.
 * Removes internal paths and adds helpful hints for common errors.
 *
 * @param {string} error - Raw error message from compiler or runtime
 * @returns {string} Cleaned error message
 */
const sanitizeError = (error) => {
    return sanitizeExecutionError(error, { language: "cpp" });
};

// ==============================
// Exports
// ==============================

module.exports = { run };
