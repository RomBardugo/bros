'use strict';

const crypto = require('crypto');
const { ALL_WORDS } = require('./words');

const MAX_PLAYERS = 12;
const MAX_NAME = 14;
const MAX_WORD = 30;
const MAX_PERSON = 24;
const WORDS_PER_PLAYER = 5;
const PEOPLE_PER_PLAYER = 5;
const MAX_IMAGE_BYTES = 250 * 1024;
const TALK_MS = 120000;
const COUNTDOWN_MS = 3000;
const TURN_CHOICES = [30, 45, 60, 90];
const IDLE_ROOM_MS = 6 * 60 * 60 * 1000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const GAMES = ['imposter', 'charades', 'hearts', 'whoami'];
const SUITS = ['H', 'D', 'C', 'S'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const AVATAR_COLORS = ['#FFD23F', '#3FD08A', '#6F93FF', '#FF8FC7', '#B78BFF', '#FF5A36', '#5ED6E8', '#FFA94D', '#C3E66E', '#F27BBD', '#9BB0FF', '#FFE08A'];
const TEAMS = [
  { name: 'Red Bros', color: '#FF5A36', ink: '#1A1A1A' },
  { name: 'Blue Bros', color: '#2F5BEA', ink: '#FFFFFF' },
  { name: 'Green Bros', color: '#3FD08A', ink: '#1A1A1A' },
  { name: 'Yellow Bros', color: '#FFD23F', ink: '#1A1A1A' },
];

class GameError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function clampInt(value, min, max, fallback) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanText(raw, max) {
  return String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, max);
}

function parseImage(dataUrl) {
  if (dataUrl == null || dataUrl === '') return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m) throw new GameError('That picture didn\u2019t work. Try a JPG or PNG.');
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) throw new GameError('That picture is empty');
  if (buf.length > MAX_IMAGE_BYTES) throw new GameError('That picture is too big');
  return { mime: m[1], data: buf };
}

