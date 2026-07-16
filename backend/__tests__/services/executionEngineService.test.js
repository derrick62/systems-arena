jest.mock("../../execution_engine/providers/pistonProvider", () => ({
  engine: "piston",
  provider: "pistonProvider",
  run: jest.fn(),
}));

jest.mock("../../execution_engine/providers/isolatedCppProvider", () => ({
  engine: "isolated_cpp",
  provider: "isolatedCppProvider",
  run: jest.fn(),
}));

jest.mock("../../execution_engine/providers/nativeCppProvider", () => ({
  engine: "native_cpp",
  provider: "nativeCppProvider",
  run: jest.fn(),
}));

const config = require("../../config/env");
const pistonProvider = require("../../execution_engine/providers/pistonProvider");
const isolatedCppProvider = require("../../execution_engine/providers/isolatedCppProvider");
const nativeCppProvider = require("../../execution_engine/providers/nativeCppProvider");
const executionEngine = require("../../services/executionEngineService");

describe("executionEngineService", () => {
  const originalExecution = { ...config.execution };

  beforeEach(() => {
    config.execution.engine = "piston";
    config.execution.providerOrder = ["piston", "isolated_cpp", "native_cpp"];
    config.execution.allowNativeCppRunner = false;
    config.execution.supportedLanguages = ["cpp"];
  });

  afterEach(() => {
    jest.clearAllMocks();
    config.execution.engine = originalExecution.engine;
    config.execution.providerOrder = originalExecution.providerOrder;
    config.execution.allowNativeCppRunner = originalExecution.allowNativeCppRunner;
    config.execution.supportedLanguages = originalExecution.supportedLanguages;
  });

  it("routes explicit piston mode to the Piston provider", async () => {
    pistonProvider.run.mockResolvedValue({
      status: "CORRECT",
      results: [],
      timings: { engine: "piston" },
    });

    const result = await executionEngine.run("code", 1, "cpp", 7, { includeSecret: false });

    expect(result.status).toBe("CORRECT");
    expect(pistonProvider.run).toHaveBeenCalledWith({
      code: "code",
      problemId: 1,
      language: "cpp",
      userId: 7,
      options: { includeSecret: false },
    });
    expect(isolatedCppProvider.run).not.toHaveBeenCalled();
  });

  it("falls back in auto mode only for provider availability failures", async () => {
    config.execution.engine = "auto";
    pistonProvider.run.mockResolvedValue({
      status: "SYSTEM_ERROR",
      code: "PISTON_UNAVAILABLE",
      provider: "pistonProvider",
    });
    isolatedCppProvider.run.mockResolvedValue({
      status: "CORRECT",
      provider: "isolatedCppProvider",
      timings: { engine: "isolated_cpp" },
    });

    const result = await executionEngine.run("code", 1, "cpp");

    expect(result.status).toBe("CORRECT");
    expect(pistonProvider.run).toHaveBeenCalledTimes(1);
    expect(isolatedCppProvider.run).toHaveBeenCalledTimes(1);
    expect(result.timings.attempts).toEqual([
      {
        engine: "piston",
        provider: "pistonProvider",
        status: "SYSTEM_ERROR",
        code: "PISTON_UNAVAILABLE",
      },
      {
        engine: "isolated_cpp",
        provider: "isolatedCppProvider",
        status: "CORRECT",
        code: null,
      },
    ]);
  });

  it("does not fall back when the selected provider returns a user-code failure", async () => {
    config.execution.engine = "auto";
    pistonProvider.run.mockResolvedValue({
      status: "SYNTAX_ERROR",
      code: null,
      provider: "pistonProvider",
      error: "expected ';'",
    });

    const result = await executionEngine.run("code", 1, "cpp");

    expect(result.status).toBe("SYNTAX_ERROR");
    expect(isolatedCppProvider.run).not.toHaveBeenCalled();
    expect(nativeCppProvider.run).not.toHaveBeenCalled();
  });

  it("returns a graceful system error when every auto provider is unavailable", async () => {
    config.execution.engine = "auto";
    pistonProvider.run.mockResolvedValue({
      status: "SYSTEM_ERROR",
      code: "PISTON_TIMEOUT",
      provider: "pistonProvider",
    });
    isolatedCppProvider.run.mockResolvedValue({
      status: "SYSTEM_ERROR",
      code: "ISOLATED_CPP_UNAVAILABLE",
      provider: "isolatedCppProvider",
    });
    nativeCppProvider.run.mockResolvedValue({
      status: "SYSTEM_ERROR",
      code: "NATIVE_CPP_DISABLED",
      provider: "nativeCppProvider",
    });

    const result = await executionEngine.run("code", 1, "cpp");

    expect(result.status).toBe("SYSTEM_ERROR");
    expect(result.code).toBe("NO_EXECUTION_PROVIDER_AVAILABLE");
    expect(result.message).toBe("Execution engine is temporarily unavailable. Please try again shortly.");
  });

  it("normalizes legacy local_cpp mode to native_cpp", () => {
    config.execution.engine = "local_cpp";

    expect(executionEngine.getProviderSequence()).toEqual(["native_cpp"]);
  });
});
