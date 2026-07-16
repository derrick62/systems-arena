-- ============================================
-- PRODUCTION v17 - ACCOUNT PRIVACY AND REPORTS
-- Export/change account data, email verification state, profile privacy,
-- username change limits, and learner content reports.
-- ============================================

SET @has_email_verified := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'email_verified'
);
SET @sql := IF(
  @has_email_verified = 0,
  'ALTER TABLE users ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 0 AFTER email',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_verification_token := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'verification_token'
);
SET @sql := IF(
  @has_verification_token = 0,
  'ALTER TABLE users ADD COLUMN verification_token VARCHAR(128) DEFAULT NULL AFTER email_verified',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_verification_expires := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'verification_token_expires'
);
SET @sql := IF(
  @has_verification_expires = 0,
  'ALTER TABLE users ADD COLUMN verification_token_expires DATETIME DEFAULT NULL AFTER verification_token',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_pending_email := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'pending_email'
);
SET @sql := IF(
  @has_pending_email = 0,
  'ALTER TABLE users ADD COLUMN pending_email VARCHAR(100) DEFAULT NULL AFTER email',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_email_change_token := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'email_change_token'
);
SET @sql := IF(
  @has_email_change_token = 0,
  'ALTER TABLE users ADD COLUMN email_change_token VARCHAR(128) DEFAULT NULL AFTER pending_email',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_email_change_expires := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'email_change_token_expires'
);
SET @sql := IF(
  @has_email_change_expires = 0,
  'ALTER TABLE users ADD COLUMN email_change_token_expires DATETIME DEFAULT NULL AFTER email_change_token',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_username_changed_at := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'username_changed_at'
);
SET @sql := IF(
  @has_username_changed_at = 0,
  'ALTER TABLE users ADD COLUMN username_changed_at DATETIME DEFAULT NULL AFTER auth_version',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_username_change_count := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'username_change_count'
);
SET @sql := IF(
  @has_username_change_count = 0,
  'ALTER TABLE users ADD COLUMN username_change_count INT(11) NOT NULL DEFAULT 0 AFTER username_changed_at',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_profile_privacy := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'profile_privacy'
);
SET @sql := IF(
  @has_profile_privacy = 0,
  'ALTER TABLE users ADD COLUMN profile_privacy JSON DEFAULT NULL AFTER notification_preferences',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_verification_index := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'users' AND index_name = 'idx_users_verification_token'
);
SET @sql := IF(
  @has_verification_index = 0,
  'ALTER TABLE users ADD INDEX idx_users_verification_token (verification_token)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_email_change_index := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'users' AND index_name = 'idx_users_email_change_token'
);
SET @sql := IF(
  @has_email_change_index = 0,
  'ALTER TABLE users ADD INDEX idx_users_email_change_token (email_change_token)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_username_changed_index := (
  SELECT COUNT(*) FROM information_schema.statistics
  WHERE table_schema = DATABASE() AND table_name = 'users' AND index_name = 'idx_users_username_changed_at'
);
SET @sql := IF(
  @has_username_changed_index = 0,
  'ALTER TABLE users ADD INDEX idx_users_username_changed_at (username_changed_at)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS content_reports (
  report_id bigint unsigned NOT NULL AUTO_INCREMENT,
  user_id int(11) NOT NULL,
  problem_id int(11) DEFAULT NULL,
  test_case_id int(11) DEFAULT NULL,
  context enum('practice','arena','admin','other') NOT NULL DEFAULT 'practice',
  category enum('problem_statement','test_case','expected_output','hint','solution','other') NOT NULL DEFAULT 'other',
  message text NOT NULL,
  status enum('open','reviewing','resolved','dismissed') NOT NULL DEFAULT 'open',
  admin_notes text DEFAULT NULL,
  created_at datetime NOT NULL DEFAULT current_timestamp(),
  updated_at datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (report_id),
  KEY idx_content_reports_status_created (status, created_at DESC),
  KEY idx_content_reports_problem (problem_id, status),
  KEY idx_content_reports_user_created (user_id, created_at DESC),
  CONSTRAINT fk_content_reports_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE,
  CONSTRAINT fk_content_reports_problem FOREIGN KEY (problem_id) REFERENCES problems (problem_id) ON DELETE SET NULL,
  CONSTRAINT fk_content_reports_test_case FOREIGN KEY (test_case_id) REFERENCES test_cases (test_case_id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
