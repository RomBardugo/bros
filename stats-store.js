// Where the day's numbers go so they outlive the instance.
//
// Everything in `analytics.js` lives in memory, and memory does not survive a deploy,
// a restart or a crash. This writes each day to its own small JSON file on a Render
// disk and reads them back at boot, so the history accrues instead of starting again
// every time the owner ships something.
//
// It is deliberately best-effort. Telemetry is never worth taking the server down for,
// so every call swallows its own errors: no disk, a full disk or an unreadable file
// all mean "carry on counting in memory", which is exactly today's behaviour.
//
//   node test-stats-store.js
'use strict';
const fs = require('fs');
const path = require('path');
const { dayKey } = require('./analytics.js');

// `sink` fires on every tracked event, which is far too often to touch a disk. The
// cost of a crash inside the window is at most this many seconds of counting.
const WRITE_DELAY_MS = 10 * 1000;
// Roughly a year of parties. The analytics store keeps its own window in memory; this
// is the one on disk, and it stops a site that runs for years from reading a thousand
// files at boot.
const KEEP_DAYS = 400;
const DAY_FILE = /^(\d{4}-\d{2}-\d{2})\.json$/;

function createStatsStore(opts = {}) {
  const dir = opts.dir || '';
  const log = opts.log === undefined ? (s) => console.log(s) : opts.log;
  const now = opts.now || Date.now;
  const delay = opts.delay === undefined ? WRITE_DELAY_MS : opts.delay;
  const keep = opts.keep === undefined ? KEEP_DAYS : opts.keep;

  // No disk configured is the ordinary case, not an error: the caller then runs exactly
  // as it did before this file existed.
  if (!dir) return null;
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
  } catch (e) {
    if (log) log('[stats] no store: cannot write to ' + dir + ' (' + (e.code || e.message) + ')');
    return null;
  }

  const fileFor = (day) => path.join(dir, day + '.json');
  const pending = new Map();
  let timer = null;
  let lastDay = null;

  // A finished day needs only how many phones came, never which. That keeps the promise
  // in CLAUDE.md that only daily totals exist — a year of raw ids would also be some
  // 44MB of them — while today keeps its set, because the count is still being deduped.
  function forDisk(day, row, today) {
    if (day === today) return row;
    const out = Object.assign({}, row);
    out.visitors = (Array.isArray(row.visitors) ? row.visitors.length : row.visitors || 0) +
      (row.seeded || 0);
    out.seeded = 0;
    return out;
  }

  function writeDay(day, row, today) {
    const tmp = fileFor(day) + '.tmp';
    // Write then rename: renaming is atomic, so a crash mid-write can never leave a
    // half-written file that fails to parse at the next boot.
    fs.writeFileSync(tmp, JSON.stringify(forDisk(day, row, today)));
    fs.renameSync(tmp, fileFor(day));
  }

  // Yesterday's file was last written while it was still today, so it still holds the
  // id list. Nothing will touch it again, so shrink it as the day turns.
  function collapse(day) {
    try {
      const row = JSON.parse(fs.readFileSync(fileFor(day), 'utf8'));
      if (!row || !Array.isArray(row.visitors)) return;
      writeDay(day, row, null);
    } catch (e) { /* a day we cannot read is a day we leave alone */ }
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!pending.size) return;
    const today = dayKey(now());
    if (lastDay && lastDay !== today) { collapse(lastDay); }
    lastDay = today;
    for (const [day, row] of pending) {
      try { writeDay(day, row, today); } catch (e) {
        if (log) log('[stats] could not store ' + day + ': ' + (e.code || e.message));
      }
    }
    pending.clear();
  }

  function sink(day, row) {
    pending.set(day, row);
    if (timer) return;
    timer = setTimeout(() => { timer = null; flush(); }, delay);
    // A pending write must never be the reason the process stays up.
    if (timer.unref) timer.unref();
  }

  function read() {
    let names = [];
    try { names = fs.readdirSync(dir); } catch (e) { return []; }
    // A `.tmp` left behind by a crash is not a day; drop it rather than let them gather.
    for (const n of names) {
      if (n.endsWith('.tmp')) { try { fs.unlinkSync(path.join(dir, n)); } catch (e) { /* */ } }
    }
    const days = names.map((n) => (DAY_FILE.exec(n) || [])[1]).filter(Boolean).sort();
    for (const d of days.slice(0, Math.max(0, days.length - keep))) {
      try { fs.unlinkSync(fileFor(d)); } catch (e) { /* */ }
    }
    const today = dayKey(now());
    const rows = [];
    for (const d of days.slice(-keep)) {
      try {
        const row = JSON.parse(fs.readFileSync(fileFor(d), 'utf8'));
        if (row && row.day) rows.push(row);
      } catch (e) {
        // One unreadable day must not cost the rest of the history. The file is left
        // where it is: it is the only evidence of what went wrong.
        if (log) log('[stats] skipped ' + d + ': ' + e.message);
      }
    }
    for (const d of days.slice(-keep)) { if (d !== today) collapse(d); }
    lastDay = today;
    return rows;
  }

  return { sink, read, flush, dir };
}

module.exports = { createStatsStore, KEEP_DAYS, WRITE_DELAY_MS };
