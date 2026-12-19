import { MATCH_KINDS } from './constants.js';
import { createMatchEnvelope, nextMatchSequence, validateMatchEnvelope } from './match-protocol.js';

export const MATCH_STATES = Object.freeze({
  LOBBY: 'LOBBY',
  CHALLENGE_SENT: 'CHALLENGE_SENT',
  CHALLENGE_RECEIVED: 'CHALLENGE_RECEIVED',
  START_PENDING: 'START_PENDING',
  STARTED: 'STARTED',
  PAUSED: 'PAUSED',
  FINISHED: 'FINISHED',
});

const ELIGIBLE_ROLES = new Set(['OWNER', 'GUEST']);

function makeMatchId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `match-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeParticipant(participant) {
  if (typeof participant === 'string') return { id: participant, role: '' };
  if (!participant || typeof participant !== 'object') return null;
  return { id: participant.id, role: participant.role ?? '' };
}

export class MatchController {
  constructor(options = {}, role, participants, send) {
    if (typeof options === 'string') {
      options = { localId: options, localRole: role, participants, send };
    }
    const me = options.me ?? {};
    this.localId = options.localId ?? options.identity?.id ?? me.id ?? '';
    this.localRole = options.localRole ?? options.identity?.role ?? me.role ?? options.role ?? '';
    this.send = options.send ?? (() => {});
    this.participants = [];
    this.setParticipants(options.participants ?? options.participantList ?? []);
    this.state = MATCH_STATES.LOBBY;
    this.matchId = null;
    this.opponentId = null;
    this.settings = null;
    this.accepted = false;
    this.sequence = 0;
  }

  setParticipants(participants) {
    this.participants = (participants ?? []).map(normalizeParticipant).filter(p => p?.id);
  }

  eligibleOpponentIds() {
    return this.participants
      .filter(participant => participant.id !== this.localId && ELIGIBLE_ROLES.has(participant.role))
      .map(participant => participant.id);
  }

  getState() {
    return this.state;
  }

  getSnapshot() {
    return {
      state: this.state,
      matchId: this.matchId,
      opponentId: this.opponentId,
      settings: this.settings,
    };
  }

  isEligibleParticipant(participantId) {
    return this.eligibleOpponentIds().includes(participantId);
  }

  _emit(type, payload = {}) {
    this.sequence = nextMatchSequence(this.sequence);
    const envelope = createMatchEnvelope(this.localId, this.matchId, this.sequence, type, payload);
    const validation = validateMatchEnvelope(envelope, { matchId: this.matchId });
    if (!validation.valid) throw new Error(`Cannot emit invalid match envelope: ${validation.reason}`);
    this.send(envelope);
    return envelope;
  }

  offerChallenge(settings = {}) {
    if (!['OWNER', 'GUEST'].includes(this.localRole)) return null;
    if (this.state !== MATCH_STATES.LOBBY) return null;
    this.matchId = makeMatchId();
    this.settings = settings;
    this.state = MATCH_STATES.CHALLENGE_SENT;
    this._emit(MATCH_KINDS.MATCH_CHALLENGE, { settings });
    return { matchId: this.matchId, settings };
  }

  acceptChallenge(matchId, participantId) {
    if (matchId !== this.matchId && this.matchId !== null) return false;
    if (!ELIGIBLE_ROLES.has(this.localRole) || !participantId) return false;

    if (this.localRole === 'OWNER') {
      if (![MATCH_STATES.CHALLENGE_SENT, MATCH_STATES.CHALLENGE_RECEIVED].includes(this.state)) return false;
      if (this.opponentId && this.state !== MATCH_STATES.CHALLENGE_RECEIVED) return false;
      if (this.state === MATCH_STATES.CHALLENGE_RECEIVED && this.opponentId !== participantId) return false;
      if (!this.isEligibleParticipant(participantId)) return false;
      this.opponentId = participantId;
      this.matchId = matchId;
      this.accepted = true;
      this.state = MATCH_STATES.START_PENDING;
      this._emit(MATCH_KINDS.MATCH_ACCEPT, { participantId });
      return true;
    }

    if (this.state !== MATCH_STATES.CHALLENGE_RECEIVED || participantId !== this.localId) return false;
    this.accepted = true;
    this.state = MATCH_STATES.START_PENDING;
    this._emit(MATCH_KINDS.MATCH_ACCEPT, { participantId });
    return true;
  }

  declineChallenge(matchId, participantId = this.localId) {
    if (matchId !== this.matchId) return false;
    if (this.state !== MATCH_STATES.CHALLENGE_RECEIVED && this.state !== MATCH_STATES.CHALLENGE_SENT) {
      return false;
    }
    this._emit(MATCH_KINDS.MATCH_DECLINE, { participantId });
    this.state = MATCH_STATES.LOBBY;
    this.matchId = null;
    this.opponentId = null;
    return true;
  }

  cancelChallenge(matchId = this.matchId) {
    if (matchId !== this.matchId) return false;
    if (this.state === MATCH_STATES.LOBBY) return false;
    this._emit(MATCH_KINDS.MATCH_CANCEL, {});
    this.state = MATCH_STATES.LOBBY;
    this.matchId = null;
    this.opponentId = null;
    this.accepted = false;
    return true;
  }

  startMatch() {
    if (this.state !== MATCH_STATES.START_PENDING || this.localRole !== 'OWNER') return false;
    if (!this.opponentId || !this.accepted) return false;
    this._emit(MATCH_KINDS.MATCH_START, { opponentId: this.opponentId });
    this.state = MATCH_STATES.STARTED;
    return true;
  }

  pauseMatch() {
    if (this.state !== MATCH_STATES.STARTED) return false;
    this._emit(MATCH_KINDS.MATCH_PAUSE, {});
    this.state = MATCH_STATES.PAUSED;
    return true;
  }

  resumeMatch() {
    if (this.state !== MATCH_STATES.PAUSED) return false;
    this._emit(MATCH_KINDS.MATCH_RESUME, {});
    this.state = MATCH_STATES.STARTED;
    return true;
  }

  finishMatch() {
    if (![MATCH_STATES.STARTED, MATCH_STATES.PAUSED].includes(this.state)) return false;
    this.state = MATCH_STATES.FINISHED;
    return true;
  }

  handleEnvelope(envelope) {
    if (!envelope || typeof envelope !== 'object') return false;
    const type = envelope.type;
    const matchId = envelope.matchId;

    if (type === MATCH_KINDS.MATCH_CHALLENGE) {
      if (!['OWNER', 'GUEST'].includes(this.localRole) || this.state !== MATCH_STATES.LOBBY) return false;
      if (envelope.senderId === this.localId) return false;
      const sender = this.participants.find(participant => participant.id === envelope.senderId);
      if (!sender || !ELIGIBLE_ROLES.has(sender.role)) return false;
      this.matchId = matchId;
      this.settings = envelope.payload?.settings ?? {};
      this.opponentId = envelope.senderId ?? null;
      this.state = MATCH_STATES.CHALLENGE_RECEIVED;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_ACCEPT) {
      const participantId = envelope.payload?.participantId ?? envelope.senderId;
      if (this.localRole === 'OWNER') {
        if (this.state !== MATCH_STATES.CHALLENGE_SENT || this.opponentId) return false;
        if (!this.isEligibleParticipant(participantId)) return false;
        this.matchId = matchId;
        this.opponentId = participantId;
        this.accepted = true;
        this.state = MATCH_STATES.START_PENDING;
        return true;
      }
      if (this.localRole === 'GUEST' && this.state === MATCH_STATES.CHALLENGE_SENT &&
          envelope.senderId !== this.localId) {
        this.matchId = matchId;
        this.opponentId = envelope.senderId;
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
      if (matchId !== this.matchId || this.state !== MATCH_STATES.START_PENDING) return false;
      this.state = MATCH_STATES.STARTED;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_PAUSE) {
      if (matchId !== this.matchId || this.state !== MATCH_STATES.STARTED) return false;
      this.state = MATCH_STATES.PAUSED;
      return true;
    }
    if (type === MATCH_KINDS.MATCH_RESUME) {
      if (matchId !== this.matchId || this.state !== MATCH_STATES.PAUSED) return false;
      this.state = MATCH_STATES.STARTED;
      return true;
    }
    return false;
  }
}
