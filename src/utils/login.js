import crypto from 'crypto'
import jwt from 'jsonwebtoken'


// TODO: increase username max length to 20 when we can better support it
function createUsernameValidationSchema() {
    return {
        username: {
            empty: false,
            trim: true,
            type: 'string',
            pattern: /[A-Za-z0-9 ]/,
            min: 3,
            max: 12,
            messages: {
                stringEmpty: 'You must provide your Penguin Name to enter Club Penguin',
                stringMin: 'Your Penguin Name must be at least {expected} characters',
                stringMax: 'Your Penguin Name must be at most {expected} characters',
                stringPattern: 'This Penguin Name is not accepted'
            }
        }
    }
}

export function createLoginValidationSchema() {
    return {
        ...createUsernameValidationSchema(),
        password: {
            empty: false,
            type: 'string',
            max: 60,
            messages: {
                stringEmpty: 'You must provide your password to enter Club Penguin',
                stringMax: 'Your password must be at most {expected} characters'
            }
        }
    }
}

export function createValidationSchema() {
    return {
        ...createUsernameValidationSchema(),
        password: {
            empty: false,
            trim: true,
            type: 'string',
            pattern: /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=\[\]{};\':"\\\\|,.<>\/?`~ ]).+$/,
            min: 8,
            max: 60,
            messages: {
                stringEmpty: 'You must provide your password to enter Club Penguin',
                stringMin: 'Your password must be at least {expected} characters',
                stringMax: 'Your password must be at most {expected} characters',
                stringPattern: 'Your password must contain one uppercase letter, numbers, and one symbol'
            }
        }
    }
}

export async function genSuccessResult(user, db, config) {
    // Generate random key, used by client for authentication
    let randomKey = crypto.randomBytes(32).toString('hex')
    // Generate new login key, used to validate user on game server
    let loginKey = await genLoginKey(user, randomKey, config)

    let populations = await getWorldPopulations(user.isModerator, db, config)

    // All validation passed
    await user.update({ loginKey })

    // Functions to get the friend online icon on servers
    const models = await db.buddies.findAll({
        where: { userId: user.id },
        include: { model: db.users, as: 'user', attributes: ['username'] }
    })

    let buddies = models.map(m => ({
        id: m.buddyId,
        username: m.user.username,
        online: false
    }))

    // Lazy require registry to avoid dependency cycles
    const registry = require('../handlers/HandlerRegistry')
    let handlers = registry.getHandlers() || {}

    const onlineIdToServer = {}
    for (const [hid, h] of Object.entries(handlers)) {
        if (!h || !h.usersById) continue
        
        for (const idStr of Object.keys(h.usersById)) {
            const id = Number(idStr)
            if (!Number.isFinite(id)) continue
            onlineIdToServer[id] = hid
        }
    }

    const buddyServers = {}

    for (const buddy of buddies) {
        if (!buddy || !buddy.id) continue

        const foundServer = onlineIdToServer[buddy.id] || null
        if (foundServer) buddyServers[foundServer] = (buddyServers[foundServer] || 0) + 1
    }

    return {
        success: true,
        username: user.username,
        displayName: user.displayName || user.username,
        key: randomKey,
        populations: populations,
        buddyRequests: user.buddyRequestDetails || [],
        buddyServers: buddyServers,
    }
}

async function genLoginKey(user, randomKey, config) {
    let hash = user.createLoginHash(randomKey)

    return jwt.sign({
        hash: hash
    }, config.crypto.secret, { expiresIn: config.crypto.loginKeyExpiry })
}

async function getWorldPopulations(isModerator, db, config) {
    let pops = await db.getWorldPopulations()
    let populations = {}

    for (let world of Object.keys(pops)) {
        let maxUsers = config.worlds[world].maxUsers
        let population = pops[world].population

        if (population >= maxUsers) {
            populations[world] = (isModerator) ? 5 : 6
            continue
        }

        let barSize = Math.round(maxUsers / 5)
        let bars = Math.max(Math.ceil(population / barSize), 1) || 1

        populations[world] = bars
    }

    return populations
}
