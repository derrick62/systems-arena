/**
 * authMiddleware.test.js
 * ----------------------
 * Tests for the JWT authentication middleware.
 *
 * Test cases:
 *   ✓ Returns 401 when no Authorization header present
 *   ✓ Returns 401 when token format is invalid
 *   ✓ Returns 401 when token is expired
 *   ✓ Returns 401 when token signature is invalid
 *   ✓ Calls next() when token is valid
 *   ✓ Attaches decoded user to req.user on success
 */

const authMiddleware = require("../../middleware/authMiddleware");
const jwt = require("../../config/jwt");
const db = require("../../config/database");
const { mockRequest, mockResponse, mockNext } = require("../helpers/setup");

// Mock the JWT config to use a consistent test secret
jest.mock("../../config/jwt", () => ({
  verifyToken: jest.fn(),
  SECRET_KEY: "test_secret",
  EXPIRES_IN: "1h",
}));

jest.mock("../../config/database", () => ({
  query: jest.fn(),
}));

describe("Auth Middleware", () => {
  let req, res, next;

  beforeEach(() => {
    req = mockRequest();
    res = mockResponse();
    next = mockNext();
    jest.clearAllMocks();
    db.query.mockResolvedValue([
      [
        {
          disabled_at: null,
          is_admin: 0,
          admin_role: "user",
          auth_version: 0,
        },
      ],
    ]);
  });

  describe("Missing or Invalid Token", () => {
    test("returns 401 when no Authorization header is present", async () => {
      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: "NO_TOKEN",
        }),
      );
      expect(next).not.toHaveBeenCalled();
    });

    test("returns 401 when Authorization header is empty", async () => {
      req.headers.authorization = "";

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    test("returns 401 when token format is invalid (no Bearer prefix)", async () => {
      req.headers.authorization = "token123withoutbearer";

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: "INVALID_FORMAT",
        }),
      );
    });

    test("returns 401 when token format is invalid (wrong prefix)", async () => {
      req.headers.authorization = "Basic sometoken";

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: "INVALID_FORMAT",
        }),
      );
    });

    test("returns 401 when token has too many parts", async () => {
      req.headers.authorization = "Bearer token extra";

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
    });
  });

  describe("Token Verification", () => {
    test("returns 401 when token has expired", async () => {
      req.headers.authorization = "Bearer expiredtoken";
      const error = new Error("jwt expired");
      error.name = "TokenExpiredError";
      jwt.verifyToken.mockImplementation(() => {
        throw error;
      });

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: "TOKEN_EXPIRED",
        }),
      );
    });

    test("returns 401 when token signature is invalid", async () => {
      req.headers.authorization = "Bearer invalidtoken";
      const error = new Error("invalid signature");
      error.name = "JsonWebTokenError";
      jwt.verifyToken.mockImplementation(() => {
        throw error;
      });

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: "TOKEN_INVALID",
        }),
      );
    });

    test("returns 401 for unknown JWT errors", async () => {
      req.headers.authorization = "Bearer badtoken";
      const error = new Error("unknown error");
      error.name = "UnknownError";
      jwt.verifyToken.mockImplementation(() => {
        throw error;
      });

      await authMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: "AUTH_FAILED",
        }),
      );
    });
  });

  describe("Successful Authentication", () => {
    test("calls next() when token is valid", async () => {
      req.headers.authorization = "Bearer validtoken";
      const decodedPayload = { userId: 1, username: "testuser" };
      jwt.verifyToken.mockReturnValue(decodedPayload);

      await authMiddleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    test("attaches decoded user to req.user", async () => {
      req.headers.authorization = "Bearer validtoken";
      const decodedPayload = { userId: 42, username: "player42", auth_version: 0 };
      jwt.verifyToken.mockReturnValue(decodedPayload);

      await authMiddleware(req, res, next);

      expect(req.user).toEqual(
        expect.objectContaining({
          userId: 42,
          username: "player42",
          is_admin: false,
          admin_role: "user",
          auth_version: 0,
        }),
      );
      expect(req.user.userId).toBe(42);
    });
  });
});
