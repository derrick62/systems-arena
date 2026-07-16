jest.mock("bcryptjs", () => ({ hash: jest.fn().mockResolvedValue("hashed-password") }));
jest.mock("../../config/env", () => ({ registration: { ownerBootstrapToken: "valid-bootstrap-token-at-least-32-characters" } }));
jest.mock("../../config/database", () => ({ withTransaction: jest.fn() }));
jest.mock("../../models/userIdentityModel", () => ({ createUser: jest.fn() }));
jest.mock("../../models/userAdminRoleModel", () => ({ promoteToOwner: jest.fn() }));
jest.mock("../../services/legalDocumentService", () => ({ recordCurrentAcceptance: jest.fn() }));
jest.mock("../../services/auditService", () => ({ recordAdminAction: jest.fn() }));

const db = require("../../config/database");
const bcrypt = require("bcryptjs");
const userIdentityModel = require("../../models/userIdentityModel");
const userAdminRoleModel = require("../../models/userAdminRoleModel");
const legalDocumentService = require("../../services/legalDocumentService");
const auditService = require("../../services/auditService");
const service = require("../../services/ownerBootstrapService");

describe("ownerBootstrapService", () => {
  let connection;
  const request = { headers: {}, socket: {}, ip: "127.0.0.1" };
  const valid = {
    req: request,
    username: "owner_one",
    email: "OWNER@example.com",
    password: "StrongPassword1",
    ownerBootstrapToken: "valid-bootstrap-token-at-least-32-characters",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    bcrypt.hash.mockResolvedValue("hashed-password");
    connection = { query: jest.fn() };
    db.withTransaction.mockImplementation((callback) => callback(connection));
    connection.query
      .mockResolvedValueOnce([[{ acquired: 1 }], []])
      .mockResolvedValueOnce([[{ count: 0 }], []])
      .mockResolvedValueOnce([[{ released: 1 }], []]);
    userIdentityModel.createUser.mockResolvedValue({ user_id: 9, username: "owner_one", email: "owner@example.com" });
    legalDocumentService.recordCurrentAcceptance.mockResolvedValue([{ document_key: "terms" }]);
    userAdminRoleModel.promoteToOwner.mockResolvedValue("owner");
    auditService.recordAdminAction.mockResolvedValue(undefined);
  });

  test("creates exactly one consistent owner under the database lock", async () => {
    const result = await service.createInitialOwner(valid);
    expect(userIdentityModel.createUser).toHaveBeenCalledWith("owner_one", "owner@example.com", "hashed-password", connection);
    expect(userAdminRoleModel.promoteToOwner).toHaveBeenCalledWith(9, connection);
    expect(legalDocumentService.recordCurrentAcceptance).toHaveBeenCalledWith(expect.objectContaining({ userId: 9, queryRunner: connection }));
    expect(result.user).toMatchObject({ user_id: 9, is_admin: true, admin_role: "owner" });
    expect(connection.query).toHaveBeenLastCalledWith("SELECT RELEASE_LOCK(?)", [service.OWNER_BOOTSTRAP_LOCK]);
    expect(auditService.recordAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ headers: request.headers, ip: request.ip, user: null }),
      expect.objectContaining({ action: "user.owner_bootstrap" }),
    );
  });

  test("rejects invalid credentials before opening a transaction", async () => {
    await expect(service.createInitialOwner({ ...valid, ownerBootstrapToken: "wrong" })).rejects.toMatchObject({ errorCode: "OWNER_BOOTSTRAP_INVALID" });
    expect(db.withTransaction).not.toHaveBeenCalled();
  });

  test("refuses a second owner and always releases the lock", async () => {
    connection.query.mockReset();
    connection.query
      .mockResolvedValueOnce([[{ acquired: 1 }], []])
      .mockResolvedValueOnce([[{ count: 1 }], []])
      .mockResolvedValueOnce([[{ released: 1 }], []]);
    await expect(service.createInitialOwner(valid)).rejects.toMatchObject({ errorCode: "OWNER_ALREADY_EXISTS" });
    expect(userIdentityModel.createUser).not.toHaveBeenCalled();
    expect(connection.query).toHaveBeenLastCalledWith("SELECT RELEASE_LOCK(?)", [service.OWNER_BOOTSTRAP_LOCK]);
  });

  test("refuses concurrent bootstrap when the advisory lock is unavailable", async () => {
    connection.query.mockReset();
    connection.query.mockResolvedValueOnce([[{ acquired: 0 }], []]);
    await expect(service.createInitialOwner(valid)).rejects.toMatchObject({ errorCode: "OWNER_BOOTSTRAP_BUSY" });
    expect(userIdentityModel.createUser).not.toHaveBeenCalled();
  });

  test("does not audit or promote when account creation rolls back", async () => {
    userIdentityModel.createUser.mockRejectedValue(new Error("database failure"));
    await expect(service.createInitialOwner(valid)).rejects.toThrow("database failure");
    expect(userAdminRoleModel.promoteToOwner).not.toHaveBeenCalled();
    expect(auditService.recordAdminAction).not.toHaveBeenCalled();
  });
});
