/**
 * Free4Talk External App Client Wrapper
 * Handles communication with Free4Talk via window.postMessage
 *
 * Based on: https://github.com/daoquangphuong/app-store/blob/main/Document.md
 */
// Configuration
const PARENT_ORIGIN = 'https://www.free4talk.com';
const isDev = window.location.href.startsWith('http://localhost:') ||
    window.location.href.startsWith('http://127.0.0.1:');
const DEV_PARENT_ORIGIN = isDev ? 'http://localhost:6969' : PARENT_ORIGIN;
// Message commands from Free4Talk
export const COMMAND = {
    ME: 'ME',
    PARTICIPANT_LIST: 'PARTICIPANT_LIST',
    DISPLAY_MODE: 'DISPLAY_MODE',
    READY: 'READY',
    MESSAGE: 'MESSAGE',
};
// Protocols for sending messages
export const PROTOCOL = {
    TCP: 'TCP',
    UDP: 'UDP',
};
// Display modes
export const DISPLAY_MODE = {
    NORMAL: 'NORMAL',
    MINIMIZED: 'MINIMIZED',
};
// Participant roles
export const ROLE = {
    OWNER: 'OWNER',
    GUEST: 'GUEST',
    SPECTATOR: 'SPECTATOR',
};
// Internal state
let state = {
    me: { id: '', role: ROLE.SPECTATOR },
    participantList: [],
    displayMode: DISPLAY_MODE.NORMAL,
    ready: false,
};
const callbacks = {
    onMe: [],
    onParticipantList: [],
    onDisplayMode: [],
    onReady: [],
    onMessage: [],
    onError: [],
};
/**
 * Send a message to parent (Free4Talk)
 */
function postMessage(data) {
    const origin = isDev ? DEV_PARENT_ORIGIN : PARENT_ORIGIN;
    window.parent.postMessage(data, origin);
}
/**
 * Validate incoming message origin and source
 */
function validateMessage(event) {
    if (event.source !== window.parent)
        return false;
    const origin = isDev ? DEV_PARENT_ORIGIN : PARENT_ORIGIN;
    if (event.origin !== origin)
        return false;
    const message = event.data;
    if (!message || typeof message !== 'object')
        return false;
    return message;
}
function participantId(participant) {
    return participant && typeof participant === 'object' ? participant.id : participant;
}
function isParticipant(id) {
    return typeof id === 'string' &&
        Array.isArray(state.participantList) &&
        state.participantList.some(participant => participantId(participant) === id);
}
function embeddedSenderMatches(data, from) {
    if (!data || typeof data !== 'object')
        return true;
    const obj = data;
    for (const field of ['senderId', 'sender']) {
        if (Object.prototype.hasOwnProperty.call(obj, field)) {
            if (typeof obj[field] !== 'string' || obj[field] !== from)
                return false;
        }
    }
    return true;
}
/**
 * Handle incoming messages from Free4Talk
 */
function handleMessage(event) {
    const message = validateMessage(event);
    if (!message)
        return;
    const { cmd, from, data } = message;
    switch (cmd) {
        case COMMAND.ME: {
            state.me = data;
            callbacks.onMe.forEach(cb => cb(state.me));
            break;
        }
        case COMMAND.PARTICIPANT_LIST: {
            state.participantList = data;
            callbacks.onParticipantList.forEach(cb => cb(state.participantList));
            break;
        }
        case COMMAND.DISPLAY_MODE: {
            state.displayMode = data;
            callbacks.onDisplayMode.forEach(cb => cb(state.displayMode));
            break;
        }
        case COMMAND.READY: {
            state.ready = true;
            callbacks.onReady.forEach(cb => cb(data));
            break;
        }
        case COMMAND.MESSAGE: {
            if (typeof from !== 'string' || !isParticipant(from) ||
                !embeddedSenderMatches(data, from))
                break;
            callbacks.onMessage.forEach(cb => cb({ from, data }));
            break;
        }
        default:
            break;
    }
}
// Normalize hyphenated event names (e.g. "display-mode") to the
// camelCase keys used by the internal callback table.
function normalizeEventName(event) {
    return event.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
}
/**
 * Register event listener for Free4Talk messages
 */
