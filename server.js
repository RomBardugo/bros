'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { createStore, GameError } = require('./rooms');

// Works both in this repo layout (server/ + public/) and in a flat deploy copy.
const PUBLIC_DIR = [path.join(__dirname, 'public'), path.join(__dirname, '..', 'public')].find((d) => fs.existsSync(d)) || __dirname;
const STATIC_FILES = new Set(['index.html', 'styles.css', 'app.js', 'i18n.js', 'sound.js', 'icon.svg', 'characters.js']);
const ART_FILE = /^(characters|art)\/[a-z0-9-]+\.svg$/; // character pictures and illustrations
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

function createServer() {
  const streams = new Map(); // code -> Set<{ res, playerId }>
  const pending = new Set();

  const store = createStore({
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
    const file = path.join(PUBLIC_DIR, name);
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
      res.end(req.method === 'HEAD' ? undefined : data);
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
      const { room, player } = store.joinRoom(code, body.name, body.vibe, body.character);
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

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname === '/healthz') return json(res, 200, { ok: true });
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
  server.on('close', () => clearInterval(sweeper));

  return { server, store };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { server } = createServer();
  server.listen(port, () => console.log(`Bros is live on http://localhost:${port}`));
  // Rooms live in memory, so a crash does not restart one room, it closes every room
  // in the building mid-game. The named guards above should catch everything; this is
  // what stands between a bug nobody predicted and everybody's night ending at once.
  process.on('uncaughtException', (err) => console.error('[uncaught] ' + ((err && err.stack) || err)));
  process.on('unhandledRejection', (err) => console.error('[unhandled] ' + ((err && err.stack) || err)));
}

module.exports = { createServer };
