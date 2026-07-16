/**
 * pistonService.js
 * ----------------
 * Piston API integration for code execution.
 *
 * Features:
 *   - C++ execution via Piston Docker containers
 *   - Parallel test case execution (Promise.all)
 *   - Secret test cases for anti-hardcoding
 *   - Output normalization for fair comparison
 *   - Error sanitization for security and UX
 *   - Synchronous execution (no polling needed)
 *   - Correlation IDs for request tracing
 *   - stdin/stdout-based I/O (no harness wrapping required)
 *
 * The current product execution path is C++ only. Additional languages should
 * be reintroduced deliberately with product, harness, and test coverage.
 *
 * @module execution_engine/pistonService
 */

const axios = require("axios");
const crypto = require("crypto");
const problemModel = require("../models/problemModel");
const { normalizeExpectedOutput } = require("../utils/testCaseUtils");
const config = require("../config/env");
const { getHarness } = require("./harnesses");
const {
    normalizeOutput,
    formatStdin,
    sanitizeExecutionError,
} = require("../shared/execution/normalize.js");

// ==============================
// Configuration
// ==============================

/**
 * Piston API base URL.
 * Set PISTON_API_URL in .env to override (e.g., for production).
 *
 * @constant {string}
 */
const PISTON_API = config.piston.apiUrl || process.env.PISTON_API_URL || "http://localhost:2000/api/v2";
/**
 * Maximum concurrent test case executions.
 * Balances speed against Piston server load.
 *
 * @constant {number}
 */
const MAX_CONCURRENT_EXECUTIONS = 5;

/**
 * Execution limits for Piston submissions.
 * These apply to each individual test case.
 *
 * @constant {Object}
 */
const EXECUTION_LIMITS = {
    compile_timeout: 10000,        // 10 seconds to compile (C++ needs this)
    run_timeout: 3000,             // 3 seconds to run
    compile_memory_limit: 256 * 1024 * 1024,  // 256 MB for compilation
    run_memory_limit: 256 * 1024 * 1024,      // 256 MB for runtime
};

/**
 * HTTP request timeout for Piston API calls.
 * Should exceed compile_timeout + run_timeout with buffer.
 *
 * @constant {number}
 */
const HTTP_TIMEOUT = 20000; // 20 seconds

// ==============================
// Language Mapping
// ==============================

/**
 * Maps our C++ language identifiers to Piston's { language, version } format.
 *
 * @constant {Object<string, {language: string, version: string}>}
 */
const LANGUAGES = {
    cpp:        { language: "cpp",        version: "10.2.0" },
    "c++":      { language: "cpp",        version: "10.2.0" },
};

// ==============================
// Main Entry Point
// ==============================

/**
 * Execute user code against a problem's test cases via Piston.
 *
 * Flow:
 *   1. Validate language support
 *   2. Fetch all test cases (visible + secret)
 *   3. Execute all test cases in parallel batches
 *   4. Process results (normalize, sanitize, separate secret)
 *   5. Determine overall status
 *   6. Return structured response
 *
 * @param {string} code - User's source code
 * @param {number} problemId - Problem ID to fetch test cases for
 * @param {string} [language='cpp'] - Programming language identifier
 * @returns {Promise<Object>} Execution result matching submissionService expectations
 *
 * Return shape:
 *   {
 *     status: "CORRECT" | "WRONG_ANSWER" | "SYNTAX_ERROR" | "RUNTIME_ERROR" | "TIME_LIMIT_EXCEEDED" | "SYSTEM_ERROR",
 *     results: Array<{passed, output, expectedOutput, time, isSecret}>,
 *     testsPassed: number,
 *     testsTotal: number,
 *     secretTestsPassed: number,
 *     secretTestsTotal: number,
 *     totalTime: number,
 *     correlationId: string
 *   }
 */
