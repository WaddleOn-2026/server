export default class Collection {

    constructor(user, models, model, indexKey) {
        this.user = user
        this.indexKey = indexKey

        this.db = user.db
        this.model = user.db[model]
        this.handler = user.handler

        this.collection = {}

        this.collect(models)
    }

    get keys() {
        return Object.keys(this.collection)
    }

    get values() {
        return Object.values(this.collection)
    }

    get count() {
        return this.keys.length
    }

    collect(models) {
        for (let model of models) {
            this.addModel(model)
        }
    }

    add(record) {
        this.model.create(record)
            .then((model) => {
                this.addModel(model)

            })
            .catch((error) => {
                this.handler.error(error)
            })
    }

    addModel(model) {
        this.collection[model[this.indexKey]] = model
    }

    findKey(key) {
        if (key in this.collection) {
            return key
        }

        const asString = String(key)

        if (asString in this.collection) {
            return asString
        }

        const asNumber = Number(key)

        if (Number.isFinite(asNumber) && asNumber in this.collection) {
            return asNumber
        }

        return null
    }

    remove(key, options = {}) {
        const resolved = this.findKey(key)

        if (!resolved) {
            return
        }

        if (!options.memoryOnly) {
            this.collection[resolved].destroy()
        }

        delete this.collection[resolved]
    }

    includes(key) {
        return this.findKey(key) !== null
    }

    get(key) {
        const resolved = this.findKey(key)

        return resolved ? this.collection[resolved] : null
    }

    toJSON() {
        return this.keys.map(key => parseInt(key))
    }

}
