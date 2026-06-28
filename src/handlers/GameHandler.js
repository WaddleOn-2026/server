import BaseHandler from './BaseHandler'

import MatchmakerFactory from '@objects/room/matchmaker/MatchmakerFactory'
import OpenIgloos from '@objects/room/OpenIgloos'
import Room from '@objects/room/Room'
import TableFactory from '@objects/room/table/TableFactory'
import Waddle from '@objects/room/waddle/Waddle'

import AntiCheat from '@security/AntiCheat'
import { formatBanMessage } from '@utils/ban'

import data from '@data/data'
import { isInternalTokenValid, readJsonBody, sendJson } from '@utils/internalHttp'

import { Op } from 'sequelize'


export default class GameHandler extends BaseHandler {

    constructor(id, users, db, config) {
        super(id, users, db, config)

        this.crumbs = {
            characters: data.characters,
            items: data.items,
            igloos: data.igloos,
            furnitures: data.furnitures,
            floorings: data.floorings,
            cards: data.cards,
            stamps: data.stamps,
        }

        this.usersById = {}
        this.maxUsers = config.worlds[id].maxUsers

        this.rooms = this.setRooms()

        this.setTables()
        this.setWaddles()
        this.setMatchmakers()

        this.openIgloos = new OpenIgloos()
        this.antiCheat = new AntiCheat(this)

        this.startPlugins('/game')

        this.updateWorldPopulation()
        this.banCheckTimer = setInterval(() => this.disconnectNewlyBannedUsers(), 1000)
        this.banCheckTimer.unref()
    }

    setRooms() {
        let rooms = {}

        for (let room of data.rooms) {
            rooms[room.id] = new Room(room)
        }

        return rooms
    }

    setTables() {
        for (let table of data.tables) {
            let room = this.rooms[table.roomId]

            room.tables[table.id] = TableFactory.createTable(table, room)
        }
    }

    setWaddles() {
        for (let waddle of data.waddles) {
            this.rooms[waddle.roomId].waddles[waddle.id] = new Waddle(waddle)
        }
    }

    setMatchmakers() {
        for (let id in data.matchmakers) {
            let room = this.rooms[id]

            room.matchmaker = MatchmakerFactory.createMatchmaker(data.matchmakers[id], room)
        }
    }

    handleGuard(message, user) {
        return !user.authenticated && message.action != 'game_auth'
    }

    handle(message, user) {
        super.handle(message, user)

        if (!user?.authenticated) {
            return
        }

        this.db.recordPlayerLog(user, message.action, sanitizePlayerLogDetails(message.args))
    }

    async disconnectNewlyBannedUsers() {
        const onlineIds = Object.keys(this.usersById).map(Number).filter(Number.isInteger)
        if (!onlineIds.length) {
            return
        }

        try {
            const users = await this.db.users.findAll({
                where: { id: { [Op.in]: onlineIds } },
                attributes: ['id', 'permaBan'],
                include: [{
                    model: this.db.bans,
                    as: 'ban',
                    where: { expires: { [Op.gt]: Date.now() } },
                    required: false
                }]
            })

            for (const model of users) {
                const bannedUser = model.get ? model.get({ plain: true }) : model
                if (!bannedUser.permaBan && !bannedUser.ban) {
                    continue
                }

                const hours = bannedUser.ban
                    ? Math.max(1, Math.ceil((new Date(bannedUser.ban.expires).getTime() - Date.now()) / 60 / 60 / 1000))
                    : null

                this.disconnectBannedUser(this.usersById[bannedUser.id], {
                    permanent: Boolean(bannedUser.permaBan),
                    hours,
                    message: bannedUser.ban?.message
                })
            }
        } catch (error) {
            this.error(error)
        }
    }

    disconnectBannedUser(user, ban) {
        if (!user || user.pendingModerationDisconnect) {
            return
        }

        user.pendingModerationDisconnect = true
        user.send('moderation_disconnect', { message: formatBanMessage(ban) })
        setTimeout(() => user.close(), 100)
    }

    close(user) {
        try {
            if (!user) {
                return
            }

            if (!user.authenticated) {
                return this.closeAndUpdatePopulation(user)
            }

            if (user.room) {
                user.room.remove(user)
            }

            if (user.buddies) {
                user.buddies.sendOffline()
            }

            if (user.waddle) {
                user.waddle.remove(user)
            }

            if (user.minigameRoom) {
                user.minigameRoom.remove(user)
            }

            if (user.id && user.id in this.usersById) {
                delete this.usersById[user.id]
            }

            if (user.id) {
                this.openIgloos.remove(user)
            }

            if (user.pets) {
                user.pets.stopPetUpdate()
            }

            this.db.recordPlayerLog(user, 'logout', { world: this.id })

            this.closeAndUpdatePopulation(user)
        }
        catch (error) {
            this.error(error)
        }
    }

