jest.mock("axios");
jest.mock("../../models/problemModel", () => ({
  getById: jest.fn(),
  getTestCases: jest.fn(),
}));

const axios = require("axios");
const problemModel = require("../../models/problemModel");
const problemExecutionCache = require("../../services/problemExecutionCache");
const isolatedCppProvider = require("../../execution_engine/providers/isolatedCppProvider");

describe("isolatedCppProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    problemExecutionCache.clear();
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    console.warn.mockRestore();
  });

  it("sends problem metadata and selected test cases to the isolated runner", async () => {
    problemModel.getById.mockResolvedValue({
      problem_id: 1,
      problem_format: "function",
      function_signature: "add(int a, int b)",
    });
    problemModel.getTestCases.mockResolvedValue([
      {
        input_data: '{"a":2,"b":3}',
        expected_output: "5",
        is_secret: false,
      },
      {
        input_data: '{"a":10,"b":7}',
        expected_output: "17",
        is_secret: true,
      },
    ]);
    axios.post.mockResolvedValue({
      data: {
        status: "CORRECT",
        results: [{ passed: true }],
        testsPassed: 2,
        testsTotal: 2,
        secretTestsPassed: 1,
        secretTestsTotal: 1,
        totalTime: 0.12,
        correlationId: "runner-correlation",
      },
    });

    const result = await isolatedCppProvider.run({
      code: "int add(int a, int b) { return a + b; }",
      problemId: 1,
      language: "cpp",
      options: {},
    });

    expect(result.status).toBe("CORRECT");
    expect(result.engine).toBe("isolated_cpp");
    expect(result.provider).toBe("isolatedCppProvider");
    expect(axios.post).toHaveBeenCalledTimes(1);

    const request = axios.post.mock.calls[0][1];
    expect(request.problem).toEqual({
      problemId: 1,
      problemFormat: "function",
      functionSignature: "add(int a, int b)",
    });
    expect(request.testCases).toHaveLength(2);
    expect(request.correlationId).toEqual(expect.any(String));
  });

  it("excludes secret tests for preview runs", async () => {
    problemModel.getById.mockResolvedValue({
      problem_id: 1,
      problem_format: "script",
      function_signature: null,
    });
    problemModel.getTestCases.mockResolvedValue([
      {
        input_data: '{"n":1}',
        expected_output: "1",
        is_secret: false,
      },
      {
        input_data: '{"n":2}',
        expected_output: "2",
        is_secret: false,
      },
      {
        input_data: '{"n":99}',
        expected_output: "99",
        is_secret: true,
      },
    ]);
    axios.post.mockResolvedValue({
      data: {
        status: "CORRECT",
        results: [],
        testsPassed: 1,
        testsTotal: 1,
      },
    });

    await isolatedCppProvider.run({
      code: "int main() { return 0; }",
      problemId: 1,
      language: "cpp",
      options: {
        includeSecret: false,
        visibleLimit: 1,
      },
    });

    const request = axios.post.mock.calls[0][1];
    expect(request.testCases).toEqual([
      {
        input_data: '{"n":1}',
        expected_output: "1",
        is_secret: false,
      },
    ]);
  });

  it("returns an availability code when the isolated runner cannot be reached", async () => {
    problemModel.getById.mockResolvedValue({
      problem_id: 1,
      problem_format: "script",
      function_signature: null,
    });
    problemModel.getTestCases.mockResolvedValue([
      {
        input_data: "{}",
        expected_output: "",
        is_secret: false,
      },
    ]);
    axios.post.mockRejectedValue(Object.assign(new Error("connect ECONNREFUSED"), {
      code: "ECONNREFUSED",
    }));

    const result = await isolatedCppProvider.run({
      code: "int main() { return 0; }",
      problemId: 1,
      language: "cpp",
      options: {},
    });

    expect(result.status).toBe("SYSTEM_ERROR");
    expect(result.code).toBe("ISOLATED_CPP_UNAVAILABLE");
    expect(result.error).toBe("Execution engine is temporarily unavailable. Please try again shortly.");
  });

  it("does not classify problem load failures as provider availability failures", async () => {
    problemModel.getById.mockRejectedValue(new Error("database unavailable"));

    const result = await isolatedCppProvider.run({
      code: "int main() { return 0; }",
      problemId: 1,
      language: "cpp",
      options: {},
    });

    expect(result.status).toBe("SYSTEM_ERROR");
    expect(result.code).toBe("PROBLEM_LOAD_FAILED");
    expect(axios.post).not.toHaveBeenCalled();
  });
});
