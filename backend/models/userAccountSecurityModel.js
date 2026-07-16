const crypto = require("crypto");

const db = require("../config/database");

const getAccountSecurity = async (userId) => {
  const [rows] = await db.query(
    `SELECT
       uas.pending_email,
       COALESCE(uas.email_verified, FALSE) AS email_verified,
       uas.username_changed_at,
       COALESCE(uas.username_change_count, 0) AS username_change_count
     FROM users u
     LEFT JOIN user_account_security uas ON uas.user_id = u.user_id
     WHERE u.user_id = ?`,
    [userId],
  );

  return rows[0] || null;
};

const getUsernameChangeState = async (userId) => {
  const [rows] = await db.query(
    `SELECT
       u.username,
       uas.username_changed_at
     FROM users u
     LEFT JOIN user_account_security uas ON uas.user_id = u.user_id
     WHERE u.user_id = ?`,
    [userId],
  );

  return rows[0] || null;
};

const recordUsernameChange = async ({ userId, username }) => {
  await db.query(
    `UPDATE users
     SET username = ?
     WHERE user_id = ?`,
    [username, userId],
  );

  await db.query(
    `INSERT INTO user_account_security
       (user_id, username_changed_at, username_change_count)
     VALUES (?, NOW(), 1)
     ON DUPLICATE KEY UPDATE
       username_changed_at = VALUES(username_changed_at),
       username_change_count = username_change_count + 1`,
    [userId],
  );
};

const setPendingEmailChange = async ({
  userId,
  pendingEmail,
  token,
  expiresAt,
}) => {
  await db.query(
    `INSERT INTO user_account_security
       (user_id, pending_email, email_change_token, email_change_token_expires)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       pending_email = VALUES(pending_email),
       email_change_token = VALUES(email_change_token),
       email_change_token_expires = VALUES(email_change_token_expires)`,
    [userId, pendingEmail, token, expiresAt],
  );
};

const findPendingEmailChangeByToken = async (token) => {
  const [rows] = await db.query(
    `SELECT
       u.user_id,
       uas.pending_email
     FROM users u
     JOIN user_account_security uas ON uas.user_id = u.user_id
     WHERE uas.email_change_token = ?
       AND uas.email_change_token_expires > NOW()
       AND uas.pending_email IS NOT NULL`,
    [token],
  );

  return rows[0] || null;
};

const confirmEmailChange = async ({ userId, pendingEmail }) => {
  await db.query(
    `UPDATE users
     SET email = ?
     WHERE user_id = ?`,
    [pendingEmail, userId],
  );

  await db.query(
    `INSERT INTO user_account_security
       (user_id, pending_email, email_verified, email_change_token, email_change_token_expires)
     VALUES (?, NULL, TRUE, NULL, NULL)
     ON DUPLICATE KEY UPDATE
       pending_email = NULL,
       email_verified = TRUE,
       email_change_token = NULL,
       email_change_token_expires = NULL`,
    [userId],
  );
};

const verifyEmailByToken = async (token) => {
  const [users] = await db.query(
    `SELECT u.user_id, u.username
     FROM users u
     JOIN user_account_security uas ON uas.user_id = u.user_id
     WHERE uas.verification_token = ?
       AND uas.verification_token_expires > NOW()
       AND uas.email_verified = FALSE`,
    [token],
  );

  const user = users[0] || null;
  if (!user) return null;

  await db.query(
    `INSERT INTO user_account_security
       (user_id, email_verified, verification_token, verification_token_expires)
     VALUES (?, TRUE, NULL, NULL)
     ON DUPLICATE KEY UPDATE
       email_verified = TRUE,
       verification_token = NULL,
       verification_token_expires = NULL`,
    [user.user_id],
  );

  return user;
};

const createVerificationToken = async (userId) => {
  const [users] = await db.query(
    `SELECT
       u.email,
       u.username,
       COALESCE(uas.email_verified, FALSE) AS email_verified
     FROM users u
     LEFT JOIN user_account_security uas ON uas.user_id = u.user_id
     WHERE u.user_id = ?`,
    [userId],
  );

  const user = users[0] || null;
  if (!user) return null;
  if (user.email_verified) {
    const error = new Error("Email is already verified");
    error.errorCode = "ALREADY_VERIFIED";
    throw error;
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 86400000);

  await db.query(
    `INSERT INTO user_account_security
       (user_id, verification_token, verification_token_expires)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE
       verification_token = VALUES(verification_token),
       verification_token_expires = VALUES(verification_token_expires)`,
    [userId, token, expiresAt],
  );

  return {
    email: user.email,
    username: user.username,
    token,
  };
};

module.exports = {
  confirmEmailChange,
  createVerificationToken,
  findPendingEmailChangeByToken,
  getAccountSecurity,
  getUsernameChangeState,
  recordUsernameChange,
  setPendingEmailChange,
  verifyEmailByToken,
};
