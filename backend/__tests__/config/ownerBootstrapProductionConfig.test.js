const { spawnSync } = require("child_process");
const path = require("path");

const configPath = path.resolve(__dirname, "../../config/env.js");
const baseEnv = {
  ...process.env,
  NODE_ENV: "production",
  JWT_SECRET: "production-test-jwt-secret-at-least-32-characters",
  FRONTEND_URL: "https://frontend.example.com",
  EXECUTION_ENGINE: "piston",
  EXECUTION_PROVIDER_ORDER: "piston",
  PISTON_API_URL: "https://runner.example.com/api/v2",
  DB_SSL_ENABLED: "false",
  SUBMISSION_QUEUE_DRIVER: "redis",
  OWNER_BOOTSTRAP_TOKEN: "production-bootstrap-token-at-least-32-characters",
};

describe("production owner bootstrap configuration", () => {
  test("loads a strong temporary backend token and strict rate limit", () => {
    const result = spawnSync(process.execPath, [
      "-e",
      `const c=require(${JSON.stringify(configPath)}); console.log(JSON.stringify({tokenLength:c.registration.ownerBootstrapToken.length,max:c.rateLimit.ownerBootstrap.max,windowMs:c.rateLimit.ownerBootstrap.windowMs}))`,
    ], { env: baseEnv, encoding: "utf8" });
    expect(result.status).toBe(0);
    const line = result.stdout.trim().split(/\r?\n/).pop();
    expect(JSON.parse(line)).toEqual({ tokenLength: 49, max: 5, windowMs: 3600000 });
  });

  test("still rejects the non-durable inline queue in production", () => {
    const result = spawnSync(process.execPath, ["-e", `require(${JSON.stringify(configPath)})`], {
      env: { ...baseEnv, SUBMISSION_QUEUE_DRIVER: "inline" },
      encoding: "utf8",
    });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("SUBMISSION_QUEUE_DRIVER must be redis in production");
  });
});
