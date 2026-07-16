jest.mock("../../execution_engine/cppRunner", () => ({
  run: jest.fn(),
}));

const config = require("../../config/env");
const cppRunner = require("../../execution_engine/cppRunner");
const nativeCppProvider = require("../../execution_engine/providers/nativeCppProvider");

describe("nativeCppProvider", () => {
  const originalExecution = { ...config.execution };
  const originalIsProduction = config.isProduction;

  beforeEach(() => {
    jest.clearAllMocks();
    config.execution.allowNativeCppRunner = false;
    config.execution.allowNativeCppRunnerInProduction = false;
    config.isProduction = false;
  });

  afterEach(() => {
    config.execution.allowNativeCppRunner = originalExecution.allowNativeCppRunner;
    config.execution.allowNativeCppRunnerInProduction =
      originalExecution.allowNativeCppRunnerInProduction;
    config.isProduction = originalIsProduction;
  });

  it("blocks native C++ execution by default", async () => {
    const result = await nativeCppProvider.run({
      code: "int main() { return 0; }",
      problemId: 1,
      language: "cpp",
      userId: 7,
      options: {},
    });

    expect(result.status).toBe("SYSTEM_ERROR");
    expect(result.code).toBe("NATIVE_CPP_DISABLED");
    expect(cppRunner.run).not.toHaveBeenCalled();
  });

  it("allows native C++ in development when explicitly enabled", async () => {
    config.execution.allowNativeCppRunner = true;
    cppRunner.run.mockResolvedValue({
      status: "CORRECT",
      results: [],
      timings: {},
    });

    const result = await nativeCppProvider.run({
      code: "int main() { return 0; }",
      problemId: 1,
      language: "cpp",
      userId: 7,
      options: { includeSecret: false },
    });

    expect(result.status).toBe("CORRECT");
    expect(result.engine).toBe("native_cpp");
    expect(cppRunner.run).toHaveBeenCalledWith(
      "int main() { return 0; }",
      1,
      7,
      { includeSecret: false },
    );
  });

  it("blocks native C++ in production unless break-glass override is enabled", async () => {
    config.isProduction = true;
    config.execution.allowNativeCppRunner = true;

    const result = await nativeCppProvider.run({
      code: "int main() { return 0; }",
      problemId: 1,
      language: "cpp",
      userId: 7,
      options: {},
    });

    expect(result.status).toBe("SYSTEM_ERROR");
    expect(result.code).toBe("NATIVE_CPP_DISABLED");
    expect(cppRunner.run).not.toHaveBeenCalled();
  });

  it("allows production native C++ only with both explicit flags", async () => {
    config.isProduction = true;
    config.execution.allowNativeCppRunner = true;
    config.execution.allowNativeCppRunnerInProduction = true;
    cppRunner.run.mockResolvedValue({
      status: "CORRECT",
      results: [],
      timings: {},
    });

    const result = await nativeCppProvider.run({
      code: "int main() { return 0; }",
      problemId: 1,
      language: "cpp",
      userId: 7,
      options: {},
    });

    expect(result.status).toBe("CORRECT");
    expect(cppRunner.run).toHaveBeenCalledTimes(1);
  });
});
