CREATE TABLE IF NOT EXISTS `user_progress_summary` (
  `user_id` int(11) NOT NULL,
  `current_streak` int(11) NOT NULL DEFAULT 0,
  `longest_streak` int(11) NOT NULL DEFAULT 0,
  `last_active_date` date DEFAULT NULL,
  `total_xp` int(11) NOT NULL DEFAULT 0,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_progress_summary_total_xp` (`total_xp`),
  KEY `idx_user_progress_summary_last_active` (`last_active_date`),
  CONSTRAINT `fk_user_progress_summary_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `user_progress_summary` (
  `user_id`,
  `current_streak`,
  `longest_streak`,
  `last_active_date`,
  `total_xp`
)
SELECT
  `user_id`,
  COALESCE(`current_streak`, 0),
  COALESCE(`longest_streak`, 0),
  `last_active_date`,
  COALESCE(`total_xp`, 0)
FROM `users`
WHERE COALESCE(`current_streak`, 0) <> 0
   OR COALESCE(`longest_streak`, 0) <> 0
   OR `last_active_date` IS NOT NULL
   OR COALESCE(`total_xp`, 0) <> 0
ON DUPLICATE KEY UPDATE
  `current_streak` = GREATEST(`user_progress_summary`.`current_streak`, VALUES(`current_streak`)),
  `longest_streak` = GREATEST(`user_progress_summary`.`longest_streak`, VALUES(`longest_streak`)),
  `last_active_date` = COALESCE(`user_progress_summary`.`last_active_date`, VALUES(`last_active_date`)),
  `total_xp` = GREATEST(`user_progress_summary`.`total_xp`, VALUES(`total_xp`));
