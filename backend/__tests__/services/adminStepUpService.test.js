jest.mock("bcryptjs", () => ({
  compare: jest.fn(),
}));

jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

jest.mock("../../config/jwt", () => ({
  signToken: jest.fn(),
  verifyToken: jest.fn(),
}));

const bcrypt = require("bcryptjs");
const db = require("../../config/database");
const jwt = require("../../config/jwt");
const adminStepUpService = require("../../services/adminStepUpService");

const createReq = ({ token, user = { userId: 7, auth_version: 2 } } = {}) => ({
  headers: token ? { "x-admin-step-up-token": token } : {},
  body: {},
  query: {},
  user,
});

describe("adminStepUpService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("requires a step-up token for protected admin actions", () => {
    const req = createReq();

    expect(() => adminStepUpService.verifyStepUpToken(req)).toThrow(
      "Confirm your password before performing this sensitive admin action.",
    );
  });

  test("accepts a valid step-up token tied to the current admin session", () => {
    const req = createReq({ token: "step-token" });
    jwt.verifyToken.mockReturnValue({
      purpose: "admin_step_up",
      userId: 7,
      auth_version: 2,
      admin_role: "owner",
    });

    adminStepUpService.verifyStepUpToken(req);

    expect(req.adminStepUp).toEqual({
      userId: 7,
      adminRole: "owner",
      authVersion: 2,
    });
  });

  test("rejects step-up tokens for another user", () => {
    const req = createReq({ token: "other-user-token" });
    jwt.verifyToken.mockReturnValue({
      purpose: "admin_step_up",
      userId: 8,
      auth_version: 2,
    });

    expect(() => adminStepUpService.verifyStepUpToken(req)).toThrow(
      "Admin confirmation is no longer valid.",
    );
  });

  test("rejects stale step-up tokens after auth version changes", () => {
    const req = createReq({ token: "stale-token" });
    jwt.verifyToken.mockReturnValue({
      purpose: "admin_step_up",
      userId: 7,
      auth_version: 1,
    });

    expect(() => adminStepUpService.verifyStepUpToken(req)).toThrow(
      "Admin confirmation is no longer valid.",
    );
  });

  test("issues a scoped step-up token after password confirmation", async () => {
    db.query.mockResolvedValue([
      [
        {
          user_id: 7,
          password: "hash",
          disabled_at: null,
          is_admin: 1,
          admin_role: "owner",
          auth_version: 2,
        },
      ],
    ]);
    bcrypt.compare.mockResolvedValue(true);
    jwt.signToken.mockReturnValue("signed-step-token");

    const result = await adminStepUpService.verifyPasswordAndIssueToken({
      userId: 7,
      password: "AdminPass!123",
      authVersion: 2,
    });

    expect(bcrypt.compare).toHaveBeenCalledWith("AdminPass!123", "hash");
    expect(jwt.signToken).toHaveBeenCalledWith(
      {
        purpose: "admin_step_up",
        userId: 7,
        admin_role: "owner",
        auth_version: 2,
      },
      { expiresIn: expect.any(String) },
    );
    expect(result.token).toBe("signed-step-token");
  });

  test("rejects invalid password confirmation", async () => {
    db.query.mockResolvedValue([
      [
        {
          user_id: 7,
          password: "hash",
          disabled_at: null,
          is_admin: 1,
          admin_role: "owner",
          auth_version: 2,
        },
      ],
    ]);
    bcrypt.compare.mockResolvedValue(false);

    await expect(
      adminStepUpService.verifyPasswordAndIssueToken({
        userId: 7,
        password: "wrong",
        authVersion: 2,
      }),
    ).rejects.toThrow("Password confirmation failed.");
  });
});
