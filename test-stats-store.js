// Checks for the disk-backed stats store: that a restart keeps the history, that a
// finished day keeps counts and not ids, and that nothing on disk can take the server
// down. Plain Node, no dependencies, no runner:
//   node test-stats-store.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createStatsStore } = require('./stats-store.js');
const { createAnalytics } = require('./analytics.js');

const FAILED = [];
const ok = (label, cond, extra) => { if (!cond) FAILED.push(label); console.log((cond ? '  ok  ' : 'FAIL  ') + label + (extra == null ? '' : '  \u2192 ' + extra)); };

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bros-stats-'));
let dirN = 0;
const freshDir = () => path.join(root, 'd' + (++dirN));

let t = Date.parse('2027-01-02T20:00:00Z');
const now = () => t;
// delay 0 keeps the writes synchronous-ish; every test calls flush() anyway.
const open = (dir) => createStatsStore({ dir, log: null, now, delay: 0 });
const wire = (s) => {
  const a = createAnalytics({ now, log: null, sink: s ? s.sink : undefined });
  if (s) a.load(s.read());
  return a;
};

// ---- a night survives a restart ----
{
  const dir = freshDir();
  let s = open(dir);
  let a = wire(s);
  a.track('visit', { aid: 'phone-a' });
  a.track('visit', { aid: 'phone-b' });
  a.track('visit', { aid: 'phone-a' });   // the same phone again
  a.track('room_created', {});
  a.track('joined', {});
  a.track('joined', {});
  s.flush();

  const before = a.summary().total;
  ok('the night counted what happened', before.visits === 3 && before.visitors === 2 &&
    before.rooms === 1 && before.joins === 2, JSON.stringify(before));
  ok('a file landed on disk', fs.readdirSync(dir).filter((n) => n.endsWith('.json')).length === 1);
  ok('no .tmp was left behind', !fs.readdirSync(dir).some((n) => n.endsWith('.tmp')));

  // the instance is replaced, as a deploy does
  s = open(dir);
  a = wire(s);
  const after = a.summary().total;
  ok('the restart kept every number', JSON.stringify(after) === JSON.stringify(before),
    JSON.stringify(after));

  // and the night carries on counting on top of what was read back
  a.track('visit', { aid: 'phone-c' });
  a.track('visit', { aid: 'phone-a' });   // still known, so not a new visitor
  ok('counting resumes on top', a.summary().total.visits === 5);
  ok('a phone from before the restart is not counted twice',
    a.summary().total.visitors === 3, String(a.summary().total.visitors));
}

// ---- a finished day keeps the count and drops the ids ----
{
  const dir = freshDir();
  let s = open(dir);
  let a = wire(s);
  for (const id of ['p1', 'p2', 'p3']) a.track('visit', { aid: id });
  s.flush();
  const day = fs.readdirSync(dir).filter((n) => n.endsWith('.json'))[0];
  ok("today's file still holds its ids",
    Array.isArray(JSON.parse(fs.readFileSync(path.join(dir, day), 'utf8')).visitors));

  t += 26 * 60 * 60 * 1000;               // the night ends, a new day starts
  a.track('visit', { aid: 'tomorrow' });
  s.flush();
  const old = JSON.parse(fs.readFileSync(path.join(dir, day), 'utf8'));
  ok('yesterday kept only how many came, never which',
    old.visitors === 3 && !Array.isArray(old.visitors), JSON.stringify(old.visitors));
  ok('no phone id is left in a finished day',
    !JSON.stringify(old).includes('p1') && !JSON.stringify(old).includes('p2'));

  s = open(dir);
  a = wire(s);
  const sum = a.summary();
  ok('a counted-only day still reports its visitors',
    sum.total.visitors === 4, String(sum.total.visitors));
  ok('both days came back', sum.perDay.length === 2, String(sum.perDay.length));
  ok("and yesterday's own row is right",
    sum.perDay[0].visitors === 3 && sum.perDay[1].visitors === 1);
}

// ---- nothing on disk may take the server down ----
{
  const dir = freshDir();
  let s = open(dir);
  let a = wire(s);
  a.track('visit', { aid: 'real' });
  s.flush();
  fs.writeFileSync(path.join(dir, '2026-12-25.json'), '{ this is not json');
  fs.writeFileSync(path.join(dir, '2026-12-26.json.tmp'), '{"day":"2026-12-26"}');
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'hello');

  let threw = null;
  try { s = open(dir); a = wire(s); } catch (e) { threw = e; }
  ok('a corrupt day does not throw', !threw, threw && threw.message);
  ok('the good day still came back', !threw && a.summary().total.visitors === 1);
  ok('a half-written .tmp is cleaned up', !fs.existsSync(path.join(dir, '2026-12-26.json.tmp')));
  ok('a file that is not a day is left alone', fs.existsSync(path.join(dir, 'notes.txt')));
  ok('the unreadable day is kept as evidence', fs.existsSync(path.join(dir, '2026-12-25.json')));
}

// ---- no disk is not an error ----
{
  ok('no directory means no store', open('') === null);
  // A plain file where the directory should be: mkdir fails with ENOTDIR, which is the
  // shape of every "the disk is not there" case the server can meet.
  const blocked = path.join(root, 'not-a-directory');
  fs.writeFileSync(blocked, 'x');
  ok('a path that cannot be a directory means no store',
    createStatsStore({ dir: path.join(blocked, 'stats'), log: null, now }) === null);
  const a = createAnalytics({ now, log: null });   // exactly as the server ran before
  a.track('visit', { aid: 'x' });
  ok('and the counting still works without one', a.summary().total.visits === 1);
}

// ---- the window on disk is bounded ----
{
  const dir = freshDir();
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 1; i <= 12; i++) {
    const day = '2026-03-' + String(i).padStart(2, '0');
    fs.writeFileSync(path.join(dir, day + '.json'), JSON.stringify({ day, visits: 1, visitors: 1 }));
  }
  const s = createStatsStore({ dir, log: null, now, delay: 0, keep: 5 });
  const rows = s.read();
  ok('only the kept window is read', rows.length === 5, String(rows.length));
  ok('and it is the most recent days', rows[rows.length - 1].day === '2026-03-12');
  ok('the older files are deleted',
    fs.readdirSync(dir).filter((n) => n.endsWith('.json')).length === 5);
}

fs.rmSync(root, { recursive: true, force: true });
console.log('');
if (FAILED.length) { console.log(FAILED.length + ' failed:\n  ' + FAILED.join('\n  ')); process.exit(1); }
console.log('all checks pass');
process.exit(0);
