-- ============================================
-- PRODUCTION v13 - NOTIFICATION V2
-- Preferences, announcement metadata, and cleanup indexes.
-- ============================================

SET @has_notification_preferences := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'users'
    AND column_name = 'notification_preferences'
);

SET @sql := IF(
  @has_notification_preferences = 0,
  'ALTER TABLE users ADD COLUMN notification_preferences JSON DEFAULT NULL AFTER terms_accepted_at',
  'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_user_type_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'notifications'
    AND index_name = 'idx_notifications_user_type_created'
);

SET @sql := IF(
  @has_user_type_index = 0,
  'ALTER TABLE notifications ADD INDEX idx_notifications_user_type_created (user_id, type, created_at DESC)',
  'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_read_at_index := (
  SELECT COUNT(*)
  FROM information_schema.statistics
  WHERE table_schema = DATABASE()
    AND table_name = 'notifications'
    AND index_name = 'idx_notifications_read_at'
);

SET @sql := IF(
  @has_read_at_index = 0,
  'ALTER TABLE notifications ADD INDEX idx_notifications_read_at (read_at)',
  'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
