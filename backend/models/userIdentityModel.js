const db = require("../config/database");

const createUser = async (username, email, passwordHash, queryRunner = db) => {
  const query = "INSERT INTO users (username, email, password) VALUES (?, ?, ?)";
  try {
    const [result] = await queryRunner.query(query, [username, email, passwordHash]);
    await queryRunner.query("INSERT IGNORE INTO user_stats (user_id) VALUES (?)", [result.insertId]);
    return { user_id: result.insertId, username, email };
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      const field = error.sqlMessage.includes("email") ? "email" : "username";
      const err = new Error(`A user with this ${field} already exists`);
      err.status = 409;
      err.errorCode = field === "email" ? "EMAIL_EXISTS" : "USERNAME_EXISTS";
      throw err;
    }
    console.error("Database error in createUser:", error);
    throw error;
  }
};

const findUserByEmail = async (email) => {
  const query = "SELECT u.* FROM users u WHERE u.email = ?";
  try {
    const [rows] = await db.query(query, [email]);
    return rows[0] || null;
  } catch (error) {
    console.error("Database error in findUserByEmail:", error);
    throw error;
  }
};

const findUserByUsername = async (username) => {
  const query = "SELECT u.* FROM users u WHERE u.username = ?";
  try {
    const [rows] = await db.query(query, [username]);
    return rows[0] || null;
  } catch (error) {
    console.error("Database error in findUserByUsername:", error);
    throw error;
  }
};

const findUserById = async (userId) => {
  const query = `
    SELECT u.user_id, u.username, u.email, u.is_admin, u.admin_role, u.auth_version,
           u.onboarding_completed_at, u.terms_accepted_at, u.created_at,
           uact.last_seen_at,
           COALESCE(uact.active_seconds_total, 0) AS active_seconds_total,
           ul.self_deactivated_at,
           ul.deletion_requested_at,
           ul.deletion_request_reason,
           ul.anonymized_at,
           COALESCE(uas.email_verified, FALSE) AS email_verified,
           up.notification_preferences,
           up.profile_privacy,
           COALESCE(ups.current_streak, 0) AS current_streak,
           COALESCE(ups.longest_streak, 0) AS longest_streak,
           COALESCE(ups.total_xp, 0) AS total_xp,
           ups.last_active_date,
           COALESCE(s.total_matches, 0) AS total_matches,
           COALESCE(s.wins, 0) AS wins,
           COALESCE(s.losses, 0) AS losses,
           COALESCE(s.elo, 1200) AS elo
    FROM users u
    LEFT JOIN user_lifecycle ul ON ul.user_id = u.user_id
    LEFT JOIN user_activity_summary uact ON uact.user_id = u.user_id
    LEFT JOIN user_progress_summary ups ON ups.user_id = u.user_id
    LEFT JOIN user_account_security uas ON uas.user_id = u.user_id
    LEFT JOIN user_preferences up ON up.user_id = u.user_id
    LEFT JOIN user_stats s ON u.user_id = s.user_id
    WHERE u.user_id = ?
  `;
  try {
    const [rows] = await db.query(query, [userId]);
    return rows[0] || null;
  } catch (error) {
    console.error("Database error in findUserById:", error);
    throw error;
  }
};

module.exports = {
  createUser,
  findUserByEmail,
  findUserByUsername,
  findUserById,
};
