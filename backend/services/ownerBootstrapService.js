const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const config = require("../config/env");
const db = require("../config/database");
const userIdentityModel = require("../models/userIdentityModel");
const userAdminRoleModel = require("../models/userAdminRoleModel");
const legalDocumentService = require("./legalDocumentService");
const auditService = require("./auditService");
const { AppError } = require("../middleware/errorHandler");

const OWNER_BOOTSTRAP_LOCK = "livecode_arena_owner_bootstrap";
const BCRYPT_SALT_ROUNDS = 12;

const secureTokenMatches = (provided, expected) => {
  if (!provided || !expected) return false;
  const providedBuffer = Buffer.from(String(provided));
  const expectedBuffer = Buffer.from(String(expected));
  return providedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

const createInitialOwner = async ({ req, username, email, password, ownerBootstrapToken }) => {
  if (!secureTokenMatches(ownerBootstrapToken, config.registration.ownerBootstrapToken)) {
    throw new AppError("The owner bootstrap credential is invalid or unavailable.", 403, "OWNER_BOOTSTRAP_INVALID");
  }

  const normalizedUsername = String(username || "").trim();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const result = await db.withTransaction(async (connection) => {
    let lockAcquired = false;
    try {
      const [lockRows] = await connection.query("SELECT GET_LOCK(?, 10) AS acquired", [OWNER_BOOTSTRAP_LOCK]);
      lockAcquired = Number(lockRows[0]?.acquired) === 1;
      if (!lockAcquired) {
        throw new AppError("Owner bootstrap is currently in progress. Try again shortly.", 409, "OWNER_BOOTSTRAP_BUSY");
      }

      const [ownerRows] = await connection.query("SELECT COUNT(*) AS count FROM users WHERE admin_role = 'owner'");
      if (Number(ownerRows[0]?.count || 0) > 0) {
        throw new AppError("Initial owner setup has already been completed.", 409, "OWNER_ALREADY_EXISTS");
      }

      const newUser = await userIdentityModel.createUser(normalizedUsername, normalizedEmail, passwordHash, connection);
      const acceptedDocuments = await legalDocumentService.recordCurrentAcceptance({ req, userId: newUser.user_id, queryRunner: connection });
      await userAdminRoleModel.promoteToOwner(newUser.user_id, connection);
      return { newUser, acceptedDocuments };
    } finally {
      if (lockAcquired) await connection.query("SELECT RELEASE_LOCK(?)", [OWNER_BOOTSTRAP_LOCK]);
    }
  });

  await auditService.recordAdminAction({
    headers: req.headers || {},
    ip: req.ip,
    socket: req.socket,
    user: null,
  }, {
    action: "user.owner_bootstrap",
    category: "security",
    severity: "warning",
    status: "success",
    entityType: "user",
    entityId: result.newUser.user_id,
    summary: "Initial owner account provisioned",
    metadata: { username: result.newUser.username },
  });

  return {
    user: { ...result.newUser, is_admin: true, admin_role: "owner" },
    acceptedDocuments: result.acceptedDocuments,
  };
};

module.exports = { OWNER_BOOTSTRAP_LOCK, createInitialOwner, secureTokenMatches };
