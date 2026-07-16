-- ============================================
-- LIVE CODE ARENA - PRODUCTION DATABASE SCHEMA v5.0
-- Curriculum quality, Piston execution metadata, practice readiness, and competition support.
-- Run this file first on a fresh database, then apply seed v5.sql.
-- ============================================

CREATE DATABASE IF NOT EXISTS live_code;
USE live_code;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `game_settings`;
DROP TABLE IF EXISTS `user_concept_progress`;
DROP TABLE IF EXISTS `user_practice_progress`;
DROP TABLE IF EXISTS `admin_audit_logs`;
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
  `is_admin` tinyint(1) DEFAULT 0,
  `disabled_at` datetime DEFAULT NULL,
  `disabled_by` int(11) DEFAULT NULL,
  `disabled_reason` varchar(255) DEFAULT NULL,
  `current_streak` int(11) DEFAULT 0,
  `longest_streak` int(11) DEFAULT 0,
  `last_active_date` date DEFAULT NULL,
  `total_xp` int(11) DEFAULT 0,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_users_disabled_by` (`disabled_by`),
  CONSTRAINT `users_disabled_by_fk` FOREIGN KEY (`disabled_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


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
  `player1_elo_change` int(11) DEFAULT 0,
  `player2_elo_change` int(11) DEFAULT 0,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`session_id`),
  KEY `player2_id` (`player2_id`),
  KEY `selected_concept_id` (`selected_concept_id`),
  KEY `winner_id` (`winner_id`),
  KEY `idx_sessions_status` (`status`),
  KEY `idx_sessions_players` (`player1_id`,`player2_id`),
  KEY `idx_sessions_elo` (`player1_elo_change`,`player2_elo_change`),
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
  CONSTRAINT `admin_audit_logs_ibfk_1` FOREIGN KEY (`admin_user_id`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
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
('level_1_base_time', '45', 'Base time for Level 1 (Foundations) - Easy:45s Med:72s Hard:108s'),
('level_2_base_time', '50', 'Base time for Level 2 (Control Flow) - Easy:50s Med:80s Hard:120s'),
('level_3_base_time', '55', 'Base time for Level 3 (Data Structures) - Easy:55s Med:88s Hard:132s'),
('level_4_base_time', '60', 'Base time for Level 4 (Functions) - Easy:60s Med:96s Hard:144s'),
('level_5_base_time', '70', 'Base time for Level 5 (Algorithms) - Easy:70s Med:112s Hard:168s'),
('level_6_base_time', '80', 'Base time for Level 6 (Advanced DS) - Easy:80s Med:128s Hard:192s'),
('level_7_base_time', '90', 'Base time for Level 7 (Patterns) - Easy:90s Med:144s Hard:216s'),

-- Reading phase percentages
('level_1_reading_pct', '18', 'Reading phase percentage for Level 1'),
('level_2_reading_pct', '18', 'Reading phase percentage for Level 2'),
('level_3_reading_pct', '18', 'Reading phase percentage for Level 3'),
('level_4_reading_pct', '17', 'Reading phase percentage for Level 4'),
('level_5_reading_pct', '16', 'Reading phase percentage for Level 5'),
('level_6_reading_pct', '15', 'Reading phase percentage for Level 6'),
('level_7_reading_pct', '15', 'Reading phase percentage for Level 7'),

-- Difficulty multipliers
('difficulty_easy_mult', '1.0', 'Multiplier for Easy problems'),
('difficulty_medium_mult', '1.6', 'Multiplier for Medium problems'),
('difficulty_hard_mult', '2.4', 'Multiplier for Hard problems'),

-- Core game settings
('lives_per_player', '3', 'Number of lives each player starts with'),
('rounds_per_match', '5', 'Maximum number of rounds in a match');

-- ============================================
-- END OF SCHEMA
-- ============================================
SET FOREIGN_KEY_CHECKS = 1;


-- ============================================
-- LIVE CODE ARENA - PROGRESSIVE TIMING MIGRATION
-- ============================================
-- Run this on an existing database to update
-- from fixed 60-second rounds to level-based timing.
-- Only modifies the game_settings table.
-- ============================================

USE live_code;

-- Remove old single-duration settings
DELETE FROM game_settings 
WHERE setting_key IN ('round_duration', 'reading_duration');

-- Insert progressive timing settings (uses INSERT IGNORE to skip if already present)
INSERT IGNORE INTO game_settings (setting_key, setting_value, description) VALUES

-- Level base times (seconds)
('level_1_base_time', '45', 'Base time for Level 1 (Foundations) - Easy:45s Med:72s Hard:108s'),
('level_2_base_time', '50', 'Base time for Level 2 (Control Flow) - Easy:50s Med:80s Hard:120s'),
('level_3_base_time', '55', 'Base time for Level 3 (Data Structures) - Easy:55s Med:88s Hard:132s'),
('level_4_base_time', '60', 'Base time for Level 4 (Functions) - Easy:60s Med:96s Hard:144s'),
('level_5_base_time', '70', 'Base time for Level 5 (Algorithms) - Easy:70s Med:112s Hard:168s'),
('level_6_base_time', '80', 'Base time for Level 6 (Advanced DS) - Easy:80s Med:128s Hard:192s'),
('level_7_base_time', '90', 'Base time for Level 7 (Patterns) - Easy:90s Med:144s Hard:216s'),

-- Reading phase percentages
('level_1_reading_pct', '18', 'Reading phase percentage for Level 1'),
('level_2_reading_pct', '18', 'Reading phase percentage for Level 2'),
('level_3_reading_pct', '18', 'Reading phase percentage for Level 3'),
('level_4_reading_pct', '17', 'Reading phase percentage for Level 4'),
('level_5_reading_pct', '16', 'Reading phase percentage for Level 5'),
('level_6_reading_pct', '15', 'Reading phase percentage for Level 6'),
('level_7_reading_pct', '15', 'Reading phase percentage for Level 7'),

-- Difficulty multipliers
('difficulty_easy_mult', '1.0', 'Multiplier for Easy problems'),
('difficulty_medium_mult', '1.6', 'Multiplier for Medium problems'),
('difficulty_hard_mult', '2.4', 'Multiplier for Hard problems');

-- Verify the migration
SELECT setting_key, setting_value, description 
FROM game_settings 
ORDER BY setting_key;
