'use strict';

// What the room does, counted. Nothing here identifies a person: no names, no room
// codes, no IP addresses, no question or word text. A phone sends one random id it
// made up for itself so we can tell "ten visits" from "one bro refreshing ten times",
// and that id is only ever counted, never stored against anything else.
//
// Everything is rolled up per day as it arrives. We never keep a list of events, so
// the memory this holds stays flat however long the server runs.

const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_DAYS = 400;          // a bit over a year of daily rows
const MAX_IDS_PER_DAY = 5000;   // a party app: this is far more than a real day
const SHORT_SECONDS = 60;       // under this, the game was opened and dropped, not played
// Taken from rooms.js rather than written out again: a list that drifts from the real
// games files play under the wrong name, or silently as 'other'.
const { GAMES } = require('./rooms.js');
const GAME_IDS = GAMES;

function dayKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function newGameRow() {
  return { starts: 0, rematches: 0, seconds: 0, playerSeconds: 0, players: 0, played: 0, bailed: 0 };
}

function newDay(day) {
  // `seeded` is visitors a store handed back as a bare count. A finished day keeps only
  // how many phones came, never which, so its ids are gone by the time it is read back
  // and there is nothing left to dedupe against. Today's day still has its set.
  return { day, visits: 0, ids: new Set(), seeded: 0, rooms: 0, joins: 0, peak: 0, games: {} };
}

// How many phones a day saw, whether it still holds their ids or only the count.
function visitorsOf(d) { return d.ids.size + d.seeded; }

