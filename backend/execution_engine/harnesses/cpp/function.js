/**
 * C++ Function Mode Harness
 * --------------------------
 * Provides default boilerplate for C++ function-mode problems.
 *
 * The student writes a complete function definition.
 * This harness provides:
 *   - Standard library includes
 *   - Namespace declaration
 *   - main() function with automatic test harness
 */

const {
    buildSingleCaseFunctionSource,
} = require("../../../shared/execution/cppFunctionHarness.js");

exports.build = (userCode, testCase, functionName, functionSignature) => {
    return buildSingleCaseFunctionSource({
        userCode,
        testCase,
        functionName,
        functionSignature,
    });
};
