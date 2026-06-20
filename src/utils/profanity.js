import Perspective from 'perspective-api-client'
import config from '../../config/config.json'

const perspectiveApiKey = (config.moderation && config.moderation.perspectiveApiKey) || ''
if (!perspectiveApiKey) console.warn('[Perspective API] No API key provided. Word filter will be disabled.')

const client = perspectiveApiKey ? new Perspective({ apiKey: perspectiveApiKey }) : null
const toxicityThreshold = 0.3
const trackedAttributes = ['TOXICITY', 'PROFANITY', 'SEXUALLY_EXPLICIT']

export async function isToxicMessage(message) {
    if (!client) return null
    const normalizedMessage = String(message || '').replace(/\s+/g, ' ').trim()

    try {
        const result = await client.analyze({
            comment: { text: normalizedMessage },
            requestedAttributes: Object.fromEntries(trackedAttributes.map(attr => [attr, {}])),
            languages: ['en']
        })

        return trackedAttributes.some(attribute => {
            const score = result?.attributeScores?.[attribute]?.summaryScore?.value
            return typeof score === 'number' && score >= toxicityThreshold
        })
    } catch (error) {
        console.error(`[Perspective API] Failed to analyze chat message: ${error.stack || error.message}`)
        return null
    }
}
