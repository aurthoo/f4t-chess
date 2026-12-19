/** Match controller - manages match lifecycle (challenge, accept, start, pause, resume, finish).
 *
 * Ported from lib/match-controller.js. Uses match envelopes for reliable
 * ordered delivery between matched participants.
 */

import { MATCH_KINDS, MATCH_PROTOCOL_VERSION } from './constants.js';
import {
  createMatchEnvelope,
  nextMatchSequence,
  validateMatchEnvelope,
} from './match-protocol.js';

export const MATCH_STATES = Object.freeze({
  LOBBY: 'LOBBY',
  CHALLENGE_SENT: 'CHALLENGE_SENT',
  CHALLENGE_RECEIVED: 'CHALLENGE_RECEIVED',
  START_PENDING: 'START_PENDING',
  STARTED: 'STARTED',
  PAUSED: 'PAUSED',
  FINISHED: 'FINISHED',
});

type MatchState = (typeof MATCH_STATES)[keyof typeof MATCH_STATES];

const ELIGIBLE_ROLES = new Set(['OWNER', 'GUEST']);

interface Participant {
  id: string;
  role: string;
}

function makeMatchId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `match-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeParticipant(participant: unknown): Participant | null {
  if (typeof participant === 'string') return { id: participant, role: '' };
  if (!participant || typeof participant !== 'object') return null;
  const p = participant as Record<string, unknown>;
  return { id: String(p.id ?? ''), role: String(p.role ?? '') };
}

export class MatchController {
  localId: string;
  localRole: string;
  matchId: string | null;
  opponentId: string | null;
  state: MatchState;
  settings: Record<string, unknown> | null;
  accepted: boolean;
  sequence: number;
  participants: Participant[];
  send: (envelope: Record<string, unknown>) => void;

  constructor(options: {
    localId?: string;
    localRole?: string;
    participants?: Participant[];
    send?: (envelope: Record<string, unknown>) => void;
  } = {}) {
    this.localId = options.localId ?? '';
    this.localRole = options.localRole ?? '';
    this.send = options.send ?? (() => {});
    this.participants = [];
    this.setParticipants(options.participants ?? []);
    this.state = MATCH_STATES.LOBBY;
    this.matchId = null;
    this.opponentId = null;
    this.settings = null;
    this.accepted = false;
    this.sequence = 0;
  }

  setParticipants(participants: Participant[]): void {
    this.participants = (participants ?? [])
      .map(normalizeParticipant)
      .filter((p): p is Participant => p !== null && p.id.length > 0);
  }

  eligibleOpponentIds(): string[] {
    return this.participants
      .filter(
        (participant) =>
          participant.id !== this.localId && ELIGIBLE_ROLES.has(participant.role)
      )
      .map((participant) => participant.id);
  }

  getState(): MatchState {
    return this.state;
  }

  getSnapshot(): {
    state: MatchState;
    matchId: string | null;
    opponentId: string | null;
    settings: Record<string, unknown> | null;
  } {
    return {
      state: this.state,
      matchId: this.matchId,
      opponentId: this.opponentId,
      settings: this.settings,
    };
  }

  isEligibleParticipant(participantId: string): boolean {
    return this.eligibleOpponentIds().includes(participantId);
  }

  _emit(type: string, payload: Record<string, unknown> = {}): Record<string, unknown> {
    if (!this.matchId) throw new Error('Cannot emit match envelope without matchId');
    this.sequence = nextMatchSequence(this.sequence);
    const envelope = createMatchEnvelope(
      this.localId,
      this.matchId,
      this.sequence,
      type as import('./match-protocol').MatchKind,
      payload
    );
    const validation = validateMatchEnvelope(envelope, { matchId: this.matchId });
    if (!validation.valid) {
      throw new Error(`Cannot emit invalid match envelope: ${validation.reason}`);
    }
    this.send(envelope as unknown as Record<string, unknown>);
    return envelope as unknown as Record<string, unknown>;
  }

  offerChallenge(settings: Record<string, unknown> = {}): { matchId: string; settings: Record<string, unknown> } | null {
    if (!['OWNER', 'GUEST'].includes(this.localRole)) return null;
    if (this.state !== MATCH_STATES.LOBBY) return null;
    this.matchId = makeMatchId();
    this.settings = settings;
    this.state = MATCH_STATES.CHALLENGE_SENT;
    this._emit(MATCH_KINDS.MATCH_CHALLENGE, { settings });
    return { matchId: this.matchId, settings };
  }

  acceptChallenge(matchId: string, participantId: string): boolean {
    if (matchId !== this.matchId && this.matchId !== null) return false;
    if (!ELIGIBLE_ROLES.has(this.localRole) || !participantId) return false;

    if (this.localRole === 'OWNER') {
      if (
        this.state !== MATCH_STATES.CHALLENGE_SENT &&
        this.state !== MATCH_STATES.CHALLENGE_RECEIVED
      )
        return false;
      if (this.opponentId && this.state !== MATCH_STATES.CHALLENGE_RECEIVED)
        return false;
      if (this.state === MATCH_STATES.CHALLENGE_RECEIVED && this.opponentId !== participantId)
        return false;
      if (!this.isEligibleParticipant(participantId)) return false;
      this.opponentId = participantId;
      this.matchId = matchId;
      this.accepted = true;
      this.state = MATCH_STATES.START_PENDING;
      this._emit(MATCH_KINDS.MATCH_ACCEPT, { participantId });
      return true;
    }

    if (this.state !== MATCH_STATES.CHALLENGE_RECEIVED || participantId !== this.localId)
      return false;
    this.accepted = true;
    this.state = MATCH_STATES.START_PENDING;
    this._emit(MATCH_KINDS.MATCH_ACCEPT, { participantId });
    return true;
  }

  declineChallenge(matchId: string, participantId: string = this.localId): boolean {
    if (matchId !== this.matchId) return false;
    if (
      this.state !== MATCH_STATES.CHALLENGE_RECEIVED &&
      this.state !== MATCH_STATES.CHALLENGE_SENT
    ) {
      return false;
    }
    this._emit(MATCH_KINDS.MATCH_DECLINE, { participantId });
    this.state = MATCH_STATES.LOBBY;
    this.matchId = null;
    this.opponentId = null;
    return true;
  }

  cancelChallenge(matchId: string = this.matchId ?? ''): boolean {
    if (matchId !== this.matchId) return false;
    if (this.state === MATCH_STATES.LOBBY) return false;
    this._emit(MATCH_KINDS.MATCH_CANCEL, {});
    this.state = MATCH_STATES.LOBBY;
    this.matchId = null;
    this.opponentId = null;
    this.accepted = false;
    return true;
  }

  startMatch(): boolean {
    if (this.state !== MATCH_STATES.START_PENDING || this.localRole !== 'OWNER')
      return false;
    if (!this.opponentId || !this.accepted) return false;
    this._emit(MATCH_KINDS.MATCH_START, { opponentId: this.opponentId });
    this.state = MATCH_STATES.STARTED;
    return true;
  }

  pauseMatch(): boolean {
    if (this.state !== MATCH_STATES.STARTED) return false;
    this._emit(MATCH_KINDS.MATCH_PAUSE, {});
    this.state = MATCH_STATES.PAUSED;
    return true;
  }

  resumeMatch(): boolean {
    if (this.state !== MATCH_STATES.PAUSED) return false;
    this._emit(MATCH_KINDS.MATCH_RESUME, {});
    this.state = MATCH_STATES.STARTED;
    return true;
  }

  finishMatch(): boolean {
    if (this.state !== MATCH_STATES.STARTED && this.state !== MATCH_STATES.PAUSED)
      return false;
    this.state = MATCH_STATES.FINISHED;
    return true;
  }

  handleEnvelope(envelope: unknown): boolean {
    if (!envelope || typeof envelope !== 'object') return false;
    const env = envelope as Record<string, unknown>;
    const type = env.type as string;
    const matchId = env.matchId as string | undefined;

    if (type === MATCH_KINDS.MATCH_CHALLENGE) {
      if (!['OWNER', 'GUEST'].includes(this.localRole) || this.state !== MATCH_STATES.LOBBY)
        return false;
      const senderId = env.senderId as string | undefined;
      if (senderId === this.localId) return false;
      const sender = this.participants.find((p) => p.id === senderId);
      if (!sender || !ELIGIBLE_ROLES.has(sender.role)) return false;
      this.matchId = matchId ?? null;
      this.settings = (env.payload as Record<string, unknown>) ?? {};
      this.opponentId = senderId ?? null;
      this.state = MATCH_STATES.CHALLENGE_RECEIVED;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_ACCEPT) {
      const participantId =
        (env.payload as Record<string, unknown> | undefined)?.participantId ??
        env.senderId;
      if (this.localRole === 'OWNER') {
        if (this.state !== MATCH_STATES.CHALLENGE_SENT || this.opponentId)
          return false;
        if (!this.isEligibleParticipant(String(participantId))) return false;
        this.matchId = matchId ?? null;
        this.opponentId = String(participantId);
        this.accepted = true;
        this.state = MATCH_STATES.START_PENDING;
        return true;
      }
      if (
        this.localRole === 'GUEST' &&
        this.state === MATCH_STATES.CHALLENGE_SENT &&
        env.senderId !== this.localId
      ) {
        this.matchId = matchId ?? null;
        this.opponentId = String(env.senderId);
        this.accepted = true;
        this.state = MATCH_STATES.START_PENDING;
        return true;
      }
      return false;
    }
    if (type === MATCH_KINDS.MATCH_DECLINE) {
      if (matchId !== this.matchId) return false;
      this.state = MATCH_STATES.LOBBY;
      this.matchId = null;
      this.opponentId = null;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_CANCEL) {
      if (matchId !== this.matchId) return false;
      this.state = MATCH_STATES.LOBBY;
      this.matchId = null;
      this.opponentId = null;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_START) {
      if (matchId !== this.matchId || this.state !== MATCH_STATES.START_PENDING)
        return false;
      this.state = MATCH_STATES.STARTED;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_PAUSE) {
      if (matchId !== this.matchId || this.state !== MATCH_STATES.STARTED)
        return false;
      this.state = MATCH_STATES.PAUSED;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_RESUME) {
      if (matchId !== this.matchId || this.state !== MATCH_STATES.PAUSED)
        return false;
      this.state = MATCH_STATES.STARTED;
      return true;
    }
    return false;
  }
}