// Checks for The Race rules. Plain Node, no dependencies, no runner:
//   node test-race.js
// The clock and the timers are faked, so a whole series runs in milliseconds.
'use strict';
const { createStore } = require('./rooms.js');

let t = 1000;
let jobs = [];
const store = createStore({
  now: () => t,
  schedule: (fn, ms) => { const j = { fn, at: t + ms, dead: false }; jobs.push(j); return j; },
  cancel: (j) => { if (j) j.dead = true; },
});
// fire every timer that has come due, newest schedules included
const run = (ms) => {
  const until = t + ms;
  for (;;) {
    const due = jobs.filter((j) => !j.dead && j.at <= until).sort((a, b) => a.at - b.at)[0];
    if (!due) break;
    t = Math.max(t, due.at);
    due.dead = true;
    due.fn();
  }
  t = until;
};

const { room, player: host } = store.createRoom('Rom', 0, 'en', 'gym-bro');
const p = { Rom: host };
for (const [n, c] of [['Danny', 'beer-guy'], ['Maya', 'influencer'], ['Tomer', 'clown']]) {
  p[n] = store.joinRoom(room.code, n, 0, c).player;
}
const act = (who, type, extra) => store.act(p[who].token, Object.assign({ type }, extra));
const V = (who) => store.view(room.code, p[who].id).race;
const FAILED = [];
const ok = (label, cond, extra) => { if (!cond) FAILED.push(label); console.log((cond ? '  ok  ' : 'FAIL  ') + label + (extra == null ? '' : '  → ' + extra)); };
const err = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

// ---------- setting it up ----------
act('Rom', 'setGame', { game: 'race' });
act('Rom', 'setRaceTrack', { track: 'short' });
act('Rom', 'setRaceSeries', { races: 3 });
ok('only the host sets the track', err(() => act('Danny', 'setRaceTrack', { track: 'long' })) === 'Only the host can do that');
ok('a nonsense track is refused', err(() => act('Rom', 'setRaceTrack', { track: 'epic' })) === 'Short, medium or long?');
ok('a nonsense series length is refused', err(() => act('Rom', 'setRaceSeries', { races: 4 })) === 'Pick 1, 3 or 5 races');

act('Rom', 'start');
let v = V('Rom');
ok('the series starts on race 1 of 3', v.step === 'count' && v.heat === 1 && v.heats === 3, v.heat + '/' + v.heats);
ok('the short track is 200 m', v.length === 200, v.length);
ok('there are hazards on it', v.obstacles.length >= 4, v.obstacles.length);
ok('every bro is a runner', v.standings.length === 4);
ok('the track is the same on every phone', JSON.stringify(V('Danny').obstacles) === JSON.stringify(v.obstacles));
ok('hazards are in order and spaced out', v.obstacles.every((o, i) => i === 0 || o.at - v.obstacles[i - 1].at >= 22));
ok('every hazard says what to do', v.obstacles.every((o) => ['jump', 'swerve', 'none'].includes(o.verb)));
ok('flat hazards leave a side open', v.obstacles.filter((o) => o.verb === 'swerve').every((o) => o.open === 'l' || o.open === 'r'));
ok('you cannot run during the countdown', err(() => act('Rom', 'raceTick', { at: 50 })) === 'Not right now');

run(3500);
v = V('Rom');
ok('the countdown hands over to running', v.step === 'run', v.step);
ok('a finish cap is set', v.endsAt > v.startAt);

// ---------- the speed cap ----------
run(1000);
act('Rom', 'raceTick', { at: 999 });
ok('a phone cannot claim to teleport', V('Rom').me.at <= 10, V('Rom').me.at + ' m after 1s');
run(1000);
act('Rom', 'raceTick', { at: 8 });
const back = V('Rom').me.at;
act('Rom', 'raceTick', { at: 2 });
ok('a phone cannot wind itself back', V('Rom').me.at === back, V('Rom').me.at);

// ---------- sabotage ----------
ok('sabotage is on by default', v.sabOn);
ok('nothing to fire before it charges', err(() => act('Danny', 'raceFire', { playerId: p.Rom.id })) === 'Nothing to fire yet');
// running fills the bolt, and a clean hazard fills a chunk of it at once
let dannyAt = 0;
for (let i = 0; i < 4; i++) { run(1000); dannyAt += 8; act('Danny', 'raceTick', { at: dannyAt }); }
const byRunning = V('Danny').me.charge;
ok('running alone charges the bolt', byRunning > 0 && V('Danny').me.stock === 0, 'charge ' + Math.round(byRunning));
run(1000); dannyAt += 8; act('Danny', 'raceTick', { at: dannyAt, clean: true });
ok('a clean hazard is worth more than the running', V('Danny').me.charge - byRunning > 20, '+' + Math.round(V('Danny').me.charge - byRunning));
for (let i = 0; i < 6 && V('Danny').me.stock === 0; i++) { run(1000); dannyAt += 8; act('Danny', 'raceTick', { at: dannyAt, clean: true }); }
ok('the bolt comes round within a race', V('Danny').me.stock >= 1, 'after ' + dannyAt + ' m');
ok('you cannot aim at yourself', err(() => act('Danny', 'raceFire', { playerId: p.Danny.id })) === 'Aim at someone else');
act('Danny', 'raceAim', { playerId: p.Maya.id });
ok('aiming is remembered', V('Danny').me.target === p.Maya.id);
ok('an aim is private to the one aiming', V('Maya').me.target == null);
act('Danny', 'raceFire', {});
const hit = V('Maya').me;
ok('the hit lands on the one aimed at', hit.hitBy === p.Danny.id, hit.hitKind);
ok('the one hit is told what hit them', !!hit.hitKind);
ok('firing spends the bolt', V('Danny').me.stock === 0);

