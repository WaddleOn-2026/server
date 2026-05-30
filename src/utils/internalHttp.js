import crypto from 'crypto'

export function readJsonBody(request) {
    return new Promise((resolve, reject) => {
        let raw = ''

        request.on('data', chunk => {
            raw += chunk

            if (raw.length > 1_000_000) {
                reject(new Error('Request body too large.'))
                request.destroy()
            }
        })

        request.on('end', () => {
            if (!raw) {
                resolve({})
                return
            }

            try {
                resolve(JSON.parse(raw))
            } catch (error) {
                reject(error)
            }
        })

        request.on('error', reject)
    })
}

export function sendJson(response, statusCode, payload) {
    const body = JSON.stringify(payload)

    response.writeHead(statusCode, {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
    })
    response.end(body)
}

export function isInternalTokenValid(request, expectedToken = null) {
    const expected = expectedToken || process.env.INTERNAL_API_TOKEN

    if (!expected) {
        return false
    }

    const authorization = request.headers.authorization || ''
    const provided = request.headers['x-internal-token'] || authorization.replace(/^Bearer\s+/i, '')

    const providedBuffer = Buffer.from(String(provided || ''))
    const expectedBuffer = Buffer.from(String(expected || ''))

    return providedBuffer.length === expectedBuffer.length
        && crypto.timingSafeEqual(providedBuffer, expectedBuffer)
}
