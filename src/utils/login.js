import crypto from 'crypto'
import jwt from 'jsonwebtoken'


export async function genSuccessResult(user, db, config) {
    // Generate random key, used by client for authentication
    let randomKey = crypto.randomBytes(32).toString('hex')
    // Generate new login key, used to validate user on game server
    let loginKey = await genLoginKey(user, randomKey, config)

    let populations = await getWorldPopulations(user.isModerator, db, config)

    // All validation passed
    await user.update({ loginKey })

    return {
        success: true,
        username: user.username,
        key: randomKey,
        populations: populations,
        buddyRequests: user.buddyRequestDetails || []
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