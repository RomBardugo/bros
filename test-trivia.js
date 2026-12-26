// Checks for the Trivia rules. Plain Node, no dependencies, no runner:
//   node test-trivia.js
// The clock and the timers are faked, so a whole round runs in milliseconds.
'use strict';
const { createStore } = require('./rooms.js');
const { ALL_TRIVIA, TRIVIA_CATEGORIES } = require('./trivia-questions.js');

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
const V = (who) => store.view(room.code, p[who].id).trivia;
const FAILED = [];
const ok = (l, c, x) => { if (!c) FAILED.push(l); console.log((c ? '  ok  ' : 'FAIL  ') + l + (x == null ? '' : '  \u2192 ' + x)); };
const threw = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

// ---------- setting it up ----------
act('Rom', 'setGame', { game: 'trivia' });
ok('only the host sets it up', /host/i.test(threw(() => act('Danny', 'setTriviaCount', { count: 5 })) || ''));
ok('a silly question count is refused', /pick 5/i.test(threw(() => act('Rom', 'setTriviaCount', { count: 7 })) || ''));
ok('a silly clock is refused', /pick 10/i.test(threw(() => act('Rom', 'setTriviaSeconds', { seconds: 11 })) || ''));
ok('an unknown category is refused', /unknown category/i.test(threw(() => act('Rom', 'toggleTriviaCat', { cat: 'Dogs' })) || ''));
act('Rom', 'setTriviaCount', { count: 5 });
act('Rom', 'setTriviaSeconds', { seconds: 10 });
act('Rom', 'start');

let v = V('Rom');
ok('it starts on question 1 of 5', v.index === 1 && v.count === 5, v.index + '/' + v.count);
ok('a question is asked', !!v.question, v.question && v.question.text);
ok('four answers come with it', v.question.answers.length === 4 && v.question.answersHe.length === 4);
ok('the clock is set', v.endsAt === t + 10000);

// ---------- the right answer is a secret until the reveal ----------
ok('nobody is told the right answer yet', v.right === null);
ok('and nobody sees who picked what', v.picks.length === 0);

// ---------- answering ----------
const rightIdx = room.trivia.q.right;
const wrongIdx = (rightIdx + 1) % 4;
run(2000);
act('Danny', 'triviaAnswer', { pick: rightIdx });
ok('your own pick comes back to you', V('Danny').myPick === rightIdx);
ok('but not to anyone else', V('Maya').picks.length === 0 && V('Maya').myPick === null);
ok('the room sees only how many are in', V('Maya').answeredCount === 1, V('Maya').answeredCount);
ok('you cannot answer twice', /already locked/i.test(threw(() => act('Danny', 'triviaAnswer', { pick: 0 })) || ''));
ok('a pick outside the four is refused', /pick one/i.test(threw(() => act('Maya', 'triviaAnswer', { pick: 9 })) || ''));

run(4000);
act('Maya', 'triviaAnswer', { pick: rightIdx });
act('Tomer', 'triviaAnswer', { pick: wrongIdx });
ok('still on the question while one bro is out', V('Rom').step === 'question');
act('Rom', 'triviaAnswer', { pick: wrongIdx });
ok('everyone in means the reveal comes early', V('Rom').step === 'reveal', V('Rom').step);

// ---------- scoring ----------
v = V('Rom');
ok('now the right answer is shown', v.right === rightIdx);
const sc = (who) => v.board.find((b) => b.playerId === p[who].id).score;
ok('a wrong answer scores nothing', sc('Rom') === 0 && sc('Tomer') === 0, sc('Rom') + '/' + sc('Tomer'));
ok('being right is worth at least 500', sc('Danny') >= 500 && sc('Maya') >= 500, sc('Danny') + '/' + sc('Maya'));
ok('the quicker of the two scores more', sc('Danny') > sc('Maya'), 'Danny ' + sc('Danny') + ' vs Maya ' + sc('Maya'));
ok('nobody can score over 1,000 on a question', sc('Danny') <= 1000, sc('Danny'));
ok('answering at 2s of 10s scores about 900', sc('Danny') === 900, sc('Danny'));
ok('answering at 6s of 10s scores about 700', sc('Maya') === 700, sc('Maya'));
ok('the quickest right answer is named', v.quickest && v.quickest.playerId === p.Danny.id, v.quickest && v.quickest.ms);
ok('who picked what is shown now', v.picks.length === 4, v.picks.length);

