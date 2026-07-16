CREATE TABLE IF NOT EXISTS `user_lifecycle` (
  `user_id` int(11) NOT NULL,
  `disabled_by` int(11) DEFAULT NULL,
  `disabled_reason` varchar(255) DEFAULT NULL,
  `self_deactivated_at` datetime DEFAULT NULL,
  `deletion_requested_at` datetime DEFAULT NULL,
  `deletion_request_reason` varchar(255) DEFAULT NULL,
  `anonymized_at` datetime DEFAULT NULL,
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`user_id`),
  KEY `idx_user_lifecycle_disabled_by` (`disabled_by`),
  KEY `idx_user_lifecycle_self_deactivated` (`self_deactivated_at`),
  KEY `idx_user_lifecycle_deletion_requested` (`deletion_requested_at`),
  KEY `idx_user_lifecycle_anonymized` (`anonymized_at`),
  KEY `idx_user_lifecycle_state` (`self_deactivated_at`,`deletion_requested_at`,`anonymized_at`),
  CONSTRAINT `fk_user_lifecycle_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_lifecycle_disabled_by` FOREIGN KEY (`disabled_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `user_lifecycle` (
  `user_id`,
  `disabled_by`,
  `disabled_reason`,
  `self_deactivated_at`,
  `deletion_requested_at`,
  `deletion_request_reason`,
  `anonymized_at`
)
SELECT
  `user_id`,
  `disabled_by`,
  `disabled_reason`,
  `self_deactivated_at`,
  `deletion_requested_at`,
  `deletion_request_reason`,
  `anonymized_at`
FROM `users`
WHERE `disabled_by` IS NOT NULL
   OR `disabled_reason` IS NOT NULL
   OR `self_deactivated_at` IS NOT NULL
   OR `deletion_requested_at` IS NOT NULL
   OR `deletion_request_reason` IS NOT NULL
   OR `anonymized_at` IS NOT NULL
ON DUPLICATE KEY UPDATE
  `disabled_by` = COALESCE(`user_lifecycle`.`disabled_by`, VALUES(`disabled_by`)),
  `disabled_reason` = COALESCE(`user_lifecycle`.`disabled_reason`, VALUES(`disabled_reason`)),
  `self_deactivated_at` = COALESCE(`user_lifecycle`.`self_deactivated_at`, VALUES(`self_deactivated_at`)),
  `deletion_requested_at` = COALESCE(`user_lifecycle`.`deletion_requested_at`, VALUES(`deletion_requested_at`)),
  `deletion_request_reason` = COALESCE(`user_lifecycle`.`deletion_request_reason`, VALUES(`deletion_request_reason`)),
  `anonymized_at` = COALESCE(`user_lifecycle`.`anonymized_at`, VALUES(`anonymized_at`));