    get joined() {
        return Object.values(this.users).filter(user => user.joinedServer)
    }

    get population() {
        return this.joined.length
    }

    closeAndUpdatePopulation(user) {
        super.close(user)

        this.updateWorldPopulation()
    }

    updateWorldPopulation() {
        this.db.worlds.update({ population: this.population }, { where: { id: this.id }})
    }

    async handleInternalHttp(request, response) {
        const url = request.url?.split('?')[0] || ''

        if (request.method !== 'POST') {
            sendJson(response, 404, { success: false, error: 'Not found.' })
            return
        }

        const internalToken = process.env.INTERNAL_API_TOKEN || this.config.internalApi?.token

        if (!isInternalTokenValid(request, internalToken)) {
            sendJson(response, 401, { success: false, error: 'Internal API token required.' })
            return
        }

        try {
            const body = await readJsonBody(request)

            if (url === '/internal/anti-cheat/rules/invalidate') {
                this.antiCheat.invalidateRule(body?.ruleKey || null)
                sendJson(response, 200, { success: true })
                return
            }

            const inventoryMatch = /^\/internal\/users\/(\d+)\/inventory\/?$/.exec(url)
            const coinsMatch = /^\/internal\/users\/(\d+)\/coins\/?$/.exec(url)
            const match = inventoryMatch || coinsMatch

            if (!match) {
                sendJson(response, 404, { success: false, error: 'Not found.' })
                return
            }

            const userId = Number(match[1])
            const result = coinsMatch
                ? this.applyAdminCoinsSync(userId, body)
                : await this.applyAdminInventoryChange(userId, body)

            sendJson(response, result.applied ? 200 : 404, {
                success: result.applied,
                ...result
            })
        } catch (error) {
            this.error(error)
            sendJson(response, 400, { success: false, error: 'Invalid request body.' })
        }
    }

    applyAdminCoinsSync(userId, body = {}) {
        const user = this.usersById[userId]
        const coins = Number(body.coins)

        if (!user || !Number.isFinite(coins)) {
            return { applied: false, reason: 'user_offline_or_invalid_coins' }
        }

        const synced = Math.max(0, Math.min(1000000000, Math.trunc(coins)))

        user.coins = synced
        user.send('sync_coins', { coins: synced })

        return { applied: true, coins: synced }
    }

    async applyAdminInventoryChange(userId, body = {}) {
        const user = this.usersById[userId]
        const itemId = Number.parseInt(body.itemId, 10)
        const action = String(body.action || '').toLowerCase()

        if (!user || !Number.isFinite(itemId) || itemId < 1) {
            return { applied: false, reason: 'user_offline_or_invalid_item' }
        }

        const item = this.crumbs.items[itemId]

        if (!item || item.type === 10) {
            return { applied: false, reason: 'unknown_item' }
        }

        const slot = this.db.slots[item.type - 1]

        if (action === 'add') {
            if (!user.inventory.includes(itemId)) {
                user.inventory.add(itemId)
            }

            user.send('add_item', {
                item: itemId,
                name: body.name || item.name,
                slot: slot,
                coins: user.coins,
                silent: true
            })

            return { applied: true, action: 'add', itemId, slot }
        }

        if (action === 'remove') {
            const inventory = await user.refreshInventoryFromDatabase()

            await user.sanitizeEquippedItems({ broadcast: true })

            user.send('sync_inventory', { inventory, removed: itemId })
            user.send('remove_inventory_item', { item: itemId, slot })

            return { applied: true, action: 'remove', itemId, slot }
        }

        return { applied: false, reason: 'invalid_action' }
    }

}

function sanitizePlayerLogDetails(details) {
    if (!details || typeof details !== 'object') {
        return null
    }

    const safe = sanitizePlayerLogValue(details)
    const serialized = JSON.stringify(safe)
    if (serialized.length <= 4000) {
        return safe
    }

    return {
        truncated: true,
        preview: serialized.slice(0, 4000)
    }
}

function sanitizePlayerLogValue(value, depth = 0) {
    if (depth > 4) {
        return '[depth limit]'
    }

    if (Array.isArray(value)) {
        return value.slice(0, 50).map(item => sanitizePlayerLogValue(item, depth + 1))
    }

    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).slice(0, 50).map(([key, item]) => [
                key,
                /(password|token|secret|validator|login.?key|authorization)/i.test(key)
                    ? '[redacted]'
                    : sanitizePlayerLogValue(item, depth + 1)
            ])
        )
    }

    return typeof value === 'string' ? value.slice(0, 500) : value
}
