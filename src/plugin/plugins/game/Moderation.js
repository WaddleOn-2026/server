import GamePlugin from '@plugin/GamePlugin'
import { Op } from 'sequelize'

const reportCategories = [
    'bad_language',
    'rude_or_mean',
    'lying_or_scamming',
    'cheating',
    'bad_penguin_name',
    'personal_information',
    'spam',
    'other'
]

const highPriorityCategories = new Set(['cheating', 'bad_penguin_name', 'personal_information'])


export default class Moderation extends GamePlugin {

    constructor(handler) {
        super(handler)

        this.events = {
            'report_player': this.reportPlayer,
            'mute_player': this.mutePlayer,
            'kick_player': this.kickPlayer,
            'ban_player': this.banPlayer
        }
    }

    async reportPlayer(args, user) {
        const reportedUserId = Number.parseInt(args.id, 10)
        if (!Number.isInteger(reportedUserId) || reportedUserId === user.id) {
            return
        }

        const reportedUser = this.usersById[reportedUserId] || await this.db.getUserById(reportedUserId)
        if (!reportedUser) {
            return
        }

        const category = normalizeCategory(args.category)
        const onlineReportedUser = this.usersById[reportedUserId]

        await this.db.moderationReports.create({
            reporterUserId: user.id,
            reportedUserId,
            category,
            status: 'pending',
            priority: highPriorityCategories.has(category) ? 'high' : 'normal',
            message: String(args.message || 'Player card report.').slice(0, 500),
            evidence: {
                reporterUsername: user.displayName || user.username,
                reportedUsername: reportedUser.displayName || reportedUser.username,
                online: Boolean(onlineReportedUser)
            },
            roomId: onlineReportedUser?.room?.id || user.room?.id || null,
            world: this.handler.id,
            createdAt: new Date(),
            updatedAt: new Date()
        })

        user.send('report_player', { success: true })
    }

    mutePlayer(args, user) {

    }

    kickPlayer(args, user) {
        if (!user.isModerator) {
            return
        }

        let recipient = this.usersById[args.id]

        if (recipient && recipient.rank < user.rank) {
            recipient.close()
        }
    }

    async banPlayer(args, user) {
        if (!user.isModerator) {
            return
        }

        let recipient = this.usersById[args.id]

        if (!recipient) {
            return
        }

        let recipientRank = await this.getRecipientRank(recipient, args.id)

        if (recipientRank < user.rank) {
            const hours = normalizeBanHours(args.hours)
            const message = String(args.message || '').trim().slice(0, 60)

            const appliedBan = await this.applyBan(user, args.id, hours, message)
            this.handler.disconnectBannedUser(recipient, appliedBan)
        }
    }

    async applyBan(moderator, id, hours = 24, message = '') {
        let banCount = await this.db.getBanCount(id)
        // 5th ban is a permanent ban
        const permanent = banCount >= 4
        const expires = permanent
            // Keep the sentinel within MySQL TIMESTAMP's supported range.
            ? new Date('2038-01-01T00:00:00.000Z')
            : new Date(Date.now() + (hours * 60 * 60 * 1000))

        const now = new Date()
        await this.db.bans.update(
            { expires: now },
            { where: { userId: id, expires: { [Op.gt]: now } } }
        )
        await this.db.bans.create({ userId: id, expires, moderatorId: moderator.id, message })
        await this.db.users.update({ permaBan: permanent }, { where: { id }})

        return { permanent, hours, message }
    }

    async getRecipientRank(recipient, id) {
        return (recipient)
            ? recipient.rank
            : (await this.db.getUserById(id)).rank
    }

}

function normalizeCategory(category) {
    const normalized = String(category || 'other').toLowerCase()

    return reportCategories.includes(normalized) ? normalized : 'other'
}

function normalizeBanHours(hours) {
    const parsed = Number.parseInt(hours, 10)

    if (!Number.isFinite(parsed) || parsed < 1) {
        return 24
    }

    return Math.min(parsed, 168)
}