// a freeze or a slow is held by the server, so ignoring it on your phone buys nothing
const frozen = ['freeze', 'lightning', 'banana'].includes(hit.hitKind);
if (frozen) {
  const was = V('Maya').me.at;
  run(300);
  act('Maya', 'raceTick', { at: was + 40 });
  const cap = hit.hitKind === 'freeze' ? was : was + 40;
  ok('the server holds the effect, not the phone', V('Maya').me.at <= cap, V('Maya').me.at + ' vs ' + was);
} else {
  ok('the server holds the effect, not the phone', true, 'drew ' + hit.hitKind + ', nothing to slow');
}

// ---------- the finish ----------
let elapsed = 0;
const sprint = (who, metres) => { act(who, 'raceTick', { at: metres }); };
for (let i = 0; i < 40 && V('Rom').step === 'run'; i++) {
  run(1000); elapsed += 1000;
  for (const who of ['Maya', 'Tomer', 'Danny', 'Rom']) {
    const mine = store.view(room.code, p[who].id).race.me;
    if (mine && !mine.done) sprint(who, mine.at + 8);
  }
}
v = V('Rom');
ok('everyone gets home and the podium comes up', v.step === 'podium', v.step);
ok('every runner is placed', v.result.length === 4);
ok('places run 1,2,3,4 with no gaps', v.result.map((r) => r.place).join(',') === '1,2,3,4');
ok('winning is worth the most', v.result[0].pts > v.result[1].pts, v.result.map((r) => r.pts).join('/'));
ok('last place still scores', v.result[3].pts >= 1, v.result[3].pts);
ok('points carry into the series total', v.result.every((r) => r.total === r.pts));

// ---------- the series ----------
const firstWinner = v.result[0].id;
act('Rom', 'raceSkip');
v = V('Rom');
ok('the next race counts up', v.heat === 2 && v.step === 'count', v.heat + ' ' + v.step);
ok('a fresh track is laid for it', v.obstacles.length >= 4);
run(3500);
for (let i = 0; i < 40 && V('Rom').step === 'run'; i++) {
  run(1000);
  for (const who of ['Rom', 'Danny', 'Maya', 'Tomer']) {
    const mine = store.view(room.code, p[who].id).race.me;
    if (mine && !mine.done) sprint(who, mine.at + 8);
  }
}
ok('race 2 reaches its podium', V('Rom').step === 'podium', V('Rom').step);
const after = V('Rom').result.find((r) => r.id === firstWinner);
ok('the first winner keeps their points', after.total > after.pts, after.total + ' total');

// the host can stop the series early
act('Rom', 'raceEnd');
v = V('Rom');
ok('the host can end the series', v.step === 'series', v.step);
ok('the series table is sorted', v.series.every((r, i) => i === 0 || v.series[i - 1].pts >= r.pts));
ok('the podium stops rescheduling once it is over', !Object.keys(store._rooms.get(room.code).timers).includes('race'));

// ---------- the room ----------
act('Rom', 'raceAgain');
ok('a rematch starts over at race 1 with no points', V('Rom').heat === 1 && V('Rom').series == null);
run(3500);
const before = V('Rom').standings.length;
store.act(p.Tomer.token, { type: 'leave' });
ok('a bro who walks out leaves the standings', V('Rom').standings.length === before - 1, V('Rom').standings.length);
ok('the rest keep running', V('Rom').step === 'run');

// a clean race has no sabotage at all
act('Rom', 'raceEnd');
act('Rom', 'raceEnd');
act('Rom', 'toLobby');
act('Rom', 'setRaceSab', { on: false });
act('Rom', 'start');
run(3500);
ok('sabotage off means no bolts', V('Rom').sabOn === false);
act('Rom', 'raceTick', { at: 20, clean: true });
ok('and nothing charges', V('Rom').me.stock === 0 && V('Rom').me.charge === 0);

console.log('');
if (FAILED.length) { console.log(FAILED.length + ' failed:\n  ' + FAILED.join('\n  ')); process.exit(1); }
console.log('all checks pass');
process.exit(0);
