/**
LiveCode Arena Database Schema
--------------------------------
This file creates the full database structure for the system.

Tables included:

1. users
2. problems
3. test_cases
4. submissions
5. user_progress
6. matches
7. match_players
8. match_rounds

The schema is designed to support both
practice mode and competitive mode.
*/

CREATE DATABASE IF NOT EXISTS livecode_arena;

USE livecode_arena;



/* =========================================================
   USERS TABLE
   Stores registered users of the platform
========================================================= */

CREATE TABLE users (

    id INT AUTO_INCREMENT PRIMARY KEY,

    username VARCHAR(50) UNIQUE NOT NULL,

    email VARCHAR(100) UNIQUE NOT NULL,

    password_hash VARCHAR(255) NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

);



/* =========================================================
   PROBLEMS TABLE
   Stores programming challenges
========================================================= */

CREATE TABLE problems (

    id VARCHAR(100) PRIMARY KEY,

    title VARCHAR(255) NOT NULL,

    description TEXT NOT NULL,

    concept VARCHAR(100),

    difficulty VARCHAR(50),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

);



/* =========================================================
   TEST CASES TABLE
   Stores input/output pairs used for evaluation
========================================================= */

CREATE TABLE test_cases (

    id INT AUTO_INCREMENT PRIMARY KEY,

    problem_id VARCHAR(100),

    input TEXT,

    expected_output TEXT,

    FOREIGN KEY (problem_id)
        REFERENCES problems(id)
        ON DELETE CASCADE

);



/* =========================================================
   SUBMISSIONS TABLE
   Stores user code submissions
========================================================= */

CREATE TABLE submissions (

    id INT AUTO_INCREMENT PRIMARY KEY,

    user_id INT,

    problem_id VARCHAR(100),

    code TEXT,

    result VARCHAR(50),

    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (problem_id)
        REFERENCES problems(id)
        ON DELETE CASCADE

);



/* =========================================================
   USER PROGRESS TABLE
   Tracks problems solved by each user
========================================================= */

CREATE TABLE user_progress (

    id INT AUTO_INCREMENT PRIMARY KEY,

    user_id INT,

    problem_id VARCHAR(100),

    solved BOOLEAN DEFAULT FALSE,

    solved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(user_id, problem_id),

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    FOREIGN KEY (problem_id)
        REFERENCES problems(id)
        ON DELETE CASCADE

);



/* =========================================================
   MATCHES TABLE
   Stores competitive sessions
========================================================= */

CREATE TABLE matches (

    id INT AUTO_INCREMENT PRIMARY KEY,

    problem_id VARCHAR(100),

    status VARCHAR(50),

    winner_id INT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (problem_id)
        REFERENCES problems(id),

    FOREIGN KEY (winner_id)
        REFERENCES users(id)

);



/* =========================================================
   MATCH PLAYERS TABLE
   Stores players participating in matches
========================================================= */

CREATE TABLE match_players (

    id INT AUTO_INCREMENT PRIMARY KEY,

    match_id INT,

    user_id INT,

    lives INT DEFAULT 3,

    score INT DEFAULT 0,

    FOREIGN KEY (match_id)
        REFERENCES matches(id)
        ON DELETE CASCADE,

    FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE

);



/* =========================================================
   MATCH ROUNDS TABLE
   Stores round-by-round results
========================================================= */

CREATE TABLE match_rounds (

    id INT AUTO_INCREMENT PRIMARY KEY,

    match_id INT,

    round_number INT,

    problem_id VARCHAR(100),

    winner_id INT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (match_id)
        REFERENCES matches(id)
        ON DELETE CASCADE,

    FOREIGN KEY (problem_id)
        REFERENCES problems(id),

    FOREIGN KEY (winner_id)
        REFERENCES users(id)

);


CREATE TABLE concepts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE lessons (
    id INT AUTO_INCREMENT PRIMARY KEY,
    concept_id INT,
    title VARCHAR(255),
    content TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (concept_id)
        REFERENCES concepts(id)
        ON DELETE CASCADE
);

ALTER TABLE problems ADD concept_id INT;
ALTER TABLE problems ADD level INT DEFAULT 1;

ALTER TABLE problems
ADD FOREIGN KEY (concept_id)
REFERENCES concepts(id)
ON DELETE CASCADE;




-- ============================================
-- CREATE DATABASE
-- ============================================
CREATE DATABASE IF NOT EXISTS live_code;
USE live_code;

-- ============================================
-- USERS TABLE
-- ============================================
-- ============================================
-- UPDATED USERS TABLE
-- ============================================
-- Run this if you're creating a fresh database
-- OR use the ALTER TABLE statement below for existing databases
-- ============================================
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE, -- New column to track admin status
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================
-- CONCEPTS (TOPICS LIKE LOOPS, ARRAYS, ETC.)
-- ============================================
CREATE TABLE concepts (
    concept_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT
);

-- ============================================
-- PROBLEMS
-- ============================================
CREATE TABLE problems (
    problem_id INT AUTO_INCREMENT PRIMARY KEY,
    concept_id INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    difficulty ENUM('Easy', 'Medium', 'Hard') NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (concept_id) REFERENCES concepts(concept_id)
        ON DELETE CASCADE
);

-- ============================================
-- TEST CASES
-- ============================================
CREATE TABLE test_cases (
    test_case_id INT AUTO_INCREMENT PRIMARY KEY,
    problem_id INT NOT NULL,
    input_data TEXT,
    expected_output TEXT,

    FOREIGN KEY (problem_id) REFERENCES problems(problem_id)
        ON DELETE CASCADE
);

-- ============================================
-- SESSIONS (MATCHES)
-- ============================================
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

-- ============================================
-- SESSION PROBLEMS (PRE-GENERATED ROUNDS)
-- ============================================
CREATE TABLE session_problems (
    session_problem_id INT AUTO_INCREMENT PRIMARY KEY,
    session_id INT NOT NULL,
    round_number INT NOT NULL,
    problem_id INT NOT NULL,

    FOREIGN KEY (session_id) REFERENCES sessions(session_id)
        ON DELETE CASCADE,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id)
        ON DELETE CASCADE
);

-- ============================================
-- ROUNDS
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

    FOREIGN KEY (session_id) REFERENCES sessions(session_id)
        ON DELETE CASCADE,
    FOREIGN KEY (problem_id) REFERENCES problems(problem_id),
    FOREIGN KEY (winner_id) REFERENCES users(user_id)
);

-- ============================================
-- SUBMISSIONS
-- ============================================
CREATE TABLE submissions (
    submission_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    round_id INT NOT NULL,

    code TEXT,
    result ENUM('correct', 'wrong', 'runtime_error') NOT NULL,
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (round_id) REFERENCES rounds(round_id)
);

-- Same as Approach A
CREATE TABLE IF NOT EXISTS user_stats (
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
-- ============================================
-- INDEXES (FOR PERFORMANCE)
-- ============================================
CREATE INDEX idx_round_session ON rounds(session_id);
CREATE INDEX idx_submission_round ON submissions(round_id);
CREATE INDEX idx_submission_user ON submissions(user_id);
