-- ============================================
-- LIVE CODE ARENA - PRODUCTION DATABASE SCHEMA
-- ============================================
-- Version: 2.0
-- Description: Complete schema with curriculum,
-- practice mode, and competitive mode support.
-- ============================================

CREATE DATABASE IF NOT EXISTS live_code;
USE live_code;

-- ============================================
-- USERS
-- ============================================
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE,
    disabled_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- CURRICULUM LEVELS
-- Groups concepts into progressive difficulty tiers
-- ============================================
CREATE TABLE curriculum_levels (
    level_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    order_num INT NOT NULL DEFAULT 0,
    description TEXT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_order (order_num)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- CONCEPTS (Extended - now part of curriculum)
-- Serves as both topic reference and curriculum topic
-- ============================================
CREATE TABLE concepts (
    concept_id INT AUTO_INCREMENT PRIMARY KEY,
    level_id INT NULL,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NULL UNIQUE,
    description TEXT NULL,
    order_num INT DEFAULT 0,
    learning_objectives TEXT NULL,
    practice_problem_count INT DEFAULT 0,
    competitive_problem_count INT DEFAULT 0,
    is_published BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (level_id) REFERENCES curriculum_levels(level_id) ON DELETE SET NULL,
    INDEX idx_level_order (level_id, order_num),
    INDEX idx_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- PROBLEMS (Extended)
-- concept_id already exists, added practice/competitive type
-- ============================================
CREATE TABLE problems (
    problem_id INT AUTO_INCREMENT PRIMARY KEY,
    concept_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    difficulty ENUM('Easy', 'Medium', 'Hard') NOT NULL,
    problem_type ENUM('practice', 'competitive') DEFAULT 'competitive',
    practice_type ENUM('explanation', 'guided', 'practice') DEFAULT 'practice',
    order_num INT DEFAULT 0,
    hint TEXT NULL,
    explanation TEXT NULL,
    validation_type ENUM('exact', 'normalized', 'custom') DEFAULT 'normalized',
    validator_code TEXT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (concept_id) REFERENCES concepts(concept_id) ON DELETE CASCADE,
    INDEX idx_concept_type (concept_id, problem_type),
    INDEX idx_concept_difficulty (concept_id, difficulty),
    INDEX idx_concept_practice (concept_id, problem_type, practice_type, order_num)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TEST CASES (Unchanged)
-- ============================================
CREATE TABLE test_cases (
    test_case_id INT AUTO_INCREMENT PRIMARY KEY,
    problem_id INT NOT NULL,
    input_data TEXT,
    expected_output TEXT,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- SESSIONS (Matches - unchanged)
-- ============================================
CREATE TABLE sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    player1_id INT NOT NULL,
    player2_id INT NOT NULL,
    selected_concept_id INT NULL,
    player1_lives INT DEFAULT 3,
    player2_lives INT DEFAULT 3,
    status ENUM('active', 'completed') DEFAULT 'active',
    winner_id INT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player1_id) REFERENCES users(user_id),
    FOREIGN KEY (player2_id) REFERENCES users(user_id),
    FOREIGN KEY (selected_concept_id) REFERENCES concepts(concept_id),
    FOREIGN KEY (winner_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- SESSION PROBLEMS (Pre-generated rounds - unchanged)
-- ============================================
CREATE TABLE session_problems (
    session_problem_id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    round_number INT NOT NULL,
    problem_id INT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- ROUNDS (Unchanged)
-- ============================================
CREATE TABLE rounds (
    round_id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    round_number INT NOT NULL,
    problem_id INT NOT NULL,
    winner_id INT NULL,
    status ENUM('waiting', 'reading', 'coding', 'ended') DEFAULT 'waiting',
    start_time DATETIME NULL,
    reading_end_time DATETIME NULL,
    end_time DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id),
    FOREIGN KEY (winner_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- SUBMISSIONS (Updated)
-- ============================================
CREATE TABLE submissions (
    submission_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    round_id INT NOT NULL,
    problem_id INT NULL,
    idempotency_key VARCHAR(36) UNIQUE NULL,
    result_data JSON NULL,
    code TEXT NULL,
    result ENUM('correct', 'wrong', 'runtime_error') NULL,
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (round_id) REFERENCES rounds(round_id),
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id),
    INDEX idx_submission_round (round_id),
    INDEX idx_submission_user (user_id),
    INDEX idx_submissions_idempotency (idempotency_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- USER STATS (Competitive stats - unchanged)
-- ============================================
CREATE TABLE user_stats (
    user_id INT PRIMARY KEY,
    total_matches INT DEFAULT 0,
    wins INT DEFAULT 0,
    losses INT DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- USER PRACTICE PROGRESS (NEW)
-- Tracks individual problem completion in practice mode
-- ============================================
CREATE TABLE user_practice_progress (
    progress_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    problem_id INT NOT NULL,
    status ENUM('attempted', 'solved', 'skipped') DEFAULT 'attempted',
    attempts INT DEFAULT 1,
    last_attempted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    solved_at DATETIME NULL,
    time_spent_seconds INT DEFAULT 0,
    UNIQUE KEY unique_user_problem (user_id, problem_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id) ON DELETE CASCADE,
    INDEX idx_user_status (user_id, status),
    INDEX idx_user_solved (user_id, solved_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- USER CONCEPT PROGRESS (NEW)
-- Tracks overall progress per concept in practice mode
-- ============================================
CREATE TABLE user_concept_progress (
    progress_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    concept_id INT NOT NULL,
    problems_attempted INT DEFAULT 0,
    problems_solved INT DEFAULT 0,
    completed_at DATETIME NULL,
    unlocked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_user_concept (user_id, concept_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (concept_id) REFERENCES concepts(concept_id) ON DELETE CASCADE,
    INDEX idx_user_completed (user_id, completed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- GAME SETTINGS (Unchanged)
-- ============================================
CREATE TABLE game_settings (
    setting_key VARCHAR(50) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    description VARCHAR(255),
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO game_settings (setting_key, setting_value, description) VALUES
('round_duration', '60', 'Total round duration in seconds'),
('reading_duration', '10', 'Reading phase duration in seconds'),
('lives_per_player', '3', 'Number of lives each player starts with'),
('rounds_per_match', '5', 'Maximum number of rounds in a match');

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_round_session ON rounds(session_id);
CREATE INDEX idx_submission_round ON submissions(round_id);
CREATE INDEX idx_submission_user ON submissions(user_id);
CREATE INDEX idx_sessions_status ON sessions(status);
CREATE INDEX idx_sessions_players ON sessions(player1_id, player2_id);
