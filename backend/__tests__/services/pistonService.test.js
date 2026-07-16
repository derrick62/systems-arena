jest.mock("axios");
jest.mock("../../models/problemModel", () => ({
  getById: jest.fn(),
  getTestCases: jest.fn(),
}));

const axios = require("axios");
const problemModel = require("../../models/problemModel");
const pistonService = require("../../execution_engine/pistonService");

describe("pistonService", () => {
  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    console.log.mockRestore();
    console.error.mockRestore();
  });

  it("wraps C++ function submissions with the problem harness before execution", async () => {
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
    ]);
    axios.post.mockResolvedValue({
      data: {
        run: {
          code: 0,
          output: "5\n",
          stderr: "",
          time: "0.001",
        },
      },
    });

    const result = await pistonService.run("int add(int a, int b) { return a + b; }", 1, "cpp");

    expect(result.status).toBe("CORRECT");
    expect(axios.post).toHaveBeenCalledTimes(1);

    const request = axios.post.mock.calls[0][1];
    expect(request.files[0].content).toContain("int add(int a, int b)");
    expect(request.files[0].content).toContain("int main()");
    expect(request.files[0].content).toContain("auto result = add(2, 3);");
    expect(request.stdin).toBe("");
  });

  it("surfaces non-Error Piston failures with a useful system status", async () => {
    problemModel.getById.mockResolvedValue({
      problem_id: 1,
      problem_format: "script",
      function_signature: null,
    });
    problemModel.getTestCases.mockResolvedValue([
      {
        input_data: "{}",
        expected_output: "ok",
        is_secret: false,
      },
    ]);
    axios.post.mockRejectedValue({ response: { data: { message: "runtime not installed" } } });

    const result = await pistonService.run('int main() { return 0; }', 1, "cpp");

    expect(result.status).toBe("SYSTEM_ERROR");
    expect(result.results[0].error).toBe("Execution engine error: runtime not installed");
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("Test case execution failed: runtime not installed"),
    );
  });

  it("treats problems without a function signature as script submissions", async () => {
    problemModel.getById.mockResolvedValue({
      problem_id: 75,
      problem_format: undefined,
      function_signature: undefined,
    });
    problemModel.getTestCases.mockResolvedValue([
      {
        input_data: '{"n":5}',
        expected_output: "15",
        is_secret: false,
      },
    ]);
    axios.post.mockResolvedValue({
      data: {
        run: {
          code: 0,
          output: "15",
          stderr: "",
          time: "0.001",
        },
      },
    });

    const result = await pistonService.run(
      "#include <iostream>\nint main(){ int n; std::cin >> n; std::cout << 15; }",
      75,
      "cpp",
    );

    expect(result.status).toBe("CORRECT");

    const request = axios.post.mock.calls[0][1];
    expect(request.files[0].content).toContain("int main()");
    expect(request.files[0].content).not.toContain("auto result = solution(");
    expect(request.stdin).toBe("5");
  });
});
