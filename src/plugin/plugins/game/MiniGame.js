import GamePlugin from '@plugin/GamePlugin'

import { isNumber, isString } from '@utils/validation'

import { v4 as uuid } from 'uuid'


// Absolute safety net only. Legitimate high scores in client-authoritative
// Flash minigames can be large, so this is deliberately huge and exists purely
// to reject impossible injected values. Real cheat detection is done by the
// coins-per-second rate check below, not by this cap.
const defaultPayoutLimit = 30000
const defaultMinimumGameTime = 5000

// Rate limiting: a payout is judged by how fast the coins were earned rather
// than by an absolute total. `grace` coins are always allowed (covers very
// short sessions and rounding), plus `perSecond` coins for every elapsed
// second. e.g. 2000 coins over 20 minutes is fine; 2000 coins in 10s is not.
const defaultMaxCoinsPerSecond = 15
const defaultPayoutRateGrace = 300

const serverAuthoritativeGames = new Set([
    951, // Sensei
    998, // Card-Jitsu
    999 // Sled Racing
])

// Rules that should be logged for review but must still credit the payout and
// reply to the client, so a legitimate player is never soft-locked.
const detectButAllowRules = new Set([
    'coin_payout_too_high',
    'coin_payout_rate_too_high'
])


export default class Minigame extends GamePlugin {

    constructor(handler) {
        super(handler)

        this.events = {
            'get_game': this.getGame,
            'join_game': this.joinGame,
            'send_move': this.sendMove,
            'game_start': this.gameStart,
            'game_over': this.gameOver
        }
    }

    getGame(args, user) {
        if (user.minigameRoom) {
            user.minigameRoom.getGame(args, user)
        }
    }

    joinGame(args, user) {
        if (user.minigameRoom) {
            user.minigameRoom.joinGame(args, user)
        }
    }

    sendMove(args, user) {
        if (user.minigameRoom) {
            user.minigameRoom.sendMove(args, user)
        }
    }

    async gameStart(args, user) {
        const validation = await this.validateGameStart(args, user)

        if (!validation.accepted) {
            this.handler.antiCheat.report(user, validation.ruleKey, validation.metadata, {
                action: 'game_start'
            })
            return
        }

        const session = user.startGameSession(validation.room, uuid())

        user.send('game_start', {
            sessionId: session.id,
            roomId: session.roomId,
            startedAt: session.startedAt
        })
    }

    async gameOver(args, user) {
        const attemptedPayout = this.normalizeCoins(args?.coins)
        if (!attemptedPayout.reason && attemptedPayout.coins === 0) {
            if (user.gameSession) {
                user.gameSession.paid = true
            }

            user.updateCoins(0, true)
            return
        }

        const payout = await this.validatePayout(args, user)

        if (!payout.accepted) {
            this.handler.antiCheat.report(user, payout.ruleKey, payout.metadata, {
                action: 'game_over'
            })

            // These are detect-but-allow heuristics: they flag suspicious
            // payouts for review without blocking. Legitimate high scores in
            // client-authoritative Flash games routinely trip them, and the old
            // reject-without-reply left the client stuck on the end screen,
            // forcing a relog that dropped all earned coins. Credit the payout
            // anyway (still logged above) so the player is never soft-locked.
            if (detectButAllowRules.has(payout.ruleKey)) {
                payout.session.paid = true
                user.updateCoins(payout.coins, true, {
                    source: `minigame:${user.room?.id ?? 'unknown'}`,
                    action: 'game_over'
                })
                return
            }

            // Every other rejection is a genuine anti-abuse block, but the
            // client must still receive a `game_over` reply or it soft-locks
            // on the end screen. Confirm the (unchanged) balance without
            // awarding the disputed coins.
            user.updateCoins(0, true)
            return
        }

        payout.session.paid = true
        user.updateCoins(payout.coins, true, {
            source: `minigame:${user.room?.id ?? 'unknown'}`,
            action: 'game_over'
        })
    }

    async validateGameStart(args, user) {
        const roomId = args?.roomId
        const room = user.room

        if (!isNumber(roomId) || !room || room.id !== roomId || !room.game || user.minigameRoom) {
            return this.rejectPayout('coin_game_start_invalid_room', args, user, {
                requestedRoomId: roomId,
                roomId: room?.id ?? null,
                hasRoomGame: !!room?.game,
                hasMinigameRoom: !!user.minigameRoom
            })
        }

        if ((await this.getServerAuthoritativeRoomIds()).has(roomId)) {
            return this.rejectPayout('coin_server_authoritative_game', args, user, {
                roomId: roomId
            })
        }

        return {
            accepted: true,
            room: room
        }
    }

    async getServerAuthoritativeRoomIds() {
        const rule = await this.handler.antiCheat.getRule('coin_server_authoritative_game')
        const config = this.handler.antiCheat.parseConfig(rule?.config)
        const roomIds = config?.authoritativeRoomIds

        if (Array.isArray(roomIds) && roomIds.length) {
            return new Set(
                roomIds
                    .map(roomId => Number(roomId))
                    .filter(Number.isFinite)
                    .map(roomId => Math.trunc(roomId))
            )
        }

        return serverAuthoritativeGames
    }

    async getMinimumGameTime() {
        const rule = await this.handler.antiCheat.getRule('coin_payout_too_fast')
        const config = this.handler.antiCheat.parseConfig(rule?.config)
        const value = Number(config?.minimumGameTimeMs)

        return Number.isFinite(value) && value >= 0 ? value : defaultMinimumGameTime
    }

