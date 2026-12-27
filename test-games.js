'use strict';
// The two companion games: the rules that would be expensive to get wrong.
const { createStore, drawNumbers, scoreGuess, SCALE_CATEGORIES } = require('./rooms.js');

let fails = 0;
const ok = (name, cond, note) => { console.log((cond ? '  ok  ' : '  FAIL ') + name + (note ? '  \u2192 ' + note : '')); if (!cond) fails++; };
const threw = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

function build(n, opts) {
  let t = 1000; const jobs = [];
  const store = createStore(Object.assign({
    now: () => t,
    schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; },
    cancel: (j) => { if (j) j.dead = true; },
  }, opts || {}));
  const run = (ms) => { t += ms; for (const j of jobs) if (!j.dead && j.at <= t) { j.dead = true; j.fn(); } };
  const chars = ['gym-bro', 'beer-guy', 'influencer', 'clown', 'the-dj', 'the-snob'];
  const { room, player } = store.createRoom('P0', 0, 'en', chars[0]);
  const toks = [player.token];
  for (let i = 1; i < n; i++) toks.push(store.joinRoom(room.code, 'P' + i, 0, chars[i]).player.token);
  const act = (i, type, extra) => store.act(toks[i], Object.assign({ type }, extra));
  const see = (i) => store.view(room.code, room.players[i].id);
  return { store, room, toks, act, run, see, tick: (ms) => { t += ms; } };
}

console.log('\n-- drawing the secret numbers --');
{
  let worstGap = 99, tooFew = 0;
  for (let i = 0; i < 400; i++) {
    const ns = drawNumbers(6, 100, Math.random);
    if (ns.length !== 6) tooFew++;
    if (new Set(ns).size !== 6) tooFew++;
    const sorted = ns.slice().sort((a, b) => a - b);
    for (let k = 1; k < sorted.length; k++) worstGap = Math.min(worstGap, sorted[k] - sorted[k - 1]);
  }
  ok('six numbers, always six and always different', tooFew === 0);
  ok('and never two that cannot be told apart', worstGap >= 5, 'tightest gap seen: ' + worstGap);
  ok('every number is inside the range', drawNumbers(6, 100, Math.random).every((n) => n >= 1 && n <= 100));
  const ten = drawNumbers(8, 10, Math.random);
  ok('the 1-10 range still gives everyone a different number', new Set(ten).size === 8, ten.join(','));
  // The impossible ask: 12 players, gap of 5, in 1-100 needs 55 of the 100 slots.
  const crowd = drawNumbers(12, 100, Math.random);
  ok('a crowded room still gets a full set rather than a short one', crowd.length === 12 && new Set(crowd).size === 12);
}

console.log('\n-- scoring an ordering --');
{
  const truth = ['a', 'b', 'c', 'd'];
  ok('a perfect read of the others', scoreGuess(['a', 'b', 'c', 'd'], truth, 'a').points === 10 * 3 + 15,
     'got ' + scoreGuess(['a', 'b', 'c', 'd'], truth, 'a').points);
  ok('you are not paid for knowing your own number',
     scoreGuess(['a', 'b', 'c', 'd'], truth, 'a').judged === 3);
  const oneOut = scoreGuess(['a', 'c', 'b', 'd'], truth, 'a');
  ok('two swapped neighbours pay the near rate, with no bonus', oneOut.points === 5 + 5 + 10, 'got ' + oneOut.points);
  ok('and the error is counted', oneOut.error === 2, 'error ' + oneOut.error);
  // Reversing four names is not as wrong as it sounds: two of them land one place
  // out and still pay. What must hold is that it is worth strictly less.
  const backwards = scoreGuess(['d', 'c', 'b', 'a'], truth, 'a');
  ok('a backwards read is worth less than a near miss', backwards.points < oneOut.points, backwards.points + ' vs ' + oneOut.points);
  ok('the more wrong ordering has the bigger error', backwards.error > oneOut.error, backwards.error + ' vs ' + oneOut.error);
  // Reversing an even line always leaves the middle two next to each other, so a
  // backwards read collects a few near-miss points however wrong it is. What has to
  // hold is that it never earns the bonus and stays far below a real read.
  const six = ['a', 'b', 'c', 'd', 'e', 'f'];
  const rev = scoreGuess(six.slice().reverse(), six, 'a');
  const perfect6 = scoreGuess(six, six, 'a');
  ok('a backwards read never earns the all-correct bonus', rev.points < perfect6.points / 4,
     rev.points + ' against a perfect ' + perfect6.points);
  ok('and gets nothing exactly right', rev.exact === 0);
}

