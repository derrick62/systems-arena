-- MySQL DDL auto-commits. Each structural step is therefore conditional so a
-- retry can safely continue after an interrupted or partially applied run.
SET @migration_ddl = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `sessions` ADD COLUMN `result_finalized_at` datetime DEFAULT NULL AFTER `winner_id`',
    'SELECT 1'
  )
    FROM information_schema.columns
   WHERE table_schema = DATABASE()
     AND table_name = 'sessions'
     AND column_name = 'result_finalized_at'
);
PREPARE migration_statement FROM @migration_ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_ddl = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `sessions` ADD COLUMN `finalization_version` smallint unsigned NOT NULL DEFAULT 1 AFTER `result_finalized_at`',
    'SELECT 1'
  )
    FROM information_schema.columns
   WHERE table_schema = DATABASE()
     AND table_name = 'sessions'
     AND column_name = 'finalization_version'
);
PREPARE migration_statement FROM @migration_ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @migration_ddl = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `sessions` ADD INDEX `idx_sessions_finalization` (`status`, `result_finalized_at`)',
    'SELECT 1'
  )
    FROM information_schema.statistics
   WHERE table_schema = DATABASE()
     AND table_name = 'sessions'
     AND index_name = 'idx_sessions_finalization'
);
PREPARE migration_statement FROM @migration_ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

-- Existing completed matches predate transactional finalization. Mark them as
-- legacy-finalized so retries cannot duplicate their historical statistics.
UPDATE `sessions`
   SET `result_finalized_at` = COALESCE(`created_at`, NOW()),
       `finalization_version` = 1
 WHERE `status` = 'completed'
   AND `result_finalized_at` IS NULL;

-- Earlier login rewards updated the XP summary directly. Preserve that earned
-- XP as one explicit baseline event so the ledger becomes the source of truth.
INSERT INTO `user_reward_events`
  (`user_id`, `event_key`, `event_type`, `xp_amount`, `points_amount`, `source_type`, `metadata`)
SELECT ups.`user_id`,
       'legacy_xp_baseline:v28',
       'legacy_xp_baseline',
       ups.`total_xp` - COALESCE(rewards.`ledger_xp`, 0),
       0,
       'migration',
       JSON_OBJECT('migration', 'production_v28_grading_migration_reliability.sql')
  FROM `user_progress_summary` ups
  LEFT JOIN (
    SELECT `user_id`, SUM(`xp_amount`) AS `ledger_xp`
      FROM `user_reward_events`
     GROUP BY `user_id`
  ) rewards ON rewards.`user_id` = ups.`user_id`
 WHERE ups.`total_xp` > COALESCE(rewards.`ledger_xp`, 0)
ON DUPLICATE KEY UPDATE `event_key` = VALUES(`event_key`);

SET @migration_ddl = (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `legal_documents` ADD COLUMN `is_public` tinyint(1) NOT NULL DEFAULT 1 AFTER `required_for_registration`',
    'SELECT 1'
  )
    FROM information_schema.columns
   WHERE table_schema = DATABASE()
     AND table_name = 'legal_documents'
     AND column_name = 'is_public'
);
PREPARE migration_statement FROM @migration_ddl;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

UPDATE `legal_documents`
   SET `public_path` = '/docs/legal/data-inventory',
       `is_public` = FALSE
 WHERE `document_key` = 'data_inventory';

DELETE FROM `notifications`
 WHERE `type` IN ('match_ready', 'challenge_received');
