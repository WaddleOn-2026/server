INSERT INTO `anti_cheat_rules` (`key`, `enabled`, `severity`, `strikePoints`, `detectOnly`, `description`, `config`) VALUES
('coin_game_start_invalid_room', 1, 'medium', 1, 1, 'Client attempted to start a Flash game session from an invalid room.', JSON_OBJECT()),
('coin_invalid_session', 1, 'high', 1, 1, 'Client sent game_over with a missing or mismatched Flash game session ID.', JSON_OBJECT())
ON DUPLICATE KEY UPDATE
  `enabled` = VALUES(`enabled`),
  `severity` = VALUES(`severity`),
  `strikePoints` = VALUES(`strikePoints`),
  `detectOnly` = VALUES(`detectOnly`),
  `description` = VALUES(`description`),
  `config` = VALUES(`config`);
