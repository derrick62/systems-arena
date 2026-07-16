CREATE TABLE IF NOT EXISTS `user_account_security` (
  `user_id` int(11) NOT NULL,
  `pending_email` varchar(100) DEFAULT NULL,
  `email_change_token` varchar(128) DEFAULT NULL,
  `email_change_token_expires` datetime DEFAULT NULL,
  `email_verified` tinyint(1) NOT NULL DEFAULT 0,
  `verification_token` varchar(128) DEFAULT NULL,
  `verification_token_expires` datetime DEFAULT NULL,
  `username_changed_at` datetime DEFAULT NULL,
  `username_change_count` int(11) NOT NULL DEFAULT 0,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_account_security_email_change_token` (`email_change_token`),
  KEY `idx_user_account_security_verification_token` (`verification_token`),
  KEY `idx_user_account_security_username_changed_at` (`username_changed_at`),
  CONSTRAINT `fk_user_account_security_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `user_account_security` (
  `user_id`,
  `pending_email`,
  `email_change_token`,
  `email_change_token_expires`,
  `email_verified`,
  `verification_token`,
  `verification_token_expires`,
  `username_changed_at`,
  `username_change_count`
)
SELECT
  `user_id`,
  `pending_email`,
  `email_change_token`,
  `email_change_token_expires`,
  `email_verified`,
  `verification_token`,
  `verification_token_expires`,
  `username_changed_at`,
  `username_change_count`
FROM `users`
WHERE `pending_email` IS NOT NULL
   OR `email_change_token` IS NOT NULL
   OR `email_verified` <> 0
   OR `verification_token` IS NOT NULL
   OR `username_changed_at` IS NOT NULL
   OR `username_change_count` <> 0
ON DUPLICATE KEY UPDATE
  `pending_email` = COALESCE(`user_account_security`.`pending_email`, VALUES(`pending_email`)),
  `email_change_token` = COALESCE(`user_account_security`.`email_change_token`, VALUES(`email_change_token`)),
  `email_change_token_expires` = COALESCE(`user_account_security`.`email_change_token_expires`, VALUES(`email_change_token_expires`)),
  `email_verified` = GREATEST(`user_account_security`.`email_verified`, VALUES(`email_verified`)),
  `verification_token` = COALESCE(`user_account_security`.`verification_token`, VALUES(`verification_token`)),
  `verification_token_expires` = COALESCE(`user_account_security`.`verification_token_expires`, VALUES(`verification_token_expires`)),
  `username_changed_at` = COALESCE(`user_account_security`.`username_changed_at`, VALUES(`username_changed_at`)),
  `username_change_count` = GREATEST(`user_account_security`.`username_change_count`, VALUES(`username_change_count`));
