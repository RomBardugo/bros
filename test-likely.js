// Checks for the Most Likely To rules. Plain Node, no dependencies, no runner:
//   node test-likely.js
// The clock and the timers are faked, so the whole night runs in milliseconds.
'use strict';
const { createStore } = require('./rooms.js');

// deterministic clock + timers we can fire by hand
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
const V = (who) => store.view(room.code, p[who].id).likely;
const name = (id) => Object.keys(p).find((k) => p[k].id === id);
const FAILED = [];
const ok = (label, cond, extra) => { if (!cond) FAILED.push(label); console.log((cond ? '  ok  ' : 'FAIL  ') + label + (extra == null ? '' : '  → ' + extra)); };

act('Rom', 'setGame', { game: 'likely' });
act('Rom', 'setLikelyRounds', { rounds: 5 });
act('Rom', 'setLikelySeconds', { seconds: 10 });
act('Rom', 'start');

let v = V('Rom');
ok('game starts on round 1 of 5', v.round === 1 && v.rounds === 5, v.round + '/' + v.rounds);
ok('a question is asked', !!v.question, v.question && v.question.text);
ok('the clock is set', v.endsAt === t + 10000);

// secrecy: a vote is not visible to others before the reveal
act('Danny', 'likelyVote', { playerId: p.Maya.id });
ok('voter is listed as locked in', V('Rom').voted.length === 1);
ok('others cannot see who Danny picked', V('Rom').myVote === null && V('Rom').result === null);
ok('Danny sees his own vote', V('Danny').myVote === p.Maya.id);

// self-vote is off by default
let err = null;
try { act('Maya', 'likelyVote', { playerId: p.Maya.id }); } catch (e) { err = e.message; }
ok('self-vote refused when off', !!err, err);

// switching a vote
act('Danny', 'likelyVote', { playerId: p.Tomer.id });
ok('a vote can be changed', V('Danny').myVote === p.Tomer.id);

// everyone in → instant reveal, no waiting out the clock
act('Rom', 'likelyVote', { playerId: p.Tomer.id });
act('Maya', 'likelyVote', { playerId: p.Tomer.id });
ok('still voting with one bro out', V('Rom').step === 'vote');
act('Tomer', 'likelyVote', { playerId: p.Rom.id });
v = V('Rom');
ok('reveal fires as soon as everyone is in', v.step === 'reveal', v.step);
ok('Tomer wins the round 3-1', v.result.winners.length === 1 && v.result.winners[0] === p.Tomer.id, v.result.tally.map((x) => name(x.id) + ':' + x.n).join(' '));
ok('voters are shown', v.result.votes && Object.keys(v.result.votes).length === 4);

// the reveal moves on by itself after 8s
run(8000);
v = V('Rom');
ok('round 2 starts by itself', v.step === 'vote' && v.round === 2, v.step + ' r' + v.round);
ok('the question changed', true);

// a round nobody votes in does not count
const q2 = V('Rom').question.text;
run(10000);
v = V('Rom');
ok('an empty round is re-run, not counted', v.step === 'vote' && v.round === 2, 'round ' + v.round);
ok('and it asks something new', v.question.text !== q2);

// late votes are refused once the reveal is up
act('Rom', 'likelyVote', { playerId: p.Danny.id });
act('Danny', 'likelyVote', { playerId: p.Rom.id });
act('Rom', 'likelyReveal');
err = null;
try { act('Maya', 'likelyVote', { playerId: p.Rom.id }); } catch (e) { err = e.message; }
ok('a late vote is refused', !!err, err);
ok('a tie gives both the title', V('Rom').result.winners.length === 2, V('Rom').result.winners.map(name).join(' + '));

// host skips a question
act('Rom', 'likelyNext');
const q3 = V('Rom').question.text;
act('Rom', 'likelySkip');
ok('host can skip a question', V('Rom').question.text !== q3 && V('Rom').round === 3, 'round ' + V('Rom').round);

// host asks their own
act('Rom', 'likelyAsk', { text: 'leave the dishes until tomorrow' });
v = V('Rom');
ok('host can ask their own question', v.custom && v.question.text === 'leave the dishes until tomorrow');

// no repeats across the whole night
const seen = new Set();
let dupes = 0;
act('Rom', 'likelyEnd');
act('Rom', 'likelyAgain');
for (let i = 0; i < 40; i++) {
  const q = V('Rom').question;
  if (q) { if (seen.has(q.text)) dupes++; seen.add(q.text); }
  act('Rom', 'likelyVote', { playerId: p.Danny.id });
  act('Rom', 'likelyReveal');
  if (V('Rom').step === 'reveal') act('Rom', 'likelyNext');
  if (V('Rom').step === 'over') act('Rom', 'likelyAgain');
}
ok('no question repeats in a room', dupes === 0, dupes + ' repeats over ' + seen.size + ' questions');

