-- Club Penguin Infinite — full schema migration (run this file once on deploy)
-- Compatible with HeidiSQL, phpMyAdmin, DBeaver, and mysql CLI (no DELIMITER required)

CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `id` varchar(255) NOT NULL,
  `appliedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'displayName');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `users` ADD COLUMN `displayName` varchar(12) NOT NULL DEFAULT '''' AFTER `username`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'emailVerified');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `users` ADD COLUMN `emailVerified` tinyint(1) NOT NULL DEFAULT 0 AFTER `permaBan`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'emailVerifiedAt');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `users` ADD COLUMN `emailVerifiedAt` datetime DEFAULT NULL AFTER `emailVerified`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'ninjaRank');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `users` ADD COLUMN `ninjaRank` tinyint(1) NOT NULL DEFAULT 0 AFTER `flag`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'ninjaProgress');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `users` ADD COLUMN `ninjaProgress` tinyint NOT NULL DEFAULT 0 AFTER `ninjaRank`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'agentStatus');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `users` ADD COLUMN `agentStatus` tinyint(1) NOT NULL DEFAULT 0 AFTER `ninjaProgress`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'puffle');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `users` ADD COLUMN `puffle` int(11) NOT NULL DEFAULT 0 AFTER `agentStatus`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pets' AND COLUMN_NAME = 'walking');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `pets` ADD COLUMN `walking` tinyint(1) NOT NULL DEFAULT 0 AFTER `feedPostcardId`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

CREATE TABLE IF NOT EXISTS `buddies_request` (
  `userId` int(11) NOT NULL,
  `requesterId` int(11) NOT NULL,
  PRIMARY KEY (`userId`, `requesterId`),
  KEY `buddies_request_requester` (`requesterId`),
  CONSTRAINT `buddies_request_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `buddies_request_requester_fk` FOREIGN KEY (`requesterId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `email_verification_tokens` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `userId` int(11) NOT NULL,
  `selector` varchar(24) NOT NULL,
  `secretHash` char(64) NOT NULL,
  `expiresAt` datetime NOT NULL,
  `consumedAt` datetime DEFAULT NULL,
  `lastSentAt` datetime DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email_verification_tokens_selector` (`selector`),
  KEY `email_verification_tokens_user` (`userId`),
  KEY `email_verification_tokens_expires` (`expiresAt`),
  CONSTRAINT `email_verification_tokens_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `name_approval_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `userId` int(11) NOT NULL,
  `requestedUsername` varchar(12) NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'pending',
  `reviewedBy` int(11) DEFAULT NULL,
  `reviewedAt` datetime DEFAULT NULL,
  `reviewNote` varchar(255) DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `name_approval_requests_status_created` (`status`, `createdAt`),
  KEY `name_approval_requests_user` (`userId`),
  KEY `name_approval_requests_requested` (`requestedUsername`),
  KEY `name_approval_requests_reviewer` (`reviewedBy`),
  CONSTRAINT `name_approval_requests_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `name_approval_requests_reviewer_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `admin_audit_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `adminId` int(11) DEFAULT NULL,
  `action` varchar(64) NOT NULL,
  `targetUserId` int(11) DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  `ipAddress` varchar(64) DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `admin_audit_logs_admin_created` (`adminId`, `createdAt`),
  KEY `admin_audit_logs_target_created` (`targetUserId`, `createdAt`),
  KEY `admin_audit_logs_action_created` (`action`, `createdAt`),
  CONSTRAINT `admin_audit_logs_admin_fk` FOREIGN KEY (`adminId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `admin_audit_logs_target_fk` FOREIGN KEY (`targetUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `moderation_reports` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reporterUserId` int(11) DEFAULT NULL,
  `reportedUserId` int(11) DEFAULT NULL,
  `category` varchar(32) NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'pending',
  `priority` varchar(16) NOT NULL DEFAULT 'normal',
  `message` varchar(500) DEFAULT NULL,
  `evidence` json DEFAULT NULL,
  `roomId` int(11) DEFAULT NULL,
  `world` varchar(32) DEFAULT NULL,
  `reviewedBy` int(11) DEFAULT NULL,
  `reviewedAt` datetime DEFAULT NULL,
  `actionNote` varchar(255) DEFAULT NULL,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `moderation_reports_status_created` (`status`, `createdAt`),
  KEY `moderation_reports_reported_created` (`reportedUserId`, `createdAt`),
  KEY `moderation_reports_reporter_created` (`reporterUserId`, `createdAt`),
  KEY `moderation_reports_category_created` (`category`, `createdAt`),
  KEY `moderation_reports_reviewer` (`reviewedBy`),
  CONSTRAINT `moderation_reports_reporter_fk` FOREIGN KEY (`reporterUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `moderation_reports_reported_fk` FOREIGN KEY (`reportedUserId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `moderation_reports_reviewer_fk` FOREIGN KEY (`reviewedBy`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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
  `adminNote` text DEFAULT NULL,
  `closedAt` datetime DEFAULT NULL,
  `closedBy` int(11) DEFAULT NULL,
  `detectedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `anti_cheat_events_user_detected` (`userId`, `detectedAt`),
  KEY `anti_cheat_events_rule_detected` (`ruleKey`, `detectedAt`),
  KEY `anti_cheat_events_severity_detected` (`severity`, `detectedAt`),
  CONSTRAINT `anti_cheat_events_user_fk` FOREIGN KEY (`userId`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `anti_cheat_events_rule_fk` FOREIGN KEY (`ruleKey`) REFERENCES `anti_cheat_rules` (`key`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'anti_cheat_events' AND COLUMN_NAME = 'adminNote');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `anti_cheat_events` ADD COLUMN `adminNote` text DEFAULT NULL AFTER `metadata`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'anti_cheat_events' AND COLUMN_NAME = 'closedAt');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `anti_cheat_events` ADD COLUMN `closedAt` datetime DEFAULT NULL AFTER `adminNote`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'anti_cheat_events' AND COLUMN_NAME = 'closedBy');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `anti_cheat_events` ADD COLUMN `closedBy` int(11) DEFAULT NULL AFTER `closedAt`', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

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

CREATE TABLE IF NOT EXISTS `whats_new_posts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `slug` varchar(160) NOT NULL,
  `title` varchar(255) NOT NULL,
  `category` varchar(64) NOT NULL DEFAULT 'Blog',
  `author` varchar(64) NOT NULL DEFAULT 'Club Penguin Team',
  `dateLabel` varchar(64) NOT NULL,
  `publishedAt` date NOT NULL,
  `thumbnail` varchar(255) NOT NULL,
  `image` varchar(255) DEFAULT NULL,
  `avatar` varchar(255) DEFAULT NULL,
  `excerpt` varchar(500) DEFAULT NULL,
  `body` json NOT NULL,
  `visible` tinyint(1) NOT NULL DEFAULT 1,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `whats_new_posts_slug` (`slug`),
  KEY `whats_new_posts_visible_published` (`visible`, `publishedAt`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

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

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'buddies_request' AND INDEX_NAME = 'buddies_request_requester');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `buddies_request` ADD KEY `buddies_request_requester` (`requesterId`)', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'anti_cheat_events' AND INDEX_NAME = 'anti_cheat_events_user_detected');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `anti_cheat_events` ADD KEY `anti_cheat_events_user_detected` (`userId`, `detectedAt`)', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'anti_cheat_events' AND INDEX_NAME = 'anti_cheat_events_rule_detected');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `anti_cheat_events` ADD KEY `anti_cheat_events_rule_detected` (`ruleKey`, `detectedAt`)', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'anti_cheat_events' AND INDEX_NAME = 'anti_cheat_events_severity_detected');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `anti_cheat_events` ADD KEY `anti_cheat_events_severity_detected` (`severity`, `detectedAt`)', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_logs' AND INDEX_NAME = 'player_logs_created');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `player_logs` ADD KEY `player_logs_created` (`createdAt`)', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_logs' AND INDEX_NAME = 'player_logs_user_created');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `player_logs` ADD KEY `player_logs_user_created` (`userId`, `createdAt`)', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

SET @cpi_exists = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'player_logs' AND INDEX_NAME = 'player_logs_action_created');
SET @cpi_sql = IF(@cpi_exists = 0, 'ALTER TABLE `player_logs` ADD KEY `player_logs_action_created` (`action`, `createdAt`)', 'SELECT 1');
PREPARE cpi_stmt FROM @cpi_sql;
EXECUTE cpi_stmt;
DEALLOCATE PREPARE cpi_stmt;

INSERT INTO `anti_cheat_rules` (`key`, `enabled`, `severity`, `strikePoints`, `detectOnly`, `description`, `config`) VALUES
('__anti_cheat_policy__', 0, 'info', 0, 1, 'Global anti-cheat strike ban policy.', JSON_OBJECT('strikeThreshold', 15, 'banHours', 168)),
('coin_invalid_payload', 1, 'medium', 1, 1, 'Client sent an invalid game_over coin payload.', JSON_OBJECT()),
('coin_negative_payout', 1, 'high', 1, 1, 'Client sent a negative game_over payout.', JSON_OBJECT()),
('coin_payout_too_high', 1, 'high', 1, 1, 'Client sent a game_over payout above the allowed cap.', JSON_OBJECT('payoutLimit', 1000)),
('coin_payout_too_fast', 1, 'medium', 1, 1, 'Client sent game_over too soon after starting a Flash game session.', JSON_OBJECT('minimumGameTimeMs', 5000)),
('coin_duplicate_game_over', 1, 'medium', 1, 1, 'Client sent more than one accepted game_over for the same game session.', JSON_OBJECT()),
('coin_no_valid_session', 1, 'high', 1, 1, 'Client sent game_over without a valid Flash game session.', JSON_OBJECT()),
('coin_server_authoritative_game', 1, 'high', 1, 1, 'Client sent game_over for a server-authoritative game.', JSON_OBJECT()),
('coin_game_start_invalid_room', 1, 'medium', 1, 1, 'Client attempted to start a Flash game session from an invalid room.', JSON_OBJECT()),
('coin_invalid_session', 1, 'high', 1, 1, 'Client sent game_over with a missing or mismatched Flash game session ID.', JSON_OBJECT()),
('coin_critical_balance_jump', 1, 'medium', 1, 1, 'A player coin balance increased by a critical amount in a single update.', JSON_OBJECT('criticalGain', 4000))
ON DUPLICATE KEY UPDATE
  `enabled` = VALUES(`enabled`),
  `severity` = VALUES(`severity`),
  `strikePoints` = VALUES(`strikePoints`),
  `detectOnly` = VALUES(`detectOnly`),
  `description` = VALUES(`description`),
  `config` = VALUES(`config`);

INSERT INTO `schema_migrations` (`id`) VALUES
('202605301000_cpi_full_schema.sql')
ON DUPLICATE KEY UPDATE `id` = VALUES(`id`);
