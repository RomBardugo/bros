'use strict';
// No cap on the room. A crowd has to be able to get in and actually play.
const { createStore, GameError, DEMO_CODE } = require('./rooms.js');
const { CHARACTERS } = require('./characters.js');

let fails = 0;
const ok = (name, cond, note) => { console.log((cond ? '  ok  ' : '  FAIL ') + name + (note ? '  \u2192 ' + note : '')); if (!cond) fails++; };

function build() {
  let t = 1000; const jobs = [];
  const store = createStore({
    now: () => t,
    schedule: (fn, ms) => { const j = { at: t + ms, fn, dead: false }; jobs.push(j); return j; },
    cancel: (j) => { if (j) j.dead = true; },
    onError: (err) => { throw err; },
  });
  const run = (ms) => {
    const until = t + ms;
    for (let guard = 0; guard < 6000; guard++) {
      const next = jobs.filter((j) => !j.dead && j.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      t = Math.max(t, next.at); next.dead = true; next.fn();
    }
    t = until;
  };
  return { store, run };
}

// Fill a room with `n` bros. Characters are handed out in order and then repeat,
// which is the point: nobody is turned away for want of a costume.
function crowd(n) {
  const { store, run } = build();
  const made = store.createRoom('Bro 1', 0, 'en', CHARACTERS[0].id);
  const room = made.room;
  const tokens = [made.player.token];
  for (let i = 1; i < n; i++) {
    const j = store.joinRoom(room.code, 'Bro ' + (i + 1), i % 4, CHARACTERS[i % CHARACTERS.length].id);
    tokens.push(j.player.token);
  }
  for (const tk of tokens) store.connect(tk);
  const act = (i, a) => store.act(tokens[i], a);
  return { store, run, room, tokens, act };
}

// ---- getting in ----
{
  const { room } = crowd(13);
  ok('a thirteenth bro gets in', room.players.length === 13);
}
{
  const { store, room } = crowd(40);
  ok('so does a fortieth', room.players.length === 40);
  ok('and the room never reports itself full', store.roomInfo(room.code).full === false);
  const names = new Set(room.players.map((p) => p.name.toLowerCase()));
  ok('every bro still has a name of their own', names.size === 40);
  const withChar = room.players.filter((p) => p.character).length;
  ok('and everyone has a character to wear', withChar === 40, 'characters repeat past ' + CHARACTERS.length);
}
{
  // The rule still holds where it can: while a costume is free, nobody doubles up.
  const { store, room } = crowd(5);
  let msg = null;
  try { store.joinRoom(room.code, 'Late', 0, CHARACTERS[0].id); } catch (e) { msg = e.message; }
  ok('in a small room a taken character is still refused', /has it/.test(msg || ''), msg);
}
{
  const { store, room } = crowd(CHARACTERS.length);
  ok('the room holds one of each character', room.players.length === CHARACTERS.length);
  let err = null;
  try { store.joinRoom(room.code, 'One more', 0, CHARACTERS[3].id); } catch (e) { err = e; }
  ok('and once they are all gone a repeat is allowed in', err === null, err && err.message);
  ok('the room grew', room.players.length === CHARACTERS.length + 1);
}

// ---- and actually playing ----
function plays(game, n, prep, check) {
  const c = crowd(n);
  const { store, run, room, act } = c;
  act(0, { type: 'setGame', game });
  if (prep) prep(c);
  let err = null;
  try { act(0, { type: 'start' }); } catch (e) { err = e; }
  ok(game + ' starts with ' + n + ' bros', err === null, err && err.message);
  if (!err && check) check(c);
  return c;
}

plays('imposter', 30, null, ({ room, tokens, act }) => {
  for (let i = 0; i < 30; i++) act(i, { type: 'peek' });
  ok('  everyone sees their card', room.imposter.seen.length === 30);
  ok('  and more than one imposter is possible', room.imposter.imposters.length >= 1);
});

plays('charades', 30, ({ act }) => {
  for (let i = 0; i < 30; i++) act(i, { type: 'addWord', text: 'word ' + i });
}, ({ room }) => {
  const sizes = room.teams ? null : null;
  const counts = [0, 0];
  for (const p of room.players) counts[p.team] = (counts[p.team] || 0) + 1;
  ok('  both teams are filled', counts[0] >= 2 && counts[1] >= 2, counts.join(' v '));
});

plays('hearts', 60, null, ({ room }) => {
  ok('  the deck stretches past one pack', room.hearts.deck.length >= 60,
    room.hearts.deck.length + ' cards for 60 bros');
  const threes = room.hearts.deck.filter((c) => c.rank === '3' && c.suit === 'H').length;
  ok('  and there is still exactly one 3 of Hearts in it', threes === 1);
});
{
  // One card per bro, in a room far past a pack.
  const c = crowd(60);
  c.act(0, { type: 'setGame', game: 'hearts' });
  c.act(0, { type: 'setDeck', deck: 'perPlayer' });
  c.act(0, { type: 'start' });
  ok('one card each means exactly sixty cards', c.room.hearts.deck.length === 60,
    c.room.hearts.deck.length + ' cards');
  ok('and still one 3 of Hearts', c.room.hearts.deck.filter((x) => x.rank === '3' && x.suit === 'H').length === 1);
  ok('everyone is in the draw order', c.room.hearts.order.length === 60);
}

plays('whoami', 30, ({ act }) => {
  for (let i = 0; i < 30; i++) { act(i, { type: 'addPerson', name: 'Person ' + i }); act(i, { type: 'addPerson', name: 'Other ' + i }); }
}, ({ room }) => {
  const mine = room.players.filter((p) => {
    const e = room.whoami.entries.find((x) => x.id === room.whoami.assign[p.id]);
    return e && e.by === p.id;
  });
  ok('  nobody is given someone they added', mine.length === 0);
});

plays('likely', 30, null, ({ room, act }) => {
  for (let i = 0; i < 30; i++) act(i, { type: 'likelyVote', playerId: room.players[(i + 1) % 30].id });
  ok('  thirty votes all land', room.likely.step === 'reveal', 'step=' + room.likely.step);
});

plays('gotcha', 30, null, ({ room }) => {
  const dealt = room.players.filter((p) => room.gotcha.active[p.id]).length;
  ok('  every bro is dealt a mission', dealt === 30);
});

plays('scale', 30, null, ({ room }) => {
  const nums = Object.values(room.scale.numbers);
  ok('  the range widens to hold them all', room.scale.rangeMax >= 30, '1-' + room.scale.rangeMax);
  ok('  and no two bros share a number', new Set(nums).size === nums.length, nums.length + ' numbers');
});

{
  // The 1-10 scale is the one that breaks first: twelve bros cannot have twelve
  // different numbers in it, and two bros on the same number cannot be ordered.
  const c = crowd(12);
  c.act(0, { type: 'setGame', game: 'scale' });
  c.act(0, { type: 'setScaleMax', max: 10 });
  c.act(0, { type: 'start' });
  const nums = Object.values(c.room.scale.numbers);
  ok('a room too big for the 1-10 scale is moved up', c.room.scale.rangeMax === 100, '1-' + c.room.scale.rangeMax);
  ok('and still nobody shares a number', new Set(nums).size === 12);
}
{
  // Small rooms must not be dragged up with them.
  const c = crowd(5);
  c.act(0, { type: 'setGame', game: 'scale' });
  c.act(0, { type: 'setScaleMax', max: 10 });
  c.act(0, { type: 'start' });
  ok('a room that fits keeps the scale it chose', c.room.scale.rangeMax === 10);
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nall checks pass');
process.exit(fails ? 1 : 0);
