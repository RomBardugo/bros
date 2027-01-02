'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createStore, GameError } = require('./rooms');
const { createAnalytics, dayKey, DAY_MS } = require('./analytics');
const { createStatsStore } = require('./stats-store');
const { parseBreadcrumbs, seedInto } = require('./stats-import');
const { statsPage } = require('./stats-page');

// Works both in this repo layout (server/ + public/) and in a flat deploy copy.
const PUBLIC_DIR = [path.join(__dirname, 'public'), path.join(__dirname, '..', 'public')].find((d) => fs.existsSync(d)) || __dirname;
const STATIC_FILES = new Set(['index.html', 'styles.css', 'app.js', 'i18n.js', 'sound.js', 'icon.svg', 'characters.js']);
const ART_FILE = /^(characters|art)\/[a-z0-9-]+\.svg$/; // character pictures and illustrations
const ANIMATED_ART = 'art/welcome-crew.svg';
const STILL_ART = 'art/welcome-crew-still.svg'; // the same file, served without its animation

// Take the <style> block out of an SVG. Used only for the home-screen crowd, so a
// phone set to reduce motion gets the picture and none of the movement.
function stripStyle(data) {
  return Buffer.from(String(data).replace(/<style>[\s\S]*?<\/style>/, ''), 'utf8');
}
const MAX_BODY = 400 * 1024; // Guess Who pictures are shrunk on the phone first
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

