import GamePlugin from '@plugin/GamePlugin'

import { isNumber, isString } from '@utils/validation'

import { v4 as uuid } from 'uuid'


const defaultPayoutLimit = 1000
const defaultMinimumGameTime = 5000

const serverAuthoritativeGames = new Set([
    951, // Sensei
    998, // Card-Jitsu
    999 // Sled Racing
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

    async getPayoutLimit() {
        const rule = await this.handler.antiCheat.getRule('coin_payout_too_high')
        const config = this.handler.antiCheat.parseConfig(rule?.config)
        const value = Number(config?.payoutLimit ?? config?.defaultPayoutLimit)

        return Number.isFinite(value) && value >= 0
            ? Math.trunc(value)
            : defaultPayoutLimit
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
        const limit = await this.getPayoutLimit()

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
            })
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

    rejectPayout(ruleKey, args, user, metadata = {}) {
        return {
            accepted: false,
            ruleKey: ruleKey,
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