console.log('\n-- Don\u2019t Get Got --');
{
  const { room, act, see } = build(4);
  act(0, 'setGame', { game: 'gotcha' });
  act(0, 'setGotchaCount', { count: 2 });
  act(0, 'start');
  ok('everyone starts with a mission', room.players.every((p) => room.gotcha.active[p.id]));
  const mine = see(0).gotcha.mission;
  ok('my phone shows me my own mission', !!mine && !!mine.text);
  const theirs = JSON.stringify(see(1).gotcha);
  ok('MY MISSION IS NOT IN ANYONE ELSE\u2019S STATE', !theirs.includes(mine.text));
  ok('nor is the raw mission table', !JSON.stringify(see(1)).includes(see(0).gotcha.mission.text));

  const before = see(0).gotcha.mission.text;
  act(0, 'missionDone');
  ok('completing it scores a point', room.gotcha.done[room.players[0].id] === 1);
  ok('and deals a fresh one', see(0).gotcha.mission && see(0).gotcha.mission.text !== before);
  ok('the room is told what the mission was', see(1).gotcha.feed[0].text === before, 'feed: ' + see(1).gotcha.feed[0].text);
  ok('and who did it', see(1).gotcha.feed[0].actorId === room.players[0].id);

  ok('an undo is offered for a moment', !!see(0).gotcha.undoable);
  act(0, 'missionUndo');
  ok('undo puts the point back', room.gotcha.done[room.players[0].id] === 0);
  ok('and hands back the same mission', see(0).gotcha.mission.text === before);
  ok('and takes the entry out of the feed', see(1).gotcha.feed.length === 0);
}
{
  const { room, act, see, tick } = build(3);
  act(0, 'setGame', { game: 'gotcha' }); act(0, 'start');
  act(0, 'missionDone');
  tick(6000);
  ok('after five seconds the undo is gone', !see(0).gotcha.undoable);
  ok('and the server refuses a late one', /too late/i.test(threw(() => act(0, 'missionUndo')) || ''), threw(() => act(0, 'missionUndo')) || 'allowed');
}
{
  const { room, act, see } = build(3);
  act(0, 'setGame', { game: 'gotcha' }); act(0, 'start');
  const catcher = room.players[2].id;
  act(0, 'missionCaught', { byId: catcher });
  ok('being caught costs the mission', room.gotcha.caught[room.players[0].id] === 1);
  ok('and pays the bro who caught you', room.gotcha.catches[catcher] === 1);
  ok('the feed names the catcher', see(1).gotcha.feed[0].byId === catcher);
}
{
  const { room, act, see } = build(3);
  act(0, 'setGame', { game: 'gotcha' });
  act(0, 'setGotchaReveal', { on: false });
  act(0, 'start');
  act(0, 'missionDone');
  ok('with the late-reveal setting, the feed says what happened', see(1).gotcha.feed[0].type === 'done');
  ok('but not what the mission was', see(1).gotcha.feed[0].text === null);
  act(0, 'gotchaEnd');
  ok('and the summary finally tells everyone', see(1).gotcha.feed[0].text !== null);
}
{
  const { room, act, see } = build(3);
  act(0, 'setGame', { game: 'gotcha' }); act(0, 'setGotchaCount', { count: 1 }); act(0, 'start');
  act(0, 'missionDone');
  ok('reaching the target ends it', room.gotcha.step === 'over');
  ok('and names a winner', see(0).gotcha.winnerId === room.players[0].id);
}
{
  const { room, act, see } = build(3);
  act(0, 'setGame', { game: 'gotcha' }); act(0, 'start');
  const first = see(0).gotcha.mission.text;
  act(0, 'missionReroll');
  ok('a swap gives a different mission', see(0).gotcha.mission.text !== first);
  ok('and uses up the only free swap', see(0).gotcha.rerolls === 0);
  ok('a second swap is refused', /no swaps/i.test(threw(() => act(0, 'missionReroll')) || ''));
}
{
  const { act } = build(2);
  act(0, 'setGame', { game: 'gotcha' });
  ok('two bros is not a game', /at least 3/i.test(threw(() => act(0, 'start')) || ''), threw(() => act(0, 'start')) || 'allowed');
}

