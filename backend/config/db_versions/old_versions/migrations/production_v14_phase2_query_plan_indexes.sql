ALTER TABLE users
  ADD INDEX idx_users_created_at (created_at),
  ADD INDEX idx_users_admin_role_created (admin_role, created_at),
  ADD INDEX idx_users_disabled_created (disabled_at, created_at);

ALTER TABLE sessions
  ADD INDEX idx_sessions_status_created (status, created_at),
  ADD INDEX idx_sessions_concept_status_created (selected_concept_id, status, created_at);

ALTER TABLE problems
  ADD INDEX idx_problems_active_created (archived_at, created_at),
  ADD INDEX idx_problems_type_active_created (problem_type, archived_at, created_at),
  ADD INDEX idx_problems_concept_type_active_created (concept_id, problem_type, archived_at, created_at);

ALTER TABLE user_concept_progress
  ADD INDEX idx_ucp_user_completed_concept (user_id, completed_at, concept_id);

ALTER TABLE admin_audit_logs
  ADD INDEX idx_audit_category_severity_status_created (category, severity, status, created_at);
