-- ============================================
-- LIVE CODE ARENA - PRODUCTION DATABASE SCHEMA v6.0
-- Hardened schema baseline for the professional CS curriculum path.
-- Run this file first on a fresh database, then apply seed v6.sql.
-- ============================================

CREATE DATABASE IF NOT EXISTS live_code;
USE live_code;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `game_settings`;
DROP TABLE IF EXISTS `content_reports`;
DROP TABLE IF EXISTS `notifications`;
DROP TABLE IF EXISTS `user_reward_events`;
DROP TABLE IF EXISTS `learner_support_notes`;
DROP TABLE IF EXISTS `user_concept_progress`;
DROP TABLE IF EXISTS `user_practice_progress`;
DROP TABLE IF EXISTS `admin_audit_logs`;
DROP TABLE IF EXISTS `user_legal_acceptances`;
DROP TABLE IF EXISTS `legal_documents`;
DROP TABLE IF EXISTS `password_reset_tokens`;
DROP TABLE IF EXISTS `refresh_tokens`;
DROP TABLE IF EXISTS `login_security_events`;
DROP TABLE IF EXISTS `user_stats`;
DROP TABLE IF EXISTS `submissions`;
DROP TABLE IF EXISTS `rounds`;
DROP TABLE IF EXISTS `session_problems`;
DROP TABLE IF EXISTS `sessions`;
DROP TABLE IF EXISTS `problem_tags`;
DROP TABLE IF EXISTS `tags`;
DROP TABLE IF EXISTS `test_cases`;
DROP TABLE IF EXISTS `problems`;
DROP TABLE IF EXISTS `concepts`;
DROP TABLE IF EXISTS `curriculum_levels`;
DROP TABLE IF EXISTS `schema_migration_statements`;
DROP TABLE IF EXISTS `schema_migration_runs`;
DROP TABLE IF EXISTS `schema_migrations`;
DROP TABLE IF EXISTS `user_preferences`;
DROP TABLE IF EXISTS `user_account_security`;
DROP TABLE IF EXISTS `user_activity_summary`;
DROP TABLE IF EXISTS `user_progress_summary`;
DROP TABLE IF EXISTS `user_lifecycle`;
DROP TABLE IF EXISTS `users`;


