/** Sound effects management */
import { ChessMove } from '../types/deps.js';
declare class SoundManager {
    sounds: Record<string, HTMLAudioElement>;
    isMuted: boolean;
    constructor();
    /** Play a sound effect */
    play(type: string): void;
    /** Play move or capture sound based on move data */
    playMoveSound(move: ChessMove): void;
    /** Mute/unmute all sounds */
    setMuted(muted: boolean): void;
    /** Check if muted */
    getIsMuted(): boolean;
    /** Toggle mute state */
    toggleMute(): boolean;
}
export declare const soundManager: SoundManager;
export {};
//# sourceMappingURL=sound.d.ts.map