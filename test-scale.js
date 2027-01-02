'use strict';
// Number Scale: who a round belongs to, and the host's clock.
//
// The round used to be recomputed from `playing(room)` every time a step was checked,
// while the numbers and the shuffled lines were dealt once at the start. A bro who
// walked in mid-round was therefore a player of a round he had no number in, which
// wedged the room: the clue step waited for a clue that could not come, and every lock
// was refused for everybody because the line on each phone was one bro short of what
// the server was counting. This file is mostly about that.
const { createStore } = require('./rooms.js');
const { CHARACTERS } = require('./characters.js');

let fails = 0;
const ok = (name, cond, note) => { console.log((cond ? '  ok  ' : '  FAIL ') + name + (note ? '  \u2192 ' + note : '')); if (!cond) fails++; };
const threw = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
const CH = CHARACTERS.map((c) => c.id);

function build(n) {
  let t = 1000; const jobs = [];
  const store = createStore({
    now: () => t,
    schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; },
    cancel: (j) => { if (j) j.dead = true; },
  });
  const { room, player } = store.createRoom('P0', 0, 'en', CH[0]);
  const toks = [player.token];
  for (let i = 1; i < n; i++) toks.push(store.joinRoom(room.code, 'P' + i, 0, CH[i]).player.token);
  const act = (i, type, extra) => store.act(toks[i], Object.assign({ type }, extra));
  const see = (i) => store.view(room.code, room.players[i].id);
  const walkIn = (name, i) => store.joinRoom(room.code, name, 0, CH[i]).player;
  const run = (ms) => { t += ms; for (const j of jobs) if (!j.dead && j.at <= t) { j.dead = true; j.fn(); } };
  const start = () => { act(0, 'setGame', { game: 'scale' }); act(0, 'start'); };
  return { store, room, toks, act, see, run, walkIn, start, id: (i) => room.players[i].id };
}

