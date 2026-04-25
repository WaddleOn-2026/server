const assert = require('assert')

const MiniGame = require('../dist/plugin/plugins/game/MiniGame').default


function createPlugin(reports) {
    return new MiniGame({
        users: {},
        db: {},
        config: {},
        usersById: {},
        openIgloos: {},
        antiCheat: {
            report(user, ruleKey, metadata, options) {
                reports.push({ user, ruleKey, metadata, options })
            }
        }
    })
}

function createUser(overrides = {}) {
    return {
        id: 1,
        username: 'tester',
        address: '127.0.0.1',
        coins: 500,
        socket: { id: 'socket-test' },
        room: { id: 900, name: 'astro', game: 1 },
        minigameRoom: null,
        gameSession: {
            id: 'session-test',
            roomId: 900,
            startedAt: Date.now() - 6000,
            paid: false
        },
        updateCoins(coins, gameOver) {
            this.lastCoinUpdate = { coins, gameOver }
            this.coins += coins
        },
        ...overrides
    }
}

function runCase(name, callback) {
    const reports = []
    const plugin = createPlugin(reports)

    callback(plugin, reports)

    console.log(`[security-test] ${name}`)
}

runCase('accepts a plausible Flash payout', (plugin, reports) => {
    const user = createUser()

    plugin.gameOver({ sessionId: 'session-test', coins: 100 }, user)

    assert.equal(reports.length, 0)
    assert.deepEqual(user.lastCoinUpdate, { coins: 100, gameOver: true })
    assert.equal(user.gameSession.paid, true)
})

runCase('creates a server-side game session ID', (plugin, reports) => {
    const sent = []
    const user = createUser({
        gameSession: null,
        send(action, args) {
            sent.push({ action, args })
        },
        startGameSession(room, sessionId) {
            this.gameSession = {
                id: sessionId,
                roomId: room.id,
                startedAt: Date.now(),
                paid: false
            }
            return this.gameSession
        }
    })

    plugin.gameStart({ roomId: 900 }, user)

    assert.equal(reports.length, 0)
    assert.equal(sent.length, 1)
    assert.equal(sent[0].action, 'game_start')
    assert.equal(sent[0].args.roomId, 900)
    assert.equal(typeof sent[0].args.sessionId, 'string')
})

runCase('logs game_start from an invalid room', (plugin, reports) => {
    const user = createUser({
        room: { id: 100, name: 'town', game: 0 },
        gameSession: null
    })

    plugin.gameStart({ roomId: 900 }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_game_start_invalid_room')
})

runCase('logs game_over with a mismatched session ID', (plugin, reports) => {
    const user = createUser()

    plugin.gameOver({ sessionId: 'wrong-session', coins: 100 }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_invalid_session')
    assert.equal(user.lastCoinUpdate, undefined)
})

runCase('logs a duplicate game_over', (plugin, reports) => {
    const user = createUser({
        gameSession: {
            id: 'session-test',
            roomId: 900,
            startedAt: Date.now() - 6000,
            paid: true
        }
    })

    plugin.gameOver({ sessionId: 'session-test', coins: 100 }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_duplicate_game_over')
    assert.equal(user.lastCoinUpdate, undefined)
})

runCase('logs a too-fast payout', (plugin, reports) => {
    const user = createUser({
        gameSession: {
            id: 'session-test',
            roomId: 900,
            startedAt: Date.now(),
            paid: false
        }
    })

    plugin.gameOver({ sessionId: 'session-test', coins: 100 }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_payout_too_fast')
    assert.equal(user.lastCoinUpdate, undefined)
})

runCase('logs an excessive payout', (plugin, reports) => {
    const user = createUser()

    plugin.gameOver({ sessionId: 'session-test', coins: 999999 }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_payout_too_high')
    assert.equal(user.lastCoinUpdate, undefined)
})

runCase('logs a negative payout', (plugin, reports) => {
    const user = createUser()

    plugin.gameOver({ sessionId: 'session-test', coins: -1 }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_negative_payout')
    assert.equal(user.lastCoinUpdate, undefined)
})

runCase('logs an invalid payout', (plugin, reports) => {
    const user = createUser()

    plugin.gameOver({ sessionId: 'session-test', coins: '100abc' }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_invalid_payload')
    assert.equal(user.lastCoinUpdate, undefined)
})

runCase('logs client payout attempts for server-authoritative games', (plugin, reports) => {
    const user = createUser({
        room: { id: 999, name: 'sled', game: 1 },
        gameSession: {
            id: 'session-test',
            roomId: 999,
            startedAt: Date.now() - 6000,
            paid: false
        }
    })

    plugin.gameOver({ sessionId: 'session-test', coins: 100 }, user)

    assert.equal(reports.length, 1)
    assert.equal(reports[0].ruleKey, 'coin_server_authoritative_game')
    assert.equal(user.lastCoinUpdate, undefined)
})

console.log('[security-test] All coin security checks passed')
