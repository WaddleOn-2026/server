-- Anti-cheat payout tuning (2026-07-06)
--
-- Context: the coin payout cap of 1000 was soft-locking legitimate players who
-- scored well in client-authoritative Flash minigames (Puffle Rescue, Pizzatron,
-- Smoothie Smash). A total-based cap punishes long, legitimate sessions. We move
-- to a coins-per-second rate check instead, keeping the total cap only as an
-- absolute safety net against impossible injected values.
--
-- IMPORTANT: these rules live in the database and OVERRIDE the code fallbacks.
-- The application code changes alone are not enough — this SQL must be applied
-- for the new behaviour to take effect in production.
--
-- Target database: cppsInfiniteDB

-- 1) Raise the absolute payout cap to a pure safety net (30000) and REMOVE the
--    per-room payoutLimits map. The map previously pinned rooms like 910/916 to
--    1000; with the code now honouring per-room limits, leaving it in place
--    would keep punishing those rooms. A single high flat cap is intended.
UPDATE `anti_cheat_rules`
SET `config` = JSON_OBJECT('payoutLimit', 30000),
    `description` = 'Client sent a game_over payout above the allowed cap.',
    `updatedAt` = NOW()
WHERE `key` = 'coin_payout_too_high';

-- 2) Insert the new coins-per-second rate rule. Detect-only: it is logged for
--    review and never blocks (the game handler credits the payout anyway so a
--    player is never soft-locked). Allowance = graceCoins + maxCoinsPerSecond
--    * elapsed_seconds. e.g. 2000 coins over 20 min is fine; 2000 in 10s is not.
INSERT INTO `anti_cheat_rules`
    (`key`, `enabled`, `severity`, `strikePoints`, `detectOnly`, `description`, `config`, `createdAt`, `updatedAt`)
VALUES
    ('coin_payout_rate_too_high', 1, 'high', 1, 1,
     'Client sent a game_over payout that accrued coins faster than is possible.',
     JSON_OBJECT('maxCoinsPerSecond', 15, 'graceCoins', 300),
     NOW(), NOW())
ON DUPLICATE KEY UPDATE
    `enabled` = VALUES(`enabled`),
    `severity` = VALUES(`severity`),
    `strikePoints` = VALUES(`strikePoints`),
    `detectOnly` = VALUES(`detectOnly`),
    `description` = VALUES(`description`),
    `config` = VALUES(`config`),
    `updatedAt` = NOW();

-- 3) (Optional) Clear the historical false-positive strikes/events for the four
--    affected players. These were all legitimate high scores or an admin coin
--    award, none were cheats. Uncomment to apply.
--
-- UPDATE `anti_cheat_strikes` s
--   JOIN `anti_cheat_events` e ON e.id = s.eventId
--   SET s.active = 0
--   WHERE s.active = 1
--     AND e.ruleKey IN ('coin_payout_too_high', 'coin_critical_balance_jump')
--     AND e.userId IN (24, 40, 42, 34);
--
-- UPDATE `anti_cheat_events`
--   SET closedAt = NOW(), closedBy = 63,
--       adminNote = 'False positive: legitimate high score / admin award. Cleared after payout-rate anti-cheat rework.'
--   WHERE closedAt IS NULL
--     AND ruleKey IN ('coin_payout_too_high', 'coin_critical_balance_jump')
--     AND userId IN (24, 40, 42, 34);
