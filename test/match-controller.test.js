import test from 'node:test';
import assert from 'node:assert/strict';

const { MatchController, MATCH_STATES } = await import('../lib/match-controller.js');
const { validateMatchEnvelope } = await import('../lib/match-protocol.js');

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
    send: (envelope) => sent.push(envelope),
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
    send: (envelope) => sent.push(envelope),
  });
  guest.handleEnvelope({
    matchId: 'match-1',
    senderId: 'owner',
    type: 'MATCH_CHALLENGE',
    payload: { settings: {} },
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
    localId: 'spectator',
    localRole: 'SPECTATOR',
    participants,
  });
  assert.equal(spectator.offerChallenge({}), null);
});

test('emitted envelopes are valid and broadcast guest challenges reach the owner', () => {
  const emitted = [];
  const owner = new MatchController({
    localId: 'owner',
    localRole: 'OWNER',
    participants,
    send: (envelope) => emitted.push(envelope),
  });
  assert.equal(
    owner.handleEnvelope({
      matchId: 'guest-match',
      matchVersion: '1',
      protocolVersion: '1',
      senderId: 'guest',
      seq: 1,
      type: 'MATCH_CHALLENGE',
      payload: { settings: {} },
    }),
    true,
  );
  assert.equal(owner.getState(), MATCH_STATES.CHALLENGE_RECEIVED);
  assert.equal(owner.acceptChallenge('guest-match', 'guest'), true);
  assert.equal(validateMatchEnvelope(emitted.at(-1), { matchId: 'guest-match' }).valid, true);
});

test('broadcast accepts lock one opponent and ignore subsequent accepts', () => {
  const owner = new MatchController({ localId: 'owner', localRole: 'OWNER', participants });
  const match = owner.offerChallenge({});
  assert.equal(
    owner.handleEnvelope({
      matchId: match.matchId,
      senderId: 'guest',
      type: 'MATCH_ACCEPT',
      payload: { participantId: 'guest' },
    }),
    true,
  );
  assert.equal(owner.opponentId, 'guest');
  assert.equal(
    owner.handleEnvelope({
      matchId: match.matchId,
      senderId: 'guest',
      type: 'MATCH_ACCEPT',
      payload: { participantId: 'guest' },
    }),
    false,
  );
});

test('broadcast challenge accepts from exactly one of two eligible guests', () => {
  const roster = [
    { id: 'owner', role: 'OWNER' },
    { id: 'guest-a', role: 'GUEST' },
    { id: 'guest-b', role: 'GUEST' },
  ];
  const ownerSent = [];
  const owner = new MatchController({
    localId: 'owner',
    localRole: 'OWNER',
    participants: roster,
    send: (envelope) => ownerSent.push(envelope),
  });
  const match = owner.offerChallenge({ timeControl: '5+0' });
  const challenge = ownerSent.at(-1);

  const guestASent = [];
  const guestA = new MatchController({
    localId: 'guest-a',
    localRole: 'GUEST',
    participants: roster,
    send: (envelope) => guestASent.push(envelope),
  });
  assert.equal(guestA.handleEnvelope(challenge), true);
  assert.equal(guestA.acceptChallenge(match.matchId, 'guest-a'), true);

  const guestBSent = [];
  const guestB = new MatchController({
    localId: 'guest-b',
    localRole: 'GUEST',
    participants: roster,
    send: (envelope) => guestBSent.push(envelope),
  });
  assert.equal(guestB.handleEnvelope(challenge), true);
  assert.equal(guestB.acceptChallenge(match.matchId, 'guest-b'), true);

  assert.equal(owner.handleEnvelope(guestASent.at(-1)), true);
  assert.equal(owner.opponentId, 'guest-a');
  assert.equal(owner.getState(), MATCH_STATES.START_PENDING);
  assert.equal(owner.handleEnvelope(guestBSent.at(-1)), false);
  assert.equal(owner.opponentId, 'guest-a');
  assert.equal(owner.getState(), MATCH_STATES.START_PENDING);
});

test('decline and cancel return broadcasts to lobby', () => {
  const receiver = new MatchController({ localId: 'guest', localRole: 'GUEST', participants });
  const challenge = {
    matchId: 'match-1',
    senderId: 'owner',
    type: 'MATCH_CHALLENGE',
    payload: { settings: {} },
  };
  assert.equal(receiver.handleEnvelope(challenge), true);
  assert.equal(receiver.declineChallenge('match-1'), true);
  assert.equal(receiver.getState(), MATCH_STATES.LOBBY);

  assert.equal(receiver.handleEnvelope(challenge), true);
  assert.equal(receiver.cancelChallenge('match-1'), true);
  assert.equal(receiver.getState(), MATCH_STATES.LOBBY);
});

test('pause resume and finished lifecycle transitions', () => {
  const owner = new MatchController({ localId: 'owner', localRole: 'OWNER', participants });
  const match = owner.offerChallenge({});
  assert.equal(owner.acceptChallenge(match.matchId, 'guest'), true);
  assert.equal(owner.startMatch(), true);
  assert.equal(owner.getState(), MATCH_STATES.STARTED);
  assert.equal(owner.pauseMatch(), true);
  assert.equal(owner.getState(), MATCH_STATES.PAUSED);
  assert.equal(owner.resumeMatch(), true);
  assert.equal(owner.getState(), MATCH_STATES.STARTED);
  assert.equal(owner.finishMatch(), true);
  assert.equal(owner.getState(), MATCH_STATES.FINISHED);
});
