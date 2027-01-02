// Checks for reading the history back out of the server log: that a day split across
// restarts adds up, that `peakRooms` survives the rename, and that an import never
// overwrites a night the disk already holds. Plain Node, no dependencies:
//   node test-stats-import.js
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseBreadcrumbs, seedInto } = require('./stats-import.js');
const { createStatsStore } = require('./stats-store.js');
const { createAnalytics } = require('./analytics.js');

const FAILED = [];
const ok = (label, cond, extra) => { if (!cond) FAILED.push(label); console.log((cond ? '  ok  ' : 'FAIL  ') + label + (extra == null ? '' : '  \u2192 ' + extra)); };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bros-import-'));
const crumb = (o) => '[stats] ' + JSON.stringify(o);

// ---- an ordinary night ----
{
  const log = [
    'Bros is live on http://localhost:3000',
    crumb({ day: '2026-12-30', visitors: 4, visits: 9, rooms: 2, joins: 7, peakRooms: 2, games: {} }),
    crumb({ day: '2026-12-30', visitors: 6, visits: 14, rooms: 3, joins: 11, peakRooms: 2, games: { imposter: { starts: 2, minutes: 18 } } }),
  ].join('\n');
  const { rows, restarts, malformed } = parseBreadcrumbs(log);
  ok('one night gives one row', rows.length === 1);
  ok('the last line of the run is the night', rows[0].visits === 14 && rows[0].joins === 11);
  ok('no restart was imagined', restarts === 0);
  ok('lines that are not breadcrumbs are ignored', malformed === 0);
  ok('peakRooms survives the rename to peak', rows[0].peak === 2, String(rows[0].peak));
  ok('the games came with it', rows[0].games.imposter.minutes === 18);
}

// ---- a night the instance restarted in the middle of ----
{
  const log = [
    crumb({ day: '2026-12-31', visitors: 5, visits: 10, rooms: 2, joins: 8, peakRooms: 3, games: { hearts: { starts: 1 } } }),
    crumb({ day: '2026-12-31', visitors: 7, visits: 15, rooms: 3, joins: 12, peakRooms: 4, games: { hearts: { starts: 2 } } }),
    // the instance slept and woke up empty; the counters start again
    crumb({ day: '2026-12-31', visitors: 2, visits: 3, rooms: 1, joins: 4, peakRooms: 1, games: { scale: { starts: 1 } } }),
    crumb({ day: '2026-12-31', visitors: 3, visits: 6, rooms: 1, joins: 5, peakRooms: 2, games: { scale: { starts: 2 } } }),
  ].join('\n');
  const { rows, restarts } = parseBreadcrumbs(log);
  ok('the restart is spotted', restarts === 1, String(restarts));
  ok('it is still one night', rows.length === 1 && rows[0].runs === 2);
  ok('the two runs are added up, not the last one taken',
    rows[0].visits === 21 && rows[0].joins === 17, 'visits=' + rows[0].visits);
  ok('the peak is the highest run, never the sum', rows[0].peak === 4, String(rows[0].peak));
  ok('both runs\u2019 games are there',
    rows[0].games.hearts.starts === 2 && rows[0].games.scale.starts === 2);
}

// ---- two runs that reach the same totals ----
// The counters never fall, so only the boot line between them gives the restart away.
// A real two-run test produced exactly this and was silently counted as one.
{
  const same = crumb({ day: '2026-12-27', visitors: 3, visits: 3, rooms: 1, joins: 2, peakRooms: 1, games: {} });
  const withBoot = parseBreadcrumbs([same, 'Bros is live on http://localhost:3000', same].join('\n'));
  ok('a boot line splits two identical runs',
    withBoot.rows[0].visits === 6 && withBoot.rows[0].runs === 2, 'visits=' + withBoot.rows[0].visits);
  ok('and the boot line itself is counted', withBoot.boots === 1);

  const noBoot = parseBreadcrumbs([same, same].join('\n'));
  ok('without one the restart cannot be seen, and is not invented',
    noBoot.rows[0].visits === 3 && noBoot.rows[0].runs === 1, 'visits=' + noBoot.rows[0].visits);

  const newStyle = parseBreadcrumbs([same, '[stats] store at /var/data/stats, 2 day(s) read back', same].join('\n'));
  ok('the store line counts as a boot too', newStyle.rows[0].runs === 2);
}

// ---- rubbish in the log must not stop the import ----
{
  const log = [
    crumb({ day: '2026-12-29', visitors: 1, visits: 1, rooms: 0, joins: 0, peakRooms: 0, games: {} }),
    '[stats] {not json at all',
    '[stats] {"visitors":3}',                       // no day
    '[stats] {"day":"not-a-date","visits":99}',
    'at Object.<anonymous> (/app/server.js:1:1)',   // an ordinary stack trace
  ].join('\n');
  const { rows, malformed } = parseBreadcrumbs(log);
  ok('the good night still came through', rows.length === 1 && rows[0].visits === 1);
  ok('three unreadable breadcrumbs were counted', malformed === 3, String(malformed));
  ok('an empty log is not an error', parseBreadcrumbs('').rows.length === 0);
}

// ---- an import must never overwrite a night already on disk ----
{
  const dir = path.join(root, 'disk');
  let t = Date.parse('2027-01-02T20:00:00Z');
  const store = createStatsStore({ dir, log: null, now: () => t, delay: 0 });
  // a real night, counted live
  store.sink('2027-01-02', { day: '2027-01-02', visits: 50, visitors: ['a', 'b'], seeded: 0, rooms: 5, joins: 20, peak: 3, games: {} });
  store.flush();

  const rows = parseBreadcrumbs([
    crumb({ day: '2027-01-02', visitors: 1, visits: 1, rooms: 0, joins: 0, peakRooms: 0, games: {} }),
    crumb({ day: '2026-12-28', visitors: 8, visits: 20, rooms: 4, joins: 15, peakRooms: 3, games: {} }),
  ].join('\n')).rows;
  const res = seedInto(store, rows, null);
  ok('the old night was added', res.added === 1, String(res.added));
  ok('the live night was left alone', res.kept === 1, String(res.kept));

  const a = createAnalytics({ now: () => t, log: null });
  a.load(store.read());
  const per = a.summary().perDay;
  ok('both nights are in the numbers', per.length === 2, String(per.length));
  ok('the live night kept its real count',
    per[1].visits === 50, String(per[1].visits));
  ok('the imported night came in', per[0].visits === 20 && per[0].visitors === 8);

  // running it a second time must change nothing
  const again = seedInto(store, rows, null);
  ok('importing twice adds nothing', again.added === 0 && again.kept === 2);
}

fs.rmSync(root, { recursive: true, force: true });
console.log('');
if (FAILED.length) { console.log(FAILED.length + ' failed:\n  ' + FAILED.join('\n  ')); process.exit(1); }
console.log('all checks pass');
process.exit(0);
