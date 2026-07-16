ALTER TABLE `users`
  DROP FOREIGN KEY `users_disabled_by_fk`;

ALTER TABLE `users`
  DROP INDEX `idx_users_disabled_by`,
  DROP INDEX `idx_users_verification_token`,
  DROP INDEX `idx_users_email_change_token`,
  DROP INDEX `idx_users_username_changed_at`,
  DROP INDEX `idx_users_last_seen_at`,
  DROP INDEX `idx_users_lifecycle`;

ALTER TABLE `users`
  DROP COLUMN `pending_email`,
  DROP COLUMN `email_change_token`,
  DROP COLUMN `email_change_token_expires`,
  DROP COLUMN `email_verified`,
  DROP COLUMN `verification_token`,
  DROP COLUMN `verification_token_expires`,
  DROP COLUMN `disabled_by`,
  DROP COLUMN `disabled_reason`,
  DROP COLUMN `self_deactivated_at`,
  DROP COLUMN `deletion_requested_at`,
  DROP COLUMN `deletion_request_reason`,
  DROP COLUMN `anonymized_at`,
  DROP COLUMN `username_changed_at`,
  DROP COLUMN `username_change_count`,
  DROP COLUMN `current_streak`,
  DROP COLUMN `longest_streak`,
  DROP COLUMN `last_active_date`,
  DROP COLUMN `last_seen_at`,
  DROP COLUMN `active_seconds_total`,
  DROP COLUMN `total_xp`,
  DROP COLUMN `notification_preferences`,
  DROP COLUMN `profile_privacy`;
