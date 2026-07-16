-- ============================================
-- PRODUCTION v11 - FIRST LOGIN ONBOARDING + TERMS ACKNOWLEDGEMENT
-- Adds minimal user-state timestamps used by the dashboard onboarding gate.
-- ============================================

SET @has_onboarding_completed_at := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'onboarding_completed_at'
);

SET @sql := IF(
  @has_onboarding_completed_at = 0,
  'ALTER TABLE users ADD COLUMN onboarding_completed_at DATETIME DEFAULT NULL AFTER total_xp',
  'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_terms_accepted_at := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'terms_accepted_at'
);

SET @sql := IF(
  @has_terms_accepted_at = 0,
  'ALTER TABLE users ADD COLUMN terms_accepted_at DATETIME DEFAULT NULL AFTER onboarding_completed_at',
  'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
