SET @display_name_column_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'users'
    AND COLUMN_NAME = 'displayName'
);

SET @add_display_name_sql := IF(
  @display_name_column_exists = 0,
  'ALTER TABLE `users` ADD COLUMN `displayName` varchar(12) NOT NULL DEFAULT '''' AFTER `username`',
  'SELECT 1'
);

PREPARE add_display_name_stmt FROM @add_display_name_sql;
EXECUTE add_display_name_stmt;
DEALLOCATE PREPARE add_display_name_stmt;

UPDATE `users`
SET `displayName` = `username`
WHERE `displayName` = '';

UPDATE `users` AS u
INNER JOIN `name_approval_requests` AS r
  ON r.`userId` = u.`id`
  AND r.`status` IN ('pending', 'approved')
LEFT JOIN `users` AS existing_login
  ON existing_login.`username` = r.`requestedUsername`
  AND existing_login.`id` <> u.`id`
SET u.`username` = r.`requestedUsername`
WHERE u.`username` REGEXP '^P[0-9]{8}$'
  AND existing_login.`id` IS NULL;
