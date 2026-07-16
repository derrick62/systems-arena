ALTER TABLE `users`
  ADD INDEX `idx_users_created_at` (`created_at`),
  ADD INDEX `idx_users_admin_role_created` (`admin_role`, `created_at`),
  ADD INDEX `idx_users_is_admin_created` (`is_admin`, `created_at`),
  ADD INDEX `idx_users_disabled_created` (`disabled_at`, `created_at`);

ALTER TABLE `sessions`
  ADD INDEX `idx_sessions_created` (`created_at`),
  ADD INDEX `idx_sessions_status_created` (`status`, `created_at`),
  ADD INDEX `idx_sessions_concept_status_created` (`selected_concept_id`, `status`, `created_at`);

ALTER TABLE `problems`
  ADD INDEX `idx_problems_active_created` (`archived_at`, `created_at`),
  ADD INDEX `idx_problems_type_active_created` (`problem_type`, `archived_at`, `created_at`),
  ADD INDEX `idx_problems_difficulty_active_created` (`difficulty`, `archived_at`, `created_at`);

ALTER TABLE `content_reports`
  ADD INDEX `idx_content_reports_status_category_created` (`status`, `category`, `created_at`),
  ADD INDEX `idx_content_reports_category_created` (`category`, `created_at`);

ALTER TABLE `admin_audit_logs`
  ADD INDEX `idx_admin_audit_created` (`created_at`, `audit_id`);