console.log('\n-- a bro who walks in mid-round --');
{
  const { room, act, see, walkIn, start, id } = build(4);
  start();
  const late = walkIn('Latecomer', 4);
  ok('the room took them in', room.players.length === 5);
  ok('but the round was not dealt to them', !room.scale.dealt.includes(late.id));
  ok('and they were given no number', room.scale.numbers[late.id] == null);

  for (let i = 0; i < 4; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  ok('THE ROUND STILL CLOSES once the bros it was dealt to have written',
    see(0).scale.step === 'order', 'step: ' + see(0).scale.step);
  ok('the line holds the four it was dealt to, not the five in the room', see(0).scale.line.length === 4);
  ok('the latecomer is not in it', !see(0).scale.line.includes(late.id));

  for (let i = 0; i < 4; i++) {
    const err = threw(() => act(i, 'scaleLock', { order: see(i).scale.shown }));
    ok('P' + i + ' can lock the line their own phone was shown', err === null, err || '');
  }
  ok('and the round reveals without waiting on the latecomer', see(0).scale.step === 'reveal');
  ok('the latecomer is scored nothing rather than zero', room.scale.roundScore[late.id] === undefined);
}

console.log('\n-- a bro who writes nothing --');
{
  const { room, act, see, start, id } = build(4);
  start();
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  ok('the room waits while a clue is missing', see(0).scale.step === 'clues');
  ok('and the board shows the quiet bro with nothing against their name',
    see(0).scale.clues.some((c) => c.playerId === id(3) && c.text === null));

  act(0, 'scaleToOrder');
  ok('the host can move on', see(0).scale.step === 'order');
  ok('THE QUIET BRO IS NOT IN THE LINE', !see(0).scale.line.includes(id(3)), 'line of ' + see(0).scale.line.length);
  ok('the three who wrote are', see(0).scale.line.length === 3);
  ok('nobody is asked to place them', see(0).scale.shown.length === 3);
  ok('they are named as sitting the round out', see(0).scale.satThisOne.includes(id(3)));
  ok('and their own phone is told it is out of this one', see(3).scale.inLine === false);

  const err = threw(() => act(3, 'scaleLock', { order: see(3).scale.shown }));
  ok('a bro out of the line cannot lock one', err === 'You sat this round out', err || 'no error');

  for (let i = 0; i < 3; i++) act(i, 'scaleLock', { order: see(i).scale.shown });
  ok('THE ROUND REVEALS WITHOUT THEM', see(0).scale.step === 'reveal', 'step: ' + see(0).scale.step);
  ok('they score nothing', room.scale.roundScore[id(3)] === undefined);
  ok('and the reveal lists only the line', see(0).scale.truth.length === 3);
  ok('no guess is reported for them', !see(0).scale.guesses.some((g) => g.playerId === id(3)));
}

console.log('\n-- fewer than two wrote anything --');
{
  const { act, see, start } = build(4);
  start();
  act(0, 'scaleClue', { text: 'only me' });
  const err = threw(() => act(0, 'scaleToOrder'));
  ok('one clue is not a line and the host is told so',
    err === 'Two bros have to write something first', err || 'no error');
  ok('the room stays on the clues', see(0).scale.step === 'clues');
}

console.log('\n-- the host\u2019s 30-second clock --');
{
  const { act, see, run, start } = build(4);
  start();
  ok('no clock runs when the round opens', see(0).scale.endsAt === null);

  act(0, 'scaleClock');
  ok('the host can start one', see(0).scale.endsAt === 1000 + 30000, String(see(0).scale.endsAt));
  ok('every phone sees the same deadline', see(2).scale.endsAt === see(0).scale.endsAt);

  run(29000);
  ok('it has not fired a second early', see(0).scale.step === 'clues');
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  run(2000);
  ok('AT THIRTY SECONDS THE LINE CLOSES', see(0).scale.step === 'order', 'step: ' + see(0).scale.step);
  ok('around the bros who wrote', see(0).scale.line.length === 3);
  ok('and the clock is cleared', see(0).scale.endsAt === null);

  act(0, 'scaleClock');
  ok('the host can start it again on the ordering', see(0).scale.endsAt === 32000 + 30000);
  act(0, 'scaleClockStop');
  ok('and stop it by hand', see(0).scale.endsAt === null);
  run(60000);
  ok('a stopped clock never fires', see(0).scale.step === 'order');

  act(0, 'scaleClock');
  run(31000);
  ok('left to run on the ordering it reveals the round', see(0).scale.step === 'reveal');
}

console.log('\n-- the clock with nothing to close around --');
{
  const { act, see, run, start } = build(4);
  start();
  act(0, 'scaleClock');
  act(0, 'scaleClue', { text: 'only me' });
  run(31000);
  ok('one clue cannot be ordered, so the room waits rather than break',
    see(0).scale.step === 'clues', 'step: ' + see(0).scale.step);
  ok('and the host is free to start another clock', threw(() => act(0, 'scaleClock')) === null);
}

console.log('\n-- somebody leaves mid-round --');
{
  const { act, see, start, id } = build(5);
  start();
  for (let i = 0; i < 5; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  ok('the line is the whole room', see(0).scale.line.length === 5);
  const gone = id(4);
  act(4, 'sitOut');
  ok('the one who bowed out is out of the line', see(0).scale.line.length === 4);
  ok('and out of the reveal', !see(0).scale.line.includes(gone));
  for (let i = 0; i < 4; i++) act(i, 'scaleLock', { order: see(i).scale.shown });
  ok('AND THE ROUND STILL REVEALS', see(0).scale.step === 'reveal', 'step: ' + see(0).scale.step);
  ok('over the four who are left', see(0).scale.truth.length === 4);
}

console.log('\n-- a second round starts clean --');
{
  const { act, see, start, room } = build(4);
  start();
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  act(0, 'scaleToOrder');
  for (let i = 0; i < 3; i++) act(i, 'scaleLock', { order: see(i).scale.shown });
  act(0, 'scaleSummary');
  act(0, 'scaleAgain');
  ok('the new round is dealt to everyone again', room.scale.dealt.length === 4);
  ok('the line is empty until somebody writes', see(0).scale.line.length === 0);
  ok('the bro who sat the last one out has a number this time', room.scale.numbers[room.players[3].id] >= 1);
  ok('and no clock is left running', see(0).scale.endsAt === null);
}

console.log('\n-- reacting to what a bro wrote --');
{
  const { act, see, start, id } = build(4);
  start();
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  const FUNNY = see(0).scale.reactionSet[0];
  ok('the phones are given the set to pick from', see(0).scale.reactionSet.length === 5);

  act(1, 'scaleReact', { on: id(0), emoji: FUNNY });
  ok('a reaction lands on the answer', see(0).scale.reactions[id(0)][0].n === 1);
  ok('and the one who gave it sees it as theirs', see(1).scale.reactions[id(0)][0].mine === true);
  ok('while another bro sees it as not theirs', see(2).scale.reactions[id(0)][0].mine === false);
  ok('NOBODY IS TOLD WHO REACTED',
    !JSON.stringify(see(2).scale.reactions).includes(id(1)), 'ids leaked into the counts');

  act(2, 'scaleReact', { on: id(0), emoji: FUNNY });
  ok('a second bro adds to the count, not a second chip', see(0).scale.reactions[id(0)].length === 1
    && see(0).scale.reactions[id(0)][0].n === 2);
  act(2, 'scaleReact', { on: id(0), emoji: FUNNY });
  ok('tapping it again takes it back', see(0).scale.reactions[id(0)][0].n === 1);
  act(1, 'scaleReact', { on: id(0), emoji: FUNNY });
  ok('and the last one off clears the chip', see(0).scale.reactions[id(0)] === undefined);

  const second = see(0).scale.reactionSet[1];
  act(1, 'scaleReact', { on: id(0), emoji: FUNNY });
  act(1, 'scaleReact', { on: id(0), emoji: second });
  ok('one bro can give an answer more than one kind', see(0).scale.reactions[id(0)].length === 2);
  ok('and the set keeps its order', see(0).scale.reactions[id(0)][0].emoji === FUNNY);

  ok('you cannot react to your own answer',
    threw(() => act(0, 'scaleReact', { on: id(0), emoji: FUNNY })) === 'React to somebody else');
  ok('nor with an emoji the server does not hold',
    threw(() => act(1, 'scaleReact', { on: id(2), emoji: '\uD83D\uDCA9' })) === 'Unknown reaction');
  ok('nor on a bro who has written nothing', (() => {
    const b = build(3); b.start();
    b.act(0, 'scaleClue', { text: 'mine' });
    return threw(() => b.act(0, 'scaleReact', { on: b.id(1), emoji: FUNNY })) === 'There is nothing to react to yet';
  })());

  act(0, 'scaleToOrder');
  ok('they survive into the ordering', see(0).scale.reactions[id(0)].length === 2);
  ok('but cannot be given there: the rows carry a drag whose spacing assumes one height',
    threw(() => act(1, 'scaleReact', { on: id(2), emoji: FUNNY })) === 'Not now');

  for (let i = 0; i < 3; i++) act(i, 'scaleLock', { order: see(i).scale.shown });
  ok('the reveal still carries them', see(0).scale.reactions[id(0)].length === 2);
  ok('and the room can react again once the cards are turned',
    threw(() => act(1, 'scaleReact', { on: id(2), emoji: FUNNY })) === null);

  act(0, 'scaleSummary');
  act(0, 'scaleAgain');
  ok('a new question starts with a clean slate', Object.keys(see(0).scale.reactions).length === 0);
}

console.log('\n-- a bro who leaves takes their reactions with them --');
{
  const { act, see, start, id } = build(4);
  start();
  for (let i = 0; i < 3; i++) act(i, 'scaleClue', { text: 'answer ' + i });
  const FUNNY = see(0).scale.reactionSet[0];
  act(3, 'scaleReact', { on: id(0), emoji: FUNNY });
  act(1, 'scaleReact', { on: id(0), emoji: FUNNY });
  ok('two bros reacted', see(0).scale.reactions[id(0)][0].n === 2);
  act(3, 'sitOut');
  ok('the one who bowed out no longer counts', see(0).scale.reactions[id(0)][0].n === 1);
}

console.log(fails ? '\n' + fails + ' FAILED\n' : '\nall good\n');
process.exit(fails ? 1 : 0);
