CREATE DATABASE IF NOT EXISTS live_code;
USE live_code;

CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE,
    disabled_at DATETIME NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE concepts (
    concept_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT
);

CREATE TABLE problems (
    problem_id INT AUTO_INCREMENT PRIMARY KEY,
    concept_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    difficulty ENUM('Easy', 'Medium', 'Hard') NOT NULL,
    validation_type ENUM('exact', 'normalized', 'custom') DEFAULT 'normalized',
    validator_code TEXT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (concept_id) REFERENCES concepts(concept_id) ON DELETE CASCADE
);

CREATE TABLE test_cases (
    test_case_id INT AUTO_INCREMENT PRIMARY KEY,
    problem_id INT NOT NULL,
    input_data TEXT,
    expected_output TEXT,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id) ON DELETE CASCADE
);

CREATE TABLE sessions (
    session_id INT AUTO_INCREMENT PRIMARY KEY,
    player1_id INT NOT NULL,
    player2_id INT NOT NULL,
    selected_concept_id INT,
    player1_lives INT DEFAULT 3,
    player2_lives INT DEFAULT 3,
    status ENUM('active', 'completed') DEFAULT 'active',
    winner_id INT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (player1_id) REFERENCES users(user_id),
    FOREIGN KEY (player2_id) REFERENCES users(user_id),
    FOREIGN KEY (selected_concept_id) REFERENCES concepts(concept_id),
    FOREIGN KEY (winner_id) REFERENCES users(user_id)
);

CREATE TABLE session_problems (
    session_problem_id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    round_number INT NOT NULL,
    problem_id INT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id) ON DELETE CASCADE
);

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
);

-- ============================================
-- SUBMISSIONS TABLE (Updated)
-- ============================================
CREATE TABLE IF NOT EXISTS submissions (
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

CREATE TABLE user_stats (
    user_id INT PRIMARY KEY,
    total_matches INT DEFAULT 0,
    wins INT DEFAULT 0,
    losses INT DEFAULT 0,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE game_settings (
    setting_key VARCHAR(50) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    description VARCHAR(255),
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO game_settings (setting_key, setting_value, description) VALUES
('round_duration', '60', 'Total round duration in seconds'),
('reading_duration', '10', 'Reading phase duration in seconds'),
('lives_per_player', '3', 'Number of lives each player starts with'),
('rounds_per_match', '5', 'Maximum number of rounds in a match');

CREATE INDEX idx_round_session ON rounds(session_id);
CREATE INDEX idx_submission_round ON submissions(round_id);
CREATE INDEX idx_submission_user ON submissions(user_id);
