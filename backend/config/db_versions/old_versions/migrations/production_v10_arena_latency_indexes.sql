ALTER TABLE submissions
  ADD INDEX idx_submissions_round_result_submitted (round_id, result, submitted_at),
  ADD INDEX idx_submissions_user_round (user_id, round_id);

ALTER TABLE problems
  ADD INDEX idx_problems_competition_active (concept_id, difficulty, problem_type, archived_at, problem_format, problem_id);
