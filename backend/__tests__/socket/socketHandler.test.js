/**
 * socketHandler.test.js
 * ---------------------
 * Tests Socket.io authentication helpers.
 */

jest.mock("../../config/jwt", () => ({
  verifyToken: jest.fn(),
}));

jest.mock("../../services/lobbyService", () => ({}));
jest.mock("../../services/matchmakingService", () => ({}));
jest.mock("../../services/roundService", () => ({}));
jest.mock("../../services/sessionService", () => ({}));
jest.mock("../../services/legalDocumentService", () => ({
  getAcceptanceStatus: jest.fn().mockResolvedValue({ current: true }),
}));
jest.mock("../../config/database", () => ({
  query: jest.fn().mockResolvedValue([[{ username: "DatabaseUser", disabled_at: null, auth_version: 0 }]]),
}));

const jwt = require("../../config/jwt");
const db = require("../../config/database");
const legalDocumentService = require("../../services/legalDocumentService");
const { authenticateSocket } = require("../../socket/socketHandler");

const createSocket = (overrides = {}) => ({
  handshake: {
    auth: {},
    headers: {},
  },
  data: {},
  ...overrides,
});

describe("Socket Handler Authentication", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    legalDocumentService.getAcceptanceStatus.mockResolvedValue({ current: true });
    db.query.mockResolvedValue([[{ username: "DatabaseUser", disabled_at: null, auth_version: 0 }]]);
  });

  test("authenticates socket using handshake auth token", async () => {
    const socket = createSocket({
      handshake: { auth: { token: "valid-token" }, headers: {} },
    });
    const next = jest.fn();
    jwt.verifyToken.mockReturnValue({ userId: 42, is_admin: true });

    await authenticateSocket(socket, next);

    expect(jwt.verifyToken).toHaveBeenCalledWith("valid-token");
    expect(socket.data.userId).toBe(42);
    expect(socket.data.isAdmin).toBe(true);
    expect(socket.data.username).toBe("DatabaseUser");
    expect(next).toHaveBeenCalledWith();
  });

  test("rejects socket for disabled user", async () => {
    const socket = createSocket({
      handshake: { auth: { token: "disabled-token" }, headers: {} },
    });
    const next = jest.fn();
    jwt.verifyToken.mockReturnValue({ userId: 88, auth_version: 0 });
    db.query.mockResolvedValue([[{ disabled_at: new Date(), auth_version: 0 }]]);

    await authenticateSocket(socket, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(next.mock.calls[0][0].message).toBe(
      "Your account has been disabled. Please contact an administrator.",
    );
  });

  test("rejects a valid token whose user no longer exists", async () => {
    const socket = createSocket({
      handshake: { auth: { token: "deleted-user-token" }, headers: {} },
    });
    const next = jest.fn();
    jwt.verifyToken.mockReturnValue({ userId: 404, auth_version: 0 });
    db.query.mockResolvedValue([[]]);

    await authenticateSocket(socket, next);

    expect(next.mock.calls[0][0].message).toBe("Invalid authentication token");
  });

  test("rejects socket when token auth version is stale", async () => {
    const socket = createSocket({
      handshake: { auth: { token: "stale-token" }, headers: {} },
    });
    const next = jest.fn();
    jwt.verifyToken.mockReturnValue({ userId: 88, auth_version: 1 });
    db.query.mockResolvedValue([[{ disabled_at: null, auth_version: 2 }]]);

    await authenticateSocket(socket, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(next.mock.calls[0][0].message).toBe(
      "Your account permissions changed. Please refresh your session.",
    );
  });

  test("authenticates socket using Authorization header fallback", async () => {
    const socket = createSocket({
      handshake: {
        auth: {},
        headers: { authorization: "Bearer header-token" },
      },
    });
    const next = jest.fn();
    jwt.verifyToken.mockReturnValue({ userId: 7 });

    await authenticateSocket(socket, next);

    expect(jwt.verifyToken).toHaveBeenCalledWith("header-token");
    expect(socket.data.userId).toBe(7);
    expect(socket.data.isAdmin).toBe(false);
    expect(next).toHaveBeenCalledWith();
  });

  test("rejects socket without token", async () => {
    const socket = createSocket();
    const next = jest.fn();

    await authenticateSocket(socket, next);

    expect(jwt.verifyToken).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(next.mock.calls[0][0].message).toBe("Authentication required");
  });

  test("rejects socket with invalid token", async () => {
    const socket = createSocket({
      handshake: { auth: { token: "bad-token" }, headers: {} },
    });
    const next = jest.fn();
    jwt.verifyToken.mockImplementation(() => {
      throw new Error("invalid token");
    });

    await authenticateSocket(socket, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(next.mock.calls[0][0].message).toBe("Invalid authentication token");
  });

  test("rejects decoded token without userId", async () => {
    const socket = createSocket({
      handshake: { auth: { token: "no-user" }, headers: {} },
    });
    const next = jest.fn();
    jwt.verifyToken.mockReturnValue({ is_admin: false });

    await authenticateSocket(socket, next);

    expect(next).toHaveBeenCalledWith(expect.any(Error));
    expect(next.mock.calls[0][0].message).toBe("Invalid authentication token");
  });
});