const run = async (code, problemId, language = "cpp", options = {}) => {
    const correlationId = crypto.randomUUID();
    const executionStartTime = Date.now();
    let problemLoadMs = 0;
    let testLoadMs = 0;
    let engineWallMs = 0;
    const includeSecret = options.includeSecret !== false;
    const visibleLimit = Number.isInteger(options.visibleLimit)
        ? Math.max(options.visibleLimit, 1)
        : null;

    console.log(
        `[${correlationId}] ✦ Piston execution started | problem=${problemId} | lang=${language}`
    );

    try {
        // --------------------------------------------------
        // Step 1: Validate language support
        // --------------------------------------------------
        const langKey = (language || "cpp").toLowerCase();
        const langConfig = LANGUAGES[langKey];

        if (!langConfig) {
            console.error(`[${correlationId}] ❌ Unsupported language: ${language}`);
            return {
                status: "SYSTEM_ERROR",
                error: `Unsupported language: ${language}. Supported: ${Object.keys(LANGUAGES).join(", ")}`,
                correlationId,
            };
        }

        console.log(
            `[${correlationId}] Language: ${langConfig.language} v${langConfig.version}`
        );

        // --------------------------------------------------
        // Step 2: Fetch problem details and test cases
        // --------------------------------------------------
        const problemLoadStart = Date.now();
        const problem = await problemModel.getById(problemId);
        problemLoadMs = Date.now() - problemLoadStart;

        if (!problem) {
            console.error(`[${correlationId}] ❌ Problem not found: ${problemId}`);
            return {
                status: "SYSTEM_ERROR",
                error: "Problem not found.",
                correlationId,
            };
        }

        const problemFormat = getProblemFormat(problem);
        const functionName = problem.function_signature
            ? problem.function_signature.split("(")[0].trim()
            : "solution";
        const harness = getHarness(langConfig.language, problemFormat);

        console.log(
            `[${correlationId}] Problem format: ${problemFormat} | function=${functionName}`
        );

        // We fetch ALL test cases but mark secret ones.
        // Secret cases: their input/output is NEVER shown to the user.
        // They only contribute to the pass/fail count.
        // This prevents users from hardcoding solutions for visible tests.
        const testLoadStart = Date.now();
        const testCases = await problemModel.getTestCases(problemId);
        testLoadMs = Date.now() - testLoadStart;

        if (!testCases || testCases.length === 0) {
            console.error(`[${correlationId}] ❌ No test cases for problem ${problemId}`);
            return {
                status: "SYSTEM_ERROR",
                error: "No test cases found for this problem.",
                correlationId,
            };
        }

        // Separate visible and secret test cases
        const visibleCases = testCases
            .filter((tc) => !tc.is_secret)
            .slice(0, visibleLimit || undefined);
        const secretCases = testCases.filter((tc) => tc.is_secret);
        const allCases = includeSecret ? [...visibleCases, ...secretCases] : visibleCases;

        console.log(
            `[${correlationId}] Test cases: ${visibleCases.length} visible + ${includeSecret ? secretCases.length : 0} secret = ${allCases.length} total`
        );

        if (allCases.length === 0) {
            console.error(`[${correlationId}] ❌ No runnable test cases for problem ${problemId}`);
            return {
                status: "SYSTEM_ERROR",
                error: includeSecret
                    ? "No test cases found for this problem."
                    : "No visible test cases found for preview run.",
                correlationId,
            };
        }

        // --------------------------------------------------
        // Step 3: Execute all test cases in parallel batches
        // --------------------------------------------------
        // To avoid overwhelming Piston, we batch Promise.all executions into
        // groups of MAX_CONCURRENT_EXECUTIONS.
        // Each test case is an independent API call to Piston.
        const results = [];
        const engineWallStart = Date.now();
        for (let i = 0; i < allCases.length; i += MAX_CONCURRENT_EXECUTIONS) {
            const batch = allCases.slice(i, i + MAX_CONCURRENT_EXECUTIONS);
            const batchResults = await Promise.all(
                batch.map((testCase) =>
                    executeTestCase(
                        code,
                        langConfig,
                        testCase,
                        correlationId,
                        harness,
                        functionName,
                        problem.function_signature,
                        problemFormat,
                    )
                )
            );
            results.push(...batchResults);
        }
        engineWallMs = Date.now() - engineWallStart;

        // --------------------------------------------------
        // Step 4: Process results
        // --------------------------------------------------
        // Visible results: shown to the user (with input/output details)
        const visibleResults = results
            .slice(0, visibleCases.length)
            .map((r) => ({ ...r, isSecret: false }));

        // Secret results: only contribute to pass/fail count
        const secretResults = includeSecret
            ? results
                .slice(visibleCases.length)
                .map((r) => ({ ...r, isSecret: true }))
            : [];

        const allResults = [...visibleResults, ...secretResults];

        // Calculate statistics
        const testsPassed = allResults.filter((r) => r.passed).length;
        const testsTotal = allResults.length;
        const secretPassed = secretResults.filter((r) => r.passed).length;
        const secretTotal = secretResults.length;

        // Calculate total execution time across all test cases
        const totalTime = allResults.reduce((sum, r) => sum + (r.time || 0), 0);

        // --------------------------------------------------
        // Step 5: Determine overall status
        // --------------------------------------------------
        // Priority order: compilation error > timeout > runtime error > wrong answer > correct
        let overallStatus;

        // Check for compilation errors first (these prevent all test cases)
        if (allResults.some((r) => r.statusId === "COMPILATION_ERROR")) {
            overallStatus = "SYNTAX_ERROR";
        }
        // Check for timeouts
        else if (allResults.some((r) => r.statusId === "TIME_LIMIT_EXCEEDED")) {
            overallStatus = "TIME_LIMIT_EXCEEDED";
        }
        // Check for runtime errors
        else if (allResults.some((r) => r.statusId === "RUNTIME_ERROR")) {
            overallStatus = "RUNTIME_ERROR";
        }
        else if (allResults.some((r) => r.statusId === "SYSTEM_ERROR")) {
            overallStatus = "SYSTEM_ERROR";
        }
        // Check if all tests passed
        else if (testsPassed === testsTotal) {
            overallStatus = "CORRECT";
        }
        // Some tests failed
        else {
            overallStatus = "WRONG_ANSWER";
        }

        const executionTime = (Date.now() - executionStartTime) / 1000;

        console.log(
            `[${correlationId}] ✦ Complete | ${overallStatus} | ${testsPassed}/${testsTotal} passed ` +
            `(${secretPassed}/${secretTotal} secret) | ${executionTime.toFixed(3)}s`
        );

        // --------------------------------------------------
        // Step 6: Return structured response
        // --------------------------------------------------
        return {
            status: overallStatus,
            results: visibleResults,        // Only visible results shown to user
            testsPassed,
            testsTotal,
            secretTestsPassed: secretPassed,
            secretTestsTotal: secretTotal,
            totalTime: executionTime,
            timings: {
                totalMs: Date.now() - executionStartTime,
                problemLoadMs,
                testLoadMs,
                engineWallMs,
                testCount: allResults.length,
                visibleTestCount: visibleResults.length,
                secretTestCount: secretResults.length,
                engine: "piston",
            },
            correlationId,
        };
    } catch (error) {
        const errorMessage = getErrorMessage(error);
        console.error(`[${correlationId}] ❌ Piston execution failed: ${errorMessage}`);

        // Provide helpful error messages for common issues
        if (error.code === "ECONNREFUSED") {
            return {
                status: "SYSTEM_ERROR",
                code: "PISTON_UNAVAILABLE",
                error: "Execution engine is not available. Please ensure Piston is running.",
                correlationId,
            };
        }

        if (error.code === "ETIMEDOUT" || error.code === "ECONNABORTED") {
            return {
                status: "SYSTEM_ERROR",
                code: "PISTON_TIMEOUT",
                error: "Execution engine timed out. Please try again.",
                correlationId,
            };
        }

        return {
            status: "RUNTIME_ERROR",
            error: errorMessage,
            correlationId,
        };
    }
};