-- ============================================
-- USERS
-- Authentication and profile state. Runtime installs create real users through registration.
-- ============================================
CREATE TABLE IF NOT EXISTS `users` (
  `user_id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `is_admin` tinyint(1) NOT NULL DEFAULT 0,
  `admin_role` enum('owner','admin','content_manager','support','viewer','user') NOT NULL DEFAULT 'user',
  `disabled_at` datetime DEFAULT NULL,
  `auth_version` int(11) NOT NULL DEFAULT 0,
  `onboarding_completed_at` datetime DEFAULT NULL,
  `terms_accepted_at` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_users_auth_version` (`user_id`,`auth_version`),
  KEY `idx_users_created_at` (`created_at`),
  KEY `idx_users_admin_role_created` (`admin_role`,`created_at`),
  KEY `idx_users_is_admin_created` (`is_admin`,`created_at`),
  KEY `idx_users_disabled_created` (`disabled_at`,`created_at`),
  CONSTRAINT `chk_users_admin_role_consistency` CHECK ((`admin_role` = 'user' AND `is_admin` = 0) OR (`admin_role` <> 'user' AND `is_admin` = 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- LEGAL DOCUMENTS
-- Versioned public policies and internal compliance references.
-- ============================================
CREATE TABLE IF NOT EXISTS `legal_documents` (
  `document_key` varchar(64) NOT NULL,
  `title` varchar(120) NOT NULL,
  `version` varchar(32) NOT NULL,
  `effective_date` date NOT NULL,
  `public_path` varchar(255) NOT NULL,
  `summary` text DEFAULT NULL,
  `required_for_registration` tinyint(1) NOT NULL DEFAULT 1,
  `is_public` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`document_key`),
  KEY `idx_legal_documents_required` (`required_for_registration`, `effective_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_legal_acceptances` (
  `acceptance_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `document_key` varchar(64) NOT NULL,
  `document_version` varchar(32) NOT NULL,
  `accepted_at` datetime NOT NULL DEFAULT current_timestamp(),
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`acceptance_id`),
  UNIQUE KEY `uq_user_legal_document_version` (`user_id`, `document_key`, `document_version`),
  KEY `idx_user_legal_user_created` (`user_id`, `accepted_at`),
  KEY `idx_user_legal_document_version` (`document_key`, `document_version`),
  CONSTRAINT `fk_user_legal_acceptance_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_legal_acceptance_document` FOREIGN KEY (`document_key`) REFERENCES `legal_documents` (`document_key`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `legal_documents`
  (`document_key`, `title`, `version`, `effective_date`, `public_path`, `summary`, `required_for_registration`, `is_public`)
VALUES
  ('privacy_policy', 'Privacy Policy', '2026-07-05', '2026-07-05', '/legal/privacy', 'Explains account, learning, match, submission, technical, security, and admin data handling.', 1, 1),
  ('terms_of_use', 'Terms of Use', '2026-07-05', '2026-07-05', '/legal/terms', 'Sets account, platform, code execution, competition, availability, and liability terms.', 1, 1),
  ('acceptable_use', 'Acceptable Use Policy', '2026-07-05', '2026-07-05', '/legal/acceptable-use', 'Prohibits malicious code, runner abuse, cheating, scraping hidden tests, and platform disruption.', 1, 1),
  ('ip_policy', 'Intellectual Property Policy', '2026-07-05', '2026-07-05', '/legal/ip-policy', 'Defines platform IP, submitted-code license, contributor content, feedback, and takedown handling.', 1, 1),
  ('data_retention', 'Data Retention Policy', '2026-07-05', '2026-07-05', '/legal/data-retention', 'Defines target retention windows for accounts, submissions, logs, audits, backups, and deletion requests.', 1, 1),
  ('data_inventory', 'Internal Data Inventory', '2026-07-05', '2026-07-05', '/docs/legal/data-inventory', 'Summarizes major data domains, purposes, storage, access, and sensitive handling rules.', 0, 0);


-- ============================================
-- USER LIFECYCLE
-- Account lifecycle metadata split from core identity/auth state.
-- users.disabled_at remains on users because auth, sockets, refresh tokens,
-- admin step-up, and notification audiences use it as a direct guard.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_lifecycle` (
  `user_id` int(11) NOT NULL,
  `disabled_by` int(11) DEFAULT NULL,
  `disabled_reason` varchar(255) DEFAULT NULL,
  `self_deactivated_at` datetime DEFAULT NULL,
  `deletion_requested_at` datetime DEFAULT NULL,
  `deletion_request_reason` varchar(255) DEFAULT NULL,
  `deletion_status` enum('none','requested','approved','rejected','anonymized') NOT NULL DEFAULT 'none',
  `anonymized_at` datetime DEFAULT NULL,
  `deletion_reviewed_at` datetime DEFAULT NULL,
  `deletion_reviewed_by` int(11) DEFAULT NULL,
  `deletion_review_note` varchar(255) DEFAULT NULL,
  `deletion_completed_at` datetime DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_lifecycle_disabled_by` (`disabled_by`),
  KEY `idx_user_lifecycle_self_deactivated` (`self_deactivated_at`),
  KEY `idx_user_lifecycle_deletion_requested` (`deletion_requested_at`),
  KEY `idx_user_lifecycle_anonymized` (`anonymized_at`),
  KEY `idx_user_lifecycle_state` (`self_deactivated_at`,`deletion_requested_at`,`anonymized_at`),
  KEY `idx_user_lifecycle_deletion_status_requested` (`deletion_status`,`deletion_requested_at`),
  KEY `idx_user_lifecycle_deletion_reviewed_by` (`deletion_reviewed_by`),
  CONSTRAINT `fk_user_lifecycle_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_lifecycle_disabled_by` FOREIGN KEY (`disabled_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_user_lifecycle_deletion_reviewed_by` FOREIGN KEY (`deletion_reviewed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER PROGRESS SUMMARY
-- Login streak and XP rollups split from core identity/auth state.
-- Competitive record/rating remains in user_stats.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_progress_summary` (
  `user_id` int(11) NOT NULL,
  `current_streak` int(11) NOT NULL DEFAULT 0,
  `longest_streak` int(11) NOT NULL DEFAULT 0,
  `last_active_date` date DEFAULT NULL,
  `total_xp` int(11) NOT NULL DEFAULT 0,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_progress_summary_total_xp` (`total_xp`),
  KEY `idx_user_progress_summary_last_active` (`last_active_date`),
  CONSTRAINT `fk_user_progress_summary_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER ACTIVITY SUMMARY
-- Last-seen and active-duration rollups split from core identity/auth state.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_activity_summary` (
  `user_id` int(11) NOT NULL,
  `last_seen_at` datetime DEFAULT NULL,
  `active_seconds_total` int(11) NOT NULL DEFAULT 0,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_activity_summary_last_seen` (`last_seen_at`),
  CONSTRAINT `fk_user_activity_summary_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER ACCOUNT SECURITY
-- Email verification/change state and username-change limits split from core identity state.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_account_security` (
  `user_id` int(11) NOT NULL,
  `pending_email` varchar(100) DEFAULT NULL,
  `email_change_token` varchar(128) DEFAULT NULL,
  `email_change_token_expires` datetime DEFAULT NULL,
  `email_verified` tinyint(1) NOT NULL DEFAULT 0,
  `verification_token` varchar(128) DEFAULT NULL,
  `verification_token_expires` datetime DEFAULT NULL,
  `username_changed_at` datetime DEFAULT NULL,
  `username_change_count` int(11) NOT NULL DEFAULT 0,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_account_security_email_change_token` (`email_change_token`),
  KEY `idx_user_account_security_verification_token` (`verification_token`),
  KEY `idx_user_account_security_username_changed_at` (`username_changed_at`),
  CONSTRAINT `fk_user_account_security_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER PREFERENCES
-- Notification and profile privacy preferences split from core identity state.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_preferences` (
  `user_id` int(11) NOT NULL,
  `notification_preferences` json DEFAULT NULL,
  `profile_privacy` json DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_user_preferences_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- LOGIN SECURITY EVENTS
-- Failed-login tracking and temporary lockout evidence.
-- ============================================
CREATE TABLE IF NOT EXISTS `login_security_events` (
  `event_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) DEFAULT NULL,
  `login_identifier` varchar(255) NOT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `event_type` enum('failed','success','lockout') NOT NULL,
  `reason` varchar(80) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`event_id`),
  KEY `idx_login_security_identifier_ip_created` (`login_identifier`,`ip_address`,`created_at`),
  KEY `idx_login_security_user_created` (`user_id`,`created_at`),
  KEY `idx_login_security_event_created` (`event_type`,`created_at`),
  CONSTRAINT `fk_login_security_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- REFRESH TOKENS
-- Rotating refresh-token families. Stores hashes only.
-- ============================================
CREATE TABLE IF NOT EXISTS `refresh_tokens` (
  `token_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `family_id` char(36) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expires_at` datetime NOT NULL,
  `revoked_at` datetime DEFAULT NULL,
  `replaced_by_token_id` bigint unsigned DEFAULT NULL,
  `created_ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `last_used_at` datetime DEFAULT NULL,
  PRIMARY KEY (`token_id`),
  UNIQUE KEY `uq_refresh_token_hash` (`token_hash`),
  KEY `idx_refresh_tokens_user_created` (`user_id`,`created_at`),
  KEY `idx_refresh_tokens_family` (`family_id`),
  KEY `idx_refresh_tokens_expires` (`expires_at`),
  KEY `idx_refresh_tokens_replaced_by` (`replaced_by_token_id`),
  CONSTRAINT `fk_refresh_tokens_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_refresh_tokens_replaced_by` FOREIGN KEY (`replaced_by_token_id`) REFERENCES `refresh_tokens` (`token_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- PASSWORD RESET TOKENS
-- One-time password reset links. Stores hashes only.
-- ============================================
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `token_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `token_hash` char(64) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `created_ip` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`token_id`),
  UNIQUE KEY `uq_password_reset_token_hash` (`token_hash`),
  KEY `idx_password_reset_user_created` (`user_id`,`created_at`),
  KEY `idx_password_reset_expires` (`expires_at`),
  CONSTRAINT `fk_password_reset_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- SCHEMA MIGRATIONS
-- Durable migration ledger used by backend/database/migrate.js.
-- ============================================
CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `migration_id` varchar(255) NOT NULL,
  `checksum` char(64) NOT NULL,
  `applied_at` datetime NOT NULL DEFAULT current_timestamp(),
  `execution_ms` int(11) NOT NULL DEFAULT 0,
  `status` enum('applied') NOT NULL DEFAULT 'applied',
  PRIMARY KEY (`migration_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `schema_migration_runs` (
  `run_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `command` varchar(32) NOT NULL,
  `environment` varchar(32) NOT NULL,
  `status` enum('running','succeeded','failed') NOT NULL DEFAULT 'running',
  `current_migration` varchar(255) DEFAULT NULL,
  `applied_count` int unsigned NOT NULL DEFAULT 0,
  `pending_count` int unsigned NOT NULL DEFAULT 0,
  `error_message` varchar(1000) DEFAULT NULL,
  `started_at` datetime NOT NULL DEFAULT current_timestamp(),
  `completed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`run_id`),
  KEY `idx_schema_migration_runs_status_started` (`status`, `started_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `schema_migration_statements` (
  `migration_id` varchar(255) NOT NULL,
  `statement_index` int unsigned NOT NULL,
  `statement_checksum` char(64) NOT NULL,
  `execution_ms` int unsigned NOT NULL DEFAULT 0,
  `applied_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`migration_id`, `statement_index`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `schema_migrations` (`migration_id`, `checksum`, `execution_ms`, `status`) VALUES
('production_v2_audit_practice_scale.sql', 'd132b5f098dd93eea170620026b83152e2499e565e55708b6d1bf38f6b5d29c5', 0, 'applied'),
('production_v3_edge_hardening.sql', '46d95cc4fa510392326fccd7ecf740258db48db7f687e4578fef64abf79039e6', 0, 'applied'),
('production_v4_auth_audit_awareness.sql', 'ffd17744951adfa26d0acfd64ca23c38f5fc01131b83b3c0fff0b43d089c52a2', 0, 'applied'),
('production_v5_login_lockout.sql', '604e9da585e8e43917c8050a1314cb3b8837c20ccadae503d62868a422f6de1d', 0, 'applied'),
('production_v6_refresh_token_rotation.sql', 'ac618d324d71b5b1e3f69832e849b5b74ce42f59d200f07be6459ec971fe2992', 0, 'applied'),
('production_v7_password_reset_tokens.sql', '6c244132ae89f6b6fc75de52a061c28791d92ef52ad2b18930986ee7edd0fd07', 0, 'applied'),
('production_v8_reward_events.sql', '3636e5caf709140b5a42894126cd7ae9a5ed0880b095e844d467bda9e6358d56', 0, 'applied'),
('production_v18_user_preferences.sql', '52cf5740577f800c59843e60535cb2f3b4e805ef4a14d5c59e2204e99ca20e8f', 0, 'applied'),
('production_v19_user_account_security.sql', 'd7580e409f8f49c4f00a96bdab9c482ec445219816e658def2d982706ce70575', 0, 'applied'),
('production_v20_user_lifecycle.sql', 'e1ff9b2b9ad1896e171fdde51ce9dda1c61250b4913bbd440ef978a1e68e2766', 0, 'applied'),
('production_v21_user_activity_summary.sql', '9ed5a757690a3d8c5c9b1d2592efef4df180e20f5aae7c20aa7f1f0b22e52ae5', 0, 'applied'),
('production_v22_user_progress_summary.sql', '69281e2723644874308896a59f0e5c5bc0286d1b319d35bbcdbe4780c88b78e0', 0, 'applied'),
('production_v23_remove_legacy_user_columns.sql', '2f4d31382be12b24877f6ce83c19831133c64dee65f79e5ba89b9382614d83f8', 0, 'applied'),
('production_v24_query_path_indexes.sql', 'c8b29de01941e7f4ca001187863693083a0d7828a0f7bbc0c89d4233491ceb6e', 0, 'applied'),
('production_v25_system_event_metrics.sql', '0a16ee75e8aebbe52493e72f04582aeb995da2356914b20012c8dfe688ec8538', 0, 'applied'),
('production_v26_legal_documents.sql', 'bafeb2c7e0879197ec5c1a3b1eb46b2fd21b4b9417b4f71167d0195a2d04c16d', 0, 'applied'),
('production_v27_account_deletion_workflow.sql', 'b335f4ed4c2d0bd7731e25a6b27968f43a32f8fcb259224ad2f1f9f39808fcd0', 0, 'applied'),
('production_v28_grading_migration_reliability.sql', '87140d4c4e26e228736f9cc03b68fc53f0d663286f0d5c54742dc69a3ce0bc8b', 0, 'applied'),
('production_v29_admin_role_integrity.sql', '63fbf4c3b97f3980b88e1761ad86420de8f32c834d7bb456131e3b5c0f07bfbd', 0, 'applied'),
('production_v30_submission_attempt_integrity.sql', 'fb17aa3b9f0c8f197efa96f6b88fe54b2a6fc1855ad64ecd4bd7543547cc4053', 0, 'applied'),
('production_v31_scenario_domain.sql', 'adaf8766585655910480da3b8a23fd104b302c4272dd042947e2e1d06b6ae8c8', 0, 'applied'),
('production_v32_incident_lifecycle.sql', 'bb7bca25de8ea03ec79adbfbd92649a55e3494d4341b9baed6522fe84c7ac2ad', 0, 'applied'),
('production_v33_scenario_runtime.sql', '5d70349fadc7344aeabd127af3a54756aa46478320d89436f082e04e8533373c', 0, 'applied'),
('production_v34_runtime_evidence.sql', '8b276ab40c5f472ffc0c6e340776b5bde3bdf197e307e7ed3772bfb4320b77f3', 0, 'applied'),
('production_v35_learner_incident_workflow.sql', '686572c45884367e4f86eff885bcd4d929b4a6866f163be09a9151dcaafd4b19', 0, 'applied'),
('production_v36_worker_queue_hints.sql', 'b6a51ffa73bd297fa3249a9b3acc26c22e7c2e114f5274fda2404e4189bdb07b', 0, 'applied'),
('production_v37_recovery_stability.sql', '6a13bff9d4199e92949d4e4ea63c402d1a840058fb075a621d012f917ad98963', 0, 'applied'),
('production_v38_scenario_administration.sql', 'f1265b6355b3911adc36a65257aef5518479a3f05d1a794eb6063b560032783d', 0, 'applied'),
('production_v39_retire_competition_domains.sql', '14283220bde56bf2301ae32cb81884f0e0930710502f7d50885ea41898b8a025', 0, 'applied');


-- ============================================
-- CURRICULUM LEVELS
-- High-level progression used by the practice learning path.
-- ============================================
CREATE TABLE IF NOT EXISTS `curriculum_levels` (
  `level_id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `order_num` int(11) NOT NULL DEFAULT 0,
  `description` text DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`level_id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_order` (`order_num`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- CONCEPTS
-- Published topics with readiness thresholds and learning objectives.
-- ============================================
CREATE TABLE IF NOT EXISTS `concepts` (
  `concept_id` int(11) NOT NULL AUTO_INCREMENT,
  `level_id` int(11) DEFAULT NULL,
  `name` varchar(100) NOT NULL,
  `slug` varchar(100) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `order_num` int(11) DEFAULT 0,
  `learning_objectives` text DEFAULT NULL,
  `practice_problem_count` int(11) DEFAULT 0,
  `competitive_problem_count` int(11) DEFAULT 0,
  `readiness_threshold_percent` int(11) NOT NULL DEFAULT 80,
  `readiness_summary` text DEFAULT NULL,
  `is_published` tinyint(1) DEFAULT 1,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`concept_id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_level_order` (`level_id`,`order_num`),
  KEY `idx_slug` (`slug`),
  CONSTRAINT `concepts_ibfk_1` FOREIGN KEY (`level_id`) REFERENCES `curriculum_levels` (`level_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- PROBLEMS
-- Practice and competitive coding challenges with execution and curriculum metadata.
-- ============================================
CREATE TABLE IF NOT EXISTS `problems` (
  `problem_id` int(11) NOT NULL AUTO_INCREMENT,
  `concept_id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `normalized_title` varchar(255) GENERATED ALWAYS AS (LOWER(TRIM(`title`))) STORED,
  `description` text NOT NULL,
  `difficulty` enum('Easy','Medium','Hard') NOT NULL,
  `problem_type` enum('practice','competitive') DEFAULT 'competitive',
  `practice_type` enum('explanation','guided','practice') DEFAULT 'practice',
  `order_num` int(11) DEFAULT 0,
  `hint` text DEFAULT NULL,
  `explanation` text DEFAULT NULL,
  `function_signature` varchar(255) DEFAULT NULL,
  `problem_format` enum('script','function') NOT NULL DEFAULT 'script',
  `estimated_time_sec` int(11) NOT NULL DEFAULT 300,
  `xp_reward` int(11) NOT NULL DEFAULT 10,
  `points` int(11) NOT NULL DEFAULT 100,
  `learning_goal` varchar(255) DEFAULT NULL,
  `pattern_type` varchar(100) DEFAULT NULL,
  `cognitive_level` enum('recall','apply','combine','transfer') NOT NULL DEFAULT 'apply',
  `hint_level` enum('none','light','medium','strong') NOT NULL DEFAULT 'medium',
  `is_assessment` tinyint(1) NOT NULL DEFAULT 0,
  `variant_group` varchar(100) DEFAULT NULL,
  `guided_template` text DEFAULT NULL,
  `validation_type` enum('exact','normalized','custom') DEFAULT 'normalized',
  `validator_code` text DEFAULT NULL,
  `archived_at` datetime DEFAULT NULL,
  `archived_by` int(11) DEFAULT NULL,
  `archive_reason` varchar(255) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`problem_id`),
  KEY `idx_concept_type` (`concept_id`,`problem_type`),
  KEY `idx_concept_difficulty` (`concept_id`,`difficulty`),
  KEY `idx_concept_practice` (`concept_id`,`problem_type`,`practice_type`,`order_num`),
  KEY `idx_problems_format` (`problem_format`),
  KEY `idx_problems_type_format` (`problem_type`,`problem_format`),
  KEY `idx_problems_quality` (`difficulty`,`estimated_time_sec`,`xp_reward`,`points`),
  KEY `idx_problems_competition_ready` (`concept_id`,`difficulty`,`problem_type`,`problem_format`),
  KEY `idx_problems_curriculum_quality` (`concept_id`,`problem_type`,`cognitive_level`,`is_assessment`,`pattern_type`),
  KEY `idx_problems_archived` (`archived_at`,`problem_type`,`concept_id`),
  KEY `idx_problems_active_created` (`archived_at`,`created_at`),
  KEY `idx_problems_type_active_created` (`problem_type`,`archived_at`,`created_at`),
  KEY `idx_problems_difficulty_active_created` (`difficulty`,`archived_at`,`created_at`),
  UNIQUE KEY `unique_problem_identity` (`concept_id`,`problem_type`,`normalized_title`),
  CONSTRAINT `problems_ibfk_1` FOREIGN KEY (`concept_id`) REFERENCES `concepts` (`concept_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- TEST CASES
-- Visible and secret judge cases for script/function execution.
-- ============================================
CREATE TABLE IF NOT EXISTS `test_cases` (
  `test_case_id` int(11) NOT NULL AUTO_INCREMENT,
  `problem_id` int(11) NOT NULL,
  `input_data` text DEFAULT NULL,
  `expected_output` text DEFAULT NULL,
  `is_secret` tinyint(1) DEFAULT 0,
  PRIMARY KEY (`test_case_id`),
  KEY `idx_test_cases_problem_secret` (`problem_id`,`is_secret`),
  CONSTRAINT `test_cases_ibfk_1` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`problem_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- CONTENT REPORTS
-- Learner-submitted reports for problem statements, hints, and test cases.
-- ============================================
CREATE TABLE IF NOT EXISTS `content_reports` (
  `report_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `problem_id` int(11) DEFAULT NULL,
  `test_case_id` int(11) DEFAULT NULL,
  `context` enum('practice','arena','admin','other') NOT NULL DEFAULT 'practice',
  `category` enum('problem_statement','test_case','expected_output','hint','solution','other') NOT NULL DEFAULT 'other',
  `message` text NOT NULL,
  `status` enum('open','reviewing','resolved','dismissed') NOT NULL DEFAULT 'open',
  `admin_notes` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`report_id`),
  KEY `idx_content_reports_status_created` (`status`,`created_at` DESC),
  KEY `idx_content_reports_problem` (`problem_id`,`status`),
  KEY `idx_content_reports_user_created` (`user_id`,`created_at` DESC),
  KEY `idx_content_reports_status_category_created` (`status`,`category`,`created_at`),
  KEY `idx_content_reports_category_created` (`category`,`created_at`),
  CONSTRAINT `fk_content_reports_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_content_reports_problem` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`problem_id`) ON DELETE SET NULL,
  CONSTRAINT `fk_content_reports_test_case` FOREIGN KEY (`test_case_id`) REFERENCES `test_cases` (`test_case_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- TAGS
-- Reusable skill, topic, pattern, and meta labels.
-- ============================================
CREATE TABLE IF NOT EXISTS `tags` (
  `tag_id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `slug` varchar(100) NOT NULL,
  `category` enum('skill','pattern','topic','difficulty','meta') NOT NULL DEFAULT 'skill',
  `description` text DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`tag_id`),
  UNIQUE KEY `name` (`name`),
  UNIQUE KEY `slug` (`slug`),
  KEY `idx_tags_category` (`category`),
  KEY `idx_tags_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- PROBLEM TAGS
-- Many-to-many mapping between problems and skill tags.
-- ============================================
CREATE TABLE IF NOT EXISTS `problem_tags` (
  `problem_id` int(11) NOT NULL,
  `tag_id` int(11) NOT NULL,
  `is_primary` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`problem_id`,`tag_id`),
  KEY `idx_problem_tags_tag` (`tag_id`),
  KEY `idx_problem_tags_primary` (`problem_id`,`is_primary`),
  CONSTRAINT `problem_tags_ibfk_1` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`problem_id`) ON DELETE CASCADE,
  CONSTRAINT `problem_tags_ibfk_2` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`tag_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- COMPETITION SESSIONS
-- Match-level state for solo and competitive arena sessions.
-- ============================================
CREATE TABLE IF NOT EXISTS `sessions` (
  `session_id` int(11) NOT NULL AUTO_INCREMENT,
  `player1_id` int(11) NOT NULL,
  `player2_id` int(11) NOT NULL,
  `selected_concept_id` int(11) DEFAULT NULL,
  `player1_lives` int(11) DEFAULT 3,
  `player2_lives` int(11) DEFAULT 3,
  `status` enum('active','completed') DEFAULT 'active',
  `winner_id` int(11) DEFAULT NULL,
  `result_finalized_at` datetime DEFAULT NULL,
  `finalization_version` smallint unsigned NOT NULL DEFAULT 1,
  `player1_elo_change` int(11) DEFAULT 0,
  `player2_elo_change` int(11) DEFAULT 0,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`session_id`),
  KEY `player2_id` (`player2_id`),
  KEY `selected_concept_id` (`selected_concept_id`),
  KEY `winner_id` (`winner_id`),
  KEY `idx_sessions_status` (`status`),
  KEY `idx_sessions_finalization` (`status`,`result_finalized_at`),
  KEY `idx_sessions_players` (`player1_id`,`player2_id`),
  KEY `idx_sessions_elo` (`player1_elo_change`,`player2_elo_change`),
  KEY `idx_sessions_created` (`created_at`),
  KEY `idx_sessions_status_created` (`status`,`created_at`),
  KEY `idx_sessions_concept_status_created` (`selected_concept_id`,`status`,`created_at`),
  CONSTRAINT `sessions_ibfk_1` FOREIGN KEY (`player1_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `sessions_ibfk_2` FOREIGN KEY (`player2_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `sessions_ibfk_3` FOREIGN KEY (`selected_concept_id`) REFERENCES `concepts` (`concept_id`),
  CONSTRAINT `sessions_ibfk_4` FOREIGN KEY (`winner_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- SESSION PROBLEMS
-- Problem assignment plan for each match round.
-- ============================================
CREATE TABLE IF NOT EXISTS `session_problems` (
  `session_problem_id` int(11) NOT NULL AUTO_INCREMENT,
  `session_id` int(11) NOT NULL,
  `round_number` int(11) NOT NULL,
  `problem_id` int(11) NOT NULL,
  PRIMARY KEY (`session_problem_id`),
  KEY `session_id` (`session_id`),
  KEY `problem_id` (`problem_id`),
  CONSTRAINT `session_problems_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `sessions` (`session_id`) ON DELETE CASCADE,
  CONSTRAINT `session_problems_ibfk_2` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`problem_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- ROUNDS
-- Round state, timing, and winner tracking.
-- ============================================
CREATE TABLE IF NOT EXISTS `rounds` (
  `round_id` int(11) NOT NULL AUTO_INCREMENT,
  `session_id` int(11) NOT NULL,
  `round_number` int(11) NOT NULL,
  `problem_id` int(11) NOT NULL,
  `winner_id` int(11) DEFAULT NULL,
  `status` enum('waiting','reading','coding','ended') DEFAULT 'waiting',
  `start_time` datetime DEFAULT NULL,
  `reading_end_time` datetime DEFAULT NULL,
  `end_time` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`round_id`),
  KEY `problem_id` (`problem_id`),
  KEY `winner_id` (`winner_id`),
  KEY `idx_round_session` (`session_id`),
  CONSTRAINT `rounds_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `sessions` (`session_id`) ON DELETE CASCADE,
  CONSTRAINT `rounds_ibfk_2` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`problem_id`),
  CONSTRAINT `rounds_ibfk_3` FOREIGN KEY (`winner_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- SUBMISSIONS
-- Submitted code, execution result, and idempotency data.
-- ============================================
CREATE TABLE IF NOT EXISTS `submissions` (
  `submission_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `round_id` int(11) NOT NULL,
  `problem_id` int(11) DEFAULT NULL,
  `idempotency_key` varchar(36) DEFAULT NULL,
  `result_data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`result_data`)),
  `code` text DEFAULT NULL,
  `result` enum('correct','wrong','runtime_error') DEFAULT NULL,
  `submitted_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`submission_id`),
  UNIQUE KEY `idempotency_key` (`idempotency_key`),
  UNIQUE KEY `uq_submissions_user_round` (`user_id`,`round_id`),
  KEY `problem_id` (`problem_id`),
  KEY `idx_submission_round` (`round_id`),
  KEY `idx_submission_user` (`user_id`),
  KEY `idx_submissions_idempotency` (`idempotency_key`),
  CONSTRAINT `submissions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`),
  CONSTRAINT `submissions_ibfk_2` FOREIGN KEY (`round_id`) REFERENCES `rounds` (`round_id`),
  CONSTRAINT `submissions_ibfk_3` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`problem_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER STATS
-- Competitive record and rating separated from authentication data.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_stats` (
  `user_id` int(11) NOT NULL,
  `total_matches` int(11) DEFAULT 0,
  `wins` int(11) DEFAULT 0,
  `losses` int(11) DEFAULT 0,
  `elo` int(11) DEFAULT 1200,
  `elo_change` int(11) DEFAULT 0,
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_stats_elo` (`elo`),
  CONSTRAINT `user_stats_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER REWARD EVENTS
-- Idempotent reward ledger for XP and future achievement unlocks.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_reward_events` (
  `event_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `event_key` varchar(191) NOT NULL,
  `event_type` varchar(64) NOT NULL,
  `xp_amount` int(11) NOT NULL DEFAULT 0,
  `points_amount` int(11) NOT NULL DEFAULT 0,
  `source_type` varchar(64) DEFAULT NULL,
  `source_id` int(11) DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`event_id`),
  UNIQUE KEY `uq_user_reward_event_key` (`user_id`,`event_key`),
  KEY `idx_reward_user_created` (`user_id`,`created_at`),
  KEY `idx_reward_type` (`event_type`),
  CONSTRAINT `fk_reward_event_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `notification_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `event_key` VARCHAR(190) DEFAULT NULL,
  `type` VARCHAR(64) NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `message` TEXT DEFAULT NULL,
  `action_url` VARCHAR(255) DEFAULT NULL,
  `metadata` JSON DEFAULT NULL,
  `read_at` DATETIME DEFAULT NULL,
  `expires_at` DATETIME DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`notification_id`),
  UNIQUE KEY `uq_notifications_user_event` (`user_id`, `event_key`),
  KEY `idx_notifications_user_created` (`user_id`, `created_at` DESC, `notification_id` DESC),
  KEY `idx_notifications_user_unread` (`user_id`, `read_at`, `created_at` DESC),
  KEY `idx_notifications_user_type_created` (`user_id`, `type`, `created_at` DESC),
  KEY `idx_notifications_expires_at` (`expires_at`),
  KEY `idx_notifications_read_at` (`read_at`),
  CONSTRAINT `fk_notifications_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER PRACTICE PROGRESS
-- Per-problem practice state for each learner.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_practice_progress` (
  `progress_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `problem_id` int(11) NOT NULL,
  `status` enum('attempted','solved','skipped') DEFAULT 'attempted',
  `attempts` int(11) DEFAULT 1,
  `last_attempted_at` datetime DEFAULT current_timestamp(),
  `solved_at` datetime DEFAULT NULL,
  `time_spent_seconds` int(11) DEFAULT 0,
  `skip_count` int(11) NOT NULL DEFAULT 0,
  `last_skip_reason` varchar(80) DEFAULT NULL,
  `last_duration_seconds` int(11) NOT NULL DEFAULT 0,
  `last_submitted_code` mediumtext DEFAULT NULL,
  `last_submitted_language` varchar(30) DEFAULT NULL,
  `accepted_code` mediumtext DEFAULT NULL,
  `accepted_language` varchar(30) DEFAULT NULL,
  PRIMARY KEY (`progress_id`),
  UNIQUE KEY `unique_user_problem` (`user_id`,`problem_id`),
  KEY `problem_id` (`problem_id`),
  KEY `idx_upp_user_status` (`user_id`,`status`),
  KEY `idx_upp_user_solved` (`user_id`,`solved_at`),
  KEY `idx_upp_problem_status` (`problem_id`,`status`),
  CONSTRAINT `user_practice_progress_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `user_practice_progress_ibfk_2` FOREIGN KEY (`problem_id`) REFERENCES `problems` (`problem_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- ADMIN AUDIT LOGS
-- Durable record of sensitive admin mutations.
-- ============================================
CREATE TABLE IF NOT EXISTS `admin_audit_logs` (
  `audit_id` int(11) NOT NULL AUTO_INCREMENT,
  `admin_user_id` int(11) DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `category` varchar(50) DEFAULT NULL,
  `severity` varchar(20) NOT NULL DEFAULT 'info',
  `status` varchar(20) NOT NULL DEFAULT 'success',
  `entity_type` varchar(80) NOT NULL,
  `entity_id` varchar(80) DEFAULT NULL,
  `summary` varchar(255) NOT NULL,
  `metadata` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`metadata`)),
  `ip_address` varchar(64) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`audit_id`),
  KEY `idx_admin_audit_admin` (`admin_user_id`,`created_at`),
  KEY `idx_admin_audit_entity` (`entity_type`,`entity_id`),
  KEY `idx_admin_audit_action` (`action`,`created_at`),
  KEY `idx_admin_audit_category` (`category`,`created_at`),
  KEY `idx_admin_audit_severity_status` (`severity`,`status`,`created_at`),
  KEY `idx_admin_audit_created` (`created_at`,`audit_id`),
  CONSTRAINT `admin_audit_logs_ibfk_1` FOREIGN KEY (`admin_user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER ACTIVITY EVENTS
-- Append-only learner and account activity evidence.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_activity_events` (
  `event_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `event_type` varchar(64) NOT NULL,
  `context` varchar(64) DEFAULT NULL,
  `entity_type` varchar(64) DEFAULT NULL,
  `entity_id` varchar(80) DEFAULT NULL,
  `duration_seconds` int(11) DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`event_id`),
  KEY `idx_activity_user_created` (`user_id`,`created_at` DESC),
  KEY `idx_activity_type_created` (`event_type`,`created_at` DESC),
  KEY `idx_activity_entity` (`entity_type`,`entity_id`),
  CONSTRAINT `fk_activity_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- SYSTEM EVENT METRICS
-- Append-only operational telemetry for timing, socket, and reliability analytics.
-- ============================================
CREATE TABLE IF NOT EXISTS `system_event_metrics` (
  `metric_id` bigint(20) NOT NULL AUTO_INCREMENT,
  `event_type` varchar(80) NOT NULL,
  `context` varchar(64) DEFAULT NULL,
  `entity_type` varchar(64) DEFAULT NULL,
  `entity_id` varchar(80) DEFAULT NULL,
  `user_id` int(11) DEFAULT NULL,
  `session_id` int(11) DEFAULT NULL,
  `round_id` int(11) DEFAULT NULL,
  `submission_id` int(11) DEFAULT NULL,
  `socket_id` varchar(128) DEFAULT NULL,
  `duration_ms` int(11) DEFAULT NULL,
  `status` varchar(40) DEFAULT NULL,
  `reason` varchar(120) DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`metric_id`),
  KEY `idx_system_event_metrics_event_created` (`event_type`,`created_at`),
  KEY `idx_system_event_metrics_context_created` (`context`,`created_at`),
  KEY `idx_system_event_metrics_entity_created` (`entity_type`,`entity_id`,`created_at`),
  KEY `idx_system_event_metrics_user_created` (`user_id`,`created_at`),
  KEY `idx_system_event_metrics_session_created` (`session_id`,`created_at`),
  KEY `idx_system_event_metrics_status_created` (`status`,`created_at`),
  CONSTRAINT `fk_system_event_metrics_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER ACTIVE SESSIONS
-- Coarse active-duration rollups for account analytics.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_active_sessions` (
  `active_session_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `source` varchar(64) NOT NULL DEFAULT 'web',
  `started_at` datetime NOT NULL DEFAULT current_timestamp(),
  `last_seen_at` datetime NOT NULL DEFAULT current_timestamp(),
  `ended_at` datetime DEFAULT NULL,
  `duration_seconds` int(11) NOT NULL DEFAULT 0,
  `ended_reason` varchar(64) DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`active_session_id`),
  KEY `idx_active_sessions_user_started` (`user_id`,`started_at` DESC),
  KEY `idx_active_sessions_open` (`user_id`,`ended_at`),
  CONSTRAINT `fk_active_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- LEARNER SUPPORT NOTES
-- Admin support follow-up status and notes for at-risk learners.
-- ============================================
CREATE TABLE IF NOT EXISTS `learner_support_notes` (
  `note_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `admin_user_id` int(11) DEFAULT NULL,
  `status` enum('open','watching','resolved') NOT NULL DEFAULT 'open',
  `note` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`note_id`),
  KEY `idx_learner_support_user_created` (`user_id`,`created_at` DESC),
  KEY `idx_learner_support_status_created` (`status`,`created_at` DESC),
  KEY `idx_learner_support_admin` (`admin_user_id`,`created_at` DESC),
  CONSTRAINT `fk_learner_support_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_learner_support_admin` FOREIGN KEY (`admin_user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- USER CONCEPT PROGRESS
-- Per-concept readiness and completion state.
-- ============================================
CREATE TABLE IF NOT EXISTS `user_concept_progress` (
  `progress_id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `concept_id` int(11) NOT NULL,
  `problems_attempted` int(11) DEFAULT 0,
  `problems_solved` int(11) DEFAULT 0,
  `completed_at` datetime DEFAULT NULL,
  `unlocked_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`progress_id`),
  UNIQUE KEY `unique_user_concept` (`user_id`,`concept_id`),
  KEY `concept_id` (`concept_id`),
  KEY `idx_ucp_user_completed` (`user_id`,`completed_at`),
  CONSTRAINT `user_concept_progress_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `user_concept_progress_ibfk_2` FOREIGN KEY (`concept_id`) REFERENCES `concepts` (`concept_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================
-- GAME SETTINGS
-- Runtime tunables for matchmaking and round behavior.
-- ============================================
CREATE TABLE IF NOT EXISTS `game_settings` (
  `setting_key` varchar(50) NOT NULL,
  `setting_value` varchar(255) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- GAME SETTINGS: Progressive Timing System
-- Replaces fixed 60-second rounds with level-based timing.
-- Total time = level_base_time × difficulty_multiplier
-- Reading time = total_time × reading_pct / 100
-- ============================================
INSERT INTO game_settings (setting_key, setting_value, description) VALUES

-- Level base times (seconds)
('level_1_base_time', '45', 'Base time for Level 1 (Programming Foundations)'),
('level_2_base_time', '50', 'Base time for Level 2 (Control Flow)'),
('level_3_base_time', '55', 'Base time for Level 3 (Iteration)'),
('level_4_base_time', '60', 'Base time for Level 4 (Functions and Decomposition)'),
('level_5_base_time', '65', 'Base time for Level 5 (Collections and Text)'),
('level_6_base_time', '70', 'Base time for Level 6 (Object-Oriented Programming)'),
('level_7_base_time', '75', 'Base time for Level 7 (Recursion)'),
('level_8_base_time', '80', 'Base time for Level 8 (Data Structures)'),
('level_9_base_time', '90', 'Base time for Level 9 (Algorithms)'),
('level_10_base_time', '90', 'Base time for Level 10 (Applied Problem Solving)'),

-- Reading phase percentages
('level_1_reading_pct', '18', 'Reading phase percentage for Level 1'),
('level_2_reading_pct', '18', 'Reading phase percentage for Level 2'),
('level_3_reading_pct', '18', 'Reading phase percentage for Level 3'),
('level_4_reading_pct', '17', 'Reading phase percentage for Level 4'),
('level_5_reading_pct', '16', 'Reading phase percentage for Level 5'),
('level_6_reading_pct', '15', 'Reading phase percentage for Level 6'),
('level_7_reading_pct', '15', 'Reading phase percentage for Level 7'),
('level_8_reading_pct', '15', 'Reading phase percentage for Level 8'),
('level_9_reading_pct', '15', 'Reading phase percentage for Level 9'),
('level_10_reading_pct', '15', 'Reading phase percentage for Level 10'),

-- Difficulty multipliers
('difficulty_easy_mult', '1.0', 'Multiplier for Easy problems'),
('difficulty_medium_mult', '1.6', 'Multiplier for Medium problems'),
('difficulty_hard_mult', '2.4', 'Multiplier for Hard problems'),

-- Core game settings
('lives_per_player', '3', 'Number of lives each player starts with'),
('rounds_per_match', '5', 'Maximum number of rounds in a match');

-- ============================================
-- PERFORMANCE INDEXES
-- Additional composite indexes for matchmaking,
-- round lookup, submissions, practice progress,
-- problem listing, and reward-event queries.
-- ============================================
ALTER TABLE `sessions`
  ADD INDEX `idx_sessions_status_p1_created` (`status`, `player1_id`, `created_at`),
  ADD INDEX `idx_sessions_status_p2_created` (`status`, `player2_id`, `created_at`);

ALTER TABLE `rounds`
  ADD INDEX `idx_rounds_session_status_number` (`session_id`, `status`, `round_number`);

ALTER TABLE `submissions`
  ADD INDEX `idx_submissions_user_result_round` (`user_id`, `result`, `round_id`);

ALTER TABLE `problems`
  ADD INDEX `idx_problems_concept_practice_active_order` (`concept_id`, `problem_type`, `archived_at`, `order_num`);

ALTER TABLE `user_practice_progress`
  ADD INDEX `idx_upp_user_status_problem` (`user_id`, `status`, `problem_id`);

ALTER TABLE `user_reward_events`
  ADD INDEX `idx_reward_user_type_created` (`user_id`, `event_type`, `created_at`);

-- ============================================
-- END OF SCHEMA
-- ============================================
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================
-- SYSTEMS ARENA SCENARIO DOMAIN (V31)
-- Keep synchronized with production_v31_scenario_domain.sql.
-- ============================================
CREATE TABLE IF NOT EXISTS `competencies` (
  `competency_id` int unsigned NOT NULL AUTO_INCREMENT,
  `competency_key` varchar(80) NOT NULL,
  `name` varchar(140) NOT NULL,
  `description` text,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`competency_id`), UNIQUE KEY `uq_competencies_key` (`competency_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenarios` (
  `scenario_id` int unsigned NOT NULL AUTO_INCREMENT,
  `slug` varchar(120) NOT NULL, `title` varchar(180) NOT NULL, `summary` text NOT NULL,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `current_version_id` int unsigned DEFAULT NULL, `created_by` int DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`scenario_id`), UNIQUE KEY `uq_scenarios_slug` (`slug`), KEY `idx_scenarios_status` (`status`),
  CONSTRAINT `fk_scenarios_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_versions` (
  `scenario_version_id` int unsigned NOT NULL AUTO_INCREMENT, `scenario_id` int unsigned NOT NULL,
  `version_number` int unsigned NOT NULL,
  `lifecycle_status` enum('draft','review','published','archived') NOT NULL DEFAULT 'draft',
  `difficulty` enum('foundational','intermediate','advanced') NOT NULL,
  `severity` varchar(20) NOT NULL, `estimated_minutes` smallint unsigned NOT NULL,
  `impact` text NOT NULL, `initial_alert` text NOT NULL, `objectives` json NOT NULL,
  `stack` json NOT NULL, `runtime_key` varchar(120) NOT NULL,
  `fault_config` json DEFAULT NULL, `runtime_config` json DEFAULT NULL,
  `evidence_config` json DEFAULT NULL, `recovery_assertions` json DEFAULT NULL,
  `created_by` int DEFAULT NULL, `reviewed_at` datetime DEFAULT NULL,
  `published_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`scenario_version_id`), UNIQUE KEY `uq_scenario_versions_number` (`scenario_id`,`version_number`),
  CONSTRAINT `fk_scenario_versions_scenario` FOREIGN KEY (`scenario_id`) REFERENCES `scenarios` (`scenario_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_scenario_versions_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `scenarios` ADD CONSTRAINT `fk_scenarios_current_version`
  FOREIGN KEY (`current_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS `scenario_version_competencies` (
  `scenario_version_id` int unsigned NOT NULL, `competency_id` int unsigned NOT NULL,
  `display_order` smallint unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`scenario_version_id`,`competency_id`),
  CONSTRAINT `fk_svc_version` FOREIGN KEY (`scenario_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_svc_competency` FOREIGN KEY (`competency_id`) REFERENCES `competencies` (`competency_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_services` (
  `scenario_service_id` int unsigned NOT NULL AUTO_INCREMENT, `scenario_version_id` int unsigned NOT NULL,
  `service_key` varchar(80) NOT NULL, `display_name` varchar(140) NOT NULL,
  `service_type` varchar(60) NOT NULL, `display_order` smallint unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`scenario_service_id`), UNIQUE KEY `uq_scenario_service_key` (`scenario_version_id`,`service_key`),
  CONSTRAINT `fk_scenario_services_version` FOREIGN KEY (`scenario_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_artifacts` (
  `scenario_artifact_id` int unsigned NOT NULL AUTO_INCREMENT, `scenario_version_id` int unsigned NOT NULL,
  `artifact_key` varchar(100) NOT NULL,
  `artifact_type` enum('code','configuration','log','metric','event','documentation') NOT NULL,
  `title` varchar(180) NOT NULL, `visibility` enum('initial','discoverable','hidden') NOT NULL DEFAULT 'discoverable',
  `metadata` json DEFAULT NULL, `display_order` smallint unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`scenario_artifact_id`), UNIQUE KEY `uq_scenario_artifact_key` (`scenario_version_id`,`artifact_key`),
  CONSTRAINT `fk_scenario_artifacts_version` FOREIGN KEY (`scenario_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_hints` (
  `scenario_hint_id` int unsigned NOT NULL AUTO_INCREMENT, `scenario_version_id` int unsigned NOT NULL,
  `hint_order` smallint unsigned NOT NULL, `title` varchar(180) NOT NULL, `body` text NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`scenario_hint_id`), UNIQUE KEY `uq_scenario_hint_order` (`scenario_version_id`,`hint_order`),
  CONSTRAINT `fk_scenario_hints_version` FOREIGN KEY (`scenario_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_preview_runs` (
  `scenario_preview_run_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scenario_version_id` int unsigned NOT NULL, `requested_by` int DEFAULT NULL,
  `status` enum('passed','failed') NOT NULL, `validation_result` json NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`scenario_preview_run_id`),
  KEY `idx_scenario_preview_version_created` (`scenario_version_id`,`created_at`),
  CONSTRAINT `fk_scenario_preview_version` FOREIGN KEY (`scenario_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_scenario_preview_user` FOREIGN KEY (`requested_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `incident_sessions` (
  `incident_session_id` bigint unsigned NOT NULL AUTO_INCREMENT, `public_id` char(36) NOT NULL,
  `user_id` int NOT NULL, `scenario_id` int unsigned NOT NULL, `scenario_version_id` int unsigned NOT NULL,
  `status` enum('briefing','provisioning','investigating','mitigating','verifying','reporting','evaluating','evaluated','abandoned','expired','provision_failed') NOT NULL DEFAULT 'briefing',
  `state_version` int unsigned NOT NULL DEFAULT 1, `last_transition_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `started_at` datetime DEFAULT NULL, `completed_at` datetime DEFAULT NULL, `abandoned_at` datetime DEFAULT NULL, `expires_at` datetime DEFAULT NULL,
  `active_marker` tinyint GENERATED ALWAYS AS (case when `status` in ('briefing','provisioning','investigating','mitigating','verifying','reporting','evaluating') then 1 else NULL end) STORED,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`incident_session_id`), UNIQUE KEY `uq_incident_sessions_public_id` (`public_id`),
  UNIQUE KEY `uq_incident_sessions_active_scenario` (`user_id`,`scenario_id`,`active_marker`),
  KEY `idx_incident_sessions_user_status` (`user_id`,`status`,`updated_at`),
  KEY `idx_incident_sessions_scenario` (`scenario_id`,`scenario_version_id`),
  CONSTRAINT `fk_incident_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_incident_sessions_scenario` FOREIGN KEY (`scenario_id`) REFERENCES `scenarios` (`scenario_id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_incident_sessions_version` FOREIGN KEY (`scenario_version_id`) REFERENCES `scenario_versions` (`scenario_version_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `incident_session_events` (
  `incident_event_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `incident_session_id` bigint unsigned NOT NULL, `event_type` varchar(80) NOT NULL,
  `from_status` varchar(40) DEFAULT NULL, `to_status` varchar(40) DEFAULT NULL,
  `actor_type` enum('learner','system','operator') NOT NULL, `actor_user_id` int DEFAULT NULL,
  `idempotency_key` varchar(100) DEFAULT NULL, `reason` varchar(500) DEFAULT NULL,
  `metadata` json DEFAULT NULL, `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`incident_event_id`),
  UNIQUE KEY `uq_incident_event_idempotency` (`incident_session_id`,`idempotency_key`),
  KEY `idx_incident_events_timeline` (`incident_session_id`,`created_at`,`incident_event_id`),
  CONSTRAINT `fk_incident_events_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_incident_events_actor` FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_runtimes` (
  `scenario_runtime_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `incident_session_id` bigint unsigned NOT NULL, `runtime_identity` char(36) NOT NULL,
  `provider` enum('embedded','container') NOT NULL DEFAULT 'embedded',
  `status` enum('provisioning','running','resetting','failed','tearing_down','destroyed') NOT NULL DEFAULT 'provisioning',
  `generation` int unsigned NOT NULL DEFAULT 1, `fault_key` varchar(120) NOT NULL,
  `fault_config` json NOT NULL, `health_snapshot` json DEFAULT NULL,
  `provisioned_at` datetime DEFAULT NULL, `last_heartbeat_at` datetime DEFAULT NULL,
  `teardown_at` datetime DEFAULT NULL, `failure_reason` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`scenario_runtime_id`), UNIQUE KEY `uq_scenario_runtime_session` (`incident_session_id`),
  UNIQUE KEY `uq_scenario_runtime_identity` (`runtime_identity`),
  KEY `idx_scenario_runtime_cleanup` (`status`,`last_heartbeat_at`),
  CONSTRAINT `fk_scenario_runtime_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_runtime_services` (
  `runtime_service_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scenario_runtime_id` bigint unsigned NOT NULL, `service_key` varchar(80) NOT NULL,
  `service_type` varchar(60) NOT NULL, `health` enum('healthy','degraded','critical','stopped') NOT NULL,
  `details` json DEFAULT NULL, `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`runtime_service_id`), UNIQUE KEY `uq_runtime_service` (`scenario_runtime_id`,`service_key`),
  CONSTRAINT `fk_runtime_service_runtime` FOREIGN KEY (`scenario_runtime_id`) REFERENCES `scenario_runtimes` (`scenario_runtime_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_runtime_jobs` (
  `runtime_job_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `scenario_runtime_id` bigint unsigned NOT NULL, `correlation_id` varchar(100) NOT NULL,
  `job_type` varchar(80) NOT NULL, `status` enum('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
  `payload` json NOT NULL, `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`runtime_job_id`), UNIQUE KEY `uq_runtime_job_correlation` (`scenario_runtime_id`,`correlation_id`),
  KEY `idx_runtime_jobs_queue` (`scenario_runtime_id`,`status`,`created_at`),
  CONSTRAINT `fk_runtime_job_runtime` FOREIGN KEY (`scenario_runtime_id`) REFERENCES `scenario_runtimes` (`scenario_runtime_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scenario_runtime_evidence` (
  `evidence_id` bigint unsigned NOT NULL AUTO_INCREMENT, `scenario_runtime_id` bigint unsigned NOT NULL,
  `category` enum('log','health','metric','configuration','deployment','system_event') NOT NULL,
  `source` varchar(80) NOT NULL, `severity` enum('debug','info','warning','error','critical') NOT NULL DEFAULT 'info',
  `message` varchar(1000) NOT NULL, `correlation_id` varchar(100) DEFAULT NULL, `metadata` json DEFAULT NULL,
  `occurred_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`evidence_id`), KEY `idx_runtime_evidence_replay` (`scenario_runtime_id`,`evidence_id`),
  KEY `idx_runtime_evidence_filter` (`scenario_runtime_id`,`category`,`source`,`severity`,`evidence_id`),
  KEY `idx_runtime_evidence_correlation` (`scenario_runtime_id`,`correlation_id`),
  CONSTRAINT `fk_runtime_evidence_runtime` FOREIGN KEY (`scenario_runtime_id`) REFERENCES `scenario_runtimes` (`scenario_runtime_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `incident_actions` (
  `incident_action_id` bigint unsigned NOT NULL AUTO_INCREMENT, `incident_session_id` bigint unsigned NOT NULL, `user_id` int NOT NULL,
  `action_type` varchar(60) NOT NULL, `target` varchar(120) DEFAULT NULL, `request_payload` json DEFAULT NULL,
  `result_payload` json DEFAULT NULL, `mutation` tinyint(1) NOT NULL DEFAULT 0, `status` enum('succeeded','rejected','failed') NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`incident_action_id`),
  KEY `idx_incident_actions_timeline` (`incident_session_id`,`incident_action_id`),
  CONSTRAINT `fk_incident_actions_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_incident_actions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `incident_hypotheses` (
  `hypothesis_id` bigint unsigned NOT NULL AUTO_INCREMENT, `incident_session_id` bigint unsigned NOT NULL,
  `statement` varchar(1000) NOT NULL, `status` enum('proposed','supported','rejected','confirmed') NOT NULL DEFAULT 'proposed',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`hypothesis_id`), KEY `idx_hypotheses_session` (`incident_session_id`,`hypothesis_id`),
  CONSTRAINT `fk_hypotheses_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `incident_notes` (
  `note_id` bigint unsigned NOT NULL AUTO_INCREMENT, `incident_session_id` bigint unsigned NOT NULL, `body` text NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`note_id`), KEY `idx_notes_session` (`incident_session_id`,`note_id`),
  CONSTRAINT `fk_notes_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `incident_evidence_attachments` (
  `incident_session_id` bigint unsigned NOT NULL, `evidence_id` bigint unsigned NOT NULL, `annotation` varchar(500) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`incident_session_id`,`evidence_id`),
  CONSTRAINT `fk_attachment_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_attachment_evidence` FOREIGN KEY (`evidence_id`) REFERENCES `scenario_runtime_evidence` (`evidence_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `incident_hint_usage` (
  `hint_usage_id` bigint unsigned NOT NULL AUTO_INCREMENT, `incident_session_id` bigint unsigned NOT NULL,
  `scenario_hint_id` int unsigned NOT NULL, `used_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`hint_usage_id`), UNIQUE KEY `uq_incident_hint` (`incident_session_id`,`scenario_hint_id`),
  CONSTRAINT `fk_hint_usage_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_hint_usage_hint` FOREIGN KEY (`scenario_hint_id`) REFERENCES `scenario_hints` (`scenario_hint_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `incident_verifications` (
  `verification_id` bigint unsigned NOT NULL AUTO_INCREMENT, `incident_session_id` bigint unsigned NOT NULL,
  `idempotency_key` varchar(100) NOT NULL, `status` enum('observing','passed','failed') NOT NULL, `checks` json NOT NULL,
  `observation_started_at` datetime(3) DEFAULT NULL, `completed_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`verification_id`),
  UNIQUE KEY `uq_incident_verification_key` (`incident_session_id`,`idempotency_key`),
  CONSTRAINT `fk_verification_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `incident_reports` (
  `incident_report_id` bigint unsigned NOT NULL AUTO_INCREMENT, `incident_session_id` bigint unsigned NOT NULL,
  `impact` text NOT NULL, `symptoms` text NOT NULL, `root_cause` text NOT NULL, `evidence_summary` text NOT NULL,
  `mitigation` text NOT NULL, `prevention` text NOT NULL, `follow_up` text, `submitted_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`incident_report_id`), UNIQUE KEY `uq_incident_report_session` (`incident_session_id`),
  CONSTRAINT `fk_report_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `incident_evaluations` (
  `incident_evaluation_id` bigint unsigned NOT NULL AUTO_INCREMENT, `incident_session_id` bigint unsigned NOT NULL,
  `diagnosis_score` tinyint unsigned NOT NULL, `evidence_score` tinyint unsigned NOT NULL, `safety_score` tinyint unsigned NOT NULL,
  `verification_score` tinyint unsigned NOT NULL, `communication_score` tinyint unsigned NOT NULL, `overall_score` tinyint unsigned NOT NULL,
  `summary` text NOT NULL, `feedback` json NOT NULL, `evaluated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`incident_evaluation_id`), UNIQUE KEY `uq_incident_evaluation_session` (`incident_session_id`),
  CONSTRAINT `fk_evaluation_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `competency_evidence` (
  `competency_evidence_id` bigint unsigned NOT NULL AUTO_INCREMENT, `user_id` int NOT NULL,
  `incident_session_id` bigint unsigned NOT NULL, `competency_id` int unsigned NOT NULL, `score` tinyint unsigned NOT NULL,
  `evidence_summary` varchar(500) NOT NULL, `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`competency_evidence_id`), UNIQUE KEY `uq_competency_session` (`incident_session_id`,`competency_id`),
  KEY `idx_competency_user` (`user_id`,`competency_id`,`created_at`),
  CONSTRAINT `fk_competency_evidence_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_competency_evidence_session` FOREIGN KEY (`incident_session_id`) REFERENCES `incident_sessions` (`incident_session_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_competency_evidence_competency` FOREIGN KEY (`competency_id`) REFERENCES `competencies` (`competency_id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `competencies` (`competency_key`,`name`,`description`) VALUES
('log-investigation','Log investigation','Use structured logs and timestamps to isolate failures.'),
('queue-diagnosis','Queue diagnosis','Understand asynchronous work, backlogs, retries, and worker health.'),
('configuration-debugging','Configuration debugging','Distinguish configuration failures from code and infrastructure failures.'),
('recovery-verification','Recovery verification','Prove recovery and check for regressions or duplicate work.')
ON DUPLICATE KEY UPDATE `name`=VALUES(`name`),`description`=VALUES(`description`);

INSERT INTO `scenarios` (`slug`,`title`,`summary`,`status`) VALUES
('worker-queue-outage','Worker Queue Outage','Orders are accepted by the API, but background processing stopped after a configuration change.','published')
ON DUPLICATE KEY UPDATE `title`=VALUES(`title`),`summary`=VALUES(`summary`),`status`=VALUES(`status`);

SET @worker_scenario_id := (SELECT `scenario_id` FROM `scenarios` WHERE `slug`='worker-queue-outage');
INSERT INTO `scenario_versions` (`scenario_id`,`version_number`,`lifecycle_status`,`difficulty`,`severity`,`estimated_minutes`,`impact`,`initial_alert`,`objectives`,`stack`,`runtime_key`,`fault_config`,`runtime_config`,`evidence_config`,`recovery_assertions`,`published_at`) VALUES
(@worker_scenario_id,1,'published','foundational','SEV-2',30,'Customers can place orders, but confirmation and fulfillment jobs remain pending.','Pending order jobs have increased continuously for 12 minutes. API error rate remains normal.',JSON_ARRAY('Separate healthy request intake from failed asynchronous processing.','Use logs and queue state to identify the failing component.','Restore processing without creating duplicate orders.','Verify recovery and document the root cause.'),JSON_ARRAY('Node.js','Redis','BullMQ','MySQL'),'worker-queue-outage-v1',JSON_OBJECT('type','configuration_mismatch','target','order-worker'),JSON_OBJECT('provider','embedded-worker-queue-v1'),JSON_ARRAY('runtime_log','service_health','queue_metric','system_event'),JSON_ARRAY('worker_connected','queue_drained','orders_completed_once','stable'),NOW())
ON DUPLICATE KEY UPDATE `scenario_version_id`=LAST_INSERT_ID(`scenario_version_id`);
SET @worker_version_id := (SELECT `scenario_version_id` FROM `scenario_versions` WHERE `scenario_id`=@worker_scenario_id AND `version_number`=1);
UPDATE `scenarios` SET `current_version_id`=@worker_version_id WHERE `scenario_id`=@worker_scenario_id;
INSERT IGNORE INTO `scenario_version_competencies` (`scenario_version_id`,`competency_id`,`display_order`)
SELECT @worker_version_id,`competency_id`,FIELD(`competency_key`,'log-investigation','queue-diagnosis','configuration-debugging','recovery-verification') FROM `competencies`
WHERE `competency_key` IN ('log-investigation','queue-diagnosis','configuration-debugging','recovery-verification');
INSERT IGNORE INTO `scenario_services` (`scenario_version_id`,`service_key`,`display_name`,`service_type`,`display_order`) VALUES
(@worker_version_id,'orders-api','Orders API','api',1),(@worker_version_id,'order-worker','Order Worker','worker',2),
(@worker_version_id,'redis-primary','Redis Primary','queue',3),(@worker_version_id,'mysql','MySQL','database',4);
INSERT IGNORE INTO `scenario_hints` (`scenario_version_id`,`hint_order`,`title`,`body`) VALUES
(@worker_version_id,1,'Separate intake from processing','Compare the API health with the background worker and queue depth.'),
(@worker_version_id,2,'Inspect the connection endpoint','Compare the worker Redis port with the Redis service port.'),
(@worker_version_id,3,'Recovery requires a restart','After correcting the worker configuration, restart the worker and verify the queue drains.');

-- Systems Arena clean baseline: inherited competition tables are retired.
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `learner_support_notes`,`user_concept_progress`,`user_practice_progress`,`user_reward_events`,`user_stats`,`submissions`,`rounds`,`session_problems`,`sessions`,`problem_tags`,`tags`,`content_reports`,`test_cases`,`problems`,`concepts`,`curriculum_levels`,`game_settings`,`system_event_metrics`,`user_progress_summary`;
SET FOREIGN_KEY_CHECKS = 1;
