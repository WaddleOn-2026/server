const fallbackRules = {
    coin_invalid_payload: {
        severity: 'medium',
        strikePoints: 1,
        description: 'Client sent an invalid game_over coin payload.'
    },
    coin_negative_payout: {
        severity: 'high',
        strikePoints: 1,
        description: 'Client sent a negative game_over payout.'
    },
    coin_payout_too_high: {
        severity: 'high',
        strikePoints: 1,
        description: 'Client sent a game_over payout above the allowed cap.',
        config: { payoutLimit: 30000 }
    },
    coin_payout_rate_too_high: {
        severity: 'high',
        strikePoints: 1,
        detectOnly: true,
        description: 'Client sent a game_over payout that accrued coins faster than is possible.',
        config: { maxCoinsPerSecond: 15, graceCoins: 300 }
    },
    coin_payout_too_fast: {
        severity: 'medium',
        strikePoints: 1,
        description: 'Client sent game_over too soon after starting a Flash game session.',
        config: { minimumGameTimeMs: 5000 }
    },
    coin_duplicate_game_over: {
        severity: 'medium',
        strikePoints: 1,
        description: 'Client sent more than one accepted game_over for the same game session.'
    },
    coin_game_start_invalid_room: {
        severity: 'medium',
        strikePoints: 1,
        description: 'Client attempted to start a Flash game session from an invalid room.'
    },
    coin_invalid_session: {
        severity: 'high',
        strikePoints: 1,
        description: 'Client sent game_over with a missing or mismatched Flash game session ID.'
    },
    coin_no_valid_session: {
        severity: 'high',
        strikePoints: 1,
        description: 'Client sent game_over without a valid Flash game session.'
    },
    coin_server_authoritative_game: {
        severity: 'high',
        strikePoints: 1,
        description: 'Client sent game_over for a server-authoritative game.'
    },
    coin_critical_balance_jump: {
        enabled: true,
        severity: 'medium',
        strikePoints: 1,
        detectOnly: true,
        description: 'A player coin balance increased by a critical amount in a single update.',
        config: { criticalGain: 4000 }
    }
}


const defaultCriticalCoinGain = 4000


export default class AntiCheat {

    constructor(handler) {
        this.handler = handler
        this.db = handler.db
        this.rules = new Map()
    }

    report(user, ruleKey, metadata = {}, options = {}) {
        this.writeReport(user, ruleKey, metadata, options).catch(error => {
            this.handler.error(error)
        })
    }

    reportCriticalCoinGain(user, details = {}) {
        this.evaluateCriticalCoinGain(user, details).catch(error => {
            this.handler.error(error)
        })
    }

    async evaluateCriticalCoinGain(user, details) {
        const ruleKey = 'coin_critical_balance_jump'
        const rule = await this.getRule(ruleKey)

        if (!rule.enabled) {
            return
        }

        // Coin credits made by a moderator (e.g. the `ac` add-coins command)
        // legitimately jump a player's balance. They are tagged with an
        // `admin` source so we can skip the critical balance jump heuristic
        // and avoid raising strikes against admin awards.
        if (this.isExemptCriticalCoinSource(details.source)) {
            return
        }

        const threshold = this.resolveCriticalCoinThreshold(rule, details.fallbackThreshold)
        const gain = Number(details.gain) || 0

        if (gain < threshold) {
            return
        }

        await this.writeReport(user, ruleKey, {
            previousCoins: details.previousCoins,
            currentCoins: details.currentCoins,
            gain: gain,
            threshold: threshold,
            source: details.source ?? 'unknown',
            roomId: details.roomId ?? user?.room?.id ?? null
        }, {
            action: details.action ?? 'update_coins'
        })
    }

    isExemptCriticalCoinSource(source) {
        if (typeof source !== 'string') {
            return false
        }

        return source.trim().toLowerCase() === 'admin'
    }

    resolveCriticalCoinThreshold(rule, fallback) {
        const config = this.parseConfig(rule?.config)
        const candidates = [config?.criticalGain, fallback, defaultCriticalCoinGain]

        for (const candidate of candidates) {
            const value = Number(candidate)

            if (Number.isFinite(value) && value > 0) {
                return value
            }
        }

        return defaultCriticalCoinGain
    }

    parseConfig(config) {
        if (!config) {
            return {}
        }

        if (typeof config === 'string') {
            try {
                return JSON.parse(config)
            } catch {
                return {}
            }
        }

        return config
    }

    async writeReport(user, ruleKey, metadata, options) {
        const rule = await this.getRule(ruleKey)

        if (!rule.enabled) {
            return
        }

        const strikePoints = Number.isInteger(options.strikePoints)
            ? options.strikePoints
            : rule.strikePoints

        const event = await this.db.antiCheatEvents.create({
            userId: user?.id ?? null,
            username: user?.username ?? null,
            world: this.handler.id,
            action: options.action ?? 'unknown',
            ruleKey: ruleKey,
            severity: options.severity ?? rule.severity,
            strikePoints: strikePoints,
            ipAddress: user?.address ?? null,
            socketId: user?.socket?.id ?? null,
            roomId: user?.room?.id ?? null,
            metadata: this.serializeMetadata(metadata)
        })

        if (strikePoints > 0) {
            await this.db.antiCheatStrikes.create({
                userId: user?.id ?? null,
                eventId: event.id,
                ruleKey: ruleKey,
                points: strikePoints,
                reason: options.reason ?? rule.description ?? ruleKey
            })
        }
    }

    invalidateRule(ruleKey = null) {
        if (ruleKey) {
            this.rules.delete(ruleKey)
            return
        }

        this.rules.clear()
    }

    async getRule(ruleKey) {
        if (this.rules.has(ruleKey)) {
            return this.rules.get(ruleKey)
        }

        let rule = null

        try {
            rule = await this.db.antiCheatRules.findByPk(ruleKey, { raw: true })
        } catch (error) {
            this.handler.error(error)
        }

        rule = rule || fallbackRules[ruleKey] || {
            enabled: true,
            severity: 'low',
            strikePoints: 0,
            detectOnly: true,
            description: ruleKey
        }

        this.rules.set(ruleKey, rule)

        return rule
    }

    serializeMetadata(metadata) {
        return JSON.parse(JSON.stringify(metadata, (key, value) => {
            if (typeof value === 'bigint') {
                return value.toString()
            }

            if (value instanceof Error) {
                return {
                    message: value.message,
                    stack: value.stack
                }
            }

            return value
        }))
    }

}