    async getPayoutLimit(roomId = null) {
        const rule = await this.handler.antiCheat.getRule('coin_payout_too_high')
        const config = this.handler.antiCheat.parseConfig(rule?.config)

        // Prefer a per-room limit when one is configured. Flash minigames are
        // client-authoritative and their legitimate score-to-coin payouts vary
        // wildly (Puffle Rescue tops 4000, Card-Jitsu near 0), so a single flat
        // cap punishes good players. Fall back to the configured default, then
        // the module default.
        const perRoom = config?.payoutLimits
        if (roomId != null && perRoom && typeof perRoom === 'object') {
            const roomValue = Number(perRoom[roomId] ?? perRoom[String(roomId)])
            if (Number.isFinite(roomValue) && roomValue >= 0) {
                return Math.trunc(roomValue)
            }
        }

        const value = Number(config?.payoutLimit ?? config?.defaultPayoutLimit)

        return Number.isFinite(value) && value >= 0
            ? Math.trunc(value)
            : defaultPayoutLimit
    }

    async getPayoutRateConfig() {
        const rule = await this.handler.antiCheat.getRule('coin_payout_rate_too_high')
        const config = this.handler.antiCheat.parseConfig(rule?.config)

        const perSecond = Number(config?.maxCoinsPerSecond)
        const grace = Number(config?.graceCoins)

        return {
            enabled: rule?.enabled !== false,
            maxCoinsPerSecond: Number.isFinite(perSecond) && perSecond >= 0
                ? perSecond
                : defaultMaxCoinsPerSecond,
            graceCoins: Number.isFinite(grace) && grace >= 0
                ? grace
                : defaultPayoutRateGrace
        }
    }

    async validatePayout(args, user) {
        const roomId = user.room?.id ?? null

        if ((await this.getServerAuthoritativeRoomIds()).has(roomId)) {
            return this.rejectPayout('coin_server_authoritative_game', args, user, {
                roomId: roomId
            })
        }

        if (!user.room?.game || user.minigameRoom) {
            return this.rejectPayout('coin_no_valid_session', args, user, {
                roomId: roomId,
                hasRoomGame: !!user.room?.game,
                hasMinigameRoom: !!user.minigameRoom
            })
        }

        const session = user.gameSession

        if (!session) {
            return this.rejectPayout('coin_no_valid_session', args, user, {
                roomId: roomId
            })
        }

        if (!isString(args?.sessionId) || args.sessionId !== session.id || session.roomId !== roomId) {
            return this.rejectPayout('coin_invalid_session', args, user, {
                roomId: roomId,
                session: session,
                providedSessionId: args?.sessionId ?? null
            })
        }

        if (session.paid) {
            return this.rejectPayout('coin_duplicate_game_over', args, user, {
                roomId: roomId,
                session: session
            })
        }

        const sessionDuration = Date.now() - session.startedAt
        const minimumGameTime = await this.getMinimumGameTime()

        if (sessionDuration < minimumGameTime) {
            return this.rejectPayout('coin_payout_too_fast', args, user, {
                roomId: roomId,
                sessionDuration: sessionDuration,
                minimumGameTime: minimumGameTime
            })
        }

        const payout = this.normalizeCoins(args?.coins)
        const limit = await this.getPayoutLimit(roomId)

        if (payout.reason) {
            return this.rejectPayout(payout.reason, args, user, {
                roomId: roomId,
                limit: limit
            })
        }

        if (payout.coins > limit) {
            return this.rejectPayout('coin_payout_too_high', args, user, {
                roomId: roomId,
                coins: payout.coins,
                limit: limit,
                sessionDuration: sessionDuration
            }, { session: session, coins: payout.coins })
        }

        // Rate check: a total can be legitimate while its speed is impossible.
        // Allow `graceCoins` outright plus `maxCoinsPerSecond` per elapsed
        // second, so long sessions are never punished but instant windfalls
        // (e.g. 2000 coins in 10s) are flagged.
        const rate = await this.getPayoutRateConfig()

        if (rate.enabled) {
            const elapsedSeconds = Math.max(sessionDuration, 0) / 1000
            const allowedByRate = rate.graceCoins + rate.maxCoinsPerSecond * elapsedSeconds

            if (payout.coins > allowedByRate) {
                return this.rejectPayout('coin_payout_rate_too_high', args, user, {
                    roomId: roomId,
                    coins: payout.coins,
                    sessionDuration: sessionDuration,
                    allowedByRate: Math.floor(allowedByRate),
                    maxCoinsPerSecond: rate.maxCoinsPerSecond,
                    graceCoins: rate.graceCoins
                }, { session: session, coins: payout.coins })
            }
        }

        return {
            accepted: true,
            coins: payout.coins,
            session: session
        }
    }

    normalizeCoins(coins) {
        const raw = coins
        coins = Number(coins)

        if (!Number.isFinite(coins)) {
            return {
                reason: 'coin_invalid_payload',
                raw: raw
            }
        }

        coins = Math.floor(coins)

        if (coins < 0) {
            return {
                reason: 'coin_negative_payout',
                raw: raw,
                coins: coins
            }
        }

        return {
            coins: coins
        }
    }

    rejectPayout(ruleKey, args, user, metadata = {}, extra = {}) {
        return {
            accepted: false,
            ruleKey: ruleKey,
            // `extra` carries top-level fields (e.g. session, coins) needed by
            // detect-but-allow rules that still credit the payout downstream.
            ...extra,
            metadata: {
                args: args,
                roomId: user.room?.id ?? null,
                roomName: user.room?.name ?? null,
                hasRoomGame: !!user.room?.game,
                hasMinigameRoom: !!user.minigameRoom,
                currentCoins: user.coins,
                gameSession: user.gameSession,
                ...metadata
            }
        }
    }

}