// ==============================
// Single Test Case Execution
// ==============================

/**
 * Execute user code against a single test case via Piston.
 *
 * This is called for each test case individually, allowing parallel execution.
 * Each call is a separate HTTP request to the Piston API.
 *
 * For C++, Piston automatically:
 *   1. Writes the source file to a temp directory
 *   2. Compiles it with the appropriate compiler
 *   3. Runs the resulting binary/bytecode
 *   4. Captures stdout, stderr, exit code, time, and memory
 *   5. Cleans up the temp directory
 * @param {string} code - Source code to execute
 * @param {Object} langConfig - { language, version } from LANGUAGES mapping
 * @param {Object} testCase - { input_data, expected_output, is_secret }
 * @param {string} correlationId - Tracing ID for log correlation
 * @returns {Promise<Object>} Single test case result
 */
const executeTestCase = async (
    code,
    langConfig,
    testCase,
    correlationId,
    harness,
    functionName,
    functionSignature,
    problemFormat,
) => {
    try {
        // --------------------------------------------------
        // Normalize expected output for comparison
        // --------------------------------------------------
        // Trim whitespace, normalize line endings, and handle trailing spaces.
        // This ensures fair comparison regardless of output formatting.
        const normalizedExpected = normalizeExpectedOutput(testCase.expected_output);

        // --------------------------------------------------
        // Build the Piston API request
        // --------------------------------------------------
        // Piston accepts complete executable source files. Function-mode
        // submissions still need harness wrapping before execution.
        const executableCode = harness.build(
            code,
            {
                input_data: testCase.input_data,
                expected_output: normalizedExpected,
            },
            functionName,
            functionSignature,
        );

        const request = {
            language: langConfig.language,
            version: langConfig.version,
            files: [
                {
                    name: getFileName(langConfig.language),
                    content: executableCode,
                },
            ],
            stdin: problemFormat === "script" ? formatStdin(testCase.input_data) : "",
            ...EXECUTION_LIMITS,
        };

        // --------------------------------------------------
        // Call Piston API
        // --------------------------------------------------
        const response = await axios.post(`${PISTON_API}/execute`, request, {
            timeout: HTTP_TIMEOUT,
        });

        const result = response.data;

        // --------------------------------------------------
        // Process compilation result
        // --------------------------------------------------
        // A non-zero exit code means compilation failed.
        // This is a fatal error - the code cannot run at all.
        if (result.compile && result.compile.code !== 0) {
            const rawError = result.compile.stderr || result.compile.output || "Compilation failed";
            const sanitized = sanitizeError(rawError, langConfig.language);

            return {
                passed: false,
                statusId: "COMPILATION_ERROR",
                error: sanitized,
                input: testCase.input_data || "",
                output: "",
                expectedOutput: normalizedExpected,
                time: 0,
            };
        }

        // --------------------------------------------------
        // Process runtime result
        // --------------------------------------------------
        if (result.run) {
            const rawOutput = result.run.output || "";
            const output = normalizeOutput(rawOutput);
            const passed = output === normalizedExpected;

            // Runtime error: non-zero exit code with stderr
            if (result.run.code !== 0 && result.run.stderr) {
                const sanitized = sanitizeError(result.run.stderr, langConfig.language);
                return {
                    passed: false,
                    statusId: "RUNTIME_ERROR",
                    error: sanitized,
                    input: testCase.input_data || "",
                    output,
                    expectedOutput: normalizedExpected,
                    time: parseFloat(result.run.time || 0) * 1000, // Convert seconds to ms
                };
            }

            // Non-zero exit without stderr is still a runtime error, not a wrong answer.
            if (result.run.code !== 0) {
                return {
                    passed: false,
                    statusId: "RUNTIME_ERROR",
                    error: `Process exited with code ${result.run.code}.`,
                    input: testCase.input_data || "",
                    output,
                    expectedOutput: normalizedExpected,
                    time: parseFloat(result.run.time || 0) * 1000,
                };
            }

            // Timeout: process was killed by signal
            if (result.run.signal === "SIGKILL" || result.run.signal === "SIGTERM") {
                return {
                    passed: false,
                    statusId: "TIME_LIMIT_EXCEEDED",
                    error: `Execution exceeded the ${EXECUTION_LIMITS.run_timeout / 1000} second time limit.`,
                    input: testCase.input_data || "",
                    output,
                    expectedOutput: normalizedExpected,
                    time: parseFloat(result.run.time || 0) * 1000,
                };
            }

            // Normal execution: compare output to expected
            return {
                passed,
                statusId: passed ? "ACCEPTED" : "WRONG_ANSWER",
                input: testCase.input_data || "",
                output,
                expectedOutput: normalizedExpected,
                time: parseFloat(result.run.time || 0) * 1000,
            };
        }

        // No run result at all (shouldn't happen, but handle gracefully)
        return {
            passed: false,
            statusId: "SYSTEM_ERROR",
            error: "No output received from the execution engine.",
            input: testCase.input_data || "",
            output: "",
            expectedOutput: normalizedExpected,
            time: 0,
        };
    } catch (error) {
        const errorMessage = getErrorMessage(error);
        console.error(
            `[${correlationId}] Test case execution failed: ${errorMessage}`
        );

        // If Piston itself errors (not the user's code)
        return {
            passed: false,
            statusId: "SYSTEM_ERROR",
            error: `Execution engine error: ${errorMessage}`,
            input: testCase.input_data || "",
            output: "",
            expectedOutput: testCase.expected_output || "",
            time: 0,
        };
    }
};

