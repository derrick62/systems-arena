-- Phase 4: competition readiness and selection efficiency
-- Keeps schema additive. These indexes support fair arena problem selection,
-- content health checks, and visible/secret test coverage lookups.

SET @idx := (
  SELECT COUNT(1)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'test_cases'
    AND INDEX_NAME = 'idx_test_cases_problem_secret'
);
SET @sql := IF(
  @idx = 0,
  'CREATE INDEX idx_test_cases_problem_secret ON test_cases (problem_id, is_secret)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx := (
  SELECT COUNT(1)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'problems'
    AND INDEX_NAME = 'idx_problems_competition_ready'
);
SET @sql := IF(
  @idx = 0,
  'CREATE INDEX idx_problems_competition_ready ON problems (concept_id, difficulty, problem_type, problem_format)',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
