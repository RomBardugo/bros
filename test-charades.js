// Checks for the Charades word supply. Plain Node, no dependencies, no runner:
//   node test-charades.js
// The clock and the timers are faked, so a long night runs in milliseconds.
'use strict';
const { createStore } = require('./rooms.js');

let t = 1000;
const jobs = [];
const store = createStore({
  now: () => t,
  schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; },
  cancel: (j) => { if (j) j.dead = true; },
});
const run = (ms) => { t += ms; for (const j of jobs) if (!j.dead && j.at <= t) { j.dead = true; j.fn(); } };

const { room, player: host } = store.createRoom('Rom', 0, 'en', 'gym-bro');
const p = { Rom: host };
for (const [n, c] of [['Danny', 'beer-guy'], ['Maya', 'influencer'], ['Tomer', 'clown']]) {
  p[n] = store.joinRoom(room.code, n, 0, c).player;
}
const act = (who, type, extra) => store.act(p[who].token, Object.assign({ type }, extra));
const V = (who) => store.view(room.code, p[who].id).charades;
const FAILED = [];
const ok = (label, cond, extra) => { if (!cond) FAILED.push(label); console.log((cond ? '  ok  ' : 'FAIL  ') + label + (extra == null ? '' : '  \u2192 ' + extra)); };
const threw = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

act('Rom', 'setGame', { game: 'charades' });

// ---- nobody is capped at five words any more ----
for (let i = 1; i <= 12; i++) act('Rom', 'addWord', { text: 'Word ' + i });
ok('a bro can put in more than five words', store.view(room.code, p.Rom.id).room.myWords.length === 12,
  store.view(room.code, p.Rom.id).room.myWords.length + ' in the hat');
ok('the twelfth is not refused', threw(() => act('Rom', 'addWord', { text: 'Word 13' })) === null);
ok('a duplicate is still refused', /already added/i.test(threw(() => act('Rom', 'addWord', { text: 'word 3' })) || ''));
ok('an empty word is still refused', /type a word/i.test(threw(() => act('Rom', 'addWord', { text: '   ' })) || ''));

// everyone else puts in a couple
for (const who of ['Danny', 'Maya', 'Tomer']) for (let i = 1; i <= 2; i++) act(who, 'addWord', { text: who + ' ' + i });

act('Rom', 'start');
ok('the game starts', V('Rom').step === 'pick', V('Rom').step);

// ---- the hat refills, so play does not stop when the written words run out ----
const SECONDS = 60;
let turns = 0;
let guessed = 0;
let ranDry = false;
// Play far more words than anyone wrote (13 + 6 = 19) or than the old hat held.
while (turns < 40) {
  const before = V('Rom');
  if (before.step === 'over') { ranDry = true; break; }
  if (before.step === 'pick') {
    const actor = before.actorId;
    const who = Object.keys(p).find((k) => p[k].id === actor);
    if (threw(() => act(who, 'startTurn')) !== null) { ranDry = true; break; }
    run(3000 + 50);                       // the countdown
    let v = V(who);
    while (v.step === 'act' && v.word) {   // guess everything until the clock runs out
      act(who, 'mark', { result: 'got' });
      guessed += 1;
      v = V(who);
      if (guessed > 400) break;
    }
    run(SECONDS * 1000 + 50);              // the turn clock
    if (V('Rom').step === 'summary') act('Rom', 'nextTurn');
    turns += 1;
  } else if (before.step === 'summary') { act('Rom', 'nextTurn'); }
  else { run(1000); }
}
ok('the game never ran out of words', !ranDry, guessed + ' words played over ' + turns + ' turns');
ok('it played well past what the bros wrote', guessed > 19, guessed + ' played, 19 written');
ok('it is still going, not over', V('Rom').step !== 'over', V('Rom').step);

// ---- the host still decides when it ends ----
if (V('Rom').step === 'act') { act(V('Rom').actorId === p.Rom.id ? 'Rom' : 'Danny', 'endTurnNow'); act('Rom', 'nextTurn'); }
while (V('Rom').step !== 'pick' && V('Rom').step !== 'summary') run(1000);
act('Rom', 'endGame');
ok('the host can end the night', V('Rom').step === 'over', V('Rom').step);

console.log('');
console.log(FAILED.length ? FAILED.length + ' FAILED: ' + FAILED.join(', ') : 'all checks pass');
process.exit(FAILED.length ? 1 : 0);
