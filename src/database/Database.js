import fs from 'fs'
import path from 'path'
import Sequelize from 'sequelize'


export default class Database {

    constructor(config) {
        this.sequelize = new Sequelize(
            config.database,
            config.user,
            config.password,
            {
                host: config.host,
                dialect: config.dialect,
                logging: (config.debug) ? console.log : false,
                logQueryParameters: config.logQueryParameters
            }
        )

        // Used to translate type id to string
        this.slots = [ 'color', 'head', 'face', 'neck', 'body', 'hand', 'feet', 'flag', 'photo', 'award' ]

        this.dir = `${__dirname}/models`
        this.liveChatDir = path.resolve(process.cwd(), 'data', 'live-chat')
        this.liveChatDirectories = new Map()
        this.playerLogQueue = []
        this.playerLogFlushInFlight = null
        this.playerLogBatchSize = 100
        this.playerLogFlushTimer = setInterval(() => this.flushPlayerLogs(), 500)
        this.playerLogFlushTimer.unref()

        let models = this.loadModels()
        this.loadAssociations(models)

        this.usernameRegex = /[^ -~]/i
        this.selectorRegex = /[^a-z0-9-]/i

        this.sequelize
            .authenticate()
            .then(() => {
                // Connected
            })
            .catch(error => {
                console.error(`[Database] Unable to connect to the database: ${error}`)
            })
    }

    loadModels() {
        let models = []

        fs.readdirSync(this.dir).forEach(model => {
            let modelImport = require(path.join(this.dir, model)).default
            let modelObject = modelImport.init(this.sequelize, Sequelize)

            let name = model.charAt(0).toLowerCase() + model.slice(1, -3)

            this[name] = modelObject

            models.push(modelObject)
        })

        return models
    }

    loadAssociations(models) {
        for (let model of models) {
            if (model.associate) {
                model.associate(this)
            }
        }
    }

    async getUserByUsername(username) {
        if (this.usernameRegex.test(username)) {
            return null
        }

        return await this.findOne('users', {
            where: {
                [Sequelize.Op.or]: [
                    { username: username },
                    { displayName: username }
                ]
            }
        })
    }

    async getUserById(userId) {
        return await this.findOne('users', {
            where: { id: userId }
        })
    }

    async createUser(values) {
        return await this.users.create(values)
    }

    async getUsername(userId) {
        return await this.findOne('users', {
            where: { id: userId },
            attributes: ['username', 'displayName'],
            raw: true

        }, null, (result) => {
            return result.displayName || result.username
        })
    }

    async getBanCount(userId) {
        return await this.bans.count({
            where: { userId: userId }
        })
    }

    async getIgloo(userId) {
        return await this.findOne('igloos', {
            where: { userId: userId },
            raw: true

        }, null, async (result) => {
            // Add furniture to igloo object
            result.furniture = await this.getFurnitures(userId)
            return result
        })
    }

    async getFurnitures(userId) {
        return await this.findAll('furnitures', {
            where: { userId: userId },
            raw: true

        }, [], (result) => {
            return result.map(({ id, userId, ...furniture }) => furniture)
        })
    }

    async getPets(userId) {
        return await this.findAll('pets', {
            where: { userId: userId }
        })
    }

    async getWorldPopulations() {
        return await this.getCrumb('worlds')
    }

    async getIgnored(userId, ignoreId) {
        return await this.findOne('ignores', {
            where: { userId: userId, ignoreId: ignoreId }
        })
    }

    async getPostcardsCount(userId) {
        return await this.postcards.count({
            where: { userId: userId }
        })
    }

    async getUserStamps(userId) {
        return await this.findAll('stamps', {
            where: { userId: userId }
        })
    }

    async getCoverStamps(userId) {
        return await this.findAll('coverStamps', {
            where: { userId: userId },
            raw: true
        })
    }

