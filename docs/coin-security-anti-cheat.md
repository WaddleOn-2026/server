# Coin Security and Anti-Cheat Logging

This document describes the local security work for the coin payout flow, the anti-cheat logging tables, and how to verify the system locally.

All implementation names, database rows, rule descriptions, script output, and documentation added for this work are written in English.

## Current Scope

The current implementation focuses on detection and audit logging only.

It does not automatically ban, mute, kick, or punish users. When suspicious behavior is detected, the server records an anti-cheat event and creates a linked strike row. This keeps moderation decisions reviewable and makes the future admin panel easier to build.

## What Changed

### Client Payload Normalization

File:

```txt
client/src/engine/ruffle/RuffleController.js
```

The Flash `sendGameOver` bridge now normalizes coin payloads before sending them to the server.

Accepted client-side shapes:

```js
{ coins: 100 }
[1000] // legacy format, converted with the existing /10 behavior
100
```

Invalid, negative, non-finite, or non-integer values are blocked on the client. This is only a first sanity check. The server remains the source of enforcement.

### Server Coin Hardening

Files:

```txt
server/src/objects/user/GameUser.js
server/src/plugin/plugins/game/MiniGame.js
```

The Flash game lifecycle is now explicit:

1. The client enters a Flash game room.
2. The client sends `game_start` with the current `roomId`.
3. The server validates the current room and generates a UUID session ID.
4. The server sends `game_start` back with `{ sessionId, roomId, startedAt }`.
5. When Flash finishes, the client sends `game_over` with `{ sessionId, roomId, coins }`.
6. The server validates the session, timing, duplicate status, payout value, and room cap before adding coins.

The server-side session shape is:

```js
{
  id,
  roomId,
  startedAt,
  paid
}
```

`startedAt` is still needed because payout timing has to be measured server-side. `paid` is still needed because the same session must not be paid twice. The important change is that those fields now belong to a server-generated UUID session instead of being created implicitly just because the user entered a game room.

The `game_start` and `game_over` handlers validate the full lifecycle before coins are added.

Detected cases:

- `coin_game_start_invalid_room`: a client attempted to start a Flash game session from an invalid room.
- `coin_invalid_session`: a payout was sent with a missing or mismatched Flash game session ID.
- `coin_no_valid_session`: a payout was sent without a valid Flash game session.
- `coin_payout_too_fast`: a payout was sent too soon after entering the game room.
- `coin_payout_too_high`: the payout is above the allowed room cap.
- `coin_negative_payout`: the payout is negative.
- `coin_invalid_payload`: the payout is not a valid number.
- `coin_duplicate_game_over`: more than one accepted payout was sent for the same session.
- `coin_server_authoritative_game`: the client tried to submit coins for a server-authoritative game.

Valid payouts are accepted once per server-generated session ID.

### Coin Balance Guardrails

File:

```txt
server/src/objects/user/GameUser.js
```

Coin updates now use stricter numeric handling:

- Non-finite values are rejected.
- Decimal values are truncated.
- The final balance is clamped between `0` and `1,000,000,000`.
- The `game_over` response sends the authoritative server coin balance.

### Anti-Cheat Database Tables

Migration:

```txt
server/migrations/202604250001_create_anticheat_tables.sql
```

Tables:

- `anti_cheat_rules`: configurable detection rules.
- `anti_cheat_events`: full audit log for each detected suspicious action.
- `anti_cheat_strikes`: strike rows linked to events and users.

Each strike is linked to:

- `userId`
- `eventId`
- `ruleKey`
- `points`
- `reason`
- `active`
- `createdAt`

The rules are currently seeded as detect-only rules. They log strikes but do not ban users.

### Anti-Cheat Service

File:

```txt
server/src/security/AntiCheat.js
```

The service loads rule configuration from the database and writes:

1. An `anti_cheat_events` row.
2. An `anti_cheat_strikes` row if the rule has strike points.

The service has fallback rule definitions so detection can still log useful data if the database rule row is missing.

## Test Commands

Run database migrations:

```powershell
cd C:\Workspace\01_Coding\Active_Projects\Projetos\ClubPenguinInfinite\server
npm run migrate
```

Run the live socket pentest against the local server:

```powershell
npm run pentest:coins
```

Expected result:

```txt
[pentest] All live socket coin-security checks passed
```

## Database Verification Queries

Use this query to see the latest strike rows with their linked event details:

```sql
SELECT
  s.id AS strikeId,
  e.id AS eventId,
  e.userId,
  e.username,
  e.action,
  e.ruleKey,
  e.severity,
  e.roomId,
  e.metadata,
  s.points,
  s.active,
  e.detectedAt
FROM anti_cheat_strikes s
JOIN anti_cheat_events e ON e.id = s.eventId
ORDER BY e.detectedAt DESC
LIMIT 20;
```

After a successful pentest, the expected recent rule keys are:

- `coin_server_authoritative_game`
- `coin_duplicate_game_over`
- `coin_invalid_payload`
- `coin_negative_payout`
- `coin_payout_too_high`
- `coin_payout_too_fast`
- `coin_invalid_session`
- `coin_game_start_invalid_room`
- `coin_no_valid_session`

If those nine rows exist and each strike links to a matching event row, the anti-cheat logging path is working.
