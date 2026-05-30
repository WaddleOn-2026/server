import User from './User'

import pick from '@utils/pick'
import { isInRange } from '@utils/validation'

import BuddyCollection from '@database/collections/BuddyCollection'
import CardCollection from '@database/collections/CardCollection'
import FurnitureCollection from '@database/collections/FurnitureCollection'
import IglooCollection from '@database/collections/IglooCollection'
import IgnoreCollection from '@database/collections/IgnoreCollection'
import InventoryCollection from '@database/collections/InventoryCollection'
import PetCollection from '@database/collections/PetCollection'
import PostcardCollection from '@database/collections/PostcardCollection'

import PurchaseValidator from './purchase/PurchaseValidator'

import EventEmitter from 'events'
import { Op } from 'sequelize'


const maxCoins = 1000000000


export default class GameUser extends User {

    constructor(server, socket) {
        super(server, socket)

        this.crumbs = this.handler.crumbs

        this.gameAuthSent = false
        this.authenticated = false
        this.joinedServer = false
        this.token = {}

        this.room
        this.waddle
        this.minigameRoom
        this.gameSession = null

        this.x
        this.y
        this.frame

        this.buddyRequests = []
        this.buddyRequestDetails = []

        this.walkingPet = null
        this.puffle = 0

        this.validatePurchase = new PurchaseValidator(this)

        // Used for dynamic/temporary events
        this.events = new EventEmitter({ captureRejections: true })

        this.events.on('error', (error) => {
            this.handler.error(error)
        })
    }

    inOwnIgloo() {
        return this.room?.isIgloo && this.room?.userId === this.id
    }

    setItem(slot, item) {
        if (this[slot] == item) {
            return
        }

        this.update({ [slot]: item })
        this.sendUpdatePlayer(slot, item)
    }

    sendUpdatePlayer(slot, item) {
        this.room.send(this, 'update_player', { id: this.id, item: item, slot: slot }, [])
    }

    joinRoom(room, x = 0, y = 0) {
        if (!room || room === this.room || this.minigameRoom || this.waddle) {
            return
        }

        if (room.isFull && !this.isModerator) {
            return this.send('error', { error: 'Sorry this room is currently full' })
        }

        const width = room.width ?? 1520
        const height = room.height ?? 960

        if (!isInRange(x, 0, width)) {
            x = 0
        }

        if (!isInRange(y, 0, height)) {
            y = 0
        }

        if (this.room) {
            this.room.remove(this)
        }

        this.room = room
        this.x = x
        this.y = y
        this.frame = 1

        this.clearGameSession()

        this.room.add(this)
    }

    startGameSession(room, sessionId) {
        this.gameSession = {
            id: sessionId,
            roomId: room.id,
            startedAt: Date.now(),
            paid: false
        }

        return this.gameSession
    }

    clearGameSession() {
        this.gameSession = null
    }

    joinTable(table) {
        if (table && !this.minigameRoom) {
            this.minigameRoom = table

            this.minigameRoom.add(this)
        }
    }

    addBuddy(id, username, requester = false) {
        this.buddies.add(id)

        let online = id in this.handler.usersById

        this.send('buddy_accept', { id: id, username: username, requester: requester, online: online })
    }

    addBuddyRequest(id, username) {
        if (!this.buddyRequests.includes(id)) {
            this.buddyRequests.push(id)
        }

        if (!this.buddyRequestDetails.some(request => request.id == id)) {
            this.buddyRequestDetails.push({ id, username })
        }
    }

    removeBuddy(id) {
        this.buddies.remove(id)

        this.send('buddy_remove', { id: id })
    }

    clearBuddyRequest(id) {
        this.buddyRequests = this.buddyRequests.filter(request => request != id)
        this.buddyRequestDetails = this.buddyRequestDetails.filter(request => request.id != id)
    }

    updateCoins(coins, gameOver = false) {
        coins = this.normalizeCoinDelta(coins)

        if (coins !== null) {
            coins = Math.max(Math.min(maxCoins, this.coins + coins), 0)

            this.update({ coins: coins })
        }

        if (gameOver) {
            this.send('game_over', { coins: this.coins })
        }
    }

    normalizeCoinDelta(coins) {
        coins = Number(coins)

        if (!Number.isFinite(coins)) {
            return null
        }

        return Math.trunc(coins)
    }

    async addSystemMail(postcardId, details = null) {
        const postcard = await this.postcards.add(null, postcardId, details)

        if (postcard) this.send('receive_mail', postcard)

        return postcard
    }