    async setCoverStamps(userId, cover) {
        await this.coverStamps.destroy({
            where: { userId: userId }
        })

        for (let stamp of cover) {
            await this.coverStamps.create({
                userId: userId,
                stampId: stamp.id,
                type: stamp.type || 'stamp', // Default to 'stamp' if type is not provided
                x: stamp.x,
                y: stamp.y
            })
        }
    }

    async recordChatMessage(user, message, messageType = 'chat') {
        if (!user?.id) {
            return
        }

        const entry = {
            id: `${Date.now()}-${user.id}-${Math.random().toString(36).slice(2, 8)}`,
            userId: user.id,
            username: user.username,
            displayName: user.displayName || user.username,
            message: String(message || '').slice(0, 500),
            messageType,
            roomId: user.room?.id || null,
            world: user.handler?.id || null,
            ipAddress: user.address || null,
            createdAt: new Date().toISOString()
        }

        const world = String(entry.world || 'unknown')
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'unknown'
        const date = entry.createdAt.slice(0, 10)
        const worldDirectory = path.join(this.liveChatDir, world)

        return this.ensureLiveChatDirectory(world, worldDirectory)
            .then(() => fs.promises.appendFile(
                path.join(worldDirectory, `${date}.jsonl`),
                `${JSON.stringify(entry)}\n`,
                'utf8'
            ))
            .catch(error => console.error(`[Database] Failed to record live chat: ${error.message}`))
    }

    async recordPlayerLog(user, action, details = null) {
        if (!this.playerLogs || !user?.id) {
            return
        }

        this.playerLogQueue.push({
            userId: user.id,
            username: user.username,
            displayName: user.displayName || user.username,
            action: String(action || '').slice(0, 64),
            details,
            roomId: user.room?.id || null,
            world: user.handler?.id || null,
            ipAddress: user.address || null,
            createdAt: new Date()
        })

        if (this.playerLogQueue.length >= this.playerLogBatchSize) {
            return this.flushPlayerLogs()
        }
    }

    ensureLiveChatDirectory(world, directory) {
        if (!this.liveChatDirectories.has(world)) {
            this.liveChatDirectories.set(world, fs.promises.mkdir(directory, { recursive: true }))
        }

        return this.liveChatDirectories.get(world)
    }

    flushPlayerLogs() {
        if (this.playerLogFlushInFlight || !this.playerLogs || !this.playerLogQueue.length) {
            return this.playerLogFlushInFlight
        }

        const batch = this.playerLogQueue.splice(0, this.playerLogQueue.length)
        this.playerLogFlushInFlight = this.playerLogs.bulkCreate(batch)
            .catch(error => {
                this.playerLogQueue.unshift(...batch)
                console.error(`[Database] Failed to flush player logs: ${error.message}`)
            })
            .finally(() => {
                this.playerLogFlushInFlight = null
                if (this.playerLogQueue.length >= this.playerLogBatchSize) {
                    this.flushPlayerLogs()
                }
            })

        return this.playerLogFlushInFlight
    }

    /*========== Helper functions ==========*/

    findOne(table, options = {}, emptyReturn = null, callback = null) {
        return this.find('findOne', table, options, emptyReturn, callback)
    }

    findAll(table, options = {}, emptyReturn = null, callback = null) {
        return this.find('findAll', table, options, emptyReturn, callback)
    }

    find(find, table, options, emptyReturn, callback) {
        return this[table][find](options).then((result) => {

            if (callback && result) {
                return callback(result)
            } else if (result) {
                return result
            } else {
                return emptyReturn
            }
        })
    }

    async getCrumb(table) {
        return await this.findAll(table, {
            raw: true

        }, {}, (result) => {
            return this.arrayToObject(result, 'id')
        })
    }

    arrayToObject(array, key, value = null) {
        return array.reduce((obj, item) => {
            // If a value is passed in then the key will be mapped to item[value]
            let result = (value) ? item[value] : item

            obj[item[key]] = result
            delete item[key]

            return obj
        }, {})
    }

}
