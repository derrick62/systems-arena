CREATE TABLE IF NOT EXISTS learner_support_notes (
  note_id bigint unsigned NOT NULL AUTO_INCREMENT,
  user_id int(11) NOT NULL,
  admin_user_id int(11) DEFAULT NULL,
  status enum('open','watching','resolved') NOT NULL DEFAULT 'open',
  note text DEFAULT NULL,
  created_at datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (note_id),
  KEY idx_learner_support_user_created (user_id, created_at DESC),
  KEY idx_learner_support_status_created (status, created_at DESC),
  KEY idx_learner_support_admin (admin_user_id, created_at DESC),
  CONSTRAINT fk_learner_support_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_learner_support_admin FOREIGN KEY (admin_user_id) REFERENCES users (user_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
