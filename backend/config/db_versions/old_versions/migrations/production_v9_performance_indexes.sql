ALTER TABLE sessions
  ADD INDEX idx_sessions_status_p1_created (status, player1_id, created_at),
  ADD INDEX idx_sessions_status_p2_created (status, player2_id, created_at);

ALTER TABLE rounds
  ADD INDEX idx_rounds_session_status_number (session_id, status, round_number);

ALTER TABLE submissions
  ADD INDEX idx_submissions_user_result_round (user_id, result, round_id);

ALTER TABLE problems
  ADD INDEX idx_problems_concept_practice_active_order (concept_id, problem_type, archived_at, order_num);

ALTER TABLE user_practice_progress
  ADD INDEX idx_upp_user_status_problem (user_id, status, problem_id);

ALTER TABLE user_reward_events
  ADD INDEX idx_reward_user_type_created (user_id, event_type, created_at);
