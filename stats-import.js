// Reading the history back out of the server log.
//
// Before there was a disk, the only record that outlived an instance was the
// `[stats] {...}` line written every five minutes and on SIGTERM. Render keeps those
// lines, so the nights before 2027-01-02 exist there and nowhere else. This turns a
// pasted or downloaded log into rows `analytics.load()` understands.
//
// Two things make it more than a JSON.parse:
//
//   - The breadcrumb says `peakRooms` where a stored row says `peak`. Miss that and
//     every imported night reports a peak of zero.
//   - A day can hold several runs. Counting was in memory, so every restart began
//     again at zero, and a day's lines climb, drop back to nothing and climb again.
//     The last line of a day is therefore the last *run*, not the day. Each run is
//     closed off where the numbers fall and the run totals are added up.
//
//     Visits, rooms and joins add up correctly that way: they are things that
//     happened. Visitors does not — a phone that came back after a restart is two
//     visitors, not one. There is no way to tell from a count, so the import says so
//     rather than pretending, and the number is an upper bound.
//
//   node stats-import.js <log-file> [out.json]
'use strict';
const fs = require('fs');

// Deliberately not anchored on a closing brace. A log viewer truncates long lines, and
// a `[stats]` line cut in half is a night half-lost; it has to be reported, not skipped.
const LINE = /\[stats\]\s*(\{.*)$/;

// The server says this every time it boots, so it marks a run boundary exactly. The
// counter heuristic below cannot: two runs that happen to reach the same totals leave
// lines that never fall, and the restart between them is invisible. That is not
// hypothetical — it is what a short test run produced on the first try.
const BOOT = /Bros is live on|\[stats\] store at/;

// Fields that accumulate through a run, so a drop in any of them means a restart. Used
// only when the log has no boot lines in it, as a pasted excerpt often will not.
const RUNNING = ['visits', 'rooms', 'joins', 'visitors'];

function parseBreadcrumbs(text) {
  const byDay = new Map();
  let malformed = 0;
  let boots = 0;
  let boot = 0;            // which run each line belongs to, when the log says
  for (const raw of String(text || '').split(/\r?\n/)) {
    if (BOOT.test(raw)) { boot += 1; boots += 1; continue; }
    const m = LINE.exec(raw);
    if (!m) continue;
    let row;
    try { row = JSON.parse(m[1]); } catch (e) { malformed += 1; continue; }
    if (!row || typeof row.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.day)) {
      malformed += 1;
      continue;
    }
    row._boot = boot;
    if (!byDay.has(row.day)) byDay.set(row.day, []);
    byDay.get(row.day).push(row);
  }

  const rows = [];
  let restarts = 0;
  for (const day of Array.from(byDay.keys()).sort()) {
    const lines = byDay.get(day);
    const runs = [];
    let prev = null;
    for (const line of lines) {
      // A boot line between the two is proof. Failing that, any counter going backwards
      // can only mean the instance started over.
      const rebooted = prev && (line._boot !== prev._boot ||
        RUNNING.some((k) => num(line[k]) < num(prev[k])));
      if (rebooted) { runs.push(prev); restarts += 1; }
      prev = line;
    }
    if (prev) runs.push(prev);

    const out = { day, visits: 0, visitors: 0, rooms: 0, joins: 0, peak: 0, games: {} };
    for (const r of runs) {
      out.visits += num(r.visits);
      out.visitors += num(r.visitors);
      out.rooms += num(r.rooms);
      out.joins += num(r.joins);
      // A peak is the most at once, so it is the highest run's, never the sum.
      out.peak = Math.max(out.peak, num(r.peakRooms), num(r.peak));
      mergeGames(out.games, r.games);
    }
    out.runs = runs.length;
    rows.push(out);
  }
  return { rows, malformed, restarts, boots };
}

function num(v) { return Number(v) || 0; }

function mergeGames(into, games) {
  for (const [id, g] of Object.entries(games || {})) {
    const t = into[id] || (into[id] = {});
    for (const [k, v] of Object.entries(g || {})) {
      if (typeof v !== 'number') continue;
      t[k] = (t[k] || 0) + v;
    }
  }
}

// Write the rows as the day files the store reads at boot, without touching a day the
// disk already holds: the live numbers are the real ones and an import must never
// overwrite them.
function seedInto(store, rows, log) {
  if (!store || !rows || !rows.length) return { added: 0, kept: 0 };
  const have = new Set(store.read().map((r) => r.day));
  let added = 0;
  let kept = 0;
  for (const row of rows) {
    if (have.has(row.day)) { kept += 1; continue; }
    store.sink(row.day, { day: row.day, visits: row.visits, visitors: row.visitors,
      seeded: 0, rooms: row.rooms, joins: row.joins, peak: row.peak, games: row.games });
    added += 1;
  }
  store.flush();
  if (log) log('[stats] imported ' + added + ' day(s) from the log, left ' + kept + ' already stored');
  return { added, kept };
}

module.exports = { parseBreadcrumbs, seedInto };

if (require.main === module) {
  const [, , inFile, outFile] = process.argv;
  if (!inFile) { console.error('usage: node stats-import.js <log-file> [out.json]'); process.exit(2); }
  const res = parseBreadcrumbs(fs.readFileSync(inFile, 'utf8'));
  for (const r of res.rows) {
    console.log(`${r.day}  visits=${r.visits}  visitors<=${r.visitors}  rooms=${r.rooms}  joins=${r.joins}  peak=${r.peak}  (${r.runs} run${r.runs === 1 ? '' : 's'})`);
  }
  console.log(`\n${res.rows.length} day(s), ${res.restarts} restart(s) spotted, ${res.malformed} unreadable line(s)`);
  if (res.rows.length) {
    console.log('visitors is an upper bound: a phone that came back after a restart counts twice.');
  }
  if (outFile) { fs.writeFileSync(outFile, JSON.stringify(res.rows, null, 2)); console.log('written to ' + outFile); }
}
