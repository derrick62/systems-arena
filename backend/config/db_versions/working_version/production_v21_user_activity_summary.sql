CREATE TABLE IF NOT EXISTS `user_activity_summary` (
  `user_id` int(11) NOT NULL,
  `last_seen_at` datetime DEFAULT NULL,
  `active_seconds_total` int(11) NOT NULL DEFAULT 0,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_activity_summary_last_seen` (`last_seen_at`),
  CONSTRAINT `fk_user_activity_summary_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `user_activity_summary` (
  `user_id`,
  `last_seen_at`,
  `active_seconds_total`
)
SELECT
  `user_id`,
  `last_seen_at`,
  COALESCE(`active_seconds_total`, 0)
FROM `users`
WHERE `last_seen_at` IS NOT NULL
   OR COALESCE(`active_seconds_total`, 0) <> 0
ON DUPLICATE KEY UPDATE
  `last_seen_at` = COALESCE(`user_activity_summary`.`last_seen_at`, VALUES(`last_seen_at`)),
  `active_seconds_total` = GREATEST(`user_activity_summary`.`active_seconds_total`, VALUES(`active_seconds_total`));