// ---------- the board, then the next question ----------
run(7001);
ok('the standings get their own moment', V('Rom').step === 'board', V('Rom').step);
ok('the leader is on top', V('Rom').board[0].playerId === p.Danny.id);
run(4001);
ok('question 2 comes up by itself', V('Rom').step === 'question' && V('Rom').index === 2, V('Rom').index);
ok('the new question is a different one', V('Rom').question.text !== v.question.text);

// ---------- a question nobody answers ----------
run(10001);
ok('the clock alone ends the question', V('Rom').step === 'reveal');
ok('and nobody gains anything', V('Rom').board.every((b) => b.gained === 0));

// ---------- the host can drive it ----------
act('Rom', 'triviaNext');
ok('the host can skip the reveal', V('Rom').step === 'board');
act('Rom', 'triviaNext');
ok('and move straight to the next question', V('Rom').step === 'question' && V('Rom').index === 3);
const q3 = V('Rom').question.text;
act('Rom', 'triviaSkip');
ok('a skipped question does not cost a round', V('Rom').index === 3 && V('Rom').question.text !== q3);
ok('only the host drives', /host/i.test(threw(() => act('Danny', 'triviaNext')) || ''));

// ---------- to the end ----------
let guard = 0;
while (V('Rom').step !== 'over' && guard++ < 60) run(5000);
const final = V('Rom');
ok('the game ends after the last question', final.step === 'over', final.step);
ok('it ran exactly 5 questions', final.index === 5, final.index);
ok('a podium order came out', final.board.length === 4 && final.board[0].place === 1);
ok('prizes are handed out', final.prizes.length > 0, final.prizes.map((x) => x.key).join(', '));
ok('every prize names a real bro', final.prizes.every((x) => room.players.some((pl) => pl.id === x.playerId)));

// ---------- 18+ is opt-in ----------
act('Rom', 'toLobby');
act('Rom', 'setTriviaCount', { count: 20 });
let adultSeen = 0;
for (let i = 0; i < 6; i++) {
  act('Rom', 'start');
  for (let n = 0; n < 20; n++) { if (room.trivia.q && room.trivia.q.adult) adultSeen += 1; run(10001); run(7001); run(4001); }
  act('Rom', 'toLobby');
}
ok('18+ never comes up unless it is picked', adultSeen === 0, adultSeen + ' adult questions in 120');

act('Rom', 'toggleTriviaCat', { cat: '18+' });
act('Rom', 'start');
ok('picking it makes it the only pool', room.trivia.q.adult === true, room.trivia.q.category);
act('Rom', 'toLobby');
act('Rom', 'toggleTriviaCat', { cat: '18+' });

// ---------- no repeats ----------
act('Rom', 'toggleTriviaCat', { cat: 'Sport' });
act('Rom', 'setTriviaCount', { count: 20 });
act('Rom', 'start');
const seen = [];
for (let n = 0; n < 20; n++) { if (room.trivia.q) seen.push(room.trivia.q.id); run(10001); run(7001); run(4001); }
ok('a 20-question round never repeats itself', new Set(seen).size === seen.length, seen.length + ' asked, ' + new Set(seen).size + ' different');
ok('the bank is big enough to matter', ALL_TRIVIA.length >= 300, ALL_TRIVIA.length + ' questions');

// The client has its own copy of the category list. The server rejects anything it does
// not recognise, so a drift between the two makes a button dead rather than wrong, and
// nothing else would catch it.
const appSrc = require('fs').readFileSync(require('path').join(__dirname, 'app.js'), 'utf8');
const clientCats = [...appSrc.match(/const TRIVIA_CATS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
ok('the client category list matches the bank', JSON.stringify(clientCats) === JSON.stringify(TRIVIA_CATEGORIES),
  clientCats.length + ' client, ' + TRIVIA_CATEGORIES.length + ' server');
ok('no question appears in the bank twice', new Set(ALL_TRIVIA.map((q) => q.text)).size === ALL_TRIVIA.length);
ok('every question is bilingual', ALL_TRIVIA.every((q) => q.textHe && q.answersHe.length === 4 && q.answersHe.every(Boolean)));

console.log('');
console.log(FAILED.length ? FAILED.length + ' FAILED: ' + FAILED.join(', ') : 'all checks pass');
process.exit(FAILED.length ? 1 : 0);
