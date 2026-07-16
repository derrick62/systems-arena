describe("authentication rate-limit keys", () => {
  beforeEach(() => {
    jest.resetModules();
    process.env.NODE_ENV = "test";
  });

  test("separates users on one network without exposing their identifier", () => {
    const { credentialRateLimitKey } = require("../../middleware/rateLimiter");
    const first = credentialRateLimitKey({ ip: "203.0.113.4", body: { email: "ONE@example.com" } });
    const same = credentialRateLimitKey({ ip: "203.0.113.4", body: { email: "one@example.com" } });
    const second = credentialRateLimitKey({ ip: "203.0.113.4", body: { email: "two@example.com" } });

    expect(first).toBe(same);
    expect(first).not.toBe(second);
    expect(first).not.toContain("example.com");
  });

  test("keeps the same credential separate across networks", () => {
    const { credentialRateLimitKey } = require("../../middleware/rateLimiter");
    const first = credentialRateLimitKey({ ip: "203.0.113.4", body: { username: "learner" } });
    const second = credentialRateLimitKey({ ip: "203.0.113.5", body: { username: "learner" } });
    expect(first).not.toBe(second);
  });
});
