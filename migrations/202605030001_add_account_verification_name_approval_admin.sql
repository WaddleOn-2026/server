ALTER TABLE `users`
  ADD COLUMN `emailVerified` tinyint(1) NOT NULL DEFAULT 0 AFTER `permaBan`,
  ADD COLUMN `emailVerifiedAt` datetime DEFAULT NULL AFTER `emailVerified`;

UPDATE `users`
SET `emailVerified` = 1,
    `emailVerifiedAt` = COALESCE(`joinTime`, CURRENT_TIMESTAMP)
WHERE `emailVerified` = 0;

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
