UPDATE `users`
   SET `is_admin` = (`admin_role` <> 'user')
 WHERE `is_admin` IS NULL
    OR `is_admin` <> (`admin_role` <> 'user');

ALTER TABLE `users`
  MODIFY COLUMN `is_admin` tinyint(1) NOT NULL DEFAULT 0;

SET @has_admin_role_consistency := (
  SELECT COUNT(*)
    FROM information_schema.table_constraints
   WHERE constraint_schema = DATABASE()
     AND table_name = 'users'
     AND constraint_name = 'chk_users_admin_role_consistency'
     AND constraint_type = 'CHECK'
);
SET @admin_role_consistency_sql := IF(
  @has_admin_role_consistency = 0,
  'ALTER TABLE `users` ADD CONSTRAINT `chk_users_admin_role_consistency` CHECK ((`admin_role` = ''user'' AND `is_admin` = 0) OR (`admin_role` <> ''user'' AND `is_admin` = 1))',
  'SELECT 1'
);
PREPARE admin_role_consistency_stmt FROM @admin_role_consistency_sql;
EXECUTE admin_role_consistency_stmt;
DEALLOCATE PREPARE admin_role_consistency_stmt;