// ==============================
// Output Normalization
// ==============================

/**
 * Normalize program output for comparison with expected output.
 *
 * Handles common formatting differences:
 *   - Trailing whitespace on lines
 *   - Windows vs Unix line endings (\r\n vs \n)
 *   - Leading/trailing blank lines
 *   - Final newline presence/absence
 *
 * This ensures users aren't penalized for minor formatting differences.
 *
 * @param {string} output - Raw program output
 * @returns {string} Normalized output ready for comparison
 */
// normalizeOutput is shared with the isolated C++ runner so providers judge
// whitespace and line endings identically.

// ==============================
// Error Sanitization
// ==============================

/**
 * Sanitize error messages for user display.
 *
 * Removes internal system details that users shouldn't see:
 *   - Temp file paths (/tmp/piston-abc123/main.cpp)
 *   - Internal Piston paths
 *   - Compiler invocation details
 *
 * Also provides C++-specific hints for common errors.
 *
 * @param {string} error - Raw error message from Piston/compiler
 * @param {string} language - Programming language for context
 * @returns {string} Sanitized, user-friendly error message
 */
const sanitizeError = (error, language) => {
    return sanitizeExecutionError(error, { language });
};

// ==============================
// Helper Functions
// ==============================

/**
 * Get the appropriate source file name for a given language.
 * Piston uses the file extension to determine how to compile/run the code.
 *
 * @param {string} language - Piston language identifier.
 * @returns {string} File name with correct extension
 */
