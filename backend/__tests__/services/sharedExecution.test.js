const backendCppFunctionHarness = require("../../execution_engine/harnesses/cpp/function");
const {
  normalizeExpectedOutput,
  normalizeOutput,
  formatStdin,
} = require("../../shared/execution/normalize.js");
const {
  buildMultiCaseFunctionSource: buildSharedMultiCaseFunctionSource,
} = require("../../shared/execution/cppFunctionHarness.js");

describe("shared execution helpers", () => {
  it("uses the same C++ function invocation rules for backend and runner harnesses", () => {
    const testCase = {
      input_data: '{"a":2,"b":3}',
      expected_output: "5",
    };

    const backendSource = backendCppFunctionHarness.build(
      "int add(int a, int b) { return a + b; }",
      testCase,
      "add",
      "add(int a, int b)",
    );
    const runnerSource = buildSharedMultiCaseFunctionSource({
      userCode: "int add(int a, int b) { return a + b; }",
      functionSignature: "add(int a, int b)",
      testCases: [testCase],
    });

    expect(backendSource).toContain("auto result = add(2, 3);");
    expect(runnerSource).toContain("auto result = add(2, 3);");
    expect(backendSource).toContain("printResult(result);");
    expect(runnerSource).toContain("printResult(result);");
  });

  it("normalizes expected output, stdout, and stdin consistently", () => {
    expect(normalizeExpectedOutput('{"answer":[1,2]}')).toBe('{"answer":[1,2]}');
    expect(normalizeOutput("  ok  \r\n")).toBe("ok");
    expect(formatStdin('{"a":2,"b":[3,4]}')).toBe("2\n[3,4]");
  });
});
