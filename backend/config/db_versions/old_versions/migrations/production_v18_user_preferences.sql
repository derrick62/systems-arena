CREATE TABLE IF NOT EXISTS `user_preferences` (
  `user_id` int(11) NOT NULL,
  `notification_preferences` json DEFAULT NULL,
  `profile_privacy` json DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_user_preferences_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `user_preferences` (`user_id`, `notification_preferences`, `profile_privacy`)
SELECT `user_id`, `notification_preferences`, `profile_privacy`
FROM `users`
WHERE `notification_preferences` IS NOT NULL
   OR `profile_privacy` IS NOT NULL
ON DUPLICATE KEY UPDATE
  `notification_preferences` = COALESCE(`user_preferences`.`notification_preferences`, VALUES(`notification_preferences`)),
  `profile_privacy` = COALESCE(`user_preferences`.`profile_privacy`, VALUES(`profile_privacy`));
