import GamePlugin from '@plugin/GamePlugin'

import { isNumber, isString } from '@utils/validation'

import { v4 as uuid } from 'uuid'


const defaultPayoutLimit = 1000
const minimumGameTime = 5000

const payoutLimits = {
    900: 1000, // Astro Barrier
    901: 1000, // Bean Counters
    902: 1000, // Puffle Roundup
    903: 1000, // Hydro Hopper
    904: 1000, // Ice Fishing
    905: 1000, // Cart Surfer
    906: 1000, // Jet Pack Adventure
    909: 1000, // Thin Ice
    910: 1500, // Pizzatron
    912: 2000, // Catchin' Waves
    916: 1000 // Aqua Grabber
}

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

    gameStart(args, user) {
        const validation = this.validateGameStart(args, user)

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

    gameOver(args, user) {
        const attemptedPayout = this.normalizeCoins(args?.coins)
        if (!attemptedPayout.reason && attemptedPayout.coins === 0) {
            if (user.gameSession) {
                user.gameSession.paid = true
            }

            user.updateCoins(0, true)
            return
        }

        const payout = this.validatePayout(args, user)

        if (!payout.accepted) {
            this.handler.antiCheat.report(user, payout.ruleKey, payout.metadata, {
                action: 'game_over'
            })
            return
        }

        payout.session.paid = true
        user.updateCoins(payout.coins, true)
    }

    validateGameStart(args, user) {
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

        if (serverAuthoritativeGames.has(roomId)) {
            return this.rejectPayout('coin_server_authoritative_game', args, user, {
                roomId: roomId
            })
        }

        return {
            accepted: true,
            room: room
        }
    }

    validatePayout(args, user) {
        const roomId = user.room?.id ?? null

        if (serverAuthoritativeGames.has(roomId)) {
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

        if (sessionDuration < minimumGameTime) {
            return this.rejectPayout('coin_payout_too_fast', args, user, {
                roomId: roomId,
                sessionDuration: sessionDuration,
                minimumGameTime: minimumGameTime
            })
        }

        const payout = this.normalizeCoins(args?.coins)
        const limit = payoutLimits[roomId] ?? defaultPayoutLimit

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
