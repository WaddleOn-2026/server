import GamePlugin from '@plugin/GamePlugin'

import { hasProps, isNumber } from '@utils/validation'

import characters from '@data/characters'


export default class Get extends GamePlugin {

    constructor(handler) {
        super(handler)

        this.events = {
            'get_player': this.getPlayer,
            'get_characters': this.getCharacters
        }
    }

    async getPlayer(args, user) {
        if (!hasProps(args, 'id')) {
            return
        }

        if (!isNumber(args.id)) {
            return
        }

        if (args.id in this.usersById) {
            return user.send('get_player', { penguin: this.usersById[args.id].anonymous })
        }

        if (!user.buddies.includes(args.id)) {
            return
        }

        let u = await this.db.getUserById(args.id)
        if (u) {
            user.send('get_player', { penguin: u.anonymous })
        }
    }

    async getCharacters(_args, user){
        return user.send("get_characters", { characters: characters })
    }

}
