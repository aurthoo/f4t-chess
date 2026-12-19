/**
 * Free4Talk External App Client Wrapper
 * Handles communication with Free4Talk via window.postMessage
 *
 * Based on: https://github.com/daoquangphuong/app-store/blob/main/Document.md
 */
export declare const COMMAND: {
    readonly ME: "ME";
    readonly PARTICIPANT_LIST: "PARTICIPANT_LIST";
    readonly DISPLAY_MODE: "DISPLAY_MODE";
    readonly READY: "READY";
    readonly MESSAGE: "MESSAGE";
};
export declare const PROTOCOL: {
    readonly TCP: "TCP";
    readonly UDP: "UDP";
};
export declare const DISPLAY_MODE: {
    readonly NORMAL: "NORMAL";
    readonly MINIMIZED: "MINIMIZED";
};
export declare const ROLE: {
    readonly OWNER: "OWNER";
    readonly GUEST: "GUEST";
    readonly SPECTATOR: "SPECTATOR";
};
export type Command = typeof COMMAND[keyof typeof COMMAND];
export type Protocol = typeof PROTOCOL[keyof typeof PROTOCOL];
export type DisplayMode = typeof DISPLAY_MODE[keyof typeof DISPLAY_MODE];
export type Role = typeof ROLE[keyof typeof ROLE];
export interface Participant {
    id: string;
    name?: string;
    avatar?: string;
    role?: Role;
    [key: string]: unknown;
}
export interface MeData {
    id: string;
    role: Role;
    name?: string;
    avatar?: string;
    [key: string]: unknown;
}
export interface Free4TalkMessage {
    cmd: Command;
    from?: string;
    data?: unknown;
}
export interface MessageCallbackData {
    from: string;
    data: unknown;
}
interface State {
    me: MeData;
    participantList: Participant[];
    displayMode: DisplayMode;
    ready: boolean;
}
export declare const Free4TalkClient: {
    /**
     * Notify Free4Talk that app is initialized and ready
     * Call this after setting up all event listeners
     */
    sendReady(): void;
    /**
     * Send a message to another participant(s)
     * @param to - Participant ID or array of IDs
     * @param data - Application-specific payload
     * @param options - { protocol: 'TCP' | 'UDP' }
     */
    sendMessage(to: string | string[], data: unknown, options?: {
        protocol?: Protocol;
    }): void;
    /**
     * Send a TCP message (reliable, ordered)
     */
    sendTcpMessage(to: string | string[], data: unknown): void;
    /**
     * Send a UDP message (fast, best-effort)
     */
    sendUdpMessage(to: string | string[], data: unknown): void;
    /**
     * Broadcast message to all other participants in the session
     */
    broadcast(data: unknown, options?: {
        protocol?: Protocol;
    }): void;
    /**
     * Create a Free4Talk participant profile iframe.
     * @param participantId - ID received from the current app session.
     * @param type - Profile content to display.
     * @param styleOptions - Supported profile style parameters.
     * @returns Configured profile iframe.
     */
    createProfileIframe(participantId: string, type: "name" | "avatar", styleOptions?: Record<string, string>): HTMLIFrameElement;
    /**
     * Backward-compatible wrapper for createProfileIframe.
     * @param type
     * @param participantId
     * @param styleOptions
     * @returns HTMLIFrameElement
     */
    createClientIframe(type: "name" | "avatar", participantId: string, styleOptions?: Record<string, string>): HTMLIFrameElement;
    /**
     * Get current state
     */
    getState(): State;
    /**
     * Check if current user is the session owner
     */
    isOwner(): boolean;
    /**
     * Check if current user is a guest
     */
    isGuest(): boolean;
    /**
     * Check if current user is a spectator
     */
    isSpectator(): boolean;
    /**
     * Get current user ID
     */
    getMyId(): string;
    /**
     * Get list of other participant IDs (excluding self)
     */
    getOtherParticipantIds(): string[];
    /**
     * Event subscription
     */
    on(event: string, callback: (...args: unknown[]) => void): void;
    off(event: string, callback: (...args: unknown[]) => void): void;
    COMMAND: {
        readonly ME: "ME";
        readonly PARTICIPANT_LIST: "PARTICIPANT_LIST";
        readonly DISPLAY_MODE: "DISPLAY_MODE";
        readonly READY: "READY";
        readonly MESSAGE: "MESSAGE";
    };
    PROTOCOL: {
        readonly TCP: "TCP";
        readonly UDP: "UDP";
    };
    DISPLAY_MODE: {
        readonly NORMAL: "NORMAL";
        readonly MINIMIZED: "MINIMIZED";
    };
    ROLE: {
        readonly OWNER: "OWNER";
        readonly GUEST: "GUEST";
        readonly SPECTATOR: "SPECTATOR";
    };
};
export {};
//# sourceMappingURL=free4talk-client.d.ts.map