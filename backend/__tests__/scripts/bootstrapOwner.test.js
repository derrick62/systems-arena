const { parseApiUrl, postBootstrap } = require("../../scripts/bootstrapOwner");

describe("owner bootstrap CLI", () => {
  test("allows HTTP only for local targets", () => {
    expect(parseApiUrl(["--api-url", "http://localhost:5000/path"])).toBe("http://localhost:5000");
    expect(() => parseApiUrl(["--api-url", "http://example.com"])).toThrow("must use HTTPS");
    expect(parseApiUrl(["--api-url", "https://api.example.com/"])).toBe("https://api.example.com");
  });

  test("posts only to the dedicated endpoint", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { user: { admin_role: "owner" } } }),
    });
    const payload = { username: "owner", password: "Secret1", ownerBootstrapToken: "token" };
    await postBootstrap({ apiUrl: "https://api.example.com", payload, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.example.com/api/auth/bootstrap-owner",
      expect.objectContaining({ method: "POST", body: JSON.stringify(payload) }),
    );
  });

  test("returns safe backend failures without adding secrets to the message", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: "OWNER_ALREADY_EXISTS", message: "Initial owner setup has already been completed." }),
    });
    await expect(postBootstrap({ apiUrl: "https://api.example.com", payload: {}, fetchImpl })).rejects.toMatchObject({
      code: "OWNER_ALREADY_EXISTS",
      message: "Initial owner setup has already been completed.",
    });
  });
});
