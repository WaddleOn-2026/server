export function formatBanMessage({ permanent = false, hours = null, message = '' } = {}) {
    const duration = permanent
        ? 'You are banned forever'
        : `You are banned for the next ${Math.max(Number(hours) || 1, 1)} hours`
    const reason = String(message || '').trim()

    return `Banned:\n${duration}${reason ? `\nReason: ${reason}` : ''}`
}
