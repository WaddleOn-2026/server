import GamePlugin from '@plugin/GamePlugin'

import { hasProps, isLength, isString } from '@utils/validation'


export default class Buddy extends GamePlugin {

    constructor(handler) {
        super(handler)

        this.events = {
            'buddy_request': this.buddyRequest,
            'buddy_accept': this.buddyAccept,
            'buddy_reject': this.buddyReject,
            'buddy_remove': this.buddyRemove,
            'buddy_find': this.buddyFind,
            'buddy_search': this.buddySearch,
            'buddy_toggle_best_friend': this.buddyToggleBestFriend
        }
    }

    async buddyRequest(args, user) {
        let recipient = this.usersById[args.id]

        if (await this.db.buddies.findOne({ where: { userId: args.id, buddyId: user.id } })) {
            return
        }

        const existingRequest = await this.db.buddiesRequest.findOne({
            where: { userId: args.id, requesterId: user.id }
        })

        if (existingRequest) {
            return
        }

        await this.db.buddiesRequest.create({
            userId: args.id,
            requesterId: user.id
        })

        if (!recipient) {
            return
        }

        if (recipient.id == user.id) {
            return
        }

        if (recipient.buddyRequests.includes(user.id)) {
            return
        }

        if (recipient.buddies.includes(user.id)) {
            return
        }

        if (recipient.ignores.includes(user.id)) {
            return
        }

        recipient.buddyRequests.push(user.id)
        const displayName = user.displayName || user.username
        recipient.addBuddyRequest(user.id, displayName)
        recipient.send('buddy_request', { id: user.id, username: displayName })
    }

    async buddyAccept(args, user) {
        if (!hasProps(args, 'id')) {
            return
        }

        if (!(user.buddyRequests.includes(args.id))) {
            return
        }

        if (user.buddies.includes(args.id)) {
            return
        }

        user.clearBuddyRequest(args.id)
        await this.db.buddiesRequest.destroy({ where: { userId: user.id, requesterId: args.id } })

        let requester = this.usersById[args.id]
        let username

        if (requester) {
            username = requester.displayName || requester.username
            requester.addBuddy(user.id, user.displayName || user.username, true)

        } else {
            username = await this.db.getUsername(args.id)
            this.db.buddies.create({ userId: args.id, buddyId: user.id })
        }

        user.addBuddy(args.id, username)
    }

    async buddyReject(args, user) {
        if (!hasProps(args, 'id')) {
            return
        }

        user.buddyRequests = user.buddyRequests.filter(item => item != args.id)
        user.buddyRequestDetails = user.buddyRequestDetails.filter(item => item.id != args.id)
        await this.db.buddiesRequest.destroy({ where: { userId: user.id, requesterId: args.id } })
    }

    buddyRemove(args, user) {
        if (!user.buddies.includes(args.id)) {
            return
        }

        user.removeBuddy(args.id)

        let buddy = this.usersById[args.id]

        if (buddy) {
            buddy.removeBuddy(user.id)
        } else {
            this.db.buddies.destroy({ where: { userId: args.id, buddyId: user.id } })
        }
    }

    buddyFind(args, user) {
        if (!user.buddies.includes(args.id) || !(args.id in this.usersById)) {
            return
        }

        let buddy = this.usersById[args.id]

        if (!buddy.room) {
            return
        }

        let result = { find: buddy.room.id }

        if (buddy.room.isIgloo) {
            result.igloo = true
        } else if (buddy.room.game) {
            result.game = true
        }

        user.send('buddy_find', result)
    }

    async buddySearch(args, user) {
        if (!hasProps(args, 'username') || !isString(args.username)) {
            return
        }

        const username = args.username.trim()

        if (!isLength(username, 1, 20)) {
            user.send('buddy_search_result', { id: 0, username })
            return
        }

        const found = await this.db.getUserByUsername(username)

        if (!found) {
            user.send('buddy_search_result', { id: 0, username })
            return
        }

        user.send('buddy_search_result', {
            id: found.id,
            username: found.displayName || found.username
        })
    }

    async buddyToggleBestFriend(args, user) {
        if (!hasProps(args, 'id')) {
            return
        }

        const buddyId = parseInt(args.id, 10)
        if (!Number.isFinite(buddyId)) {
            return
        }

        if (!user.buddies.includes(buddyId)) {
            return
        }

        const buddyRecord = user.buddies.collection?.[buddyId]
        const nextBestBuddy = !(buddyRecord?.bestBuddy)

        await this.db.buddies.update(
            { bestBuddy: nextBestBuddy },
            { where: { userId: user.id, buddyId: buddyId } }
        )

        if (buddyRecord) {
            buddyRecord.bestBuddy = nextBestBuddy
        }
    }

}
