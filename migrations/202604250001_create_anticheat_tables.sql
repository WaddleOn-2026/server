CREATE TABLE IF NOT EXISTS `anti_cheat_rules` (
  `key` varchar(64) NOT NULL,
  `enabled` tinyint(1) NOT NULL DEFAULT 1,
  `severity` varchar(16) NOT NULL DEFAULT 'low',
  `strikePoints` int(11) NOT NULL DEFAULT 0,
  `detectOnly` tinyint(1) NOT NULL DEFAULT 1,
  `description` varchar(255) DEFAULT NULL,
  `config` json DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `anti_cheat_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `userId` int(11) DEFAULT NULL,
  `username` varchar(12) DEFAULT NULL,
  `world` varchar(32) DEFAULT NULL,
  `action` varchar(64) NOT NULL,
  `ruleKey` varchar(64) NOT NULL,
  `severity` varchar(16) NOT NULL DEFAULT 'low',
  `strikePoints` int(11) NOT NULL DEFAULT 0,
  `ipAddress` varchar(64) DEFAULT NULL,
  `socketId` varchar(128) DEFAULT NULL,
  `roomId` int(11) DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  `detectedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `anti_cheat_events_user_detected` (`userId`, `detectedAt`),
  KEY `anti_cheat_events_rule_detected` (`ruleKey`, `detectedAt`),
  KEY `anti_cheat_events_severity_detected` (`severity`, `detectedAt`),
  CONSTRAINT `anti_cheat_events_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `anti_cheat_events_rule_fk` FOREIGN KEY (`ruleKey`) REFERENCES `anti_cheat_rules` (`key`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `anti_cheat_strikes` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `userId` int(11) DEFAULT NULL,
  `eventId` bigint unsigned NOT NULL,
  `ruleKey` varchar(64) NOT NULL,
  `points` int(11) NOT NULL DEFAULT 1,
  `reason` varchar(255) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `expiresAt` datetime DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `anti_cheat_strikes_user_active` (`userId`, `active`, `createdAt`),
  KEY `anti_cheat_strikes_event` (`eventId`),
  KEY `anti_cheat_strikes_rule` (`ruleKey`),
  CONSTRAINT `anti_cheat_strikes_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `anti_cheat_strikes_event_fk` FOREIGN KEY (`eventId`) REFERENCES `anti_cheat_events` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `anti_cheat_strikes_rule_fk` FOREIGN KEY (`ruleKey`) REFERENCES `anti_cheat_rules` (`key`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `anti_cheat_rules` (`key`, `enabled`, `severity`, `strikePoints`, `detectOnly`, `description`, `config`) VALUES
('coin_invalid_payload', 1, 'medium', 1, 1, 'Client sent an invalid game_over coin payload.', JSON_OBJECT()),
('coin_negative_payout', 1, 'high', 1, 1, 'Client sent a negative game_over payout.', JSON_OBJECT()),
('coin_payout_too_high', 1, 'high', 1, 1, 'Client sent a game_over payout above the allowed room cap.', JSON_OBJECT()),
('coin_payout_too_fast', 1, 'medium', 1, 1, 'Client sent game_over too soon after starting a Flash game session.', JSON_OBJECT()),
('coin_duplicate_game_over', 1, 'medium', 1, 1, 'Client sent more than one accepted game_over for the same game session.', JSON_OBJECT()),
('coin_no_valid_session', 1, 'high', 1, 1, 'Client sent game_over without a valid Flash game session.', JSON_OBJECT()),
('coin_server_authoritative_game', 1, 'high', 1, 1, 'Client sent game_over for a server-authoritative game.', JSON_OBJECT())
ON DUPLICATE KEY UPDATE
  `enabled` = VALUES(`enabled`),
  `severity` = VALUES(`severity`),
  `strikePoints` = VALUES(`strikePoints`),
  `detectOnly` = VALUES(`detectOnly`),
  `description` = VALUES(`description`),
  `config` = VALUES(`config`);
