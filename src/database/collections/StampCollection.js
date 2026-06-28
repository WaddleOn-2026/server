import Collection from '../Collection'


export default class StampCollection extends Collection {

    constructor(user, models) {
        super(user, models, 'stamps', 'stampId')
    }

    add(stampId) {
        super.add({ userId: this.user.id, stampId, seen: false })
    }

    stampSeen(ids = []) {
        const cleanIds = Array.isArray(ids) ? ids : [];

        for (const key in this.collection) {
            const stamp = this.collection[key];
            
            if (cleanIds.includes(stamp.stampId) && !stamp.seen) {
                stamp.seen = true;
                stamp.update({ seen: true })
            }
        }
    }

    toArray() {
        return Object.values(this.collection).map(s => ({
            id: s.stampId,
            seen: s.seen ?? false
        }))
    }

}