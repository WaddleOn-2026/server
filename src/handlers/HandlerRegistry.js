const handlers = {}

export function registerHandler(id, handler) {
    handlers[id] = handler
}

export function getHandlers() {
    return handlers
}

export function getHandler(id) {
    return handlers[id]
}

export default {
    registerHandler,
    getHandlers,
    getHandler
}
