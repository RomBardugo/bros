// A bro bows out mid-game in every game. The room must carry on, not hang.
const { createStore, GameError } = require('./rooms.js');
let fails = 0;
const ok = (name, cond, note) => { console.log((cond ? '  ok  ' : '  FAIL ') + name + (note ? '  \u2192 ' + note : '')); if (!cond) fails++; };

function build(n) {
  let t = 1000; const jobs = [];
  const store = createStore({
    now: () => t, schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; },
    cancel: (j) => { if (j) j.dead = true; },
  });
  const run = (ms) => { t += ms; for (const j of jobs) if (!j.dead && j.at <= t) { j.dead = true; j.fn(); } };
  const chars = ['gym-bro', 'beer-guy', 'influencer', 'clown', 'the-dj', 'the-snob'];
  const { room, player } = store.createRoom('P0', 0, 'en', chars[0]);
  const toks = [player.token];
  for (let i = 1; i < n; i++) toks.push(store.joinRoom(room.code, 'P' + i, 0, chars[i]).player.token);
  const act = (i, type, extra) => store.act(toks[i], Object.assign({ type }, extra));
  return { store, room, toks, act, run, t: () => t };
}
const threw = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

// ---- Most Likely To: the one that reads the room live every round ----
{
  const { room, act, run, store, toks } = build(4);
  act(0, 'setGame', { game: 'likely' }); act(0, 'start');
  ok('likely is running', room.stage === 'likely');
  act(3, 'sitOut');
  ok('the bro is marked out', room.satOut.has(room.players[3].id));
  ok('and is still in the room', room.players.length === 4);
  // the other three vote; the round must reveal without waiting for the fourth
  const ids = room.players.map((p) => p.id);
  const refused = threw(() => act(3, 'likelyVote', { playerId: ids[0] }));
  ok('a bro who is out cannot vote', /sitting this one out/i.test(refused || ''), refused || 'it was allowed');
  act(0, 'likelyVote', { playerId: ids[1] });
  act(1, 'likelyVote', { playerId: ids[0] });
  act(2, 'likelyVote', { playerId: ids[0] });
  ok('the round reveals without the bro who bowed out', room.likely.step === 'reveal', 'step=' + room.likely.step);
  ok('their vote is nowhere in the tally', !Object.keys(room.likely.votes).includes(ids[3]));
  const v = store.view(room.code, ids[3]);
  ok('their own view says they are out', v.me.satOut === true);
  ok('others can see who sat out', store.view(room.code, ids[0]).room.players[3].satOut === true);
  // back to the lobby clears it
  run(9000); act(0, 'toLobby');
  ok('the lobby puts everyone back in', room.satOut.size === 0 && room.stage === 'lobby');
}
// ---- the host bows out ----
{
  const { room, act } = build(3);
  act(0, 'setGame', { game: 'likely' }); act(0, 'start');
  const hostWas = room.hostId;
  act(0, 'sitOut');
  ok('the host hands the room over when they bow out', room.hostId !== hostWas, 'host=' + room.hostId);
  ok('and the new host is someone still playing', !room.satOut.has(room.hostId));
}
// ---- everyone bows out ----
{
  const { room, act } = build(3);
  act(0, 'setGame', { game: 'likely' }); act(0, 'start');
  act(0, 'sitOut'); act(1, 'sitOut'); act(2, 'sitOut');
  ok('a game nobody is left in goes back to the lobby', room.stage === 'lobby', 'stage=' + room.stage);
  ok('and everyone is back in', room.satOut.size === 0);
}
// ---- Imposter ----
{
  const { room, act, run } = build(4);
  act(0, 'setGame', { game: 'imposter' }); act(0, 'start');
  const before = room.imposter.participants.length;
  // Bow out a crew member on purpose. A room that loses its only imposter has no
  // round left to run, so it ends there, correctly - picking a bro at random made
  // this check fail about one run in four.
  const crew = room.players.findIndex((p) => !room.imposter.imposters.includes(p.id));
  const gone = room.players[crew].id;
  act(crew, 'sitOut');
  ok('imposter drops them from the round', room.imposter.participants.length === before - 1);
  ok('and from the speaking order', !room.imposter.order.includes(gone));
  for (let i = 0; i < 4; i++) if (i !== crew) act(i, 'peek');
  ok('the round starts without waiting for them', room.imposter.step === 'talk', 'step=' + room.imposter.step);
}
// ---- Charades ----
{
  const { room, act } = build(4);
  act(0, 'setGame', { game: 'charades' });
  for (let i = 0; i < 4; i++) for (let w = 0; w < 5; w++) act(i, 'addWord', { text: 'w' + i + '-' + w });
  act(0, 'start');
  ok('charades is running', room.stage === 'charades');
  const actorTeam = room.charades.teamTurn;
  const mate = room.players.find((p) => p.team === actorTeam);
  const i = room.players.indexOf(mate);
  act(i, 'sitOut');
  ok('a bro who bowed out is never made the actor', room.charades.actorId !== mate.id,
     'actor=' + room.charades.actorId + ' out=' + mate.id);
}
// ---- 3 of Hearts ----
{
  const { room, act } = build(4);
  act(0, 'setGame', { game: 'hearts' }); act(0, 'start');
  const n = room.hearts.order.length;
  act(3, 'sitOut');
  ok('hearts drops them from the turn order', room.hearts.order.length === n - 1);
}
// ---- Guess Who ----
{
  const { room, act } = build(3);
  act(0, 'setGame', { game: 'whoami' });
  for (let i = 0; i < 3; i++) for (let w = 0; w < 5; w++) act(i, 'addPerson', { name: 'person' + i + '-' + w });
  act(0, 'start');
  ok('guess who is running', room.stage === 'whoami');
  act(2, 'sitOut');
  ok('guess who takes their person back', !room.whoami.assign[room.players[2].id]);
}
// ---- you cannot bow out of the lobby ----
{
  const { act } = build(2);
  ok('there is nothing to sit out in the lobby', /no game/i.test(threw(() => act(1, 'sitOut')) || ''), threw(() => act(1, 'sitOut')) || 'allowed');
}
console.log(fails ? '\n' + fails + ' FAILED' : '\nall checks pass');
process.exit(fails ? 1 : 0);
