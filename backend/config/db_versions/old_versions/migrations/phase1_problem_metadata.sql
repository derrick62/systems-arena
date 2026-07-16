-- Phase 1: execution/problem metadata foundation.
-- Apply after the current livecode v4 schema.

ALTER TABLE problems
  ADD COLUMN IF NOT EXISTS function_signature VARCHAR(255) NULL AFTER explanation,
  ADD COLUMN IF NOT EXISTS problem_format ENUM('script', 'function') NOT NULL DEFAULT 'script' AFTER function_signature;

UPDATE problems
SET problem_format = CASE
  WHEN function_signature IS NOT NULL AND TRIM(function_signature) <> '' THEN 'function'
  ELSE 'script'
END
WHERE problem_format IS NULL OR problem_format = '';

ALTER TABLE test_cases
  ADD COLUMN IF NOT EXISTS is_secret BOOLEAN NOT NULL DEFAULT FALSE AFTER expected_output;

SET @idx_exists = (
  SELECT COUNT(1)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'problems'
    AND index_name = 'idx_problems_format'
);
SET @sql = IF(
  @idx_exists = 0,
  'CREATE INDEX idx_problems_format ON problems (problem_format)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists = (
  SELECT COUNT(1)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'problems'
    AND index_name = 'idx_problems_type_format'
);
SET @sql = IF(
  @idx_exists = 0,
  'CREATE INDEX idx_problems_type_format ON problems (problem_type, problem_format)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
