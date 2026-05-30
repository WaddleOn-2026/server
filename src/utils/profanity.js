import { clean } from 'profanity-cleaner'

const profanityOptions = {
    customReplacement: () => '@@@@'
}

export function filterChatMessage(message) {
    return clean(String(message || ''), profanityOptions)
}
