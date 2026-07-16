const db = require("../config/database");

const selfDeactivate = async (userId) => {
  await db.query(
    `UPDATE users
     SET disabled_at = COALESCE(disabled_at, NOW()),
         auth_version = auth_version + 1
     WHERE user_id = ?`,
    [userId],
  );
  await db.query(
    `INSERT INTO user_lifecycle
       (user_id, self_deactivated_at, disabled_reason)
     VALUES (?, NOW(), 'Self-deactivated by user.')
     ON DUPLICATE KEY UPDATE
       self_deactivated_at = VALUES(self_deactivated_at),
       disabled_reason = COALESCE(user_lifecycle.disabled_reason, VALUES(disabled_reason))`,
    [userId],
  );
};

const requestDeletion = async (userId, reason = null) => {
  const cleanReason = reason ? String(reason).slice(0, 255) : null;
  await db.query(
    `UPDATE users
     SET disabled_at = COALESCE(disabled_at, NOW()),
         auth_version = auth_version + 1
     WHERE user_id = ?`,
    [userId],
  );
  await db.query(
    `INSERT INTO user_lifecycle
       (user_id, deletion_requested_at, deletion_request_reason, deletion_status, disabled_reason)
     VALUES (?, NOW(), ?, 'requested', 'Account deletion requested by user.')
     ON DUPLICATE KEY UPDATE
       deletion_requested_at = COALESCE(user_lifecycle.deletion_requested_at, VALUES(deletion_requested_at)),
       deletion_request_reason = VALUES(deletion_request_reason),
       deletion_status = 'requested',
       deletion_reviewed_at = NULL,
       deletion_reviewed_by = NULL,
       deletion_review_note = NULL,
       deletion_completed_at = NULL,
       disabled_reason = COALESCE(user_lifecycle.disabled_reason, VALUES(disabled_reason))`,
    [userId, cleanReason],
  );
};

module.exports = {
  requestDeletion,
  selfDeactivate,
};
