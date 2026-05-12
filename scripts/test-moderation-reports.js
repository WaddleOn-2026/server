const assert = require('assert')

const Moderation = require('../dist/plugin/plugins/game/Moderation').default


function createPlugin(createdReports) {
    return new Moderation({
        id: 'Blizzard',
        users: {},
        config: {},
        usersById: {},
        openIgloos: {},
        db: {
            async getUserById(id) {
                return id === 2 ? { id: 2, username: 'reported' } : null
            },
            moderationReports: {
                async create(report) {
                    createdReports.push(report)
                    return report
                }
            }
        }
    })
}

function createUser(sent = []) {
    return {
        id: 1,
        username: 'reporter',
        room: { id: 100 },
        send(action, args) {
            sent.push({ action, args })
        }
    }
}

async function main() {
    const createdReports = []
    const sent = []
    const plugin = createPlugin(createdReports)

    await plugin.reportPlayer({ id: 2, category: 'cheating', message: 'Suspicious movement' }, createUser(sent))

    assert.equal(createdReports.length, 1)
    assert.equal(createdReports[0].reporterUserId, 1)
    assert.equal(createdReports[0].reportedUserId, 2)
    assert.equal(createdReports[0].category, 'cheating')
    assert.equal(createdReports[0].priority, 'high')
    assert.equal(createdReports[0].roomId, 100)
    assert.equal(createdReports[0].world, 'Blizzard')
    assert.equal(sent[0].action, 'report_player')
    assert.equal(sent[0].args.success, true)

    await plugin.reportPlayer({ id: 1, category: 'cheating' }, createUser(sent))
    await plugin.reportPlayer({ id: 999, category: 'cheating' }, createUser(sent))

    assert.equal(createdReports.length, 1)

    console.log('[security-test] moderation report checks passed')
}

main().catch(error => {
    console.error(error)
    process.exit(1)
})
