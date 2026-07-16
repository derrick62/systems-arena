ALTER TABLE `user_lifecycle`
  ADD COLUMN `deletion_status` enum('none','requested','approved','rejected','anonymized') NOT NULL DEFAULT 'none' AFTER `deletion_request_reason`,
  ADD COLUMN `deletion_reviewed_at` datetime DEFAULT NULL AFTER `anonymized_at`,
  ADD COLUMN `deletion_reviewed_by` int(11) DEFAULT NULL AFTER `deletion_reviewed_at`,
  ADD COLUMN `deletion_review_note` varchar(255) DEFAULT NULL AFTER `deletion_reviewed_by`,
  ADD COLUMN `deletion_completed_at` datetime DEFAULT NULL AFTER `deletion_review_note`,
  ADD INDEX `idx_user_lifecycle_deletion_status_requested` (`deletion_status`, `deletion_requested_at`),
  ADD INDEX `idx_user_lifecycle_deletion_reviewed_by` (`deletion_reviewed_by`),
  ADD CONSTRAINT `fk_user_lifecycle_deletion_reviewed_by` FOREIGN KEY (`deletion_reviewed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL;

UPDATE `user_lifecycle`
   SET `deletion_status` = CASE
     WHEN `anonymized_at` IS NOT NULL THEN 'anonymized'
     WHEN `deletion_requested_at` IS NOT NULL THEN 'requested'
     ELSE 'none'
   END,
       `deletion_completed_at` = CASE
     WHEN `anonymized_at` IS NOT NULL THEN `anonymized_at`
     ELSE `deletion_completed_at`
   END;