const getFileName = (language) => {
    const fileNames = {
        cpp: "solution.cpp",
    };
    return fileNames[language] || "solution.txt";
};

const getProblemFormat = (problem) => {
    if (problem.problem_format) {
        return problem.problem_format;
    }

    return problem.function_signature ? "function" : "script";
};

/**
 * Format stdin from JSON test case input data.
 *
 * Test cases are stored as JSON objects like: {"nums": [2,7,11,15], "target": 9}
 * Piston expects stdin as plain text.
 *
 * This function converts the JSON input into a format the program can read:
 * For simple key-value pairs: values joined by newlines
 * For arrays: each element on its own line
 *
 * Example: {"a": 5, "b": 10} → "5\n10"
 *
 * @param {string} inputData - JSON string from test case
 * @returns {string} Formatted stdin text
 */
// formatStdin is shared with the isolated C++ runner.

const getErrorMessage = (error) => {
    if (!error) return "Unknown error";

    if (error.response?.data) {
        const data = error.response.data;
        if (typeof data === "string") return data;
        if (data.message) return data.message;
        if (data.error) return data.error;

        try {
            return JSON.stringify(data);
        } catch {
            return "Execution engine returned an unreadable error response";
        }
    }

    if (error.message) return error.message;
    if (typeof error === "string") return error;

    try {
        return JSON.stringify(error);
    } catch {
        return "Unknown error";
    }
};

// ==============================
// Exports
// ==============================

module.exports = { run, LANGUAGES };
