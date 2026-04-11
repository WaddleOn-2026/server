import GamePlugin from '@plugin/GamePlugin'

export default class Agent extends GamePlugin {

    constructor(handler) {
        super(handler)

        this.events = {
            'set_agent_status': this.setAgentStatus
            // todo: epf coins and some other stuff that is related
        }
    }

    async setAgentStatus(args, user) {
        if (!args?.agentStatus || user.agentStatus) {
            return
        }

        await user.update({ agentStatus: true })
        user.send('agent_status', { agentStatus: true })
    }

}