// The stats page is off unless STATS_KEY is set, so a fresh deploy never serves the
// numbers to whoever guesses the path. Without a key it still opens from the machine
// the server runs on, which is how it is read in development.
const STATS_KEY = process.env.STATS_KEY || '';
function statsAllowed(req, url) {
  if (STATS_KEY) {
    const given = Buffer.from(String(url.searchParams.get('key') || ''));
    const want = Buffer.from(STATS_KEY);
    // Same length first: timingSafeEqual throws on a mismatch.
    return given.length === want.length && crypto.timingSafeEqual(given, want);
  }
  const ip = req.socket.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

function createServer() {
  const streams = new Map(); // code -> Set<{ res, playerId }>
  const pending = new Set();

  // With a Render disk mounted and STATS_DIR pointing into it, the day's numbers
  // outlive the instance. Without one this is null and everything below is unchanged:
  // the numbers live in memory and in the `[stats]` log lines, as they always have.
  const statsStore = createStatsStore({ dir: process.env.STATS_DIR || '' });
  const analytics = createAnalytics(statsStore ? { sink: statsStore.sink } : {});
  // Read the history back before anything can be counted, or the first event of the
  // night would create today's row and the stored one would overwrite it.
  if (statsStore) {
    // A one-off: STATS_SEED points at a saved server log, and the nights it holds are
    // written to the disk for any day the disk does not already have. Days already
    // stored are left alone — the live numbers are the real ones. Safe to leave set.
    const seed = process.env.STATS_SEED || '';
    if (seed) {
      try {
        const res = parseBreadcrumbs(require('fs').readFileSync(seed, 'utf8'));
        seedInto(statsStore, res.rows, (s) => console.log(s));
      } catch (e) {
        console.log('[stats] could not import ' + seed + ': ' + (e.code || e.message));
      }
    }
    const rows = statsStore.read();
    analytics.load(rows);
    console.log('[stats] store at ' + statsStore.dir + ', ' + rows.length + ' day(s) read back');
  }

  const store = createStore({
    onEvent(event, data) { analytics.track(event, data); },
    onChange(code) {
      if (pending.has(code)) return;
      pending.add(code);
      setImmediate(() => {
        pending.delete(code);
        // Runs on its own, outside any request, so it carries its own net.
        try {
          broadcast(code);
        } catch (err) {
          console.error('[broadcast] ' + code + ' ' + ((err && err.stack) || err));
        }
      });
    },
    onError(err, where) {
      console.error('[timer] ' + JSON.stringify(where) + ' ' + ((err && err.stack) || err));
    },
  });

  function send(res, event, data) {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  function broadcast(code) {
    const set = streams.get(code);
    if (!set) return;
    for (const client of Array.from(set)) {
      // Per phone: if one player's view cannot be built, the others still get theirs.
      try {
        const state = store.view(code, client.playerId);
        if (state) send(client.res, 'state', state);
        else {
          send(client.res, 'gone', { message: 'You left the room' });
          client.res.end();
          set.delete(client);
        }
      } catch (err) {
        console.error('[view] ' + code + ' ' + ((err && err.stack) || err));
      }
    }
    if (!set.size) streams.delete(code);
  }

  function json(res, status, body) {
    const text = JSON.stringify(body);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(text),
    });
    res.end(text);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY) {
          reject(new GameError('That\u2019s too big to send', 413));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => {
        if (!chunks.length) return resolve({});
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          resolve(parsed && typeof parsed === 'object' ? parsed : {});
        } catch {
          reject(new GameError('Bad request'));
        }
      });
      req.on('error', reject);
    });
  }

  function serveStatic(req, res, pathname) {
    let rel = decodeURIComponent(pathname);
    if (rel === '/' || /^\/r\/[0-9]{4}\/?$/.test(rel)) rel = '/index.html';
    const name = rel.replace(/^\/+/, '');
    if (!STATIC_FILES.has(name) && !ART_FILE.test(name)) {
      if (path.extname(name)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }
      return serveStatic(req, res, '/');
    }
    // The home-screen crowd animates through a <style> block inside the SVG itself.
    // Chromium does not pass prefers-reduced-motion into an SVG loaded as an <img>,
    // so a phone that has asked for less movement asks for the "-still" name instead
    // and gets the same file with that block taken out. One file on disk: a second
    // copy of the art would drift from this one the first time it was touched.
    const still = name === STILL_ART;
    const file = path.join(PUBLIC_DIR, still ? ANIMATED_ART : name);
    fs.readFile(file, (err, data) => {
      if (err) {
        // Unknown paths fall back to the app so deep links still open it.
        if (path.extname(rel)) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not found');
          return;
        }
        return serveStatic(req, res, '/');
      }
      const ext = path.extname(file);
      res.writeHead(200, {
        'Content-Type': TYPES[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.svg' ? 'public, max-age=300' : 'no-cache', // phones pick up new code right after a deploy
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : (still ? stripStyle(data) : data));
    });
  }

  function openStream(req, res, code, token) {
    const { room, player } = store.resolve(token);
    if (room.code !== code) throw new GameError('Wrong room', 403);
    const playerId = player.id;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    const client = { res, playerId };
    if (!streams.has(code)) streams.set(code, new Set());
    streams.get(code).add(client);
    store.connect(token);
    // A real event, not a bare comment: a comment keeps the socket warm but fires
    // nothing in the browser, so the phone cannot tell a live stream from a dead one.
    // Phones lose this stream silently when they are backgrounded, and this is how
    // they find out.
    const ping = setInterval(() => send(res, 'ping', { t: Date.now() }), 20000);
    req.on('close', () => {
      clearInterval(ping);
      const set = streams.get(code);
      if (set) {
        set.delete(client);
        if (!set.size) streams.delete(code);
      }
      store.disconnect(code, playerId);
    });
  }

  async function handleApi(req, res, url) {
    const parts = url.pathname.split('/').filter(Boolean); // ['api','rooms',code?,action?,id?]
    const code = parts[2] ? parts[2].toUpperCase() : null;
    const action = parts[3] || null;

    if (req.method === 'POST' && parts.length === 2) {
      const body = await readBody(req);
      const { room, player } = store.createRoom(body.name, body.vibe, body.lang, body.character);
      return json(res, 201, { code: room.code, token: player.token, playerId: player.id });
    }
    if (req.method === 'GET' && code && !action) {
      return json(res, 200, store.roomInfo(code));
    }
    if (req.method === 'POST' && code && action === 'join') {
      const body = await readBody(req);
      const { room, player } = store.joinRoom(code, body.name, body.vibe, body.character, body.lang);
      return json(res, 201, { code: room.code, token: player.token, playerId: player.id });
    }
    if (req.method === 'POST' && code && action === 'actions') {
      const body = await readBody(req);
      const { token, ...rest } = body;
      const who = store.resolve(token);
      if (who.room.code !== code) throw new GameError('Wrong room', 403);
      store.act(token, rest);
      // Hand back the new state to the phone that pressed. Waiting for the broadcast
      // to come back round is what made every tap feel slow.
      return json(res, 200, { ok: true, state: store.view(code, who.player.id) });
    }
    if (req.method === 'GET' && code && action === 'events') {
      return openStream(req, res, code, url.searchParams.get('token'));
    }
    if (req.method === 'GET' && code && action === 'images' && parts[4]) {
      const img = store.image(url.searchParams.get('token'), code, parts[4]);
      res.writeHead(200, {
        'Content-Type': img.mime,
        'Content-Length': img.data.length,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(img.data);
    }
    throw new GameError('Not found', 404);
  }

  // One line from each phone when it opens the site. The body carries a random id the
  // phone made up for itself and nothing else; we answer 204 and keep no request log.
  function trackVisit(req, res, body) {
    const aid = typeof body.aid === 'string' ? body.aid.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) : '';
    analytics.track('visit', { aid });
    res.writeHead(204, { 'Cache-Control': 'no-store' });
    res.end();
  }

  function serveStats(req, res, url, asJson) {
    if (!statsAllowed(req, url)) {
      // 404 rather than 403: no reason to confirm the page is there.
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    const days = Math.min(400, Math.max(1, Number(url.searchParams.get('days')) || 30));
    const from = dayKey(Date.now() - (days - 1) * DAY_MS);
    const sum = analytics.summary(from, null);
    if (asJson) return json(res, 200, sum);
    const note = STATS_KEY ? '' :
      'Open to this machine only, because <b>STATS_KEY</b> is not set. Set it in Render to read this from a phone.';
    const html = statsPage(sum, { days, key: url.searchParams.get('key') || '', note });
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    });
    res.end(req.method === 'HEAD' ? undefined : html);
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/healthz') return json(res, 200, { ok: true });
      if (url.pathname === '/api/t' && req.method === 'POST') return trackVisit(req, res, await readBody(req));
      if (url.pathname === '/stats') return serveStats(req, res, url, false);
      if (url.pathname === '/stats.json') return serveStats(req, res, url, true);
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        return res.end();
      }
      return serveStatic(req, res, url.pathname);
    } catch (err) {
      const status = err instanceof GameError ? err.status : 500;
      if (status === 500) console.error(err);
      if (!res.headersSent) json(res, status, { error: status === 500 ? 'Something broke. Try again.' : err.message });
      else res.end();
    }
  });

  const sweeper = setInterval(() => store.sweep(), 10 * 60 * 1000);
  sweeper.unref();
  // A free instance loses its memory every time it sleeps, so the day's numbers go to
  // the log too. The log outlives the instance, so a night is recoverable from it.
  const flusher = setInterval(() => { analytics.flush(); if (statsStore) statsStore.flush(); },
    5 * 60 * 1000);
  flusher.unref();
  server.on('close', () => {
    clearInterval(sweeper); clearInterval(flusher);
    analytics.flush();
    if (statsStore) statsStore.flush();
  });

  return { server, store, analytics, statsStore };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { server, analytics, statsStore } = createServer();
  server.listen(port, () => console.log(`Bros is live on http://localhost:${port}`));
  // Rooms live in memory, so a crash does not restart one room, it closes every room
  // in the building mid-game. The named guards above should catch everything; this is
  // what stands between a bug nobody predicted and everybody's night ending at once.
  // They log and carry on rather than exit, so one unlucky request cannot end a party.
  process.on('uncaughtException', (err) => console.error('[uncaught] ' + ((err && err.stack) || err)));
  process.on('unhandledRejection', (err) => console.error('[unhandled] ' + ((err && err.stack) || err)));
  // Render sends SIGTERM before it puts a free instance to sleep. This is the last
  // chance to write the day's numbers somewhere that outlives the instance.
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, () => {
      analytics.flush();
      // Directly, not by way of the 'close' handler: phones hold open SSE streams, so
      // server.close() can easily not finish before the 2s exit below fires.
      if (statsStore) statsStore.flush();
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 2000).unref();
    });
  }
}

module.exports = { createServer };