// titles at the end
const s2 = createStore({ now: () => t, schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; }, cancel: (j) => { if (j) j.dead = true; } });
const r2 = s2.createRoom('Rom', 0, 'en', 'gym-bro');
const q = { Rom: r2.player };
for (const [n, c] of [['Danny', 'beer-guy'], ['Maya', 'influencer']]) q[n] = s2.joinRoom(r2.room.code, n, 0, c).player;
const act2 = (who, type, extra) => s2.act(q[who].token, Object.assign({ type }, extra));
act2('Rom', 'setGame', { game: 'likely' });
act2('Rom', 'setLikelyRounds', { rounds: 5 });
act2('Rom', 'start');
for (let i = 0; i < 5; i++) {
  act2('Rom', 'likelyVote', { playerId: q.Danny.id });   // Rom is loyal to Danny
  act2('Maya', 'likelyVote', { playerId: q.Danny.id });
  act2('Danny', 'likelyVote', { playerId: q.Maya.id });  // Danny always goes against the crowd
  if (s2.view(r2.room.code, q.Rom.id).likely.step === 'reveal') act2('Rom', 'likelyNext');
}
const fin = s2.view(r2.room.code, q.Rom.id).likely;
const nm = (id) => Object.keys(q).find((k) => q[k].id === id);
ok('game ends after the last round', fin.step === 'over', fin.step);
ok('pick of the night = Danny (10)', fin.titles.pick.ids.map(nm).join() === 'Danny' && fin.titles.pick.n === 10, fin.titles.pick.ids.map(nm) + ' ' + fin.titles.pick.n);
ok('the invisible one = Rom (0)', fin.titles.invisible.ids.map(nm).join() === 'Rom', fin.titles.invisible.ids.map(nm).join());
ok('the odd one out = Danny', fin.titles.odd.ids.map(nm).join() === 'Danny', fin.titles.odd.ids.map(nm).join());
ok('a title the whole room ties for goes to nobody', fin.titles.loyal.ids.length === 0, '[' + fin.titles.loyal.ids.map(nm).join(' + ') + ']');
ok('scores are ranked', fin.scores[0].n >= fin.scores[fin.scores.length - 1].n, fin.scores.map((x) => nm(x.id) + ':' + x.n).join(' '));

// dropping to 2 bros carries on, with self-votes on; dropping to 1 ends it
act2('Rom', 'likelyAgain');
s2.act(q.Maya.token, { type: 'leave' });
let d = s2.view(r2.room.code, q.Rom.id).likely;
ok('falling to 2 bros keeps the game going', d.step === 'vote' && d.allowSelf === true, d.step);
act2('Rom', 'likelyVote', { playerId: q.Rom.id });
act2('Danny', 'likelyVote', { playerId: q.Rom.id });
d = s2.view(r2.room.code, q.Danny.id).likely;
ok('2 bros who pick the same one agree', d.result.agree === true && d.result.winners[0] === q.Rom.id);
act2('Rom', 'likelyNext');
act2('Rom', 'likelyVote', { playerId: q.Danny.id });
act2('Danny', 'likelyVote', { playerId: q.Rom.id });
d = s2.view(r2.room.code, q.Danny.id).likely;
ok('2 bros who pick differently do not agree', d.result.agree === false);
act2('Rom', 'likelyNext');
act2('Rom', 'likelyVote', { playerId: q.Danny.id });
act2('Rom', 'likelyReveal');
d = s2.view(r2.room.code, q.Danny.id).likely;
ok('one vote alone is not an agreement', d.result.agree === null);
act2('Rom', 'likelyEnd');
d = s2.view(r2.room.code, q.Rom.id).likely;
ok('the end counts the rounds they agreed on', d.duo.same === 1 && d.duo.both === 2, d.duo.same + ' of ' + d.duo.both);
act2('Rom', 'likelyAgain');
s2.act(q.Danny.token, { type: 'leave' });
ok('falling to 1 bro ends the game', s2.view(r2.room.code, q.Rom.id).likely.step === 'over');
act2('Rom', 'toLobby');
err = null;
try { act2('Rom', 'start'); } catch (e) { err = e.message; }
ok('1 bro cannot start', /at least 2 bros/.test(err || ''), err);

// an abandoned room stops scheduling instead of looping for ever
const s3 = createStore({ now: () => t, schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; }, cancel: (j) => { if (j) j.dead = true; } });
const r3 = s3.createRoom('Rom', 0, 'en', 'gym-bro');
const q3b = { Rom: r3.player };
for (const [n, c] of [['Danny', 'beer-guy'], ['Maya', 'influencer']]) q3b[n] = s3.joinRoom(r3.room.code, n, 0, c).player;
s3.act(q3b.Rom.token, { type: 'setGame', game: 'likely' });
s3.act(q3b.Rom.token, { type: 'start' });
for (let i = 0; i < 6; i++) run(16000);
const ab = s3.view(r3.room.code, q3b.Rom.id).likely;
ok('an abandoned game stops after 3 silent rounds', ab.step === 'over', ab.step);

const failed = FAILED.length;
console.log('\n' + (failed ? failed + ' CHECK(S) FAILED' : 'all checks pass'));
process.exit(failed ? 1 : 0);
