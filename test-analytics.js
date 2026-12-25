// Checks for the counting: what gets recorded, what never does, and that a room
// nobody closed still gets its minutes. Plain Node, no dependencies, no runner:
//   node test-analytics.js
'use strict';
const { createStore } = require('./rooms.js');
const { createAnalytics } = require('./analytics.js');

const FAILED = [];
const ok = (label, cond, extra) => { if (!cond) FAILED.push(label); console.log((cond ? '  ok  ' : 'FAIL  ') + label + (extra == null ? '' : '  \u2192 ' + extra)); };

let t = Date.parse('2026-06-10T19:00:00Z');
let jobs = [];
const analytics = createAnalytics({ now: () => t, log: null });
const store = createStore({
  now: () => t,
  schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; },
  cancel: (j) => { if (j) j.dead = true; },
  onEvent: (e, d) => analytics.track(e, Object.assign({ at: t }, d)),
});
const run = (ms) => {
  const until = t + ms;
  for (;;) {
    const due = jobs.filter((j) => !j.dead && j.at <= until).sort((a, b) => a.at - b.at)[0];
    if (!due) break;
    t = Math.max(t, due.at); due.dead = true; due.fn();
  }
  t = until;
};
const game = (sum, id) => sum.games.find((g) => g.game === id) || {};

// ---------- visits ----------
analytics.track('visit', { aid: 'aaa1', at: t });
analytics.track('visit', { aid: 'aaa1', at: t });
analytics.track('visit', { aid: 'bbb2', at: t });
analytics.track('visit', { aid: '', at: t });
let s = analytics.summary();
ok('every page open counts', s.total.visits === 4, s.total.visits);
ok('the same phone is one visitor', s.total.visitors === 2, s.total.visitors);

// ---------- a room and a game ----------
const { room, player: host } = store.createRoom('Rom', 0, 'en', 'gym-bro');
const p = { Rom: host };
for (const [n, c] of [['Danny', 'beer-guy'], ['Maya', 'influencer']]) p[n] = store.joinRoom(room.code, n, 0, c).player;
const act = (who, type, extra) => store.act(p[who].token, Object.assign({ type }, extra || {}));

s = analytics.summary();
ok('the room was counted', s.total.rooms === 1);
ok('every bro who joined was counted', s.total.joins === 2, s.total.joins);

act('Rom', 'setGame', { game: 'hearts' });
act('Rom', 'start');
run(7 * 60 * 1000);
act('Rom', 'toLobby');
s = analytics.summary();
ok('the game was counted once', game(s, 'hearts').starts === 1);
ok('its minutes were counted', game(s, 'hearts').minutes === 7, game(s, 'hearts').minutes);
ok('bro-minutes multiply by who played', game(s, 'hearts').playerMinutes === 21, game(s, 'hearts').playerMinutes);
ok('a seven-minute game is not a drop', game(s, 'hearts').bailed === 0 && game(s, 'hearts').played === 1);

// ---------- the same game again is the "we liked that" signal ----------
act('Rom', 'start');
run(5 * 60 * 1000);
act('Rom', 'toLobby');
s = analytics.summary();
ok('the second run is a rematch', game(s, 'hearts').rematches === 1);
ok('a different game is not', (act('Rom', 'setGame', { game: 'imposter' }), act('Rom', 'start'),
  run(1000), act('Rom', 'toLobby'), analytics.summary().games.find((g) => g.game === 'imposter').rematches === 0));

// ---------- dropped in under a minute ----------
s = analytics.summary();
ok('a game dropped in seconds counts as dropped', game(s, 'imposter').bailed === 1, game(s, 'imposter').bailed);
ok('and adds no minutes', game(s, 'imposter').minutes === 0);

// ---------- going back twice must not count the game twice ----------
const before = analytics.summary();
act('Rom', 'toLobby');
ok('going back again changes nothing', JSON.stringify(analytics.summary().games) === JSON.stringify(before.games));

// ---------- a room nobody closed still gets its minutes ----------
act('Rom', 'setGame', { game: 'charades' });
act('Rom', 'start');
run(4 * 60 * 1000);
ok('a running game has no minutes yet', game(analytics.summary(), 'charades').starts === 1 && game(analytics.summary(), 'charades').minutes === 0);
for (const n of ['Rom', 'Danny', 'Maya']) store.disconnect(room.code, p[n].id);
const nightOf = new Date(t).toISOString().slice(0, 10);
run(45 * 60 * 1000);
store.sweep();
ok('a room is not swept the same hour', game(analytics.summary(), 'charades').minutes === 0);
run(7 * 60 * 60 * 1000); // rooms idle out after six hours
store.sweep();
s = analytics.summary();
const playedMin = game(s, 'charades').minutes;
// The room sat dead for nearly eight hours before it was swept. None of that is play.
ok('the swept room handed over its minutes', playedMin >= 4 && playedMin <= 15, playedMin);
ok('the dead hours before the sweep are not billed', playedMin < 60, playedMin);
ok('and it was not double counted', game(s, 'charades').played === 1, game(s, 'charades').played);
// Six hours after an evening game is the next morning. Those minutes are the evening's.
ok('the minutes land on the night it was played',
  game(analytics.summary(nightOf, nightOf), 'charades').minutes === playedMin,
  game(analytics.summary(nightOf, nightOf), 'charades').minutes);

// ---------- days are kept apart ----------
const day1 = t;
t = day1 + 3 * 24 * 60 * 60 * 1000;
analytics.track('visit', { aid: 'ccc3', at: t });
const all = analytics.summary();
ok('both days are in the window', all.perDay.length >= 2, all.perDay.length);
ok('visitors add up across days', all.total.visitors === 3, all.total.visitors);
const justToday = analytics.summary(new Date(t).toISOString().slice(0, 10), null);
ok('a narrower window drops the older day', justToday.total.visitors === 1 && justToday.total.rooms === 0);

// ---------- nothing personal is kept ----------
const dump = JSON.stringify(analytics.snapshot());
ok('no player name is stored', !/Rom|Danny|Maya/.test(dump));
ok('no room code is stored', !dump.includes(room.code));
ok('a made-up event is ignored', (analytics.track('nonsense', { at: t }), analytics.summary().total.visits === 5));

console.log('');
if (FAILED.length) { console.log(FAILED.length + ' failed:\n  ' + FAILED.join('\n  ')); process.exit(1); }
console.log('all checks pass');
process.exit(0);