console.log('\n-- Number Scale --');
{
  const { room, act, see } = build(4);
  act(0, 'setGame', { game: 'scale' }); act(0, 'start');
  ok('everyone gets a secret number', room.players.every((p) => room.scale.numbers[p.id] >= 1));
  ok('my phone shows mine', see(0).scale.myNumber === room.scale.numbers[room.players[0].id]);
  const mineView = JSON.stringify(see(0).scale);
  ok('NOBODY ELSE\u2019S NUMBER IS IN MY STATE', see(0).scale.truth === null && !mineView.includes('"number"'));
  ok('and no ordering is visible before the reveal', see(0).scale.guesses === null);

  for (let i = 0; i < 4; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  ok('once everyone has typed, the room moves to sorting', room.scale.step === 'order', 'step=' + room.scale.step);
  ok('the clue board is public', see(1).scale.clues.every((c) => c.text));
  ok('but the list each bro sorts is shuffled for them', JSON.stringify(see(0).scale.shown) !== JSON.stringify(room.scale.numbers));

  const truth = room.players.map((p) => p.id).sort((a, b) => room.scale.numbers[a] - room.scale.numbers[b]);
  act(0, 'scaleLock', { order: truth });                       // perfect
  ok('a locked order is mine alone', see(1).scale.myOrder === null || JSON.stringify(see(1).scale.myOrder) !== JSON.stringify(truth));
  ok('others can see that I locked, not what I locked', see(1).scale.lockedCount === 1);
  const flipped = truth.slice(); [flipped[1], flipped[2]] = [flipped[2], flipped[1]];
  act(1, 'scaleLock', { order: flipped });
  act(2, 'scaleLock', { order: truth.slice().reverse() });
  act(3, 'scaleLock', { order: truth });
  ok('everyone locked moves to the reveal', room.scale.step === 'reveal', 'step=' + room.scale.step);
  const v = see(0).scale;
  ok('now the true order is out', v.truth && v.truth.length === 4);
  ok('and it runs low to high', v.truth.every((row, i) => i === 0 || row.number > v.truth[i - 1].number));
  ok('the perfect guess scored the bonus', v.guesses.find((g) => g.playerId === room.players[0].id).score === 10 * 3 + 15);
  const revScore = v.guesses.find((g) => g.playerId === room.players[2].id).score;
  ok('the backwards guess scored worst of the three who tried', revScore < v.guesses.find((g) => g.playerId === room.players[1].id).score, 'got ' + revScore);
  ok('the sharpest bro is tagged', v.tags && v.tags.sharpest);
  ok('and the most lost one too', v.tags && v.tags.lost && v.tags.lost !== v.tags.sharpest);
}
{
  const { room, act, see } = build(3);
  act(0, 'setGame', { game: 'scale' }); act(0, 'start');
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'x' + i });
  const ids = room.players.map((p) => p.id);
  act(0, 'scaleLock', { order: ids });
  act(1, 'scaleLock', { order: ids });
  act(0, 'scaleReveal');  // host forces it before the third locks
  ok('the host can force the reveal', room.scale.step === 'reveal');
  const v = see(0).scale;
  ok('a bro who never locked is simply not scored', v.guesses.find((g) => g.playerId === ids[2]).score === null);
  ok('and is marked as not having locked', v.guesses.find((g) => g.playerId === ids[2]).locked === false);
}
{
  const { room, act } = build(3);
  act(0, 'setGame', { game: 'scale' }); act(0, 'start');
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'x' + i });
  const ids = room.players.map((p) => p.id);
  ok('a partial line is refused', /everyone/i.test(threw(() => act(0, 'scaleLock', { order: ids.slice(0, 2) })) || ''),
     threw(() => act(0, 'scaleLock', { order: ids.slice(0, 2) })) || 'allowed');
  ok('and so is the same bro twice', /everyone/i.test(threw(() => act(0, 'scaleLock', { order: [ids[0], ids[0], ids[1]] })) || ''));
}
{
  const { room, act, see } = build(3);
  act(0, 'setGame', { game: 'scale' }); act(0, 'start');
  const q1 = room.scale.prompt.question;
  act(0, 'scaleSkip');
  ok('the host can swap a question nobody likes', room.scale.prompt.question !== q1);
  act(0, 'scaleAsk', { text: 'How bad is my driving', low: 'fine', high: 'call the police' });
  ok('and can ask their own', room.scale.custom === true && see(1).scale.prompt.question === 'How bad is my driving');
}
{
  const { act } = build(2);
  act(0, 'setGame', { game: 'scale' });
  ok('two bros is not a game here either', /at least 3/i.test(threw(() => act(0, 'start')) || ''));
}
{
  // a whole second round, to be sure nothing leaks across
  const { room, act, see } = build(3);
  act(0, 'setGame', { game: 'scale' }); act(0, 'start');
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'r1-' + i });
  const ids = room.players.map((p) => p.id);
  for (let i = 0; i < 3; i++) act(i, 'scaleLock', { order: ids });
  act(0, 'scaleSummary');
  const totalAfter1 = see(0).scale.total.reduce((n, r) => n + r.n, 0);
  act(0, 'scaleAgain');
  ok('a new round starts clean', room.scale.step === 'clues' && Object.keys(room.scale.clues).length === 0);
  ok('with new numbers', room.scale.round === 2);
  ok('and the night\u2019s score carried over', see(0).scale.total.reduce((n, r) => n + r.n, 0) === totalAfter1);
  ok('and no leftover reveal', see(0).scale.truth === null);
}

console.log('\n-- sitting out still works --');
{
  const { room, act, see } = build(4);
  act(0, 'setGame', { game: 'scale' }); act(0, 'start');
  act(3, 'sitOut');
  ok('scale drops the bro who bowed out', room.scale.numbers[room.players[3].id] === undefined);
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'c' + i });
  ok('and the round moves on without them', room.scale.step === 'order', 'step=' + room.scale.step);
  ok('they are not in the line to sort', !see(0).scale.shown.includes(room.players[3].id));
}
{
  const { room, act } = build(4);
  act(0, 'setGame', { game: 'gotcha' }); act(0, 'start');
  act(3, 'sitOut');
  ok('gotcha takes their mission back', !room.gotcha.active[room.players[3].id]);
  ok('and refuses one from the waiting screen', /sitting this one out/i.test(threw(() => act(3, 'missionDone')) || ''));
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nall checks pass');
process.exit(fails ? 1 : 0);
