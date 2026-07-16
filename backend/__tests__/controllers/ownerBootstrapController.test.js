jest.mock("../../services/ownerBootstrapService", () => ({ createInitialOwner: jest.fn() }));

const service = require("../../services/ownerBootstrapService");
const authController = require("../../controllers/authController");
const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

describe("owner bootstrap controller", () => {
  test("returns a minimal owner identity without a login token", async () => {
    const req = mockRequest({
      body: {
        username: "initial_owner",
        email: "owner@example.com",
        password: "StrongPassword1",
        ownerBootstrapToken: "bootstrap-token-at-least-32-characters",
        legalAccepted: true,
      },
    });
    const res = mockResponse();
    const next = mockNext();
    service.createInitialOwner.mockResolvedValue({
      user: { user_id: 1, username: "initial_owner", email: "owner@example.com", is_admin: true, admin_role: "owner" },
    });

    await authController.bootstrapOwner(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    const body = res.json.mock.calls[0][0];
    expect(body.data.user).toMatchObject({ is_admin: true, admin_role: "owner" });
    expect(body).not.toHaveProperty("token");
    expect(JSON.stringify(body)).not.toContain("StrongPassword1");
    expect(JSON.stringify(body)).not.toContain("bootstrap-token-at-least-32-characters");
  });

  test("passes service failures to the error handler", async () => {
    const req = mockRequest({ body: {} });
    const res = mockResponse();
    const next = mockNext();
    const error = Object.assign(new Error("already exists"), { errorCode: "OWNER_ALREADY_EXISTS" });
    service.createInitialOwner.mockRejectedValue(error);
    await authController.bootstrapOwner(req, res, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
