const {
  buildMultiCaseFunctionSource,
  getFunctionName,
} = require("../../../shared/execution/cppFunctionHarness");

const buildExecutableSource = ({ code, problem, testCases }) => {
  const problemFormat = problem.problemFormat || problem.problem_format || "function";

  if (problemFormat === "script") {
    return code;
  }

  return buildMultiCaseFunctionSource({
    userCode: code,
    functionSignature: problem.functionSignature || problem.function_signature || "",
    testCases,
  });
};

module.exports = {
  buildExecutableSource,
  getFunctionName,
};
