CREATE TABLE IF NOT EXISTS `player_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `userId` int(11) DEFAULT NULL,
  `username` varchar(20) DEFAULT NULL,
  `displayName` varchar(20) DEFAULT NULL,
  `action` varchar(64) NOT NULL,
  `details` json DEFAULT NULL,
  `roomId` int(11) DEFAULT NULL,
  `world` varchar(32) DEFAULT NULL,
  `ipAddress` varchar(64) DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `player_logs_created` (`createdAt`),
  KEY `player_logs_user_created` (`userId`, `createdAt`),
  KEY `player_logs_action_created` (`action`, `createdAt`),
  CONSTRAINT `player_logs_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
