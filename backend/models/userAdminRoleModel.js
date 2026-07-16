const db = require("../config/database");

const promoteToOwner = async (userId, queryRunner = db) => {
  await queryRunner.query(
    "UPDATE users SET is_admin = TRUE, admin_role = 'owner' WHERE user_id = ?",
    [userId],
  );
  return "owner";
};

module.exports = {
  promoteToOwner,
};
