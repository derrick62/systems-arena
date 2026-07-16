const db = require("../config/database");

const bumpAuthVersion = async (userId) => {
  await db.query(
    "UPDATE users SET auth_version = auth_version + 1 WHERE user_id = ?",
    [userId],
  );
};

module.exports = {
  bumpAuthVersion,
};