window.addEventListener('message', handleMessage);
/**
 * Public API
 */
const api = {
    /**
     * Notify Free4Talk that app is initialized and ready
     * Call this after setting up all event listeners
     */
    sendReady() {
        postMessage({ cmd: COMMAND.READY });
    },
    /**
     * Send a message to another participant(s)
     * @param to - Participant ID or array of IDs
     * @param data - Application-specific payload
     * @param options - { protocol: 'TCP' | 'UDP' }
     */
    sendMessage(to, data, options = {}) {
        const protocol = options.protocol || PROTOCOL.TCP;
        const toStr = Array.isArray(to) ? to.join('|') : to;
        postMessage({
            cmd: COMMAND.MESSAGE,
            protocol,
            to: toStr,
            data,
        });
    },
    /**
     * Send a TCP message (reliable, ordered)
     */
    sendTcpMessage(to, data) {
        api.sendMessage(to, data, { protocol: PROTOCOL.TCP });
    },
    /**
     * Send a UDP message (fast, best-effort)
     */
    sendUdpMessage(to, data) {
        api.sendMessage(to, data, { protocol: PROTOCOL.UDP });
    },
    /**
     * Broadcast message to all other participants in the session
     */
    broadcast(data, options = {}) {
        const otherParticipants = state.participantList
            .filter(p => p.id !== state.me.id)
            .map(p => p.id);
        if (otherParticipants.length > 0) {
            api.sendMessage(otherParticipants, data, options);
        }
    },
    /**
     * Create a Free4Talk participant profile iframe.
     * @param participantId - ID received from the current app session.
     * @param type - Profile content to display.
     * @param styleOptions - Supported profile style parameters.
     * @returns Configured profile iframe.
     */
    createProfileIframe(participantId, type, styleOptions = {}) {
        const origin = isDev ? DEV_PARENT_ORIGIN : PARENT_ORIGIN;
        const params = new URLSearchParams({ type, id: participantId, ...styleOptions });
        const iframe = document.createElement('iframe');
        iframe.src = `${origin}/external-app-client.html?${params.toString()}`;
        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
        iframe.style.border = 'none';
        iframe.style.background = 'transparent';
        return iframe;
    },
    /**
     * Backward-compatible wrapper for createProfileIframe.
     * @param type
     * @param participantId
     * @param styleOptions
     * @returns HTMLIFrameElement
     */
    createClientIframe(type, participantId, styleOptions = {}) {
        return api.createProfileIframe(participantId, type, styleOptions);
    },
    /**
     * Get current state
     */
    getState() {
        return { ...state };
    },
    /**
     * Check if current user is the session owner
     */
    isOwner() {
        return state.me.role === ROLE.OWNER;
    },
    /**
     * Check if current user is a guest
     */
    isGuest() {
        return state.me.role === ROLE.GUEST;
    },
    /**
     * Check if current user is a spectator
     */
    isSpectator() {
        return state.me.role === ROLE.SPECTATOR;
    },
    /**
     * Get current user ID
     */
    getMyId() {
        return state.me.id;
    },
    /**
     * Get list of other participant IDs (excluding self)
     */
    getOtherParticipantIds() {
        return state.participantList
            .filter(p => p.id !== state.me.id)
            .map(p => p.id);
    },
    /**
     * Event subscription
     */
    on(event, callback) {
        const normalizedEvent = normalizeEventName(event);
        const key = `on${normalizedEvent.charAt(0).toUpperCase() + normalizedEvent.slice(1)}`;
        if (callbacks[key]) {
            callbacks[key].push(callback);
        }
    },
    off(event, callback) {
        const normalizedEvent = normalizeEventName(event);
        const key = `on${normalizedEvent.charAt(0).toUpperCase() + normalizedEvent.slice(1)}`;
        if (callbacks[key]) {
            const idx = callbacks[key].indexOf(callback);
            if (idx > -1)
                callbacks[key].splice(idx, 1);
        }
    },
    // Constants
    COMMAND,
    PROTOCOL,
    DISPLAY_MODE,
    ROLE,
};
// Export for ES modules
export const Free4TalkClient = api;
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Free4TalkClient;
}
//# sourceMappingURL=free4talk-client.js.map