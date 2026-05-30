import Collection from '../Collection'


export default class InventoryCollection extends Collection {

    constructor(user, models) {
        super(user, models, 'inventories', 'itemId')
    }

    add(item) {
        super.add({ userId: this.user.id, itemId: item })
    }

    async syncFromDatabase() {
        const rows = await this.user.db.inventories.findAll({
            where: { userId: this.user.id },
            attributes: ['itemId'],
            raw: true
        })

        this.syncFromRows(rows)

        return rows.map(row => Number(row.itemId)).filter(Number.isFinite)
    }

    syncFromRows(rows) {
        const allowed = new Set(
            rows.map(row => Number(row.itemId)).filter(Number.isFinite)
        )

        for (const key of [...this.keys]) {
            const id = Number(key)

            if (!allowed.has(id)) {
                this.remove(key, { memoryOnly: true })
            }
        }

        for (const itemId of allowed) {
            if (!this.includes(itemId)) {
                this.addModel({ userId: this.user.id, itemId })
            }
        }
    }

}