function createAnalytics(opts = {}) {
  const now = opts.now || Date.now;
  // Where a day's numbers go when they change. Left out, they live in memory only.
  const sink = opts.sink || null;
  const log = opts.log === undefined ? (s) => console.log(s) : opts.log;

  const days = new Map(); // 'YYYY-MM-DD' -> day row
  let live = 0;           // rooms open right now, for the peak

  function bucket(ms) {
    const key = dayKey(ms === undefined ? now() : ms);
    if (!days.has(key)) {
      days.set(key, newDay(key));
      // Drop the oldest rows rather than grow for ever.
      if (days.size > KEEP_DAYS) {
        const oldest = Array.from(days.keys()).sort()[0];
        days.delete(oldest);
      }
    }
    return days.get(key);
  }

  function gameRow(d, game) {
    const id = GAME_IDS.includes(game) ? game : 'other';
    if (!d.games[id]) d.games[id] = newGameRow();
    return d.games[id];
  }

  // A breadcrumb in the server log, so a day's numbers survive a restart even with
  // no store behind this. Render keeps the log; the numbers can be read back off it.
  function breadcrumb(d) {
    if (!log) return;
    try {
      log('[stats] ' + JSON.stringify({
        day: d.day, visitors: visitorsOf(d), visits: d.visits, rooms: d.rooms,
        joins: d.joins, peakRooms: d.peak, games: d.games,
      }));
    } catch (e) { /* a log must never take the server down */ }
  }

  let dirty = null;
  function touched(d) {
    dirty = d;
    if (sink) { try { sink(d.day, serialiseDay(d)); } catch (e) { /* storing is best effort */ } }
  }

  function serialiseDay(d) {
    return { day: d.day, visits: d.visits, visitors: Array.from(d.ids), seeded: d.seeded,
      rooms: d.rooms, joins: d.joins, peak: d.peak, games: d.games };
  }

  function track(event, data = {}) {
    const d = bucket(data.at);
    switch (event) {
      case 'visit':
        d.visits += 1;
        // The cap stops a flood of made-up ids from growing this without bound; the
        // visit count above still rises, so a flood is visible rather than hidden.
        if (data.aid && d.ids.size < MAX_IDS_PER_DAY) d.ids.add(String(data.aid).slice(0, 24));
        break;
      case 'room_created':
        d.rooms += 1;
        live += 1;
        if (live > d.peak) d.peak = live;
        break;
      case 'room_closed':
        live = Math.max(0, live - 1);
        break;
      case 'joined':
        d.joins += 1;
        break;
      case 'game_started': {
        const g = gameRow(d, data.game);
        g.starts += 1;
        g.players += Number(data.players) || 0;
        // Starting the same game again in the same room is the clearest "we liked
        // that" the app can see without asking anybody.
        if (data.rematch) g.rematches += 1;
        break;
      }
      case 'game_ended': {
        const g = gameRow(d, data.game);
        const secs = Math.max(0, Math.round(Number(data.seconds) || 0));
        g.seconds += secs;
        g.playerSeconds += secs * (Number(data.players) || 0);
        // We cannot honestly tell "played to the end" from "walked away" without
        // teaching this file every game's last screen. So we count the one thing
        // that is unambiguous: a game dropped inside a minute was not played.
        if (secs < SHORT_SECONDS) g.bailed += 1; else g.played += 1;
        break;
      }
      default:
        return;
    }
    touched(d);
  }

  // Put back what a store handed us at boot.
  function load(rows) {
    for (const row of rows || []) {
      if (!row || !row.day) continue;
      const d = newDay(row.day);
      d.visits = row.visits || 0;
      d.rooms = row.rooms || 0;
      d.joins = row.joins || 0;
      d.peak = row.peak || 0;
      d.games = row.games || {};
      // A store hands today's day back with its ids, and any finished day as a count.
      if (Array.isArray(row.visitors)) for (const id of row.visitors) d.ids.add(id);
      else d.seeded = Number(row.visitors) || 0;
      d.seeded += Number(row.seeded) || 0;
      days.set(row.day, d);
    }
  }

  // from/to are 'YYYY-MM-DD'; both ends count.
  function summary(from, to) {
    const keys = Array.from(days.keys()).sort()
      .filter((k) => (!from || k >= from) && (!to || k <= to));
    const total = { visits: 0, visitors: 0, rooms: 0, joins: 0, peakRooms: 0 };
    const games = {};
    const perDay = [];
    // A bro who comes back on two nights is two visitors here, one per night. Counting
    // them once across a month would need their id kept for the month, so we don't.
    for (const k of keys) {
      const d = days.get(k);
      total.visits += d.visits;
      total.visitors += visitorsOf(d);
      total.rooms += d.rooms;
      total.joins += d.joins;
      if (d.peak > total.peakRooms) total.peakRooms = d.peak;
      for (const [id, g] of Object.entries(d.games)) {
        if (!games[id]) games[id] = newGameRow();
        for (const f of Object.keys(g)) games[id][f] += g[f] || 0;
      }
      perDay.push({ day: k, visitors: visitorsOf(d), visits: d.visits, rooms: d.rooms, joins: d.joins });
    }
    const table = Object.entries(games).map(([id, g]) => ({
      game: id,
      starts: g.starts,
      rematches: g.rematches,
      played: g.played,
      bailed: g.bailed,
      minutes: Math.round(g.seconds / 60),
      playerMinutes: Math.round(g.playerSeconds / 60),
      avgMinutes: g.starts ? Math.round((g.seconds / g.starts / 60) * 10) / 10 : 0,
      avgPlayers: g.starts ? Math.round((g.players / g.starts) * 10) / 10 : 0,
      // How much of a night this game took, and how often a room asked for it again.
      rematchRate: g.starts ? Math.round((g.rematches / g.starts) * 100) : 0,
      stickRate: (g.played + g.bailed) ? Math.round((g.played / (g.played + g.bailed)) * 100) : 0,
    })).sort((a, b) => b.playerMinutes - a.playerMinutes || b.starts - a.starts);
    return { from: keys[0] || null, to: keys[keys.length - 1] || null, total, games: table, perDay };
  }

  function snapshot() {
    return Array.from(days.values()).map(serialiseDay);
  }

  // Called on the way down and on a timer, so the log keeps a trail.
  function flush() {
    if (dirty) { breadcrumb(dirty); dirty = null; }
  }

  return { track, summary, snapshot, load, flush, GAME_IDS };
}

module.exports = { createAnalytics, dayKey, DAY_MS, GAME_IDS };
