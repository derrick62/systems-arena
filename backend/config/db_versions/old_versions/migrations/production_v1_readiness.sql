-- Production-ready v1 additions.
-- Apply after the current livecode schema.

ALTER TABLE problems
  ADD COLUMN function_signature VARCHAR(255) NULL,
  ADD COLUMN problem_format ENUM('script', 'function') NOT NULL DEFAULT 'script',
  ADD COLUMN learning_objective TEXT NULL,
  ADD COLUMN prerequisites TEXT NULL,
  ADD COLUMN starter_code TEXT NULL,
  ADD COLUMN common_mistakes TEXT NULL,
  ADD COLUMN sample_solution TEXT NULL,
  ADD COLUMN is_published BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE test_cases
  ADD COLUMN is_secret BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX idx_rounds_session ON rounds (session_id);
CREATE INDEX idx_rounds_status ON rounds (status);
CREATE INDEX idx_submissions_round_user ON submissions (round_id, user_id);
CREATE INDEX idx_test_cases_problem ON test_cases (problem_id);
CREATE INDEX idx_sessions_status ON sessions (status);
CREATE INDEX idx_sessions_player1 ON sessions (player1_id);
CREATE INDEX idx_sessions_player2 ON sessions (player2_id);
