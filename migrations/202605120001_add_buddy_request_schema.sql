SET @has_best_buddy := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'buddies'
    AND COLUMN_NAME = 'bestBuddy'
);

SET @add_best_buddy := IF(
  @has_best_buddy = 0,
  'ALTER TABLE `buddies` ADD COLUMN `bestBuddy` tinyint(1) NOT NULL DEFAULT 0 AFTER `buddyId`',
  'SELECT 1'
);

PREPARE add_best_buddy_stmt FROM @add_best_buddy;
EXECUTE add_best_buddy_stmt;
DEALLOCATE PREPARE add_best_buddy_stmt;

CREATE TABLE IF NOT EXISTS `buddies_request` (
  `userId` int(11) NOT NULL,
  `requesterId` int(11) NOT NULL,
  PRIMARY KEY (`userId`, `requesterId`) USING BTREE,
  KEY `buddies_request_ibfk_2` (`requesterId`),
  CONSTRAINT `buddies_request_ibfk_1` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `buddies_request_ibfk_2` FOREIGN KEY (`requesterId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COMMENT='User buddy requests';