function createStore(opts = {}) {
  const now = opts.now || Date.now;
  const random = opts.random || Math.random;
  const schedule = opts.schedule || ((fn, ms) => setTimeout(fn, ms));
  const cancel = opts.cancel || ((handle) => clearTimeout(handle));
  const onChange = opts.onChange || (() => {});

  const rooms = new Map();
  const tokens = new Map(); // token -> { code, playerId }

  const randInt = (n) => Math.floor(random() * n);
  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const newId = () => crypto.randomBytes(6).toString('hex');
  const newToken = () => crypto.randomBytes(18).toString('base64url');

  // ---------- rooms and players ----------

  function newCode() {
    for (let tries = 0; tries < 2000; tries++) {
      let code = '';
      for (let i = 0; i < 4; i++) code += CODE_CHARS[randInt(CODE_CHARS.length)];
      if (!rooms.has(code)) return code;
    }
    throw new GameError('Could not make a room code, try again', 503);
  }

  function findRoom(code) {
    return rooms.get(String(code || '').toUpperCase().trim()) || null;
  }

  function getRoom(code) {
    const room = findRoom(code);
    if (!room) throw new GameError('No room with that code', 404);
    return room;
  }

  function teamCounts(room) {
    const counts = new Array(room.settings.teamCount).fill(0);
    for (const p of room.players) if (p.team != null && p.team < counts.length) counts[p.team]++;
    return counts;
  }

  function autoAssign(room, player) {
    const counts = teamCounts(room);
    let best = 0;
    for (let i = 1; i < counts.length; i++) if (counts[i] < counts[best]) best = i;
    player.team = best;
  }

  function fillTeams(room) {
    for (const p of room.players) {
      if (p.team == null || p.team >= room.settings.teamCount) p.team = null;
    }
    for (const p of room.players) if (p.team == null) autoAssign(room, p);
  }

  function addPlayer(room, rawName, vibe) {
    if (room.players.length >= MAX_PLAYERS) throw new GameError('This room is full (12 bros max)', 409);
    const name = cleanText(rawName, MAX_NAME);
    if (!name) throw new GameError('Write your name first');
    if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      throw new GameError('Someone here already has that name. Try another!', 409);
    }
    const used = new Set(room.players.map((p) => p.color));
    const color = AVATAR_COLORS.find((c) => !used.has(c)) || AVATAR_COLORS[room.players.length % AVATAR_COLORS.length];
    const player = {
      id: newId(),
      token: newToken(),
      name,
      vibe: clampInt(vibe, 0, 3, 0),
      color,
      team: null,
      words: [],
      people: [],
      connections: 0,
    };
    room.players.push(player);
    tokens.set(player.token, { code: room.code, playerId: player.id });
    if (room.game === 'charades') autoAssign(room, player);
    return player;
  }

  function createRoom(name, vibe) {
    const code = newCode();
    const room = {
      code,
      hostId: null,
      game: 'imposter',
      stage: 'lobby',
      settings: { imposters: 1, teamCount: 2, turnSeconds: 60, deck: 'perPlayer' },
      players: [],
      imposter: null,
      imposterScore: { crew: 0, imposters: 0 },
      usedWordKeys: new Set(),
      charades: null,
      hearts: null,
      heartsWins: {},
      whoami: null,
      timers: {},
      touchedAt: now(),
    };
    rooms.set(code, room);
    let player;
    try {
      player = addPlayer(room, name, vibe);
    } catch (err) {
      rooms.delete(code);
      throw err;
    }
    room.hostId = player.id;
    return { room, player };
  }

  function joinRoom(code, name, vibe) {
    const room = getRoom(code);
    const player = addPlayer(room, name, vibe);
    touch(room);
    onChange(room.code);
    return { room, player };
  }

  function roomInfo(code) {
    const room = findRoom(code);
    if (!room) return { exists: false };
    return { exists: true, code: room.code, players: room.players.length, full: room.players.length >= MAX_PLAYERS, game: room.game, stage: room.stage };
  }

  function resolve(token) {
    const ref = tokens.get(String(token || ''));
    if (!ref) throw new GameError('Your seat expired. Join the room again.', 401);
    const room = findRoom(ref.code);
    const player = room && room.players.find((p) => p.id === ref.playerId);
    if (!room || !player) {
      tokens.delete(token);
      throw new GameError('Your seat expired. Join the room again.', 401);
    }
    return { room, player };
  }

  function touch(room) {
    room.touchedAt = now();
  }

  function stopTimer(room, name) {
    if (room.timers[name]) {
      cancel(room.timers[name]);
      delete room.timers[name];
    }
  }

  function stopAllTimers(room) {
    for (const name of Object.keys(room.timers)) stopTimer(room, name);
  }

  function setTimer(room, name, ms, fn) {
    stopTimer(room, name);
    room.timers[name] = schedule(() => {
      delete room.timers[name];
      if (rooms.get(room.code) !== room) return;
      fn();
      touch(room);
      onChange(room.code);
    }, ms);
  }

  function deleteRoom(room) {
    stopAllTimers(room);
    for (const p of room.players) tokens.delete(p.token);
    rooms.delete(room.code);
  }

  function removePlayer(room, playerId) {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx < 0) return;
    const [player] = room.players.splice(idx, 1);
    tokens.delete(player.token);
    if (!room.players.length) {
      deleteRoom(room);
      return;
    }
    if (room.hostId === playerId) {
      const next = room.players.find((p) => p.connections > 0) || room.players[0];
      room.hostId = next.id;
    }
    const im = room.imposter;
    if (im) {
      im.participants = im.participants.filter((id) => id !== playerId);
      im.order = im.order.filter((id) => id !== playerId);
      im.ready = im.ready.filter((id) => id !== playerId);
      im.seen = im.seen.filter((id) => id !== playerId);
      if (im.turn >= im.order.length) im.turn = 0;
      maybeStartTalk(room);
    }
    const ch = room.charades;
    if (ch && ch.actorId === playerId) {
      if (ch.step === 'act') endTurn(room);
      else if (ch.step === 'countdown') {
        stopTimer(room, 'turn');
        ch.step = 'pick';
        ch.countdownEndsAt = null;
        ch.actorId = null;
      } else if (ch.step === 'pick') ch.actorId = null;
    }
    const he = room.hearts;
    if (he) {
      const current = currentDrawer(he);
      he.order = he.order.filter((id) => id !== playerId);
      if (he.order.length) {
        const keep = current && current !== playerId ? he.order.indexOf(current) : -1;
        he.turn = keep >= 0 ? keep : he.turn % he.order.length;
      } else he.turn = 0;
    }
    const wa = room.whoami;
    if (wa) {
      delete wa.assign[playerId];
      wa.solved = wa.solved.filter((id) => id !== playerId);
    }
  }

  // ---------- Imposter ----------

  function pickSecret(room) {
    let pool = ALL_WORDS.filter((w) => !room.usedWordKeys.has(w.key));
    if (!pool.length) {
      room.usedWordKeys.clear();
      pool = ALL_WORDS;
    }
    const choice = pool[randInt(pool.length)];
    room.usedWordKeys.add(choice.key);
    return choice;
  }

  function newImposterRound(room) {
    stopTimer(room, 'talk');
    const ids = room.players.map((p) => p.id);
    if (ids.length < 3) throw new GameError('Imposter needs at least 3 bros');
    const maxImposters = Math.max(1, Math.floor((ids.length - 1) / 2));
    const count = Math.min(room.settings.imposters, maxImposters);
    const imposters = shuffle(ids).slice(0, count);
    const secret = pickSecret(room);
    const order = shuffle(ids);
    const first = order.findIndex((id) => !imposters.includes(id));
    if (first > 0) order.unshift(order.splice(first, 1)[0]);
    const prevRound = room.imposter ? room.imposter.round : 0;
    room.stage = 'imposter';
    room.imposter = {
      round: prevRound + 1,
      step: 'cards',
      participants: ids,
      imposters,
      word: secret.word,
      category: secret.category,
      seen: [],
      ready: [],
      order,
      turn: 0,
      timer: { running: false, endsAt: null, remainingMs: TALK_MS },
      verdict: null,
    };
  }

  function maybeStartTalk(room) {
    const im = room.imposter;
    if (!im || im.step !== 'cards') return;
    if (im.participants.length && im.participants.every((id) => im.ready.includes(id))) im.step = 'talk';
  }

  function requireImposter(room, step) {
    const im = room.imposter;
    if (room.stage !== 'imposter' || !im) throw new GameError('No Imposter round is running');
    if (step && !step.includes(im.step)) throw new GameError('Not right now');
    return im;
  }

  // ---------- Charades ----------

  function charadesWords(room) {
    const all = [];
    for (const p of room.players) for (const w of p.words) all.push({ id: w.id, text: w.text, by: p.id });
    return all;
  }

  function usedIds(ch) {
    const used = new Set();
    for (const turn of ch.history) for (const entry of turn.log) if (entry.ok) used.add(entry.wordId);
    return used;
  }

  function hat(ch) {
    const used = usedIds(ch);
    const live = ch.current;
    if (live) for (const entry of live.log) if (entry.ok) used.add(entry.wordId);
    const skipped = new Set(live ? live.log.filter((e) => !e.ok).map((e) => e.wordId) : []);
    return ch.words.filter((w) => !used.has(w.id) && !skipped.has(w.id) && (!live || w.id !== live.wordId));
  }

  function wordsLeft(ch) {
    const used = usedIds(ch);
    if (ch.current) for (const entry of ch.current.log) if (entry.ok) used.add(entry.wordId);
    return ch.words.filter((w) => !used.has(w.id)).length;
  }

  function scores(room) {
    const ch = room.charades;
    const out = new Array(room.settings.teamCount).fill(0);
    if (!ch) return out;
    const turns = ch.current ? ch.history.concat([{ team: ch.teamTurn, log: ch.current.log }]) : ch.history;
    for (const turn of turns) {
      if (turn.team >= out.length) continue;
      for (const entry of turn.log) out[turn.team] += entry.ok ? 1 : -1;
    }
    return out;
  }

  function startCharades(room) {
    const counts = teamCounts(room);
    const unassigned = room.players.filter((p) => p.team == null || p.team >= room.settings.teamCount);
    if (unassigned.length) throw new GameError('Everyone needs a team first');
    if (counts.some((c) => c < 2)) throw new GameError('Every team needs at least 2 bros');
    const words = charadesWords(room);
    if (!words.length) throw new GameError('Drop some words in the hat first');
    room.stage = 'charades';
    room.charades = {
      step: 'pick',
      teamTurn: 0,
      actorId: null,
      words,
      history: [],
      current: null,
      countdownEndsAt: null,
      endsAt: null,
    };
  }

  function drawWord(room) {
    const ch = room.charades;
    const pool = hat(ch);
    if (!pool.length) {
      endTurn(room);
      return;
    }
    const pick = pool[randInt(pool.length)];
    ch.current.wordId = pick.id;
    ch.current.wordText = pick.text;
  }

  function beginAct(room) {
    const ch = room.charades;
    if (!ch || ch.step !== 'countdown') return;
    ch.step = 'act';
    ch.countdownEndsAt = null;
    ch.endsAt = now() + room.settings.turnSeconds * 1000;
    ch.current = { wordId: null, wordText: null, log: [] };
    setTimer(room, 'turn', room.settings.turnSeconds * 1000, () => endTurn(room));
    drawWord(room);
  }

  function endTurn(room) {
    const ch = room.charades;
    if (!ch || ch.step !== 'act') return;
    stopTimer(room, 'turn');
    ch.history.push({ team: ch.teamTurn, actorId: ch.actorId, log: ch.current ? ch.current.log : [] });
    ch.current = null;
    ch.endsAt = null;
    ch.step = 'summary';
  }

  function requireCharades(room, step) {
    const ch = room.charades;
    if (room.stage !== 'charades' || !ch) throw new GameError('No Charades game is running');
    if (step && !step.includes(ch.step)) throw new GameError('Not right now');
    return ch;
  }

  // ---------- 3 of Hearts ----------

  function newDeck(room, size) {
    const all = [];
    for (const suit of SUITS) for (const rank of RANKS) all.push({ rank, suit });
    if (room.settings.deck === 'full') return shuffle(all);
    const others = shuffle(all.filter((c) => !(c.rank === '3' && c.suit === 'H'))).slice(0, Math.max(0, size - 1));
    return shuffle(others.concat([{ rank: '3', suit: 'H' }]));
  }

  function startHearts(room) {
    const ids = room.players.map((p) => p.id);
    if (ids.length < 2) throw new GameError('3 of Hearts needs at least 2 bros');
    const prevRound = room.hearts ? room.hearts.round : 0;
    room.stage = 'hearts';
    room.hearts = {
      round: prevRound + 1,
      step: 'draw',
      deck: newDeck(room, ids.length),
      flipped: {}, // card index -> playerId
      order: shuffle(ids),
      turn: 0,
      winnerId: null,
      lastIndex: null,
    };
  }

  function currentDrawer(he) {
    if (!he || !he.order.length || he.step !== 'draw') return null;
    return he.order[he.turn % he.order.length];
  }

  function requireHearts(room, step) {
    const he = room.hearts;
    if (room.stage !== 'hearts' || !he) throw new GameError('No 3 of Hearts game is running');
    if (step && !step.includes(he.step)) throw new GameError('Not right now');
    return he;
  }

  // ---------- Guess Who ----------

  function peoplePool(room) {
    const all = [];
    for (const p of room.players) for (const e of p.people) all.push({ ...e, by: p.id });
    return all;
  }

  // Gives every player a different person from the pool, never one they added themselves.
  function assignPeople(playerIds, pool) {
    const pids = shuffle(playerIds);
    const entries = shuffle(pool);
    const owner = new Map(); // entry id -> player id
    const tryPlayer = (pid, seen) => {
      for (const e of entries) {
        if (e.by === pid || seen.has(e.id)) continue;
        seen.add(e.id);
        if (!owner.has(e.id) || tryPlayer(owner.get(e.id), seen)) {
          owner.set(e.id, pid);
          return true;
        }
      }
      return false;
    };
    for (const pid of pids) if (!tryPlayer(pid, new Set())) return null;
    const out = {};
    for (const [eid, pid] of owner) out[pid] = eid;
    return out;
  }

  function startWhoami(room) {
    const ids = room.players.map((p) => p.id);
    if (ids.length < 2) throw new GameError('Guess Who needs at least 2 bros');
    const pool = peoplePool(room);
    if (pool.length < ids.length) throw new GameError('Add more people: you need at least ' + ids.length);
    const assign = assignPeople(ids, pool);
    if (!assign) throw new GameError('Everyone needs someone they didn\u2019t add. Ask others to add a few more people.');
    const prevRound = room.whoami ? room.whoami.round : 0;
    room.stage = 'whoami';
    room.whoami = {
      round: prevRound + 1,
      entries: pool, // snapshot: id, name, image, by
      assign,
      solved: [],
      revealAll: false,
    };
  }

  function requireWhoami(room) {
    const wa = room.whoami;
    if (room.stage !== 'whoami' || !wa) throw new GameError('No Guess Who game is running');
    return wa;
  }

  function entryView(e) {
    return e ? { id: e.id, name: e.name, hasImage: !!e.image } : null;
  }

  function backToLobby(room) {
    stopAllTimers(room);
    room.stage = 'lobby';
    room.imposter = null;
    room.charades = null;
    room.hearts = null;
    room.whoami = null;
  }

  // ---------- actions ----------

  const HANDLERS = {
    // lobby
    setGame: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Finish this game first');
      if (!GAMES.includes(a.game)) throw new GameError('Unknown game');
      room.game = a.game;
      if (a.game === 'charades') fillTeams(room);
    } },
    setImposters: { host: true, fn(room, me, a) {
      room.settings.imposters = clampInt(a.count, 1, 3, 1);
    } },
    setTeamCount: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change teams in the lobby');
      room.settings.teamCount = clampInt(a.count, 2, 4, 2);
      for (const p of room.players) if (p.team != null && p.team >= room.settings.teamCount) p.team = null;
    } },
    setTurnSeconds: { host: true, fn(room, me, a) {
      const s = Number(a.seconds);
      if (!TURN_CHOICES.includes(s)) throw new GameError('Pick 30, 45, 60 or 90 seconds');
      room.settings.turnSeconds = s;
    } },
    setDeck: { host: true, fn(room, me, a) {
      if (a.deck !== 'perPlayer' && a.deck !== 'full') throw new GameError('Unknown deck');
      room.settings.deck = a.deck;
    } },
    assignTeam: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change teams in the lobby');
      const p = room.players.find((x) => x.id === a.playerId);
      if (!p) throw new GameError('That bro left');
      p.team = a.team == null ? null : clampInt(a.team, 0, room.settings.teamCount - 1, 0);
    } },
    shuffleTeams: { host: true, fn(room) {
      if (room.stage !== 'lobby') throw new GameError('Change teams in the lobby');
      shuffle(room.players).forEach((p, i) => { p.team = i % room.settings.teamCount; });
    } },
    addWord: { fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Words go in before the game starts');
      const text = cleanText(a.text, MAX_WORD);
      if (!text) throw new GameError('Type a word first');
      if (me.words.length >= WORDS_PER_PLAYER) throw new GameError('You already dropped 5 words');
      if (me.words.some((w) => w.text.toLowerCase() === text.toLowerCase())) throw new GameError('You already added that one');
      me.words.push({ id: newId(), text });
    } },
    removeWord: { fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Words are locked once the game starts');
      me.words = me.words.filter((w) => w.id !== a.wordId);
    } },
    addPerson: { fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Add people before the game starts');
      if (me.people.length >= PEOPLE_PER_PLAYER) throw new GameError('You already added 5 people');
      const name = cleanText(a.name, MAX_PERSON);
      const image = parseImage(a.image);
      if (!name && !image) throw new GameError('Add a name, a picture, or both');
      if (name && me.people.some((e) => e.name && e.name.toLowerCase() === name.toLowerCase())) throw new GameError('You already added that one');
      me.people.push({ id: newId(), name, image });
    } },
    removePerson: { fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('People are locked once the game starts');
      me.people = me.people.filter((e) => e.id !== a.personId);
    } },
    kick: { host: true, fn(room, me, a) {
      if (a.playerId === me.id) throw new GameError('You can\u2019t kick yourself');
      removePlayer(room, a.playerId);
    } },
    leave: { fn(room, me) {
      removePlayer(room, me.id);
    } },
    start: { host: true, fn(room) {
      if (room.stage !== 'lobby') throw new GameError('A game is already running');
      if (room.game === 'imposter') newImposterRound(room);
      else if (room.game === 'charades') startCharades(room);
      else if (room.game === 'hearts') startHearts(room);
      else startWhoami(room);
    } },
    toLobby: { host: true, fn(room) {
      backToLobby(room);
    } },

    // imposter
    peek: { fn(room, me) {
      const im = requireImposter(room);
      if (im.participants.includes(me.id) && !im.seen.includes(me.id)) im.seen.push(me.id);
    } },
    ready: { fn(room, me) {
      const im = requireImposter(room, ['cards']);
      if (!im.participants.includes(me.id)) throw new GameError('You\u2019ll get a card next round');
      if (!im.seen.includes(me.id)) throw new GameError('Peek at your card first');
      if (!im.ready.includes(me.id)) im.ready.push(me.id);
      maybeStartTalk(room);
    } },
    startTalk: { host: true, fn(room) {
      const im = requireImposter(room, ['cards']);
      im.step = 'talk';
    } },
    nextSpeaker: { host: true, fn(room) {
      const im = requireImposter(room, ['talk']);
      im.turn += 1;
    } },
    talkTimer: { host: true, fn(room) {
      const im = requireImposter(room, ['talk']);
      const t = im.timer;
      if (t.running) {
        t.remainingMs = Math.max(0, t.endsAt - now());
        t.running = false;
        t.endsAt = null;
        stopTimer(room, 'talk');
        return;
      }
      if (t.remainingMs <= 0) t.remainingMs = TALK_MS;
      t.running = true;
      t.endsAt = now() + t.remainingMs;
      setTimer(room, 'talk', t.remainingMs, () => {
        t.running = false;
        t.endsAt = null;
        t.remainingMs = 0;
      });
    } },
    reveal: { host: true, fn(room) {
      const im = requireImposter(room, ['cards', 'talk']);
      stopTimer(room, 'talk');
      im.timer.running = false;
      im.timer.endsAt = null;
      im.step = 'reveal';
    } },
    verdict: { host: true, fn(room, me, a) {
      const im = requireImposter(room, ['reveal']);
      if (im.verdict) throw new GameError('Already called');
      if (a.result !== 'caught' && a.result !== 'escaped') throw new GameError('Caught or got away?');
      im.verdict = a.result;
      if (a.result === 'caught') room.imposterScore.crew += 1;
      else room.imposterScore.imposters += 1;
    } },
    newRound: { host: true, fn(room) {
      requireImposter(room, ['reveal']);
      newImposterRound(room);
    } },

    // charades
    pickActor: { host: true, fn(room, me, a) {
      const ch = requireCharades(room, ['pick']);
      const p = room.players.find((x) => x.id === a.playerId);
      if (!p || p.team !== ch.teamTurn) throw new GameError('Pick someone from the team that\u2019s up');
      ch.actorId = p.id;
    } },
    startTurn: { host: true, fn(room) {
      const ch = requireCharades(room, ['pick']);
      if (!ch.actorId) throw new GameError('Pick who acts first');
      if (!hat(ch).length) throw new GameError('The hat is empty');
      ch.step = 'countdown';
      ch.countdownEndsAt = now() + COUNTDOWN_MS;
      setTimer(room, 'turn', COUNTDOWN_MS, () => beginAct(room));
    } },
    mark: { host: true, fn(room, me, a) {
      const ch = requireCharades(room, ['act']);
      const cur = ch.current;
      if (!cur || !cur.wordId) throw new GameError('No word on screen');
      if (a.result !== 'got' && a.result !== 'skip') throw new GameError('Got it or skip?');
      cur.log.push({ wordId: cur.wordId, text: cur.wordText, ok: a.result === 'got' });
      cur.wordId = null;
      cur.wordText = null;
      drawWord(room);
    } },
    endTurnNow: { host: true, fn(room) {
      requireCharades(room, ['act']);
      endTurn(room);
    } },
    fixCall: { host: true, fn(room, me, a) {
      const ch = requireCharades(room, ['summary']);
      const turn = ch.history[ch.history.length - 1];
      const entry = turn && turn.log[clampInt(a.index, 0, 999, -1)];
      if (!entry) throw new GameError('No such word');
      entry.ok = !entry.ok;
    } },
    nextTurn: { host: true, fn(room) {
      const ch = requireCharades(room, ['summary']);
      if (!hat(ch).length) {
        ch.step = 'over';
        return;
      }
      ch.teamTurn = (ch.teamTurn + 1) % room.settings.teamCount;
      ch.actorId = null;
      ch.step = 'pick';
    } },
    endGame: { host: true, fn(room) {
      const ch = requireCharades(room, ['pick', 'summary']);
      ch.step = 'over';
      ch.actorId = null;
    } },
    rematch: { host: true, fn(room) {
      const ch = requireCharades(room, ['over']);
      ch.history = [];
      ch.teamTurn = 0;
      ch.actorId = null;
      ch.step = 'pick';
    } },

    // 3 of Hearts
    draw: { fn(room, me, a) {
      const he = requireHearts(room, ['draw']);
      if (currentDrawer(he) !== me.id) throw new GameError('Wait for your turn');
      const index = clampInt(a.index, 0, he.deck.length - 1, -1);
      if (index < 0 || he.flipped[index]) throw new GameError('Pick a card that\u2019s still face down');
      he.flipped[index] = me.id;
      he.lastIndex = index;
      const card = he.deck[index];
      if (card.rank === '3' && card.suit === 'H') {
        he.step = 'done';
        he.winnerId = me.id;
        room.heartsWins[me.id] = (room.heartsWins[me.id] || 0) + 1;
      } else {
        he.turn += 1;
      }
    } },
    skipDrawer: { host: true, fn(room) {
      const he = requireHearts(room, ['draw']);
      he.turn += 1;
    } },
    heartsAgain: { host: true, fn(room) {
      requireHearts(room, ['done']);
      startHearts(room);
    } },

    // Guess Who
    gotIt: { fn(room, me) {
      const wa = requireWhoami(room);
      if (!wa.assign[me.id]) throw new GameError('You\u2019re not in this round');
      if (!wa.solved.includes(me.id)) wa.solved.push(me.id);
    } },
    revealAll: { host: true, fn(room) {
      const wa = requireWhoami(room);
      wa.revealAll = true;
    } },
    whoAgain: { host: true, fn(room) {
      requireWhoami(room);
      startWhoami(room);
    } },
  };

  function act(token, action) {
    const { room, player } = resolve(token);
    const type = action && action.type;
    const handler = Object.prototype.hasOwnProperty.call(HANDLERS, type) ? HANDLERS[type] : null;
    if (!handler) throw new GameError('Unknown action');
    if (handler.host && room.hostId !== player.id) throw new GameError('Only the host can do that', 403);
    handler.fn(room, player, action || {});
    if (rooms.get(room.code) === room) {
      touch(room);
      onChange(room.code);
    }
  }

  // ---------- pictures (Guess Who) ----------

  // A phone may load a picture it added itself, or one assigned to someone else.
  // Its own assigned picture stays hidden until it guesses it or the host reveals all.
  function image(token, code, entryId) {
    const { room, player } = resolve(token);
    if (room.code !== String(code || '').toUpperCase()) throw new GameError('Wrong room', 403);
    const own = player.people.find((e) => e.id === entryId);
    if (own && own.image) return own.image;
    const wa = room.stage === 'whoami' ? room.whoami : null;
    const entry = wa && wa.entries.find((e) => e.id === entryId);
    if (!entry || !entry.image) throw new GameError('No such picture', 404);
    if (entry.by === player.id) return entry.image;
    const holder = Object.keys(wa.assign).find((pid) => wa.assign[pid] === entryId);
    if (!holder) throw new GameError('No such picture', 404);
    if (holder === player.id && !wa.solved.includes(player.id) && !wa.revealAll) throw new GameError('Nice try! That one is yours to guess.', 403);
    return entry.image;
  }

  // ---------- connections ----------

  function connect(token) {
    const { room, player } = resolve(token);
    player.connections += 1;
    touch(room);
    onChange(room.code);
    return { code: room.code, playerId: player.id };
  }

  function disconnect(code, playerId) {
    const room = findRoom(code);
    const player = room && room.players.find((p) => p.id === playerId);
    if (!player) return;
    player.connections = Math.max(0, player.connections - 1);
    touch(room);
    onChange(room.code);
  }

  function sweep() {
    const cutoff = now() - IDLE_ROOM_MS;
    for (const room of Array.from(rooms.values())) {
      const live = room.players.some((p) => p.connections > 0);
      if (!live && room.touchedAt < cutoff) deleteRoom(room);
    }
  }

  // ---------- what each phone sees ----------

  function view(code, playerId) {
    const room = findRoom(code);
    if (!room) return null;
    const me = room.players.find((p) => p.id === playerId);
    if (!me) return null;
    const isHost = room.hostId === me.id;
    const exists = new Set(room.players.map((p) => p.id));

    const out = {
      serverNow: now(),
      me: { id: me.id, name: me.name, isHost },
      room: {
        code: room.code,
        hostId: room.hostId,
        game: room.game,
        stage: room.stage,
        settings: { ...room.settings, maxImposters: Math.max(1, Math.floor((room.players.length - 1) / 2)) },
        players: room.players.map((p) => ({
          id: p.id, name: p.name, vibe: p.vibe, color: p.color, team: p.team,
          connected: p.connections > 0, isHost: p.id === room.hostId, wordCount: p.words.length, peopleCount: p.people.length,
        })),
        teams: TEAMS.slice(0, room.settings.teamCount).map((t, i) => ({
          ...t, index: i, members: room.players.filter((p) => p.team === i).map((p) => p.id),
        })),
        hatCount: room.players.reduce((n, p) => n + p.words.length, 0),
        myWords: me.words.map((w) => ({ id: w.id, text: w.text })),
        wordsPerPlayer: WORDS_PER_PLAYER,
        poolCount: room.players.reduce((n, p) => n + p.people.length, 0),
        myPeople: me.people.map(entryView),
        peoplePerPlayer: PEOPLE_PER_PLAYER,
        imposterScore: { ...room.imposterScore },
        heartsWins: { ...room.heartsWins },
      },
      imposter: null,
      charades: null,
      hearts: null,
      whoami: null,
    };

    const im = room.imposter;
    if (room.stage === 'imposter' && im) {
      const playing = im.participants.includes(me.id);
      const isImp = im.imposters.includes(me.id);
      out.imposter = {
        round: im.round,
        step: im.step,
        playing,
        role: playing ? (isImp ? 'imposter' : 'word') : null,
        word: playing && !isImp ? im.word : null,
        category: playing ? im.category : null,
        imposterCount: im.imposters.length,
        participants: im.participants.filter((id) => exists.has(id)),
        seen: im.seen.slice(),
        ready: im.ready.slice(),
        order: im.order.filter((id) => exists.has(id)),
        turn: im.turn,
        timer: { running: im.timer.running, endsAt: im.timer.endsAt, remainingMs: im.timer.remainingMs, totalMs: TALK_MS },
        reveal: im.step === 'reveal' ? { imposters: im.imposters.slice(), word: im.word, category: im.category } : null,
        verdict: im.verdict,
      };
    }

    const ch = room.charades;
    if (room.stage === 'charades' && ch) {
      const seesWord = ch.step === 'act' && (ch.actorId === me.id || isHost);
      const last = ch.history[ch.history.length - 1];
      let best = null;
      for (const turn of ch.history) {
        const pts = turn.log.reduce((n, e) => n + (e.ok ? 1 : -1), 0);
        if (!best || pts > best.points) best = { actorId: turn.actorId, team: turn.team, points: pts };
      }
      out.charades = {
        step: ch.step,
        teamTurn: ch.teamTurn,
        actorId: ch.actorId,
        countdownEndsAt: ch.countdownEndsAt,
        endsAt: ch.endsAt,
        turnSeconds: room.settings.turnSeconds,
        scores: scores(room),
        hatCount: hat(ch).length,
        wordsLeft: wordsLeft(ch),
        totalWords: ch.words.length,
        word: seesWord && ch.current ? ch.current.wordText : null,
        live: ch.step === 'act' && ch.current ? {
          got: ch.current.log.filter((e) => e.ok).length,
          skipped: ch.current.log.filter((e) => !e.ok).length,
          wordNumber: ch.current.log.length + 1,
        } : null,
        lastTurn: last ? { team: last.team, actorId: last.actorId, log: last.log.map((e) => ({ word: e.text, ok: e.ok })) } : null,
        turnsPlayed: ch.history.length,
        best,
      };
    }

    const he = room.hearts;
    if (room.stage === 'hearts' && he) {
      out.hearts = {
        round: he.round,
        step: he.step,
        playing: he.order.includes(me.id),
        order: he.order.filter((id) => exists.has(id)),
        current: currentDrawer(he),
        winnerId: he.winnerId,
        lastIndex: he.lastIndex,
        deckSize: he.deck.length,
        drawn: Object.keys(he.flipped).length,
        // Face-down cards carry no rank or suit, so nobody can peek at where the 3 is.
        cards: he.deck.map((c, i) => (he.flipped[i] ? { i, rank: c.rank, suit: c.suit, by: he.flipped[i] } : { i })),
      };
    }

    const wa = room.whoami;
    if (room.stage === 'whoami' && wa) {
      const byId = new Map(wa.entries.map((e) => [e.id, e]));
      const mine = wa.assign[me.id];
      const iKnow = !mine || wa.revealAll || wa.solved.includes(me.id);
      out.whoami = {
        round: wa.round,
        playing: !!mine,
        revealAll: wa.revealAll,
        solved: wa.solved.filter((id) => exists.has(id)),
        me: mine ? (iKnow ? entryView(byId.get(mine)) : { hidden: true }) : null,
        others: room.players
          .filter((p) => p.id !== me.id && wa.assign[p.id])
          .map((p) => ({ playerId: p.id, person: entryView(byId.get(wa.assign[p.id])), addedByMe: byId.get(wa.assign[p.id]).by === me.id })),
      };
    }
    return out;
  }

  return {
    createRoom, joinRoom, roomInfo, act, connect, disconnect, view, sweep, resolve, image,
    _rooms: rooms,
    _assignPeople: assignPeople,
  };
}

module.exports = { createStore, GameError, TEAMS, GAMES, MAX_PLAYERS, WORDS_PER_PLAYER, PEOPLE_PER_PLAYER, TALK_MS, COUNTDOWN_MS };
