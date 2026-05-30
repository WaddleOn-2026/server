SET @has_anticheat_admin_note := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'anti_cheat_events'
    AND COLUMN_NAME = 'adminNote'
);

SET @add_anticheat_admin_note := IF(
  @has_anticheat_admin_note = 0,
  'ALTER TABLE `anti_cheat_events` ADD COLUMN `adminNote` text DEFAULT NULL AFTER `metadata`',
  'SELECT 1'
);

PREPARE add_anticheat_admin_note_stmt FROM @add_anticheat_admin_note;
EXECUTE add_anticheat_admin_note_stmt;
DEALLOCATE PREPARE add_anticheat_admin_note_stmt;

SET @has_anticheat_closed_at := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'anti_cheat_events'
    AND COLUMN_NAME = 'closedAt'
);

SET @add_anticheat_closed_at := IF(
  @has_anticheat_closed_at = 0,
  'ALTER TABLE `anti_cheat_events` ADD COLUMN `closedAt` datetime DEFAULT NULL AFTER `adminNote`',
  'SELECT 1'
);

PREPARE add_anticheat_closed_at_stmt FROM @add_anticheat_closed_at;
EXECUTE add_anticheat_closed_at_stmt;
DEALLOCATE PREPARE add_anticheat_closed_at_stmt;

SET @has_anticheat_closed_by := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'anti_cheat_events'
    AND COLUMN_NAME = 'closedBy'
);

SET @add_anticheat_closed_by := IF(
  @has_anticheat_closed_by = 0,
  'ALTER TABLE `anti_cheat_events` ADD COLUMN `closedBy` int(11) DEFAULT NULL AFTER `closedAt`',
  'SELECT 1'
);

PREPARE add_anticheat_closed_by_stmt FROM @add_anticheat_closed_by;
EXECUTE add_anticheat_closed_by_stmt;
DEALLOCATE PREPARE add_anticheat_closed_by_stmt;
