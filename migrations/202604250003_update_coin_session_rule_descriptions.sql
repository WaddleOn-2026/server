UPDATE `anti_cheat_rules`
SET `description` = 'Client sent game_over too soon after starting a Flash game session.'
WHERE `key` = 'coin_payout_too_fast';
