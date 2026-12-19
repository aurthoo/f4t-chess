/** Sound effects management */

import type { ChessMove } from '../types/deps.js';

class SoundManager {
  sounds: Record<string, HTMLAudioElement>;
  isMuted: boolean;

  constructor() {
    this.sounds = {
      move: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/Sounds/casual/Chess/chess-move.wav'),
      capture: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/Sounds/casual/Chess/chess-capture.wav'),
      check: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/Sounds/casual/Chess/check.wav'),
      gameOver: new Audio('https://cdn.jsdelivr.net/npm/sound-effects@1.0.0/Sounds/casual/Chess/game-over.wav'),
    };
    this.isMuted = false;
  }

  /** Play a sound effect */
  play(type: string): void {
    if (this.isMuted) return;

    const sound = this.sounds[type];
    if (sound) {
      sound.currentTime = 0;
      sound.play().catch(() => {
        // Autoplay policy prevented - ignore
      });
    }
  }

  /** Play move or capture sound based on move data */
  playMoveSound(move: ChessMove): void {
    const soundType = move.captured ? 'capture' : 'move';
    this.play(soundType);
  }

  /** Mute/unmute all sounds */
  setMuted(muted: boolean): void {
    this.isMuted = muted;
  }

  /** Check if muted */
  getIsMuted(): boolean {
    return this.isMuted;
  }

  /** Toggle mute state */
  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }
}

// Singleton instance
export const soundManager = new SoundManager();