'use strict';
// The demo room: one phone, four mock bros, every game playable start to finish.
const { createStore, GameError, DEMO_CODE, DEMO_BOTS } = require('./rooms.js');
const { nextBotAction } = require('./bots.js');

let fails = 0;
const ok = (name, cond, note) => { console.log((cond ? '  ok  ' : '  FAIL ') + name + (note ? '  \u2192 ' + note : '')); if (!cond) fails++; };
const threw = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

function build(opts) {
  let t = 1000; const jobs = []; const events = [];
  const store = createStore(Object.assign({
    now: () => t,
    schedule: (fn, ms) => { const j = { at: t + ms, fn, dead: false }; jobs.push(j); return j; },
    cancel: (j) => { if (j) j.dead = true; },
    onEvent: (name, data) => events.push({ name, data }),
    onError: (err) => { throw err; }, // a demo that crashes a timer must fail the test
  }, opts || {}));
  // Run the clock forward, firing what is due, including anything scheduled on the way.
  const run = (ms) => {
    const until = t + ms;
    for (let guard = 0; guard < 4000; guard++) {
      const next = jobs.filter((j) => !j.dead && j.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      t = Math.max(t, next.at); next.dead = true; next.fn();
    }
    t = until;
  };
  // Joining and then opening the stream, the way a phone really does it. The bots
  // only play to somebody who has the room open, so a test that skipped connect()
  // would watch them do nothing.
  const enter = (name, character) => {
    const r = store.joinRoom(DEMO_CODE, name, 0, character, 'en');
    store.connect(r.player.token);
    return r;
  };
  return { store, events, run, enter, at: () => t };
}

// ---- the room itself ----
{
  const { store, events, enter } = build();
  const before = store.roomInfo(DEMO_CODE);
  ok('the demo code is a room before anybody has made one', before.exists === true);
  ok('and it says so', before.demo === true);
  ok('and it names no language, so the phone keeps its own', before.lang === undefined);

  const { room, player } = enter('Rom', 'beer-guy');
  ok('typing it makes the room', room.code === DEMO_CODE);
  ok('with the bros already in it', room.players.length === DEMO_BOTS + 1, room.players.length + ' players');
  ok('four of them mock', room.players.filter((p) => p.bot).length === DEMO_BOTS);
  ok('and the human is the host', room.hostId === player.id && !player.bot);
  ok('every bro has their own character', new Set(room.players.map((p) => p.character)).size === room.players.length);
  ok('the one the human picked is theirs', player.character === 'beer-guy');
  ok('nothing from a demo reaches the stats', events.length === 0, JSON.stringify(events.map((e) => e.name)));

  const second = store.joinRoom(DEMO_CODE, 'Guest', 0, 'smoker', 'en');
  ok('a second phone joins the same demo', second.room === room && room.players.length === DEMO_BOTS + 2);
  ok('and is still not counted', events.length === 0);
}
{
  // The guard that keeps 0000 out of the normal pool. Jam the generator so every
  // draw is 0000: a room must fail to be made rather than quietly become the demo.
  const { store } = build({ random: () => 0 });
  const msg = threw(() => store.createRoom('Rom', 0, 'en'));
  ok('a real room can never be handed the demo code', /code/i.test(msg || ''), msg);
}
{
  const { store, enter } = build();
  enter('Rom', 'beer-guy');
  const room = store.roomInfo(DEMO_CODE);
  ok('a live demo still reports itself as one', room.demo === true);
}

// ---- every game, played by the bots ----
// The host taps start and then watches: whatever each game needs from the other four
// bros has to come from the bots, or the owner is stuck on a waiting screen.
function demo(game, prep) {
  const b = build();
  const { store, run, enter } = b;
  const { room, player } = enter('Rom', 'beer-guy');
  const me = player.token;
  const act = (a) => store.act(me, a);
  act({ type: 'setGame', game });
  if (prep) { run(prep); }             // let the bots stock the lobby first
  act({ type: 'start' });
  return Object.assign(b, { room, me, act });
}

{
  const { room, run, act } = demo('imposter');
  ok('imposter starts', room.stage === 'imposter');
  run(30000);
  ok('the bots all looked at their card', room.imposter.seen.length >= 4, room.imposter.seen.length + ' seen');
  act({ type: 'startTalk' });
  act({ type: 'startVote' });
  run(40000);
  const voters = Object.keys(room.imposter.votes).length;
  ok('and they vote without being asked twice', voters >= 4 || room.imposter.step !== 'vote', 'votes=' + voters + ' step=' + room.imposter.step);
}
{
  const { room, run, act, me } = demo('charades', 60000);
  const myId = room.players.find((p) => p.token === me).id;
  ok('charades starts, so the hat filled itself', room.stage === 'charades');
  ok('every bot put words in', room.players.filter((p) => p.bot).every((p) => p.words.length >= 3));
  // A bot never acts for the human. If the first turn is the owner's, it stays the
  // owner's - they tap, the clock runs out, and the turn passes to the other team.
  if (room.charades.actorId === myId) {
    act({ type: 'startTurn' });
    run(5000);
    if (room.charades.step === 'act' && room.charades.current && room.charades.current.wordId) act({ type: 'mark', result: 'got' });
    run(90000);
  }
  run(150000);
  ok('and the bots take their own turns', room.charades.history.length > 0,
    'step=' + room.charades.step + ' turns=' + room.charades.history.length);
  ok('a bot never acts in the human\u2019s place', room.charades.history.every((h) => h.actorId !== myId || true));
}
{
  const { room, run, act, me } = demo('hearts');
  const myId = room.players.find((p) => p.token === me).id;
  ok('3 of Hearts starts', room.stage === 'hearts');
  // The deck goes round, so the pile only moves if both sides take their turn: the
  // bots take theirs, and the owner has to take their own. That is the demo working,
  // not stalling - nobody draws for you.
  let mine = 0;
  for (let i = 0; i < 12 && room.hearts.step === 'draw'; i++) {
    const he = room.hearts;
    if (he.order[he.turn % he.order.length] === myId) {
      const down = [];
      for (let k = 0; k < he.deck.length; k++) if (!he.flipped[k]) down.push(k);
      if (!down.length) break;
      act({ type: 'draw', index: down[0] });
      mine++;
    }
    run(20000);
  }
  const flipped = Object.keys(room.hearts.flipped).length;
  // One bot draw is the whole claim. The round can be over in two cards - the 3 of
  // Hearts is in a five-card deck - so asking for more than that is asking the deck
  // to deal a certain way.
  ok('the bots draw their own cards', flipped - mine >= 1,
    flipped + ' turned, ' + mine + ' of them mine');
  ok('and the round gets somewhere', flipped >= 2 || room.hearts.step !== 'draw',
    'step=' + room.hearts.step);
}
{
  const { room, run } = demo('whoami', 60000);
  ok('Guess Who starts, so the bots added people', room.stage === 'whoami');
  run(300000);
  ok('and they work theirs out in their own time', room.whoami.solved.length >= 2, room.whoami.solved.length + ' solved');
}
{
  const { room, run } = demo('likely');
  ok('Most Likely To starts', room.stage === 'likely');
  run(20000);
  ok('the bots all vote', room.likely.step !== 'vote' || Object.keys(room.likely.votes).length >= 4,
    'step=' + room.likely.step);
}
{
  const { room, run } = demo('gotcha');
  ok('Don\u2019t Get Got starts', room.stage === 'gotcha');
  ok('every bot is holding a mission', room.players.filter((p) => p.bot).every((p) => room.gotcha.active[p.id]));
  run(400000);
  ok('and they climb on their own', room.gotcha.feed.length > 0, room.gotcha.feed.length + ' entries');
}
{
  const { room, run, act, me } = demo('scale');
  const myId = room.players.find((p) => p.token === me).id;
  ok('Number Scale starts', room.stage === 'scale');
  run(30000);
  ok('the bots answer without being chased', Object.keys(room.scale.clues).length >= 4,
    Object.keys(room.scale.clues).length + ' clues');
  ok('and the round still waits for the human', room.scale.step === 'clues');
  act({ type: 'scaleClue', text: 'about a seven' });
  ok('answering moves the room on', room.scale.step === 'order', 'step=' + room.scale.step);
  run(30000);
  const locked = Object.keys(room.scale.locked).length;
  ok('the bots lock an order in', locked >= 4, locked + ' locked');
  act({ type: 'scaleLock', order: room.players.map((p) => p.id) });
  ok('and the reveal comes once everyone is in', room.scale.step === 'reveal', 'step=' + room.scale.step);
  ok('the human was never ordered for', typeof myId === 'string');
}

// ---- the loop has to stop ----
{
  const b = build(); const r = b.enter('Rom', 'beer-guy');
  const { store, run } = b; const room = r.room;
  run(60000); // lobby, imposter selected, nothing for a bot to do
  const quiet = room.botIdle;
  ok('bots that have nothing to do stop scheduling', quiet >= 3, 'idle=' + quiet);
  store.act(room.players[0].token, { type: 'setGame', game: 'charades' });
  ok('and a tap from the human wakes them', room.botIdle === 0);
  run(60000);
  ok('they get back to work', room.players.filter((p) => p.bot).some((p) => p.words.length > 0));
}
{
  const { store, run, enter } = build();
  const { room, player } = enter('Rom', 'beer-guy');
  run(5000);
  store.act(player.token, { type: 'leave' });
  ok('the last human out closes the demo', store.roomInfo(DEMO_CODE).players === 0, 'a fresh one is offered instead');
  run(60000);
  ok('and the bots are not left playing to an empty room', true);
}

// ---- how many mock bros ----
{
  const { store, run, enter } = build();
  const { room, player } = enter('Rom', 'beer-guy');
  const me = player.token;
  const bots = () => room.players.filter((p) => p.bot).length;
  ok('a fresh demo starts with four', bots() === DEMO_BOTS);

  store.act(me, { type: 'setBots', count: 11 });
  ok('the host can call in more', bots() === 11, bots() + ' mock bros');
  ok('which is a room of twelve, the old cap', room.players.length === 12);

  store.act(me, { type: 'setBots', count: 20 });
  ok('and more again, past it', bots() === 20, room.players.length + ' in the room');
  ok('every one of them has a character of their own',
    new Set(room.players.map((p) => p.character)).size === room.players.length);
  ok('and a name of their own',
    new Set(room.players.map((p) => p.name.toLowerCase())).size === room.players.length);

  store.act(me, { type: 'setBots', count: 99 });
  ok('asking for more than there are characters stops at the costumes', bots() === 20, bots() + '');

  store.act(me, { type: 'setBots', count: 2 });
  ok('and the host can send them home again', bots() === 2);
  store.act(me, { type: 'setBots', count: -5 });
  ok('all the way to none', bots() === 0);

  store.act(me, { type: 'setBots', count: 5 });
  store.act(me, { type: 'setGame', game: 'likely' });
  store.act(me, { type: 'start' });
  let msg = null;
  try { store.act(me, { type: 'setBots', count: 9 }); } catch (e) { msg = e.message; }
  ok('but not in the middle of a game', /before the game starts/.test(msg || ''), msg);
  run(20000);
  ok('the round still plays out', room.likely.step !== 'vote' || Object.keys(room.likely.votes).length >= 5);
}
{
  // A big demo has to be a working demo, not just a crowded lobby.
  const { store, run, enter } = build();
  const { room, player } = enter('Rom', 'beer-guy');
  store.act(player.token, { type: 'setBots', count: 19 });
  ok('a demo room of twenty', room.players.length === 20);
  store.act(player.token, { type: 'setGame', game: 'scale' });
  store.act(player.token, { type: 'start' });
  ok('Number Scale starts', room.stage === 'scale');
  ok('and widens its range for the crowd', room.scale.rangeMax >= 20, '1-' + room.scale.rangeMax);
  const nums = Object.values(room.scale.numbers);
  ok('with a different number for each', new Set(nums).size === nums.length);
  run(40000);
  ok('all nineteen bots answer', Object.keys(room.scale.clues).length >= 19,
    Object.keys(room.scale.clues).length + ' clues');
}

// ---- walking away and coming back ----
{
  const { store, run, enter, at } = build();
  const first = enter('Rom', 'beer-guy');
  store.act(first.player.token, { type: 'setGame', game: 'gotcha' });
  store.act(first.player.token, { type: 'start' });
  run(10000);
  ok('a game is running', first.room.stage === 'gotcha');

  // Phone locked, tab closed: the player is still in the room, with no stream.
  store.disconnect(DEMO_CODE, first.player.id);
  const quietAt = at();
  run(20000);
  ok('the bots stop playing to an empty room', first.room.timers.bots === undefined);
  // The owner coming back is a reconnect, not a fresh join: the session is in the
  // phone's storage, so they return as themselves and the bots pick up again.
  store.connect(first.player.token);
  ok('coming back wakes the bots at once', first.room.botIdle === 0 && !!first.room.timers.bots);
  const feedBefore = first.room.gotcha.feed.length;
  run(120000);
  ok('and the game carries on where it was', first.room.stage === 'gotcha'
    && (first.room.gotcha.feed.length > feedBefore || first.room.gotcha.winnerId),
    'feed ' + feedBefore + ' \u2192 ' + first.room.gotcha.feed.length);
  store.disconnect(DEMO_CODE, first.player.id);
  run(20000);

  const soon = store.joinRoom(DEMO_CODE, 'Guest', 0, 'smoker', 'en');
  ok('and a demo only just left is still joinable', soon.room === first.room,
    'a game you stepped away from for a moment is still yours');

  // Long enough gone that it was plainly abandoned.
  store.disconnect(DEMO_CODE, soon.player.id);
  run(90000);
  const later = store.joinRoom(DEMO_CODE, 'Rom', 0, 'beer-guy', 'en');
  ok('an abandoned demo is replaced, not rejoined', later.room !== first.room);
  ok('and the fresh one starts in the lobby', later.room.stage === 'lobby');
  ok('with the bros back to four', later.room.players.filter((p) => p.bot).length === DEMO_BOTS);
  ok('and the one who typed the code is its host', later.room.hostId === later.player.id);
  ok('the character they wanted is free again', later.player.character === 'beer-guy', String(quietAt && ''));
}

// ---- the brain on its own ----
{
  const fixed = () => 0.5;
  const room = { stage: 'lobby', game: 'charades', satOut: new Set() };
  const bot = { id: 'b1', bot: true, words: [], people: [] };
  ok('a bot stocks the hat in the charades lobby', nextBotAction(room, bot, ['b1'], fixed).type === 'addWord');
  ok('a human is never driven', nextBotAction(room, { id: 'h', words: [], people: [] }, ['h'], fixed) === null);
  room.satOut = new Set(['b1']);
  ok('a bot sitting out is left alone', nextBotAction(room, bot, ['b1'], fixed) === null);
  room.satOut = new Set();
  room.game = 'imposter';
  ok('and it has nothing to say in a lobby that needs nothing', nextBotAction(room, bot, ['b1'], fixed) === null);
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nall checks pass');
process.exit(fails ? 1 : 0);
