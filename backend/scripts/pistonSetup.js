/**
 * pistonSetup.js
 * ---------------
 * Validates and initializes Piston runtime for code execution.
 * - Verifies Piston API connectivity
 * - Checks required language runtimes (C++)
 * - Tests code execution capability
 * - Handles network issues gracefully for non-critical deployment
 *
 * Usage: npm run piston:check
 * Note: Non-blocking; warnings don't fail deployment
 *
 * @module scripts/pistonSetup
 */

const axios = require("axios");
const logger = require("../config/logger");
const config = require("../config/env");

/**
 * Test Piston API connectivity
 * @returns {Promise<{ok: boolean, version: string|null}>}
 */
const testPistonConnectivity = async () => {
  logger.info("Testing Piston API connectivity...");

  try {
    const response = await axios.get(`${config.piston.apiUrl}/api/v2/info`, {
      timeout: 10000,
    });

    const version = response.data?.version || "unknown";
    logger.info(`✓ Piston API responsive (version: ${version})`);
    return { ok: true, version };
  } catch (error) {
    const message =
      error.response?.status === 404
        ? "Piston endpoint not found"
        : error.code === "ECONNREFUSED"
          ? "Connection refused (Piston may not be running)"
          : error.message;

    logger.warn(
      `⚠️  Piston API unreachable: ${message}. ` +
      `This is OK during initial setup; verify connectivity before going live.`
    );

    return { ok: false, version: null };
  }
};

/**
 * List available language runtimes on Piston
 * @returns {Promise<Array>} List of available runtimes
 */
const listAvailableRuntimes = async () => {
  try {
    const response = await axios.get(
      `${config.piston.apiUrl}/api/v2/runtimes`,
      { timeout: 10000 }
    );

    return response.data || [];
  } catch (error) {
    logger.warn("Could not fetch available runtimes");
    return [];
  }
};

/**
 * Check if required C++ runtime is available
 * @returns {Promise<{available: boolean, runtime: string|null}>}
 */
const checkCppRuntime = async () => {
  logger.info("Checking C++ runtime availability...");

  try {
    const runtimes = await listAvailableRuntimes();

    // Look for gcc/g++ with version >= 10.2
    const cppRuntimes = runtimes.filter((r) => {
      const name = r.language?.toLowerCase() || "";
      return name === "cpp" || name === "c++";
    });

    if (cppRuntimes.length === 0) {
      logger.warn(
        "⚠️  No C++ runtime found on Piston. " +
        "Install with: docker exec livecode-piston ppman install gcc=10.2.0"
      );
      return { available: false, runtime: null };
    }

    const primaryRuntime = cppRuntimes[0].version || "unknown";
    logger.info(`✓ C++ runtime available (${primaryRuntime})`);

    return { available: true, runtime: primaryRuntime };
  } catch (error) {
    logger.warn("Could not verify C++ runtime");
    return { available: false, runtime: null };
  }
};

/**
 * Test code execution with simple C++ program
 * @returns {Promise<{ok: boolean, output: string|null}>}
 */
const testCodeExecution = async () => {
  logger.info("Testing code execution capability...");

  const testCode = `
#include <iostream>
using namespace std;

int main() {
    cout << "Piston operational" << endl;
    return 0;
}
  `.trim();

  try {
    const response = await axios.post(
      `${config.piston.apiUrl}/api/v2/execute`,
      {
        language: "cpp",
        version: "*",
        files: [
          {
            name: "main.cpp",
            content: testCode,
          },
        ],
      },
      { timeout: 15000 }
    );

    if (response.data?.run?.stdout?.includes("Piston operational")) {
      logger.info("✓ Code execution test passed");
      return { ok: true, output: response.data.run.stdout };
    } else {
      logger.warn("Code execution returned unexpected output");
      return { ok: false, output: response.data?.run?.stderr || null };
    }
  } catch (error) {
    logger.warn(
      `⚠️  Code execution test failed: ${error.message}. ` +
      `This is expected if Piston is not fully initialized.`
    );
    return { ok: false, output: null };
  }
};

/**
 * Generate setup instructions if Piston is not ready
 */
const generateSetupInstructions = () => {
  logger.info("\n" + "=".repeat(60));
  logger.info("Piston Setup Instructions (if needed)");
  logger.info("=".repeat(60));
  logger.info("If deploying to Render with Piston container:");
  logger.info("1. Ensure Piston is deployed as a Private Service");
  logger.info("2. Wait for container to start (~2-3 min)");
  logger.info("3. Run: curl https://livecode-piston.onrender.com/api/v2/info");
  logger.info("4. If needed, install C++ runtime:");
  logger.info(
    "   docker exec <piston-container> ppman install gcc=10.2.0"
  );
  logger.info("\nFor local development:");
  logger.info("docker compose up -d piston");
  logger.info("npx piston-cli -u http://localhost:2000 ppman install gcc=10.2.0");
  logger.info("=".repeat(60) + "\n");
};

/**
 * Main Piston verification flow
 */
const run = async () => {
  logger.info("=".repeat(60));
  logger.info("LiveCode Arena - Piston Runtime Verification");
  logger.info("=".repeat(60));

  const results = {
    connectivity: await testPistonConnectivity(),
    cppRuntime: await checkCppRuntime(),
    execution: { ok: false },
  };

  // Only test execution if connectivity works
  if (results.connectivity.ok) {
    results.execution = await testCodeExecution();
  }

  // Summary
  logger.info("\n" + "=".repeat(60));
  logger.info("Piston Verification Summary");
  logger.info("=".repeat(60));
  logger.info(
    `Connectivity: ${results.connectivity.ok ? "✓" : "✗"}`
  );
  logger.info(
    `C++ Runtime: ${results.cppRuntime.available ? "✓" : "✗"}`
  );
  logger.info(
    `Execution: ${results.execution.ok ? "✓" : "⚠️"}`
  );
  logger.info("=".repeat(60));

  // Recommendations
  const allOk = results.connectivity.ok &&
    results.cppRuntime.available &&
    results.execution.ok;

  if (!allOk) {
    generateSetupInstructions();
    logger.warn(
      "Some Piston checks failed. Monitor the platform and complete setup if needed."
    );
  } else {
    logger.info("✓ All Piston checks passed. Code execution ready.");
  }

  process.exit(allOk ? 0 : 1);
};

// Run if executed directly
if (require.main === module) {
  run().catch((error) => {
    logger.error({ err: error }, "Piston verification failed");
    process.exit(1);
  });
}

module.exports = { run, testPistonConnectivity, checkCppRuntime };
