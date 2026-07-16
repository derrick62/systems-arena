-- Enforce the Arena rule that each participant receives one official Submit
-- attempt per round across every API instance.

DELETE duplicate_submission
  FROM submissions duplicate_submission
  JOIN submissions canonical_submission
    ON canonical_submission.user_id = duplicate_submission.user_id
   AND canonical_submission.round_id = duplicate_submission.round_id
   AND canonical_submission.submission_id < duplicate_submission.submission_id;

SET @has_user_round_unique := (
  SELECT COUNT(*)
    FROM information_schema.statistics
   WHERE table_schema = DATABASE()
     AND table_name = 'submissions'
     AND index_name = 'uq_submissions_user_round'
);
SET @user_round_unique_sql := IF(
  @has_user_round_unique = 0,
  'ALTER TABLE `submissions` ADD UNIQUE KEY `uq_submissions_user_round` (`user_id`, `round_id`)',
  'SELECT 1'
);
PREPARE user_round_unique_stmt FROM @user_round_unique_sql;
EXECUTE user_round_unique_stmt;
DEALLOCATE PREPARE user_round_unique_stmt;