    async startWalkingPet(petId) {
        if (!this.pets.includes(petId)) return
        if (this.walkingPet) await this.stopWalkingPet()

        const pet = this.pets.get(petId)

        if (pet.rest < 20 || pet.energy < 40) return

        pet.walking = true
        await this.db.pets.update({ walking: true }, { where: { id: pet.id } })

        this.walkingPet = pet

        this.room.send(this, 'pet_start_walk', { userId: this.id, petId: pet.id }, [])

        // classic puffles use offset + 750, news like cats and dogs use their original ID
        const petItemId = pet.typeId < 100 ? pet.typeId + 750 : pet.typeId
        this.setItem('puffle', petItemId)
    }

    async stopWalkingPet() {
        if (this.walkingPet) {
            this.room.send(this, 'pet_stop_walk', { userId: this.id, petId: this.walkingPet.id }, [])
        }

        for (const pet of Object.values(this.pets.collection)) {
            pet.walking = false
        }

        this.walkingPet = null
        await this.db.pets.update({ walking: false }, { where: { userId: this.id } })

        this.setItem('puffle', 0)
    }

    async load(username) {
        try {
            const user = await this.db.users.findOne({
                where: {
                    username
                },

                include: [
                    {
                        model: this.db.bans,
                        as: 'ban',
                        where: {
                            expires: {
                                [Op.gt]: Date.now()
                            }
                        },
                        required: false
                    },
                    {
                        model: this.db.buddies,
                        as: 'buddies',
                        include: {
                            model: this.db.users,
                            as: 'user',
                            attributes: ['username', 'displayName']
                        },
                        separate: true
                    },
                    {
                        model: this.db.buddiesRequest,
                        as: 'buddyRequests',
                        include: {
                            model: this.db.users,
                            as: 'requester',
                            attributes: ['username', 'displayName']
                        },
                        separate: true
                    },
                    {
                        model: this.db.ignores,
                        as: 'ignores',
                        include: {
                            model: this.db.users,
                            as: 'user',
                            attributes: ['username', 'displayName']
                        },
                        separate: true
                    },
                    {
                        model: this.db.inventories,
                        as: 'inventory',
                        attributes: ['itemId'],
                        separate: true
                    },
                    {
                        model: this.db.iglooInventories,
                        as: 'igloos',
                        attributes: ['iglooId'],
                        separate: true
                    },
                    {
                        model: this.db.furnitureInventories,
                        as: 'furniture',
                        separate: true
                    },
                    {
                        model: this.db.cards,
                        as: 'cards',
                        separate: true
                    },
                    {
                        model: this.db.postcards,
                        as: 'postcards',
                        include: {
                            model: this.db.users,
                            as: 'user',
                            attributes: ['username', 'displayName']
                        },
                        separate: true
                    },
                    {
                        model: this.db.pets,
                        as: 'pets',
                        separate: true
                    }
                ]
            })

            if (!user) {
                return false
            }

            Object.assign(this, user.get({ plain: true }))

            this.buddies = new BuddyCollection(this, user.buddies)
            this.buddyRequests = user.buddyRequests.map(request => request.requesterId)
            this.buddyRequestDetails = user.buddyRequests.map(request => ({
                id: request.requesterId,
                username: request.requester?.displayName || request.requester?.username || ''
            }))
            this.ignores = new IgnoreCollection(this, user.ignores)
            this.inventory = new InventoryCollection(this, user.inventory)
            this.igloos = new IglooCollection(this, user.igloos)
            this.furniture = new FurnitureCollection(this, user.furniture)
            this.cards = new CardCollection(this, user.cards)
            this.postcards = new PostcardCollection(this, user.postcards)
            this.pets = new PetCollection(this, user.pets)

            const walking = user.pets.find(pet => pet.walking)
            if (walking) {
                this.walkingPet = this.pets.get(walking.id)
                // classic puffles use offset + 750, news like cats and dogs use their original ID
                this.puffle = this.walkingPet.typeId < 100 ? this.walkingPet.typeId + 750 : this.walkingPet.typeId
            } else {
                this.puffle = 0
            }

            this.setPermissions()

            return true

        } catch (error) {
            this.handler.error(error)

            return false
        }
    }

    toJSON() {
        const data = pick(this,
            'id',
            'username',
            'displayName',
            'joinTime',
            'agentStatus',
            'head',
            'face',
            'neck',
            'body',
            'hand',
            'puffle',
            'feet',
            'color',
            'photo',
            'flag',
            'buddyRequestDetails',
            'x',
            'y',
            'frame'
        )

        data.displayName = data.displayName || data.username

        return data
    }

}
