import test from 'node:test';
import assert from 'node:assert/strict';

const { MatchController, MATCH_STATES } = await import('../lib/match-controller.js');

const participants = [
  { id: 'owner', role: 'OWNER' },
  { id: 'guest', role: 'GUEST' },
  { id: 'spectator', role: 'SPECTATOR' },
];

test('starts in LOBBY and exposes lifecycle states', () => {
  const controller = new MatchController({ localId: 'owner', localRole: 'OWNER', participants });
  assert.equal(controller.getState(), MATCH_STATES.LOBBY);
  assert.equal(MATCH_STATES.CHALLENGE_SENT, 'CHALLENGE_SENT');
  assert.equal(MATCH_STATES.CHALLENGE_RECEIVED, 'CHALLENGE_RECEIVED');
  assert.equal(MATCH_STATES.START_PENDING, 'START_PENDING');
  assert.equal(MATCH_STATES.STARTED, 'STARTED');
  assert.equal(MATCH_STATES.PAUSED, 'PAUSED');
  assert.equal(MATCH_STATES.FINISHED, 'FINISHED');
});

test('broadcast challenge followed by two accepts locks exactly one opponent', () => {
  const sent = [];
  const owner = new MatchController({
    localId: 'owner',
    localRole: 'OWNER',
    participants,
    send: envelope => sent.push(envelope),
  });
  const match = owner.offerChallenge({ timeControl: '5+0' });
  assert.equal(owner.getState(), MATCH_STATES.CHALLENGE_SENT);
  assert.equal(sent[0].type, 'MATCH_CHALLENGE');

  assert.equal(owner.acceptChallenge(match.matchId, 'guest'), true);
  assert.equal(owner.acceptChallenge(match.matchId, 'spectator'), false);
  assert.equal(owner.acceptChallenge(match.matchId, 'guest'), false);
  assert.equal(owner.opponentId, 'guest');
});

test('guest challenge receive, decline, cancel, and lifecycle transitions', () => {
  const sent = [];
  const guest = new MatchController({
    localId: 'guest',
    localRole: 'GUEST',
    participants,
    send: envelope => sent.push(envelope),
  });
  guest.handleEnvelope({
    matchId: 'match-1', senderId: 'owner', type: 'MATCH_CHALLENGE', payload: { settings: {} },
  });
  assert.equal(guest.getState(), MATCH_STATES.CHALLENGE_RECEIVED);
  guest.acceptChallenge('match-1', 'guest');
  assert.equal(guest.getState(), MATCH_STATES.START_PENDING);
  assert.equal(sent.at(-1).type, 'MATCH_ACCEPT');

  guest.cancelChallenge('match-1');
  assert.equal(guest.getState(), MATCH_STATES.LOBBY);
});

test('only OWNER/GUEST participants are eligible', () => {
  const owner = new MatchController({ localId: 'owner', localRole: 'OWNER', participants });
  assert.deepEqual(owner.eligibleOpponentIds(), ['guest']);
  const spectator = new MatchController({
    localId: 'spectator', localRole: 'SPECTATOR', participants,
  });
  assert.equal(spectator.offerChallenge({}), null);
});
