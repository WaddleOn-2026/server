import GamePlugin from '@plugin/GamePlugin'
import { Op } from 'sequelize'

export default class Stamps extends GamePlugin {

    constructor(handler) {
        super(handler)

        this.events = {
            'stamp_earned': this.stampEarned,
            'stamps_seen': this.stampsSeen,
            'update_stampbook': this.updateStampbook
        }
    }

    async stampEarned(args, user) {
        if (!user) {
            return
        }

        args.id = parseInt(args.id)

        if (!this.crumbs.stamps.some(category =>
            category.stamps.some(stamp =>
                stamp.stamp_id == args.id)
        )) {
            return
        }

        if (user.stamps.includes(args.id)) {
            return
        }

        user.stamps.add(args.id)

        user.send('stamp_earned', { id: args.id, showPrompt: args.showPrompt ?? true })
    }

    stampsSeen(args, user) {
        if (!user) {
            return
        }

        const ids = Array.isArray(args.ids) ? args.ids : null;

        if (!ids || !ids.length) {
            return
        }

        user.stamps.stampSeen(ids);
    }

    async updateStampbook(args, user) {
        if (!user) {
            return
        }

        const update = {}
        Object.keys(args).forEach(key => {
            if (!['color', 'pattern', 'highlight', 'clasp'].includes(key)) {
                return
            }

            update[`stampbook${key.charAt(0).toUpperCase() + key.slice(1)}`] = args[key]
        })

        if (args.cover) {
            this.db.setCoverStamps(user.id, args.cover)
        }

        user.update(update)
    }

}
