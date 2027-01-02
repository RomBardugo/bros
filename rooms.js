'use strict';

const crypto = require('crypto');
const { ALL_WORDS, CHARADES_WORDS } = require('./words');
const { ALL_QUESTIONS, CATEGORIES, ADULT: ADULT_CAT } = require('./questions');
const { ALL_MISSIONS, TIERS } = require('./missions');
const { ALL_PROMPTS, CATEGORIES: SCALE_CATEGORIES } = require('./scale-prompts');
const { nextBotAction, WAIT: BOT_WAIT, BOT_NAMES } = require('./bots');
const { CHARACTERS } = require('./characters');
const CHARACTER_IDS = new Set(CHARACTERS.map((c) => c.id));

// No cap on how many bros a room holds. There used to be one at 12; the owner took it
// off, so anyone who turns up gets in. Three things had to give way with it, and all
// three are below: characters repeat once the 21 run out, the 3 of Hearts deck takes
// more than one pack, and Number Scale widens its range rather than hand two bros the
// same number. What is left is the room getting long to scroll, which is a screen
// problem, not a rule.
const MAX_NAME = 14;
const MAX_WORD = 30;
const MAX_PERSON = 24;
const MAX_NOTE = 80;
const MAX_NOTES = 40;
const NOTE_ANSWERS = ['yes', 'no', 'maybe'];
const WORDS_PER_PLAYER = 5;     // what the hat is stocked to, not a limit on anyone
const WORDS_HARD_CAP = 200;     // a runaway client guard, not a rule: nobody types 200
const HAT_FLOOR = 6;            // keep this many playable words in front of each team
const PEOPLE_PER_PLAYER = 5;
const MAX_IMAGE_BYTES = 250 * 1024;
const TALK_PER_PLAYER_MS = 15000; // talk time is 15 seconds for every bro still in
const LANGS = ['en', 'he'];
const COUNTDOWN_MS = 3000;
const TURN_CHOICES = [30, 45, 60, 90];
const LIKELY_ROUND_CHOICES = [5, 10, 15, 20];
const LIKELY_SECOND_CHOICES = [10, 15, 30];
const LIKELY_REVEAL_MS = 8000; // the reveal moves on by itself after this
const LIKELY_CATS = ['Mixed'].concat(CATEGORIES);
const MAX_QUESTION = 90;
// 1,000 a question: half for being right, half for how much clock was left. Being
// right is worth more than being quick, so a fast guess never beats a slow answer.
const IDLE_ROOM_MS = 6 * 60 * 60 * 1000;
const CODE_CHARS = '0123456789';
// The demo room. Type this code instead of a real one and you get a room of your
// own with four mock bros already in it, so every game can be played and watched
// start to finish on one phone. newCode() never hands it out, so it can never
// collide with a real room.
const DEMO_CODE = '0000';
const DEMO_BOTS = 4;        // what a fresh demo starts with
// As many mock bros as there are characters to go round, so no two of them turn up
// wearing the same face. The owner can have fewer; there is no reason to want more.
const DEMO_BOTS_MAX = 20;
// Slow on purpose: the demo exists to be watched. Faster than this and a round is
// over before the owner has read the screen.
const BOT_MIN_MS = 1100;
const BOT_MAX_MS = 2400;
// After this many ticks with nothing to do, the bots stop scheduling. Otherwise the
// loop would touch() the room for ever, keep it out of the sweep and broadcast to
// nobody. Any action from the human wakes them again.
const BOT_IDLE_STOP = 3;
// How long a demo has to sit with nobody watching before the next person to type the
// code gets a fresh one instead of whatever was left half-played.
const DEMO_STALE_MS = 45 * 1000;
const GAMES = ['imposter', 'charades', 'hearts', 'whoami', 'likely', 'gotcha', 'scale'];

const GOTCHA_UNDO_MS = 5000;        // the misclick window, before anything is final
const GOTCHA_COOLDOWNS = [0, 180, 300];  // seconds a caught bro waits for the next one
const SCALE_EXACT = 10;         // dead on
const SCALE_NEAR = 5;           // one place out
const SCALE_PERFECT = 15;       // everyone else exactly right
const SCALE_CLUE_MAX = 80;
// The host starts this when the room has stopped talking, not when the round opens:
// Number Scale is a companion game and the answers happen out loud, at their own pace.
const SCALE_CLOCK_MS = 30 * 1000;
// A closed list, and the server holds it. The room is reacting to each other's
// answers, which is a thing every phone shows to every other phone: an open text
// field there would be an unmoderated message board with the room's name on it.
const SCALE_REACTIONS = ['\u{1F602}', '\u{1F525}', '\u{1F480}', '\u{1F92F}', '\u{1F928}'];
const SUITS = ['H', 'D', 'C', 'S'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const AVATAR_COLORS = ['#FFD23F', '#3FD08A', '#6F93FF', '#FF8FC7', '#B78BFF', '#FF5A36', '#5ED6E8', '#FFA94D', '#C3E66E', '#F27BBD', '#9BB0FF', '#FFE08A'];
const TEAMS = [
  { name: 'Red Bros', color: '#F2614C', ink: '#2E211E' },
  { name: 'Blue Bros', color: '#4A97E8', ink: '#2E211E' },
  { name: 'Green Bros', color: '#5CCBA6', ink: '#2E211E' },
  { name: 'Yellow Bros', color: '#F4AC36', ink: '#2E211E' },
];

class GameError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Unique secret numbers for one round of Number Scale.
//
// Spacing them out is the whole trick. Two people on 51 and 52 cannot be ordered by
// anyone, however good their answers were, so the round stops being a game of reading
// people and becomes a coin toss. We ask for a gap and relax it only if the range is
// genuinely too tight to hold one.
function drawNumbers(count, max, rnd) {
  const rand = rnd || Math.random;
  const gaps = max >= 100 ? [5, 3, 1] : [1];
  for (const gap of gaps) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const picked = [];
      let ok = true;
      for (let i = 0; i < count; i++) {
        let found = null;
        for (let tries = 0; tries < 80 && found == null; tries++) {
          const n = 1 + Math.floor(rand() * max);
          if (picked.every((v) => Math.abs(v - n) >= gap)) found = n;
        }
        if (found == null) { ok = false; break; }
        picked.push(found);
      }
      if (ok && picked.length === count) return picked;
    }
  }
  // Last resort: a clean spread across the range. Never return a short list.
  const step = Math.max(1, Math.floor(max / Math.max(1, count)));
  const out = [];
  for (let i = 0; i < count; i++) out.push(Math.min(max, 1 + i * step));
  return out;
}

// What one bro's ordering was worth.
//
// A player is not scored on where they put themselves: they know their own number, so
// it would be free marks and would scale with nothing. Exact placing pays most, one
// out still pays, and getting everyone else exactly right pays a bonus on top.
function scoreGuess(guess, truth, meId) {
  const rankOf = (list) => {
    const m = new Map();
    list.forEach((id, i) => m.set(id, i));
    return m;
  };
  const g = rankOf(guess);
  const t = rankOf(truth);
  let points = 0;
  let error = 0;
  let exact = 0;
  let judged = 0;
  for (const id of truth) {
    if (id === meId) continue;
    if (!g.has(id)) continue;
    judged += 1;
    const diff = Math.abs(g.get(id) - t.get(id));
    error += diff;
    if (diff === 0) { points += SCALE_EXACT; exact += 1; } else if (diff === 1) points += SCALE_NEAR;
  }
  if (judged > 0 && exact === judged) points += SCALE_PERFECT;
  return { points, error, exact, judged };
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
  // Where a crash inside a game clock is reported. It must never throw itself.
  const onError = opts.onError || ((err, where) => {
    try { console.error('[timer] ' + JSON.stringify(where) + ' ' + ((err && err.stack) || err)); } catch (e) { /* nothing left to do */ }
  });
  // Counting hook. Called with a name and plain numbers only, never a name, a room
  // code or anything a player typed. Left out, nothing is counted.
  const onEvent = opts.onEvent || (() => {});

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
      if (code !== DEMO_CODE && !rooms.has(code)) return code;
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

  // True while somebody in the room could still pick a character nobody else has.
  // Once the 21 are gone the rule has to relax: turning a bro away at the door is a
  // worse answer than two of them wearing the same face, and every character carries
  // its player's name anyway.
  function charactersLeft(room) {
    return room.players.length < CHARACTER_IDS.size;
  }

  function addPlayer(room, rawName, vibe, character) {
    const name = cleanText(rawName, MAX_NAME);
    if (!name) throw new GameError('Write your name first');
    if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      throw new GameError('Someone here already has that name. Try another!', 409);
    }
    let picked = null;
    if (character != null && character !== '') {
      picked = String(character);
      if (!CHARACTER_IDS.has(picked)) throw new GameError('Pick a character from the list');
      const holder = room.players.find((p) => p.character === picked);
      if (holder && charactersLeft(room)) throw new GameError(`${holder.name} has it. Pick another one!`, 409);
    }
    const used = new Set(room.players.map((p) => p.color));
    const color = AVATAR_COLORS.find((c) => !used.has(c)) || AVATAR_COLORS[room.players.length % AVATAR_COLORS.length];
    const player = {
      id: newId(),
      token: newToken(),
      name,
      vibe: clampInt(vibe, 0, 3, 0),
      color,
      character: picked, // picked on the "Pick your look" screen; one player per character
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

  function createRoom(name, vibe, lang, character, fixedCode) {
    const code = fixedCode || newCode();
    const room = {
      code,
      hostId: null,
      game: 'imposter',
      stage: 'lobby',
      settings: { imposters: 1, teamCount: 2, turnSeconds: 60, deck: 'full', decks: 1, table: 'messy',
        likelyRounds: 10, likelyCat: 'Mixed', likelySelf: false, likelyVoters: true, likelySeconds: 15,
        gotchaTokens: 1, gotchaRerolls: 1, gotchaCooldown: 0,
        gotchaRevealNow: true, gotchaFinalRefresh: false,
        scaleMax: 100, scaleCats: [], scaleScoring: true,
        lang: LANGS.includes(lang) ? lang : 'en' },
      players: [],
      // Bros who tapped "sit this one out". They stay in the room and in the player
      // list; they are simply not in the running game. Cleared at the lobby.
      satOut: new Set(),
      imposter: null,
      imposterScore: { crew: 0, imposters: 0 },
      usedWordKeys: new Set(),
      usedQuestionIds: new Set(),
      usedMissionIds: new Set(),
      usedPromptIds: new Set(),
      playStart: null, playGame: null, playPlayers: 0, lastGame: null,
      charades: null,
      hearts: null,
      heartsWins: {},
      whoami: null,
      likely: null,
      gotcha: null,
      scale: null,
      timers: {},
      touchedAt: now(),
    };
    room.demo = code === DEMO_CODE; // mock bros, and nothing counted in the stats
    rooms.set(code, room);
    let player;
    try {
      player = addPlayer(room, name, vibe, character);
    } catch (err) {
      rooms.delete(code);
      throw err;
    }
    room.hostId = player.id;
    if (room.demo) {
      room.botIdle = 0;
      addBots(room, DEMO_BOTS);
      scheduleBots(room);
    }
    if (!room.demo) onEvent('room_created', { lang: room.settings.lang });
    return { room, player };
  }

  // ---------- the demo room ----------

  // Four mock bros, each a perfectly ordinary player: own id, own token, own
  // character. Everything downstream - view(), the turn order, the sat-out
  // allowlist - treats them as people, which is what makes the demo worth having.
  function addBots(room, howMany) {
    const taken = new Set(room.players.map((p) => p.character));
    // From the end of the list. A second phone joining the demo should still find
    // the characters at the top free - those are the ones a person reaches for.
    const free = CHARACTERS.map((c) => c.id).filter((id) => !taken.has(id)).reverse();
    let made = 0;
    for (let i = 0; made < howMany && i < free.length; i++) {
      let name = BOT_NAMES[i % BOT_NAMES.length];
      let n = 1;
      while (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) name = BOT_NAMES[i % BOT_NAMES.length] + ' ' + ++n;
      const bot = addPlayer(room, name, i % 4, free[i]);
      bot.bot = true;
      bot.connections = 1; // so the room never reads as empty and gets swept mid-demo
      made++;
    }
    return made;
  }

  function botsIn(room) {
    return room.players.filter((p) => p.bot);
  }

  // How many mock bros the demo may hold: whatever is left of the room once the real
  // phones in it are counted. The cap is the room's own, not a second one.
  function botRoom(room) {
    return Math.max(0, Math.min(DEMO_BOTS_MAX, CHARACTER_IDS.size - humansIn(room).length));
  }

  function humansIn(room) {
    return room.players.filter((p) => !p.bot);
  }

  // Somebody with a phone actually open on the room. Not the same as a human being in
  // it: a locked phone or a closed tab leaves the player behind with no stream.
  function watching(room) {
    return humansIn(room).filter((p) => p.connections > 0);
  }

  // One bot acts per tick, not all four at once: a room where everything happens in
  // the same instant is unreadable, and the owner is here to read it.
  // 'acted' | 'waiting' | 'idle'. Only 'idle' - not one bot with anything left to do
  // - may stop the loop. A bot that is biding its time still counts as busy.
  //
  // One bot a tick reads best in a small room: you see who did what. In a room of
  // twenty it is unwatchable - twenty bros would take half a minute to each write one
  // clue, with the owner staring at a waiting screen - so a bigger room moves more of
  // them at once, while keeping the tick itself slow enough to follow.
  function botStep(room) {
    const ids = playing(room).map((p) => p.id);
    const all = botsIn(room);
    const budget = Math.max(1, Math.ceil(all.length / 4));
    let moved = 0;
    let busy = false;
    for (const bot of shuffle(all)) {
      let move = null;
      try {
        move = nextBotAction(room, bot, ids, random);
      } catch (err) {
        onError(err, { room: room.code, bot: bot.name });
        continue;
      }
      if (!move) continue;
      if (move === BOT_WAIT) { busy = true; continue; }
      try {
        act(bot.token, move);
        if (++moved >= budget) return 'acted';
        busy = true;
      } catch (err) {
        // The room moved on between deciding and acting, or the move was never
        // allowed. Either way it is the server's job to say no; try the next bro.
        if (!(err instanceof GameError)) onError(err, { room: room.code, bot: bot.name });
        busy = true;
      }
    }
    if (moved) return 'acted';
    return busy ? 'waiting' : 'idle';
  }

  function scheduleBots(room) {
    if (!room.demo || rooms.get(room.code) !== room) return;
    if (!watching(room).length) return;        // nobody has it open; wait to be woken
    if (room.botIdle >= BOT_IDLE_STOP) return; // nothing to do; wait to be woken
    const wait = BOT_MIN_MS + randInt(BOT_MAX_MS - BOT_MIN_MS);
    setTimer(room, 'bots', wait, () => {
      room.botIdle = botStep(room) === 'idle' ? (room.botIdle || 0) + 1 : 0;
      scheduleBots(room);
    });
  }

  // Anything a human does in a demo room gives the bots something to answer.
  function wakeBots(room) {
    if (!room.demo) return;
    room.botIdle = 0;
    if (!room.timers.bots) scheduleBots(room);
  }

  function joinRoom(code, name, vibe, character, lang) {
    // The demo room is made the moment somebody asks for it, in whichever language
    // they chose on the join screen, and the one who asks is its host. A second
    // phone typing 0000 joins the same demo rather than starting a new one.
    if (String(code || '').trim() === DEMO_CODE) {
      const old = findRoom(DEMO_CODE);
      // Nobody watching and nothing happening for a while: that demo was walked away
      // from. Rejoining it would drop the owner into a game whose roles were dealt
      // without them, as a sixth bro, next to the player they used to be. Start over.
      if (old && !watching(old).length && now() - old.touchedAt > DEMO_STALE_MS) {
        deleteRoom(old);
      }
      if (!findRoom(DEMO_CODE)) return createRoom(name, vibe, lang, character, DEMO_CODE);
    }
    const room = getRoom(code);
    const player = addPlayer(room, name, vibe, character);
    if (!room.demo) onEvent('joined', { players: room.players.length });
    touch(room);
    onChange(room.code);
    return { room, player };
  }

  function roomInfo(code) {
    const room = findRoom(code);
    // No lang: the demo takes the language the phone is already showing, instead of
    // locking it to whatever the last demo happened to use.
    if (!room && String(code || '').trim() === DEMO_CODE) {
      return { exists: true, code: DEMO_CODE, demo: true, players: 0, full: false, taken: [] };
    }
    if (!room) return { exists: false };
    return { exists: true, code: room.code, demo: !!room.demo, lang: room.settings.lang, players: room.players.length, full: false, // kept so an older page still understands the answer; no room is ever full now game: room.game, stage: room.stage,
      // who has which character, so "Pick your look" can gray them out before joining
      taken: room.players.filter((p) => p.character).map((p) => ({ character: p.character, name: p.name })) };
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
      // A game clock runs outside any request, so nothing is there to catch a throw:
      // one bad round in one room used to take the process down and with it every
      // other room in the building. The room that broke stops; the rest play on.
      try {
        fn();
      } catch (err) {
        onError(err, { room: room.code, timer: name });
      }
      touch(room);
      onChange(room.code);
    }, ms);
  }

  function deleteRoom(room) {
    endPlay(room, room.touchedAt);
    if (!room.demo) onEvent('room_closed', {});
    stopAllTimers(room);
    for (const p of room.players) tokens.delete(p.token);
    rooms.delete(room.code);
  }

  // Pull one bro out of whatever is being played, leaving the room itself alone.
  // Shared by leaving the room and by sitting a game out, so the two cannot drift
  // apart: every game has to cope with a player vanishing mid-round either way.
  function dropFromGame(room, playerId) {
    const im = room.imposter;
    if (im) {
      im.participants = im.participants.filter((id) => id !== playerId);
      im.order = im.order.filter((id) => id !== playerId);
      im.seen = im.seen.filter((id) => id !== playerId);
      im.alive = im.alive.filter((id) => id !== playerId);
      delete im.votes[playerId];
      for (const voter of Object.keys(im.votes)) if (im.votes[voter] === playerId) delete im.votes[voter];
      if (im.turn >= im.order.length) im.turn = 0;
      if (im.guesses) delete im.guesses[playerId];
      maybeStartTalk(room);
      if (im.step === 'guess') checkGuessDone(room);
      else if (!checkImposterEnd(room)) maybeCountVotes(room);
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
    if (ch && ch.step === 'pick' && !ch.actorId) ch.actorId = nextActor(room);
    const he = room.hearts;
    if (he) {
      const current = currentDrawer(he);
      he.order = he.order.filter((id) => id !== playerId);
      if (he.order.length) {
        const keep = current && current !== playerId ? he.order.indexOf(current) : -1;
        he.turn = keep >= 0 ? keep : he.turn % he.order.length;
      } else he.turn = 0;
    }
    const gt = room.gotcha;
    if (gt && gt.step === 'play') {
      delete gt.active[playerId];
      stopTimer(room, 'gotchaCool:' + playerId);
      // Their pending move, if any, can never settle now: drop it rather than let it
      // crown a bro who has left the game.
      if (gt.feed[0] && gt.feed[0].actorId === playerId && gt.feed[0].undoUntil) gt.feed.shift();
      if (!playing(room).length) finishGotcha(room);
    }
    const sc = room.scale;
    if (sc) {
      delete sc.numbers[playerId];
      delete sc.clues[playerId];
      delete sc.locked[playerId];
      delete sc.orders[playerId];
      // Everyone else ordered a line this bro was standing in. Take them out of the
      // guesses too, or the scoring compares against a line that no longer exists.
      for (const id of Object.keys(sc.orders)) sc.orders[id] = sc.orders[id].filter((x) => x !== playerId);
      for (const id of Object.keys(sc.shown)) sc.shown[id] = sc.shown[id].filter((x) => x !== playerId);
      // Out of the round as well as out of the room, or the step never closes: it would
      // sit waiting on a clue or a lock from somebody who is not here to give one.
      sc.dealt = sc.dealt.filter((id) => id !== playerId);
      sc.line = sc.line.filter((id) => id !== playerId);
      delete sc.reactions[playerId];
      for (const id of Object.keys(sc.reactions)) {
        for (const e of Object.keys(sc.reactions[id])) {
          sc.reactions[id][e] = sc.reactions[id][e].filter((x) => x !== playerId);
          if (!sc.reactions[id][e].length) delete sc.reactions[id][e];
        }
      }
      if (playing(room).length < 3 && sc.step !== 'over') { sc.step = 'over'; endPlay(room); }
      else if (sc.step === 'clues') maybeCloseClues(room);
      else if (sc.step === 'order') maybeCloseOrdering(room);
    }
    const lk = room.likely;
    if (lk) {
      delete lk.votes[playerId];
      for (const voter of Object.keys(lk.votes)) if (lk.votes[voter] === playerId) delete lk.votes[voter];
      if (playing(room).length < 2 && lk.step !== 'over') finishLikely(room);
      else maybeRevealLikely(room);
    }
    const wa = room.whoami;
    if (wa) {
      delete wa.assign[playerId];
      delete wa.notes[playerId];
      wa.solved = wa.solved.filter((id) => id !== playerId);
      checkWhoDone(room);
    }
  }

  // Hand the room to someone else. A bro who is sitting the game out cannot drive it
  // from the waiting screen, so an active, connected player comes first.
  function passHost(room) {
    if (!room.players.length) return;
    const live = playing(room);
    const next = live.find((p) => p.connections > 0) || live[0]
      || room.players.find((p) => p.connections > 0) || room.players[0];
    room.hostId = next.id;
  }

  // Everyone still in the running game. Game logic must count these and never
  // room.players, or it sits waiting for a vote from someone who has bowed out.
  function playing(room) {
    return room.players.filter((p) => !room.satOut.has(p.id));
  }

  function removePlayer(room, playerId) {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx < 0) return;
    const [player] = room.players.splice(idx, 1);
    tokens.delete(player.token);
    // A demo with nobody watching is four bots playing to an empty room. Close it,
    // so the next person to type the code gets a clean one rather than a half-played
    // game with a dead host.
    if (!room.players.length || (room.demo && !humansIn(room).length)) {
      deleteRoom(room);
      return;
    }
    room.satOut.delete(playerId);
    if (room.hostId === playerId) passHost(room);
    dropFromGame(room, playerId);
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
      wordHe: secret.wordHe,
      category: secret.category,
      categoryHe: secret.categoryHe,
      seen: [],
      order,
      turn: 0,
      timer: { running: false, endsAt: null, remainingMs: TALK_PER_PLAYER_MS * ids.length },
      alive: ids.slice(), // still in the game
      out: [], // { id, wasImposter } in the order they were voted out
      votes: {}, // voterId -> targetId, everyone sees them live
      result: null, // last vote: { outId, wasImposter, tie, tally, votes }
      winner: null, // 'crew' | 'imposters'
      guesses: {}, // imposterId -> { text, ok }: an uncaught imposter's last shot at the word
      guessedBy: null, // the imposter who named the word
      voteRound: 0,
    };
  }

  // The talk starts by itself once every player has peeked at their card.
  function maybeStartTalk(room) {
    const im = room.imposter;
    if (!im || im.step !== 'cards') return;
    if (im.participants.length && im.participants.every((id) => im.seen.includes(id))) im.step = 'talk';
  }

  // 15 seconds per bro still in, so the clock shrinks as bros get voted out.
  function talkMs(im) {
    return TALK_PER_PLAYER_MS * Math.max(1, im.alive.length);
  }

  function resetTalk(room) {
    const im = room.imposter;
    stopTimer(room, 'talk');
    im.timer = { running: false, endsAt: null, remainingMs: talkMs(im) };
    im.order = im.order.filter((id) => im.alive.includes(id));
    im.turn = 0;
  }

  // The crew wins when every imposter is out. Once the imposters are as many as the crew left,
  // they got away, and get one shot each at typing the word: right wins it, wrong hands it to the crew.
  function checkImposterEnd(room) {
    const im = room.imposter;
    if (!im || im.winner) return false;
    if (im.step === 'guess') return true;
    const impsAlive = im.alive.filter((id) => im.imposters.includes(id)).length;
    const crewAlive = im.alive.length - impsAlive;
    if (impsAlive === 0) {
      finishImposter(room, 'crew');
      return true;
    }
    if (impsAlive >= crewAlive) {
      stopTimer(room, 'talk');
      im.timer.running = false;
      im.timer.endsAt = null;
      im.guesses = {};
      im.step = 'guess';
      return true;
    }
    return false;
  }

  function guessers(im) {
    return im.alive.filter((id) => im.imposters.includes(id));
  }

  function checkGuessDone(room) {
    const im = room.imposter;
    if (!im || im.step !== 'guess') return;
    const left = guessers(im);
    if (!left.length) return finishImposter(room, 'crew');
    if (left.some((id) => im.guesses[id] && im.guesses[id].ok)) return finishImposter(room, 'imposters');
    if (left.every((id) => im.guesses[id])) finishImposter(room, 'crew');
  }

  // Lenient match: case, spaces, punctuation, Hebrew vowel marks and final letters don't matter,
  // and one typo is fine in longer words.
  function normWord(s) {
    return String(s || '').toLowerCase().normalize('NFKD')
      .replace(/[\u0300-\u036f\u0591-\u05C7]/g, '')
      .replace(/[ךםןףץ]/g, (c) => ({ 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' }[c]))
      .replace(/^the\s+/, '')
      .replace(/[^\p{L}\p{N}]/gu, '');
  }
  function editDistance(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0];
      d[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const tmp = d[j];
        d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = tmp;
      }
    }
    return d[b.length];
  }
  function wordMatches(guess, im) {
    const g = normWord(guess);
    if (!g) return false;
    return [im.word, im.wordHe].filter(Boolean).map(normWord).some((w) => w === g || (w.length >= 5 && editDistance(w, g) <= 1));
  }

  function finishImposter(room, winner) {
    const im = room.imposter;
    im.winner = winner;
    im.step = 'over';
    stopTimer(room, 'talk');
    im.timer.running = false;
    im.timer.endsAt = null;
    if (winner === 'crew') room.imposterScore.crew += 1;
    else room.imposterScore.imposters += 1;
  }

  function maybeCountVotes(room) {
    const im = room.imposter;
    if (!im || im.step !== 'vote') return;
    if (!im.alive.length || !im.alive.every((id) => im.votes[id])) return;
    const counts = {};
    for (const voter of im.alive) {
      const target = im.votes[voter];
      if (im.alive.includes(target)) counts[target] = (counts[target] || 0) + 1;
    }
    const tally = Object.keys(counts).map((id) => ({ id, n: counts[id] })).sort((a, b) => b.n - a.n);
    const top = tally.length ? tally[0].n : 0;
    const leaders = tally.filter((t) => t.n === top);
    const votes = { ...im.votes };
    im.votes = {};
    if (leaders.length !== 1) {
      im.result = { outId: null, wasImposter: false, tie: true, tally, votes };
      im.step = 'result';
      return;
    }
    const outId = leaders[0].id;
    const wasImposter = im.imposters.includes(outId);
    im.alive = im.alive.filter((id) => id !== outId);
    im.out.push({ id: outId, wasImposter });
    im.result = { outId, wasImposter, tie: false, tally, votes };
    im.step = 'result';
    checkImposterEnd(room);
  }

  function requireImposter(room, step) {
    const im = room.imposter;
    if (room.stage !== 'imposter' || !im) throw new GameError('No Imposter round is running');
    if (step && !step.includes(im.step)) throw new GameError('Not right now');
    return im;
  }

  // ---------- Charades ----------

  // Every word the crew added, topped up with easy words so there are at least
  // 5 per player, and every team has enough words it didn't write itself.
  function charadesWords(room) {
    const all = [];
    for (const p of room.players) for (const w of p.words) all.push({ id: w.id, text: w.text, by: p.id });
    const teamOf = new Map(room.players.map((p) => [p.id, p.team]));
    const teams = [];
    for (let t = 0; t < room.settings.teamCount; t++) teams.push(room.players.filter((p) => p.team === t).length);
    const eligible = (t) => all.filter((w) => w.by == null || teamOf.get(w.by) !== t).length;
    const short = () => all.length < WORDS_PER_PLAYER * room.players.length || teams.some((size, t) => eligible(t) < WORDS_PER_PLAYER * Math.max(1, size));
    const taken = new Set(all.map((w) => w.text.toLowerCase()));
    const extra = shuffle(CHARADES_WORDS.filter(([en, he]) => !taken.has(en.toLowerCase()) && !taken.has(he)));
    while (short() && extra.length) {
      const [text, he] = extra.pop();
      all.push({ id: newId(), text, he, by: null });
    }
    return all;
  }

  // Keep playable words in front of a team. The hat used to be stocked once at the
  // start and the game ended when it emptied; now it refills, so a room plays for as
  // long as it wants to. The written-in words are always preferred: made-up ones only
  // ever top up what is short.
  function topUpWords(room, team) {
    const ch = room.charades;
    if (!ch) return;
    const t = team == null ? ch.teamTurn : team;
    if (hat(room, t).length >= HAT_FLOOR) return;
    const taken = new Set(ch.words.map((w) => w.text.toLowerCase()));
    const extra = shuffle(CHARADES_WORDS.filter(([en, he]) => !taken.has(en.toLowerCase()) && !taken.has(String(he).toLowerCase())));
    while (hat(room, t).length < HAT_FLOOR && extra.length) {
      const [text, he] = extra.pop();
      ch.words.push({ id: newId(), text, he, by: null });
    }
    // Pool exhausted: let the made-up words come round again rather than stop a game
    // that people are still enjoying. Words a bro wrote are never recycled.
    if (hat(room, t).length < HAT_FLOOR) {
      for (const w of ch.words) {
        if (w.by == null && ch.used.has(w.id)) ch.used.delete(w.id);
        if (hat(room, t).length >= HAT_FLOOR) break;
      }
    }
  }

  // Words this team may get: not used yet (guessed or skipped), and not written by anyone on it.
  function hat(room, team) {
    const ch = room.charades;
    const t = team == null ? ch.teamTurn : team;
    const mates = new Set(playing(room).filter((p) => p.team === t).map((p) => p.id));
    const live = ch.current && ch.current.wordId;
    return ch.words.filter((w) => !ch.used.has(w.id) && w.id !== live && !(w.by && mates.has(w.by)));
  }

  function wordsLeft(ch) {
    return ch.words.filter((w) => !ch.used.has(w.id)).length;
  }

  // Actors take turns in order inside each team.
  function nextActor(room) {
    const ch = room.charades;
    const members = playing(room).filter((p) => p.team === ch.teamTurn).map((p) => p.id);
    if (!members.length) return null;
    const i = ch.rotation[ch.teamTurn] || 0;
    return members[i % members.length];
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
    // 4+ bros: at least 2 per team. Smaller groups can play with 1 per team (everyone guesses).
    if (counts.some((c) => c < (room.players.length >= 4 ? 2 : 1))) throw new GameError(room.players.length >= 4 ? 'Every team needs at least 2 bros' : 'Every team needs a bro');
    const words = charadesWords(room);
    if (!words.length) throw new GameError('Drop some words in the hat first');
    room.stage = 'charades';
    room.charades = {
      step: 'pick',
      teamTurn: 0,
      actorId: null,
      words,
      used: new Set(),
      rotation: {},
      history: [],
      current: null,
      countdownEndsAt: null,
      endsAt: null,
    };
    room.charades.actorId = nextActor(room);
  }

  function drawWord(room) {
    const ch = room.charades;
    topUpWords(room);
    const pool = hat(room);
    if (!pool.length) {
      endTurn(room);
      return;
    }
    const pick = pool[randInt(pool.length)];
    ch.current.wordId = pick.id;
    ch.current.wordText = pick.text;
    ch.current.wordHe = pick.he || null;
  }

  function beginAct(room) {
    const ch = room.charades;
    if (!ch || ch.step !== 'countdown') return;
    ch.step = 'act';
    ch.countdownEndsAt = null;
    ch.endsAt = now() + room.settings.turnSeconds * 1000;
    ch.current = { wordId: null, wordText: null, wordHe: null, log: [] };
    setTimer(room, 'turn', room.settings.turnSeconds * 1000, () => endTurn(room));
    drawWord(room);
  }

  function endTurn(room) {
    const ch = room.charades;
    if (!ch || ch.step !== 'act') return;
    stopTimer(room, 'turn');
    ch.history.push({ team: ch.teamTurn, actorId: ch.actorId, log: ch.current ? ch.current.log : [] });
    ch.rotation[ch.teamTurn] = (ch.rotation[ch.teamTurn] || 0) + 1;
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

  // Only one 3 of hearts is ever on the table, however many decks are mixed in.
  function newDeck(room, size) {
    const others = [];
    for (const suit of SUITS) for (const rank of RANKS) if (!(rank === '3' && suit === 'H')) others.push({ rank, suit });
    if (room.settings.deck === 'full') {
      // The host picks how many packs, but a pack is 52 cards and a room can be
      // bigger than that now. Their number is a floor, not a ceiling: enough packs
      // go in that everybody gets a turn to draw.
      const packs = Math.max(room.settings.decks, Math.ceil(Math.max(0, size - 1) / others.length));
      let cards = [];
      for (let d = 0; d < packs; d++) cards = cards.concat(others.map((c) => ({ ...c })));
      return shuffle(cards.concat([{ rank: '3', suit: 'H' }]));
    }
    // One card each. A room bigger than a pack needs more than one pack: without this
    // the deck stopped at 52 and the bros at the end of the order never got to draw.
    const want = Math.max(0, size - 1);
    let pool = [];
    while (pool.length < want) pool = pool.concat(shuffle(others).map((c) => ({ ...c })));
    return shuffle(pool.slice(0, want).concat([{ rank: '3', suit: 'H' }]));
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
      seed: randInt(1e9),
      table: room.settings.table,
      moves: {}, // card index -> { fx, fy, z }: where the drawer dragged it on the messy pile
      top: 0,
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
      solved: [], // in the order they figured it out
      notes: {}, // playerId -> [{ id, q, a }], private
      revealAll: false,
      done: false,
    };
  }

  function checkWhoDone(room) {
    const wa = room.whoami;
    if (!wa || wa.done) return;
    const playing = room.players.map((p) => p.id).filter((id) => wa.assign[id]);
    if (playing.length && playing.every((id) => wa.solved.includes(id))) wa.done = true;
  }

  function requireWhoami(room) {
    const wa = room.whoami;
    if (room.stage !== 'whoami' || !wa) throw new GameError('No Guess Who game is running');
    return wa;
  }

  function entryView(e) {
    return e ? { id: e.id, name: e.name, hasImage: !!e.image } : null;
  }

  // Close the books on whatever was running, wherever the game ended: the host going
  // back, the last bro leaving, or the room being swept. Called more than once for one
  // game it counts once, because playStart is cleared here.
  // endedAt is when play actually stopped. For a room the host closed that is now;
  // for one nobody closed it is the last thing the room did, because a room is only
  // swept six hours later and that idle time was not play.
  function endPlay(room, endedAt) {
    if (!room.playStart) return;
    // A demo night is not a night. Nothing from it reaches /stats, or the owner's
    // own testing would be the busiest evening on the chart.
    if (room.demo) { room.playStart = null; room.playGame = null; return; }
    const stop = Math.max(room.playStart, Math.min(endedAt === undefined ? now() : endedAt, now()));
    onEvent('game_ended', {
      game: room.playGame,
      players: room.playPlayers,
      seconds: Math.round((stop - room.playStart) / 1000),
      // Against the night it was played, not the moment we noticed it was over. A
      // room nobody closed is only swept six hours later, which is the next morning
      // for an evening game, and those minutes belong to the evening.
      at: room.playStart,
    });
    room.playStart = null;
  }

  function backToLobby(room) {
    endPlay(room);
    stopAllTimers(room);
    room.stage = 'lobby';
    room.satOut.clear(); // a new game starts with everybody in
    room.imposter = null;
    room.charades = null;
    room.hearts = null;
    room.whoami = null;
    room.likely = null;
    room.gotcha = null;
    room.scale = null;
  }

  // ---------- Most Likely To ----------

  // Questions never repeat in a room until the chosen pool runs dry.
  function likelyPool(room) {
    const cat = room.likely.cat;
    // "Mixed" means everything except 18+. That one is never picked for you: the host
    // has to choose it by name.
    const all = cat === 'Mixed'
      ? ALL_QUESTIONS.filter((q) => q.category !== ADULT_CAT)
      : ALL_QUESTIONS.filter((q) => q.category === cat);
    const fresh = all.filter((q) => !room.usedQuestionIds.has(q.id));
    if (fresh.length) return fresh;
    room.usedQuestionIds.clear(); // the pool ran dry: start it over rather than stop the game
    return all;
  }

  function pickQuestion(room) {
    const pool = likelyPool(room);
    if (!pool.length) return null;
    const q = pool[randInt(pool.length)];
    room.usedQuestionIds.add(q.id);
    return { id: q.id, text: q.text, textHe: q.textHe, category: q.category, categoryHe: q.categoryHe };
  }

  function startLikely(room) {
    if (room.players.length < 2) throw new GameError('Most Likely To needs at least 2 bros');
    stopAllTimers(room);
    room.stage = 'likely';
    room.likely = {
      round: 0,
      rounds: room.settings.likelyRounds,
      seconds: room.settings.likelySeconds,
      allowSelf: room.settings.likelySelf,
      showVoters: room.settings.likelyVoters,
      cat: LIKELY_CATS.includes(room.settings.likelyCat) ? room.settings.likelyCat : 'Mixed',
      step: 'vote', // vote | reveal | over
      q: null,
      custom: false,
      votes: {}, // voterId -> targetId, kept secret until the reveal
      endsAt: null,
      result: null, // { tally, winners, votes, skipped }
      empty: 0, // rounds in a row that nobody voted in
      got: {}, // playerId -> votes collected all night
      gave: {}, // voterId -> { targetId: times } , for "the loyal one"
      odd: {}, // voterId -> times they went against the crowd
      cast: {}, // voterId -> votes cast all night
      duo: { both: 0, same: 0 }, // with 2 bros: rounds both voted in, and rounds they agreed on
      titles: null,
      skipped: 0,
    };
    newLikelyRound(room);
  }

  function newLikelyRound(room) {
    const lk = room.likely;
    stopTimer(room, 'likely');
    lk.round += 1;
    lk.step = 'vote';
    lk.votes = {};
    lk.result = null;
    lk.custom = false;
    lk.q = pickQuestion(room);
    startLikelyClock(room);
  }

  function startLikelyClock(room) {
    const lk = room.likely;
    lk.endsAt = now() + lk.seconds * 1000;
    setTimer(room, 'likely', lk.seconds * 1000, () => revealLikely(room));
  }

  // With 2 bros the only other pick is the other bro, so every round would be a 1-1 tie.
  // Voting for yourself is always on then, and the game becomes "do you two agree?".
  function selfVoteOn(room) {
    return room.likely.allowSelf || playing(room).length === 2;
  }

  function canVoteFor(room, voterId, targetId) {
    if (!room.players.some((p) => p.id === targetId)) return false;
    return selfVoteOn(room) || voterId !== targetId;
  }

  // Everyone in is in: no reason to sit out the rest of the clock.
  function maybeRevealLikely(room) {
    const lk = room.likely;
    if (!lk || lk.step !== 'vote') return;
    if (playing(room).every((p) => lk.votes[p.id])) revealLikely(room);
  }

  function revealLikely(room) {
    const lk = room.likely;
    if (!lk || lk.step !== 'vote') return;
    stopTimer(room, 'likely');
    const votes = {};
    for (const voter of Object.keys(lk.votes)) {
      if (room.players.some((p) => p.id === voter)) votes[voter] = lk.votes[voter];
    }
    const counts = new Map();
    for (const target of Object.values(votes)) counts.set(target, (counts.get(target) || 0) + 1);

    // Nobody voted: the round does not count, so run it again with a new question.
    if (!counts.size) {
      lk.skipped += 1;
      lk.empty += 1;
      if (lk.empty >= 3) { finishLikely(room); return; } // nobody is playing any more
      lk.round -= 1;
      newLikelyRound(room);
      return;
    }
    lk.empty = 0;

    const tally = Array.from(counts.entries())
      .map(([id, n]) => ({ id, n }))
      .sort((a, b) => b.n - a.n);
    const top = tally[0].n;
    const winners = tally.filter((t) => t.n === top).map((t) => t.id); // a tie gives everyone the title

    for (const [id, n] of counts) lk.got[id] = (lk.got[id] || 0) + n;
    for (const voter of Object.keys(votes)) {
      const target = votes[voter];
      lk.cast[voter] = (lk.cast[voter] || 0) + 1;
      lk.gave[voter] = lk.gave[voter] || {};
      lk.gave[voter][target] = (lk.gave[voter][target] || 0) + 1;
      if (!winners.includes(target)) lk.odd[voter] = (lk.odd[voter] || 0) + 1;
    }

    // null unless exactly 2 bros are playing and both voted
    let agree = null;
    if (playing(room).length === 2 && Object.keys(votes).length === 2) {
      agree = winners.length === 1;
      lk.duo.both += 1;
      if (agree) lk.duo.same += 1;
    }

    lk.step = 'reveal';
    lk.endsAt = now() + LIKELY_REVEAL_MS;
    lk.result = { tally, winners, votes, agree };
    setTimer(room, 'likely', LIKELY_REVEAL_MS, () => nextLikely(room));
  }

  function nextLikely(room) {
    const lk = room.likely;
    if (!lk || lk.step !== 'reveal') return;
    stopTimer(room, 'likely');
    if (lk.round >= lk.rounds) finishLikely(room);
    else newLikelyRound(room);
  }

  // Everyone tied for a title gets it.
  function leaders(scores, ids, pick) {
    let best = null;
    const out = [];
    for (const id of ids) {
      const n = scores(id);
      if (n == null) continue;
      if (best === null || pick(n, best)) { best = n; out.length = 0; }
      if (n === best) out.push(id);
    }
    return best === null ? { ids: [], n: 0 } : { ids: out, n: best };
  }

  function finishLikely(room) {
    const lk = room.likely;
    stopTimer(room, 'likely');
    const ids = room.players.map((p) => p.id);
    const loyalty = (id) => {
      const given = lk.gave[id];
      if (!given) return null;
      let top = 0;
      let to = null;
      for (const target of Object.keys(given)) if (given[target] > top) { top = given[target]; to = target; }
      return to ? top : null;
    };
    // A title the whole room ties for says nothing, so it goes to nobody.
    const standOut = (res, least) => (res.ids.length >= ids.length || (least != null && res.n < least) ? { ids: [], n: res.n } : res);
    const loyal = standOut(leaders(loyalty, ids, (n, best) => n > best), 2);
    lk.titles = {
      pick: standOut(leaders((id) => lk.got[id] || 0, ids, (n, best) => n > best), 1),
      invisible: standOut(leaders((id) => lk.got[id] || 0, ids, (n, best) => n < best)),
      loyal: Object.assign(loyal, {
        to: loyal.ids.map((id) => {
          const given = lk.gave[id] || {};
          return Object.keys(given).sort((a, b) => given[b] - given[a])[0] || null;
        }),
      }),
      odd: standOut(leaders((id) => lk.odd[id] || 0, ids, (n, best) => n > best), 1),
    };
    lk.step = 'over';
    lk.endsAt = null;
  }

  function requireLikely(room, steps) {
    const lk = room.likely;
    if (room.stage !== 'likely' || !lk) throw new GameError('No Most Likely To game is running');
    if (steps && !steps.includes(lk.step)) throw new GameError('Not now');
    return lk;
  }

  // ================= Don't Get Got =================
  //
  // The odd one out in this app: there is no shared clock and no turn order. The
  // game sits in the background of an evening while people talk to each other, and
  // the phone only holds the secret, the rung you are on and your one accusation.
  //
  // It is a race up three rungs, not a score: easy, then medium, then hard, and the
  // first bro to land the hard one takes the night. Being caught never knocks you
  // down a rung, it only burns the mission and costs you the time to do another at
  // the same level, which is what makes a catch worth anything.

  // Missions of one tier that this room has not handed out yet. When a tier runs
  // dry we recycle, in the order that hurts least: first the ones that were caught
  // or swapped away from somebody else, and only as a last resort one this bro has
  // already had. Never an empty card.
  function tierPool(room, tier, playerId) {
    const gt = room.gotcha;
    // Some missions need a third bro in the room to be possible at all ("get two
    // other players to swap seats"). Handing one to a room of three is handing out
    // a dead card, so the size of the room filters the pool before anything else.
    // If a tier has nothing left that this room can do, fall back to the whole tier
    // rather than deal a blank.
    const size = playing(room).length;
    const tiered = ALL_MISSIONS.filter((m) => m.tier === tier);
    const all = tiered.filter((m) => m.minPlayers <= size);
    if (!all.length) return tiered;
    const fresh = all.filter((m) => !room.usedMissionIds.has(m.id));
    if (fresh.length) return fresh;
    const mine = gt.seenBy[playerId] || new Set();
    const recycled = all.filter((m) => !mine.has(m.id));
    return recycled.length ? recycled : all;
  }

  function dealMission(room, playerId, tier) {
    const gt = room.gotcha;
    const pool = tierPool(room, tier, playerId);
    if (!pool.length) return null;
    const m = pool[randInt(pool.length)];
    room.usedMissionIds.add(m.id);
    if (!gt.seenBy[playerId]) gt.seenBy[playerId] = new Set();
    gt.seenBy[playerId].add(m.id);
    const mission = {
      id: newId(), missionId: m.id, tier: m.tier, tierHe: m.tierHe,
      text: m.text, textHe: m.textHe, assignedAt: now(),
    };
    gt.active[playerId] = mission;
    return mission;
  }

  function startGotcha(room) {
    if (playing(room).length < 3) throw new GameError('Don\u2019t Get Got needs at least 3 bros');
    const st = room.settings;
    room.stage = 'gotcha';
    room.gotcha = {
      step: 'play',
      tokens0: clampInt(st.gotchaTokens, 1, 3, 1),
      rerolls0: clampInt(st.gotchaRerolls, 0, 3, 1),
      cooldownMs: GOTCHA_COOLDOWNS.includes(st.gotchaCooldown) ? st.gotchaCooldown * 1000 : 0,
      revealNow: st.gotchaRevealNow !== false,
      finalRefresh: !!st.gotchaFinalRefresh,
      refreshed: false,
      active: {},      // playerId -> the mission in play
      tier: {},        // playerId -> 'easy' | 'medium' | 'hard' | 'done'
      tokens: {},      // playerId -> accusations left
      rerolls: {},     // playerId -> swaps left
      catches: {},     // playerId -> bros caught
      caught: {},      // playerId -> times caught
      misfires: {},    // playerId -> false accusations
      cooldownTo: {},  // playerId -> when their next mission opens
      seenBy: {},      // playerId -> Set of mission ids they have already had
      ladder: {},      // playerId -> the missions they completed, in order
      feed: [],
      winnerId: null,
    };
    for (const p of playing(room)) joinGotcha(room, p.id);
  }

  // Also the way a bro who turns up mid-game gets going: bottom rung, a full set of
  // tokens and swaps, whatever the rest of the room has been through.
  function joinGotcha(room, playerId) {
    const gt = room.gotcha;
    gt.tier[playerId] = 'easy';
    gt.tokens[playerId] = gt.tokens0;
    gt.rerolls[playerId] = gt.rerolls0;
    gt.catches[playerId] = 0;
    gt.caught[playerId] = 0;
    gt.misfires[playerId] = 0;
    gt.cooldownTo[playerId] = 0;
    gt.ladder[playerId] = [];
    gt.seenBy[playerId] = new Set();
    dealMission(room, playerId, 'easy');
  }

  function gotchaLog(room, entry) {
    const gt = room.gotcha;
    gt.feed.unshift({ id: newId(), at: now(), ...entry });
    if (gt.feed.length > 80) gt.feed.length = 80;
  }

  // Everything a bro taps goes through here, and nothing is final for five seconds.
  // The whole move is kept on the feed entry so an undo can put the world back as it
  // was: the mission, the rung, the token, the swap, the other bro's counters.
  function stageMove(room, me, entry) {
    gotchaLog(room, { ...entry, undoUntil: now() + GOTCHA_UNDO_MS });
    // The window has to close on its own. Nothing else is running in this game: if a
    // bro wins and then everyone puts their phone down, no action and no view is
    // built, so without this the room is never told and the night never ends.
    setTimer(room, 'gotchaSettle', GOTCHA_UNDO_MS + 50, () => settleGotcha(room));
  }

  function pendingMove(room, playerId) {
    const gt = room.gotcha;
    const e = gt.feed[0];
    if (!e || e.actorId !== playerId) return null;
    return e.undoUntil && now() <= e.undoUntil ? e : null;
  }

  // A move whose five seconds are up. Called before anything that must see a settled
  // world (another bro acting, the host ending it, the view being built), so the win
  // and the last-stand refresh never fire on a tap that is about to be taken back.
  function settleGotcha(room) {
    const gt = room.gotcha;
    if (!gt || gt.step !== 'play') return;
    for (const e of gt.feed) {
      if (!e.undoUntil) continue;
      if (now() <= e.undoUntil) continue;
      e.undoUntil = null;
      commitMove(room, e);
    }
  }

  function commitMove(room, e) {
    const gt = room.gotcha;
    if (e.type === 'win') {
      gt.winnerId = e.actorId;
      gt.tier[e.actorId] = 'done';
      finishGotcha(room);
      return;
    }
    // The first bro onto the hard rung is the moment the room tightens up, so that
    // is when a last stand is handed to whoever has nothing left to fire.
    if (e.type === 'done' && e.toTier === 'hard' && gt.finalRefresh && !gt.refreshed) {
      gt.refreshed = true;
      const given = [];
      for (const p of playing(room)) {
        if ((gt.tokens[p.id] || 0) === 0) { gt.tokens[p.id] = 1; given.push(p.id); }
      }
      if (given.length) gotchaLog(room, { type: 'refresh', actorId: e.actorId, given });
    }
  }

  function requireGotcha(room, steps) {
    const gt = room.gotcha;
    if (room.stage !== 'gotcha' || !gt) throw new GameError('No Don\u2019t Get Got game is running');
    settleGotcha(room);
    if (steps && !steps.includes(gt.step)) throw new GameError('Not now');
    return gt;
  }

  function onCooldown(room, playerId) {
    return (room.gotcha.cooldownTo[playerId] || 0) > now();
  }

  // Pulled it off. Up a rung, or the night is yours.
  function missionDone(room, me) {
    const gt = requireGotcha(room, ['play']);
    if (pendingMove(room, me.id)) throw new GameError('Finish the last one first');
    const mission = gt.active[me.id];
    if (!mission) throw new GameError('No mission to close');
    const i = TIERS.indexOf(mission.tier);
    const next = TIERS[i + 1] || null;
    gt.ladder[me.id].push(mission);
    delete gt.active[me.id];
    if (!next) {
      stageMove(room, me, { type: 'win', actorId: me.id, tier: mission.tier,
        text: mission.text, textHe: mission.textHe, mission });
      return;
    }
    gt.tier[me.id] = next;
    const drew = dealMission(room, me.id, next);
    stageMove(room, me, { type: 'done', actorId: me.id, tier: mission.tier, toTier: next,
      text: mission.text, textHe: mission.textHe, mission, drewId: drew ? drew.missionId : null });
  }

  // Rumbled. The mission burns, the rung stays, and the bro who called it keeps his
  // one accusation and earns a swap.
  function missionCaught(room, me, byId) {
    const gt = requireGotcha(room, ['play']);
    if (pendingMove(room, me.id)) throw new GameError('Finish the last one first');
    const mission = gt.active[me.id];
    if (!mission) throw new GameError('No mission to close');
    if (byId === me.id) throw new GameError('You cannot catch yourself');
    const by = byId ? room.players.find((p) => p.id === byId) : null;
    // Only a bro with a shot left can have fired it. Otherwise naming them would
    // quietly hand them a reward they could not have earned.
    if (byId && (!by || room.satOut.has(byId) || (gt.tokens[byId] || 0) <= 0)) {
      throw new GameError('That bro has no accusation left');
    }
    gt.caught[me.id] += 1;
    if (by) { gt.catches[by.id] += 1; gt.rerolls[by.id] += 1; }
    delete gt.active[me.id];
    const until = gt.cooldownMs ? now() + gt.cooldownMs : 0;
    gt.cooldownTo[me.id] = until;
    const drew = gt.cooldownMs ? null : dealMission(room, me.id, mission.tier);
    if (gt.cooldownMs) setTimer(room, 'gotchaCool:' + me.id, gt.cooldownMs, () => {
      if (room.stage === 'gotcha' && room.gotcha && !room.gotcha.active[me.id] && !room.satOut.has(me.id)) {
        dealMission(room, me.id, mission.tier);
        room.gotcha.cooldownTo[me.id] = 0;
      }
    });
    stageMove(room, me, { type: 'caught', actorId: me.id, byId: by ? by.id : null, tier: mission.tier,
      text: mission.text, textHe: mission.textHe, mission, drewId: drew ? drew.missionId : null, until });
  }

  // Called it and got it wrong. Costs the shot, and tells the room, but never says
  // what anybody's mission was.
  function missionMisfire(room, me, atId) {
    const gt = requireGotcha(room, ['play']);
    if (pendingMove(room, me.id)) throw new GameError('Finish the last one first');
    if ((gt.tokens[me.id] || 0) <= 0) throw new GameError('You have no accusation left');
    if (atId === me.id) throw new GameError('You cannot accuse yourself');
    const at = atId ? room.players.find((p) => p.id === atId) : null;
    gt.tokens[me.id] -= 1;
    gt.misfires[me.id] += 1;
    stageMove(room, me, { type: 'misfire', actorId: me.id, atId: at ? at.id : null,
      left: gt.tokens[me.id] });
  }

  function undoGotcha(room, me) {
    const gt = requireGotcha(room, ['play']);
    const e = pendingMove(room, me.id);
    if (!e) throw new GameError('Too late to undo that');
    if (e.type === 'misfire') {
      gt.tokens[me.id] += 1;
      gt.misfires[me.id] -= 1;
    } else if (e.type === 'caught') {
      gt.caught[me.id] -= 1;
      if (e.byId) { gt.catches[e.byId] -= 1; gt.rerolls[e.byId] -= 1; }
      gt.cooldownTo[me.id] = 0;
      stopTimer(room, 'gotchaCool:' + me.id);
      if (e.drewId) room.usedMissionIds.delete(e.drewId);
      gt.active[me.id] = e.mission;
    } else {
      // done or win: the rung goes back with the mission
      gt.ladder[me.id].pop();
      gt.tier[me.id] = e.tier;
      if (e.drewId) room.usedMissionIds.delete(e.drewId);
      gt.active[me.id] = e.mission;
    }
    gt.feed.shift();
    // Nothing left to settle from this bro; the next staged move sets it again.
    if (!gt.feed.some((x) => x.undoUntil)) stopTimer(room, 'gotchaSettle');
  }

  function missionReroll(room, me) {
    const gt = requireGotcha(room, ['play']);
    if ((gt.rerolls[me.id] || 0) <= 0) throw new GameError('No swaps left');
    const mission = gt.active[me.id];
    if (!mission) throw new GameError('No mission to swap');
    gt.rerolls[me.id] -= 1;
    // The old one stays marked used: a swapped mission should not come straight back.
    dealMission(room, me.id, mission.tier);
  }

  function gotchaBoard(room) {
    const gt = room.gotcha;
    return playing(room).map((p) => ({
      playerId: p.id,
      tier: gt.tier[p.id] || 'easy',
      rung: gt.tier[p.id] === 'done' ? TIERS.length : TIERS.indexOf(gt.tier[p.id] || 'easy'),
      tokens: gt.tokens[p.id] || 0,
      rerolls: gt.rerolls[p.id] || 0,
      catches: gt.catches[p.id] || 0,
      caught: gt.caught[p.id] || 0,
      misfires: gt.misfires[p.id] || 0,
      cooling: onCooldown(room, p.id),
    })).sort((a, b) => b.rung - a.rung || b.catches - a.catches);
  }

  // Who earned what, once it is over. Each title needs somebody to have actually
  // done the thing, so a quiet game hands out nothing rather than crowning a zero.
  function gotchaTitles(room) {
    const board = gotchaBoard(room);
    const best = (key) => {
      const top = board.reduce((n, r) => Math.max(n, r[key]), 0);
      if (!top) return [];
      return board.filter((r) => r[key] === top).map((r) => r.playerId);
    };
    return { detective: best('catches'), trigger: best('misfires'), unbroken: best('caught') };
  }

  function finishGotcha(room) {
    const gt = room.gotcha;
    if (gt.step === 'over') return;
    gt.step = 'over';
    stopTimer(room, 'gotchaSettle');
    for (const p of room.players) stopTimer(room, 'gotchaCool:' + p.id);
    gt.board = gotchaBoard(room);
    gt.titles = gotchaTitles(room);
    endPlay(room);
  }

  // ================= Number Scale =================

  function scalePool(room) {
    const sc = room.scale;
    const chosen = (sc ? sc.cats : []).filter((c) => SCALE_CATEGORIES.includes(c));
    const all = chosen.length
      ? ALL_PROMPTS.filter((p) => chosen.includes(p.category))
      : ALL_PROMPTS;
    const fresh = all.filter((p) => !room.usedPromptIds.has(p.id));
    if (fresh.length) return fresh;
    room.usedPromptIds.clear();
    return all;
  }

  function pickPrompt(room) {
    const pool = scalePool(room);
    if (!pool.length) return null;
    const p = pool[randInt(pool.length)];
    room.usedPromptIds.add(p.id);
    return p;
  }

  function startScale(room) {
    if (playing(room).length < 3) throw new GameError('Number Scale needs at least 3 bros');
    const st = room.settings;
    room.stage = 'scale';
    room.scale = {
      step: 'clues',
      round: 0,
      rangeMax: scaleRange(st.scaleMax === 10 ? 10 : 100, playing(room).length),
      cats: Array.isArray(st.scaleCats) ? st.scaleCats.slice() : [],
      scoring: st.scaleScoring !== false,
      prompt: null, custom: false,
      numbers: {}, clues: {}, orders: {}, locked: {}, shown: {},
      dealt: [], line: [], endsAt: null, reactions: {},
      revealed: 0,
      roundScore: {}, error: {}, total: {},
      tags: null,
    };
    for (const p of playing(room)) room.scale.total[p.id] = 0;
    newScaleRound(room);
  }

  // The chosen range, widened if the room is too big for it. Two bros on the same
  // number cannot be ordered by anybody, however good their answers were, so a range
  // that cannot give everyone a number of their own is not the range we play on. A
  // room of twelve on the 1-10 scale is the ordinary way to hit this.
  function scaleRange(chosen, players) {
    if (players <= chosen) return chosen;
    return players <= 100 ? 100 : players;
  }

  function newScaleRound(room) {
    const sc = room.scale;
    const ids = playing(room).map((p) => p.id);
    sc.round += 1;
    sc.step = 'clues';
    sc.prompt = pickPrompt(room);
    sc.custom = false;
    sc.numbers = {};
    sc.clues = {};
    sc.orders = {};
    sc.locked = {};
    sc.shown = {};
    sc.revealed = 0;
    sc.roundScore = {};
    sc.error = {};
    sc.tags = null;
    // WHO THIS ROUND BELONGS TO, fixed here and never recomputed. A bro who walks in
    // while the round is running was dealt no number and was shown no line, so counting
    // them as a player of it left the room waiting for a clue that could not come and
    // refusing every lock, for everybody, for ever. `dealt` is the answer to "who is in
    // this round"; `playing(room)` answers "who is in the room", which is a different
    // question once a round is under way.
    sc.dealt = ids.slice();
    sc.line = [];
    sc.reactions = {};
    sc.endsAt = null;
    stopTimer(room, 'scale');
    const drawn = drawNumbers(ids.length, sc.rangeMax, random);
    ids.forEach((id, i) => { sc.numbers[id] = drawn[i]; });
  }

  // The bros this round still counts: dealt in, and still in the room and playing.
  function scaleDealt(room) {
    const sc = room.scale;
    const live = new Set(playing(room).map((p) => p.id));
    return sc.dealt.filter((id) => live.has(id));
  }

  function scaleTrueOrder(room) {
    const sc = room.scale;
    return sc.line.filter((id) => sc.numbers[id] != null)
      .sort((a, b) => sc.numbers[a] - sc.numbers[b]);
  }

  function maybeCloseClues(room) {
    const sc = room.scale;
    if (sc.step !== 'clues') return;
    if (scaleDealt(room).every((id) => sc.clues[id])) toOrdering(room);
  }

  // Writing a clue is what puts a bro in the line. One who wrote nothing is not
  // ordered and does not order: they sat the round out, and the room neither waits
  // for their lock nor hands them marks for a question they ignored.
  function toOrdering(room) {
    const sc = room.scale;
    sc.step = 'order';
    sc.endsAt = null;
    stopTimer(room, 'scale');
    sc.line = scaleDealt(room).filter((id) => sc.clues[id]);
    // Everyone sorts a differently shuffled line, so the order it arrives in cannot
    // hint at anything: not the real numbers, not who typed first.
    for (const id of sc.line) sc.shown[id] = shuffle(sc.line.slice());
  }

  // Two is the fewest that can be put in an order at all.
  function canOrder(room) {
    return scaleDealt(room).filter((id) => room.scale.clues[id]).length >= 2;
  }

  function maybeCloseOrdering(room) {
    const sc = room.scale;
    if (sc.step !== 'order') return;
    if (sc.line.length && sc.line.every((id) => sc.locked[id])) revealScale(room);
  }

  function revealScale(room) {
    const sc = room.scale;
    sc.step = 'reveal';
    sc.revealed = 0;
    sc.endsAt = null;
    stopTimer(room, 'scale');
    const truth = scaleTrueOrder(room);
    for (const id of sc.line) {
      const guess = sc.orders[id];
      // No lock, no score. Nothing is taken away either: they simply sat the maths out.
      if (!guess || !sc.locked[id]) { sc.roundScore[id] = null; sc.error[id] = null; continue; }
      const r = scoreGuess(guess, truth, id);
      sc.roundScore[id] = sc.scoring ? r.points : 0;
      sc.error[id] = r.error;
      if (sc.scoring) sc.total[id] = (sc.total[id] || 0) + r.points;
    }
    const scored = sc.line.filter((id) => sc.error[id] != null);
    if (scored.length > 1) {
      const best = scored.reduce((a, b) => (sc.error[b] < sc.error[a] ? b : a));
      const worst = scored.reduce((a, b) => (sc.error[b] > sc.error[a] ? b : a));
      sc.tags = {
        sharpest: sc.error[best] < sc.error[worst] ? best : null,
        lost: sc.error[worst] > sc.error[best] ? worst : null,
      };
    }
  }

  // The line a phone sends back has to be the line it was shown: the same bros, each
  // once. Checking against the room instead would refuse every lock the moment anybody
  // walked in mid-round, which is exactly what it used to do.
  function scaleLine(room, me, order) {
    const sc = room.scale;
    if (!sc.line.includes(me.id)) throw new GameError('You sat this round out');
    const given = Array.isArray(order) ? order.filter((id) => sc.line.includes(id)) : [];
    if (new Set(given).size !== sc.line.length) throw new GameError('Put everyone in the line first');
    return given;
  }

  function requireScale(room, steps) {
    const sc = room.scale;
    if (room.stage !== 'scale' || !sc) throw new GameError('No Number Scale game is running');
    if (steps && !steps.includes(sc.step)) throw new GameError('Not now');
    return sc;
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
    setDecks: { host: true, fn(room, me, a) {
      room.settings.decks = clampInt(a.count, 1, 4, 1);
    } },
    // The room's language is picked when it's created and stays locked after (Rom, 2026-12-20).
    setLikelyRounds: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      if (!LIKELY_ROUND_CHOICES.includes(Number(a.rounds))) throw new GameError('Pick 5, 10, 15 or 20 rounds');
      room.settings.likelyRounds = Number(a.rounds);
    } },
    setLikelyCat: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      if (!LIKELY_CATS.includes(a.cat)) throw new GameError('Unknown category');
      room.settings.likelyCat = a.cat;
    } },
    setLikelySeconds: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      if (!LIKELY_SECOND_CHOICES.includes(Number(a.seconds))) throw new GameError('Pick 10, 15 or 30 seconds');
      room.settings.likelySeconds = Number(a.seconds);
    } },
    setLikelySelf: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.likelySelf = !!a.on;
    } },
    setLikelyVoters: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.likelyVoters = !!a.on;
    } },
    setLang: { host: true, fn() {
      throw new GameError('The language is set when the room is made');
    } },
    setTable: { host: true, fn(room, me, a) {
      if (a.table !== 'messy' && a.table !== 'ordered') throw new GameError('Messy or ordered?');
      room.settings.table = a.table;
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
      if (me.words.length >= WORDS_HARD_CAP) throw new GameError('That is a lot of words. Start the game!');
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
    // One character per player in a room. The check runs here on the server, so two
    // phones tapping the same character at the same moment can't both get it.
    pickCharacter: { fn(room, me, a) {
      const id = String(a.character || '');
      if (!CHARACTER_IDS.has(id)) throw new GameError('Pick a character from the list');
      if (me.character === id) return;
      const holder = room.players.find((p) => p.id !== me.id && p.character === id);
      if (holder && charactersLeft(room)) throw new GameError(`${holder.name} has it. Pick another one!`, 409);
      me.character = id;
    } },
    setName: { fn(room, me, a) {
      const name = cleanText(a.name, MAX_NAME);
      if (!name) throw new GameError('Write your name first');
      if (room.players.some((p) => p.id !== me.id && p.name.toLowerCase() === name.toLowerCase())) {
        throw new GameError('Someone here already has that name. Try another!', 409);
      }
      me.name = name;
    } },
    kick: { host: true, fn(room, me, a) {
      if (a.playerId === me.id) throw new GameError('You can\u2019t kick yourself');
      removePlayer(room, a.playerId);
    } },
    leave: { fn(room, me) {
      removePlayer(room, me.id);
    } },
    // Bow out of the running game without leaving the room. The bro waits on a
    // holding screen and is back in for whatever is played next. There is no way
    // back into *this* round: roles, hands and turn order were dealt without them,
    // and no game here can take a player back mid-round.
    sitOut: { fn(room, me) {
      if (room.stage === 'lobby') throw new GameError('No game is running');
      if (room.satOut.has(me.id)) return;
      room.satOut.add(me.id);
      if (room.hostId === me.id) passHost(room);
      dropFromGame(room, me.id);
      // Everyone bowed out: nobody is left to end the game, so end it here.
      if (!playing(room).length) backToLobby(room);
    } },
    start: { host: true, fn(room) {
      if (room.stage !== 'lobby') throw new GameError('A game is already running');
      if (!room.demo) {
        onEvent('game_started', {
          game: room.game,
          players: room.players.length,
          // The same game twice in one room is the clearest "that was good" we can read.
          rematch: room.lastGame === room.game,
        });
      }
      room.lastGame = room.game;
      room.playGame = room.game;
      room.playPlayers = room.players.length;
      room.playStart = now();
      if (room.game === 'imposter') newImposterRound(room);
      else if (room.game === 'charades') startCharades(room);
      else if (room.game === 'hearts') startHearts(room);
      else if (room.game === 'likely') startLikely(room);
      else if (room.game === 'gotcha') startGotcha(room);
      else if (room.game === 'scale') startScale(room);
      else startWhoami(room);
    } },
    toLobby: { host: true, fn(room) {
      backToLobby(room);
    } },

    // How many mock bros are in the demo. Lobby only: adding a bro to a round whose
    // roles, hands and turn order were already dealt is the same problem as letting
    // someone rejoin one, and that is deliberately not solved.
    setBots: { host: true, fn(room, me, a) {
      if (!room.demo) throw new GameError('Only the demo room has mock bros');
      if (room.stage !== 'lobby') throw new GameError('Change the bros before the game starts');
      const want = clampInt(a.count, 0, botRoom(room), botsIn(room).length);
      let have = botsIn(room).length;
      if (want > have) {
        addBots(room, want - have);
      } else {
        // Newest first, so the ones you have been watching stay.
        for (const bot of botsIn(room).reverse()) {
          if (have <= want) break;
          removePlayer(room, bot.id);
          have--;
        }
      }
      wakeBots(room);
    } },

    // imposter
    peek: { fn(room, me) {
      const im = requireImposter(room);
      if (im.participants.includes(me.id) && !im.seen.includes(me.id)) im.seen.push(me.id);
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
      if (t.remainingMs <= 0) t.remainingMs = talkMs(im);
      t.running = true;
      t.endsAt = now() + t.remainingMs;
      setTimer(room, 'talk', t.remainingMs, () => {
        t.running = false;
        t.endsAt = null;
        t.remainingMs = 0;
      });
    } },
    startVote: { host: true, fn(room) {
      const im = requireImposter(room, ['cards', 'talk']);
      stopTimer(room, 'talk');
      im.timer.running = false;
      im.timer.endsAt = null;
      im.votes = {};
      im.voteRound += 1;
      im.step = 'vote';
    } },
    vote: { fn(room, me, a) {
      const im = requireImposter(room, ['vote']);
      if (!im.alive.includes(me.id)) throw new GameError('You\u2019re out. Watch the rest!');
      if (a.playerId === me.id) throw new GameError('You can\u2019t vote for yourself');
      if (!im.alive.includes(a.playerId)) throw new GameError('Vote for someone still in');
      im.votes[me.id] = a.playerId;
      maybeCountVotes(room);
    } },
    guessWord: { fn(room, me, a) {
      const im = requireImposter(room, ['guess']);
      if (!guessers(im).includes(me.id)) throw new GameError('Only the imposter guesses the word');
      if (im.guesses[me.id]) throw new GameError('You already took your guess');
      const text = cleanText(a.text, MAX_WORD);
      if (!text) throw new GameError('Type your guess first');
      const ok = wordMatches(text, im);
      im.guesses[me.id] = { text, ok };
      if (ok) im.guessedBy = me.id;
      checkGuessDone(room);
    } },
    skipGuess: { host: true, fn(room) {
      requireImposter(room, ['guess']);
      finishImposter(room, 'crew');
    } },
    keepTalking: { host: true, fn(room) {
      requireImposter(room, ['result']);
      resetTalk(room);
      room.imposter.result = null;
      room.imposter.step = 'talk';
    } },
    newRound: { host: true, fn(room) {
      requireImposter(room, ['over']);
      newImposterRound(room);
    } },

    // most likely to
    likelyVote: { fn(room, me, a) {
      const lk = requireLikely(room, ['vote']);
      if (!canVoteFor(room, me.id, a.playerId)) {
        throw new GameError(lk.allowSelf ? 'Vote for a bro in the room' : 'Voting for yourself is off this round');
      }
      lk.votes[me.id] = a.playerId;
      maybeRevealLikely(room);
    } },
    likelySkip: { host: true, fn(room) {
      const lk = requireLikely(room, ['vote']);
      lk.votes = {};
      lk.custom = false;
      lk.q = pickQuestion(room);
      startLikelyClock(room);
    } },
    likelyAsk: { host: true, fn(room, me, a) {
      const lk = requireLikely(room, ['vote']);
      const text = cleanText(a.text, MAX_QUESTION);
      if (!text) throw new GameError('Type your question first');
      lk.votes = {};
      lk.custom = true;
      lk.q = { id: 'custom-' + lk.round, text, textHe: text, category: 'Yours', categoryHe: '\u05E9\u05DC\u05DA' };
      startLikelyClock(room);
    } },
    likelyReveal: { host: true, fn(room) {
      requireLikely(room, ['vote']);
      revealLikely(room);
    } },
    likelyNext: { host: true, fn(room) {
      requireLikely(room, ['reveal']);
      nextLikely(room);
    } },
    likelyEnd: { host: true, fn(room) {
      requireLikely(room, ['vote', 'reveal']);
      finishLikely(room);
    } },
    likelyAgain: { host: true, fn(room) {
      requireLikely(room, ['over']);
      startLikely(room);
    } },


    // don't get got
    setGotchaTokens: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.gotchaTokens = clampInt(a.n, 1, 3, 1);
    } },
    setGotchaRerolls: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.gotchaRerolls = clampInt(a.n, 0, 3, 1);
    } },
    setGotchaCooldown: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      const n = Number(a.n);
      if (!GOTCHA_COOLDOWNS.includes(n)) throw new GameError('Pick 0, 3 or 5 minutes');
      room.settings.gotchaCooldown = n;
    } },
    setGotchaReveal: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.gotchaRevealNow = !!a.on;
    } },
    setGotchaRefresh: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.gotchaFinalRefresh = !!a.on;
    } },
    missionDone: { fn(room, me) { missionDone(room, me); } },
    missionCaught: { fn(room, me, a) { missionCaught(room, me, a.byId || null); } },
    missionMisfire: { fn(room, me, a) { missionMisfire(room, me, a.atId || null); } },
    missionUndo: { fn(room, me) { undoGotcha(room, me); } },
    missionReroll: { fn(room, me) { missionReroll(room, me); } },
    gotchaEnd: { host: true, fn(room) { requireGotcha(room, ['play']); finishGotcha(room); } },
    gotchaAgain: { host: true, fn(room) { requireGotcha(room, ['over']); startGotcha(room); } },

    // number scale
    setScaleMax: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.scaleMax = Number(a.max) === 10 ? 10 : 100;
    } },
    toggleScaleCat: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      if (!SCALE_CATEGORIES.includes(a.cat)) throw new GameError('Unknown category');
      const on = room.settings.scaleCats || [];
      room.settings.scaleCats = on.includes(a.cat) ? on.filter((c) => c !== a.cat) : on.concat([a.cat]);
    } },
    setScaleScoring: { host: true, fn(room, me, a) {
      if (room.stage !== 'lobby') throw new GameError('Change this in the lobby');
      room.settings.scaleScoring = !!a.on;
    } },
    scaleClue: { fn(room, me, a) {
      const sc = requireScale(room, ['clues']);
      const text = cleanText(a.text, SCALE_CLUE_MAX);
      if (!text) throw new GameError('Write what you said out loud');
      sc.clues[me.id] = text;
      maybeCloseClues(room);
    } },
    scaleToOrder: { host: true, fn(room) {
      requireScale(room, ['clues']);
      // The host can move on without everyone typing: somebody always forgets. The bros
      // who did write are the line; the ones who did not sit the round out.
      if (!canOrder(room)) throw new GameError('Two bros have to write something first');
      toOrdering(room);
    } },
    // The clock is the host's to start, whenever the room has stopped talking. It is not
    // started with the round: these answers are given out loud and a timer on the whole
    // room from the first second is a different game.
    scaleClock: { host: true, fn(room) {
      const sc = requireScale(room, ['clues', 'order']);
      const step = sc.step;
      sc.endsAt = now() + SCALE_CLOCK_MS;
      setTimer(room, 'scale', SCALE_CLOCK_MS, () => {
        if (!room.scale || room.scale.step !== step) return;
        room.scale.endsAt = null;
        // Out of time on the clues means the line closes around whoever wrote something.
        // If fewer than two did, there is nothing to order, so the room stays put and the
        // host can give them longer.
        if (step === 'clues') { if (canOrder(room)) toOrdering(room); }
        else revealScale(room);
      });
    } },
    // One tap on, one tap off. A bro can give an answer more than one of them, but only
    // one of each, so the counts are people rather than taps.
    scaleReact: { fn(room, me, a) {
      const sc = requireScale(room, ['clues', 'reveal', 'summary']);
      const emoji = String(a.emoji || '');
      if (!SCALE_REACTIONS.includes(emoji)) throw new GameError('Unknown reaction');
      const on = String(a.on || '');
      if (on === me.id) throw new GameError('React to somebody else');
      if (!sc.clues[on]) throw new GameError('There is nothing to react to yet');
      const got = sc.reactions[on] || (sc.reactions[on] = {});
      const who = got[emoji] || (got[emoji] = []);
      const at = who.indexOf(me.id);
      if (at >= 0) who.splice(at, 1); else who.push(me.id);
      if (!who.length) delete got[emoji];
      if (!Object.keys(got).length) delete sc.reactions[on];
    } },
    scaleClockStop: { host: true, fn(room) {
      const sc = requireScale(room, ['clues', 'order']);
      sc.endsAt = null;
      stopTimer(room, 'scale');
    } },
    scaleOrder: { fn(room, me, a) {
      const sc = requireScale(room, ['order']);
      if (sc.locked[me.id]) throw new GameError('You already locked that in');
      sc.orders[me.id] = scaleLine(room, me, a.order);
    } },
    scaleLock: { fn(room, me, a) {
      const sc = requireScale(room, ['order']);
      sc.orders[me.id] = scaleLine(room, me, a.order);
      sc.locked[me.id] = true;
      maybeCloseOrdering(room);
    } },
    scaleUnlock: { fn(room, me) {
      const sc = requireScale(room, ['order']);
      sc.locked[me.id] = false;
    } },
    scaleReveal: { host: true, fn(room) { requireScale(room, ['order']); revealScale(room); } },
    scaleNext: { host: true, fn(room) {
      const sc = requireScale(room, ['reveal']);
      const truth = scaleTrueOrder(room);
      if (sc.revealed < truth.length) sc.revealed += 1;
      else sc.step = 'summary';
    } },
    scaleRevealAll: { host: true, fn(room) {
      const sc = requireScale(room, ['reveal']);
      sc.revealed = scaleTrueOrder(room).length;
    } },
    scaleSummary: { host: true, fn(room) {
      const sc = requireScale(room, ['reveal']);
      sc.revealed = scaleTrueOrder(room).length;
      sc.step = 'summary';
    } },
    scaleAgain: { host: true, fn(room) {
      requireScale(room, ['summary']);
      newScaleRound(room);
    } },
    scaleSkip: { host: true, fn(room) {
      const sc = requireScale(room, ['clues']);
      // A prompt the room does not like, swapped before anyone has committed to it.
      sc.prompt = pickPrompt(room);
      sc.custom = false;
      sc.clues = {};
    } },
    scaleAsk: { host: true, fn(room, me, a) {
      const sc = requireScale(room, ['clues']);
      const q = cleanText(a.text, 120);
      if (!q) throw new GameError('Write a question first');
      sc.prompt = { id: 'custom', category: null, categoryHe: null, question: q, questionHe: q,
        low: cleanText(a.low, 40) || 'tame', lowHe: cleanText(a.low, 40) || '\u05e8\u05d2\u05d5\u05e2',
        high: cleanText(a.high, 40) || 'unhinged', highHe: cleanText(a.high, 40) || '\u05d4\u05d6\u05d5\u05d9' };
      sc.custom = true;
      sc.clues = {};
    } },
    scaleEnd: { host: true, fn(room) {
      const sc = requireScale(room, ['clues', 'order', 'reveal', 'summary']);
      sc.step = 'over';
      endPlay(room);
    } },

    // charades
    startTurn: { fn(room, me) {
      const ch = requireCharades(room, ['pick']);
      if (!ch.actorId) ch.actorId = nextActor(room);
      if (!ch.actorId) throw new GameError('This team has nobody to act');
      if (me.id !== ch.actorId && room.hostId !== me.id) throw new GameError('The actor starts the clock');
      topUpWords(room);
      if (!hat(room).length) throw new GameError('No words left for this team');
      ch.step = 'countdown';
      ch.countdownEndsAt = now() + COUNTDOWN_MS;
      setTimer(room, 'turn', COUNTDOWN_MS, () => beginAct(room));
    } },
    mark: { fn(room, me, a) {
      const ch = requireCharades(room, ['act']);
      if (me.id !== ch.actorId) throw new GameError('Only the actor taps Got it or Skip');
      const cur = ch.current;
      if (!cur || !cur.wordId) throw new GameError('No word on screen');
      if (a.result !== 'got' && a.result !== 'skip') throw new GameError('Got it or skip?');
      cur.log.push({ wordId: cur.wordId, text: cur.wordText, he: cur.wordHe || null, ok: a.result === 'got' });
      ch.used.add(cur.wordId);
      cur.wordId = null;
      cur.wordText = null;
      cur.wordHe = null;
      drawWord(room);
    } },
    endTurnNow: { fn(room, me) {
      const ch = requireCharades(room, ['act']);
      if (me.id !== ch.actorId && room.hostId !== me.id) throw new GameError('Not your turn');
      endTurn(room);
    } },
    fixCall: { fn(room, me, a) {
      const ch = requireCharades(room, ['summary']);
      const turn = ch.history[ch.history.length - 1];
      const entry = turn && turn.log[clampInt(a.index, 0, 999, -1)];
      if (!entry) throw new GameError('No such word');
      entry.ok = !entry.ok;
    } },
    nextTurn: { fn(room) {
      const ch = requireCharades(room, ['summary']);
      const nextTeam = (ch.teamTurn + 1) % room.settings.teamCount;
      topUpWords(room, nextTeam);
      if (!hat(room, nextTeam).length) {
        // Only reachable if a team wrote every word there is. The host still has
        // "End the night" either way.
        ch.step = 'over';
        ch.actorId = null;
        return;
      }
      ch.teamTurn = nextTeam;
      ch.step = 'pick';
      ch.actorId = nextActor(room);
    } },
    endGame: { host: true, fn(room) {
      const ch = requireCharades(room, ['pick', 'summary']);
      ch.step = 'over';
      ch.actorId = null;
    } },
    rematch: { host: true, fn(room) {
      const ch = requireCharades(room, ['over']);
      ch.history = [];
      ch.used = new Set();
      ch.rotation = {};
      ch.teamTurn = 0;
      ch.step = 'pick';
      ch.actorId = nextActor(room);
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
    // Messy pile: the bro whose turn it is drags cards around, and every phone sees it.
    moveCard: { fn(room, me, a) {
      const he = requireHearts(room, ['draw']);
      if (he.table !== 'messy') throw new GameError('Cards stay in rows');
      if (currentDrawer(he) !== me.id) throw new GameError('Wait for your turn');
      const index = clampInt(a.index, 0, he.deck.length - 1, -1);
      const fx = Number(a.fx);
      const fy = Number(a.fy);
      if (index < 0 || !Number.isFinite(fx) || !Number.isFinite(fy)) throw new GameError('Bad move');
      const prev = he.moves[index];
      const z = prev && prev.z === he.top + he.deck.length ? prev.z : (he.top += 1) + he.deck.length;
      he.moves[index] = { fx: Math.min(1.05, Math.max(-0.05, fx)), fy: Math.min(1.05, Math.max(-0.05, fy)), z };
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
      checkWhoDone(room);
    } },
    revealAll: { host: true, fn(room) {
      const wa = requireWhoami(room);
      wa.revealAll = true;
      wa.done = true;
    } },
    addNote: { fn(room, me, a) {
      const wa = requireWhoami(room);
      const q = cleanText(a.q, MAX_NOTE);
      if (!q) throw new GameError('Write the question first');
      if (!NOTE_ANSWERS.includes(a.a)) throw new GameError('Yes, no or kind of?');
      const list = wa.notes[me.id] || (wa.notes[me.id] = []);
      if (list.length >= MAX_NOTES) throw new GameError('Your notes are full');
      list.push({ id: newId(), q, a: a.a });
    } },
    removeNote: { fn(room, me, a) {
      const wa = requireWhoami(room);
      wa.notes[me.id] = (wa.notes[me.id] || []).filter((n) => n.id !== a.noteId);
    } },
    whoAgain: { host: true, fn(room) {
      requireWhoami(room);
      startWhoami(room);
    } },
  };

  // What a bro can still do while sitting a game out.
  const OUT_OK = new Set(['leave', 'sitOut', 'setName']);

  function act(token, action) {
    const { room, player } = resolve(token);
    const type = action && action.type;
    const handler = Object.prototype.hasOwnProperty.call(HANDLERS, type) ? HANDLERS[type] : null;
    if (!handler) throw new GameError('Unknown action');
    if (handler.host && room.hostId !== player.id) throw new GameError('Only the host can do that', 403);
    // A bro who bowed out must not keep playing from the waiting screen: their vote
    // would still land in the tally even though nobody is waiting for it. Only the
    // handful of actions that are not part of a game stay open to them.
    if (room.satOut.has(player.id) && !OUT_OK.has(type)) {
      throw new GameError('You are sitting this one out', 403);
    }
    handler.fn(room, player, action || {});
    if (rooms.get(room.code) === room) {
      if (!player.bot) wakeBots(room);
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
    if (holder === player.id && !wa.solved.includes(player.id) && !wa.revealAll && !wa.done) throw new GameError('Nice try! That one is yours to guess.', 403);
    return entry.image;
  }

  // ---------- connections ----------

  function connect(token) {
    const { room, player } = resolve(token);
    player.connections += 1;
    if (!player.bot) wakeBots(room); // a demo picks up where it left off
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
      me: { id: me.id, name: me.name, isHost, character: me.character, satOut: room.satOut.has(me.id) },
      room: {
        code: room.code,
        demo: !!room.demo,
        bots: room.demo ? botsIn(room).length : 0,
        botsMax: room.demo ? botRoom(room) : 0,
        hostId: room.hostId,
        game: room.game,
        stage: room.stage,
        settings: { ...room.settings, maxImposters: Math.max(1, Math.floor((room.players.length - 1) / 2)) },
        players: room.players.map((p) => ({
          id: p.id, name: p.name, vibe: p.vibe, color: p.color, character: p.character, team: p.team,
          connected: p.connections > 0, isHost: p.id === room.hostId, wordCount: p.words.length, peopleCount: p.people.length,
          satOut: room.satOut.has(p.id),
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
      likely: null,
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
        wordHe: playing && !isImp ? im.wordHe : null,
        category: playing ? im.category : null,
        categoryHe: playing ? im.categoryHe : null,
        imposterCount: im.imposters.length,
        participants: im.participants.filter((id) => exists.has(id)),
        seen: im.seen.slice(),
        order: im.order.filter((id) => exists.has(id)),
        turn: im.turn,
        timer: { running: im.timer.running, endsAt: im.timer.endsAt, remainingMs: im.timer.remainingMs, totalMs: talkMs(im) },
        alive: im.alive.filter((id) => exists.has(id)),
        out: im.out.slice(),
        imOut: playing && !im.alive.includes(me.id),
        voted: Object.keys(im.votes),
        votes: { ...im.votes },
        myVote: im.votes[me.id] || null,
        voteRound: im.voteRound,
        result: im.result ? { ...im.result, tally: im.result.tally.map((t) => ({ ...t })), votes: { ...im.result.votes } } : null,
        guess: im.step === 'guess' ? {
          mine: guessers(im).includes(me.id),
          done: !!im.guesses[me.id],
          waiting: guessers(im).filter((id) => !im.guesses[id]).length,
        } : null,
        impsLeft: im.alive.filter((id) => im.imposters.includes(id)).length,
        winner: im.winner,
        reveal: im.step === 'over' ? {
          imposters: im.imposters.slice(), word: im.word, wordHe: im.wordHe, category: im.category, categoryHe: im.categoryHe,
          guesses: Object.keys(im.guesses).filter((id) => exists.has(id)).map((id) => ({ id, text: im.guesses[id].text, ok: im.guesses[id].ok })),
        } : null,
      };
    }

    const ch = room.charades;
    if (room.stage === 'charades' && ch) {
      const seesWord = ch.step === 'act' && ch.actorId === me.id;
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
        hatCount: hat(room).length,
        nextTeam: (ch.teamTurn + 1) % room.settings.teamCount,
        nextHasWords: hat(room, (ch.teamTurn + 1) % room.settings.teamCount).length > 0,
        addedWords: ch.words.filter((w) => w.by == null).length,
        wordsLeft: wordsLeft(ch),
        totalWords: ch.words.length,
        word: seesWord && ch.current ? ch.current.wordText : null,
        wordHe: seesWord && ch.current ? ch.current.wordHe : null,
        live: ch.step === 'act' && ch.current ? {
          got: ch.current.log.filter((e) => e.ok).length,
          skipped: ch.current.log.filter((e) => !e.ok).length,
          wordNumber: ch.current.log.length + 1,
        } : null,
        lastTurn: last ? { team: last.team, actorId: last.actorId, log: last.log.map((e) => ({ word: e.text, wordHe: e.he || null, ok: e.ok })) } : null,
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
        seed: he.seed,
        table: he.table,
        moves: { ...he.moves },
        // Face-down cards carry no rank or suit, so nobody can peek at where the 3 is.
        cards: he.deck.map((c, i) => (he.flipped[i] ? { i, rank: c.rank, suit: c.suit, by: he.flipped[i] } : { i })),
      };
    }

    const wa = room.whoami;
    if (room.stage === 'whoami' && wa) {
      const byId = new Map(wa.entries.map((e) => [e.id, e]));
      const mine = wa.assign[me.id];
      const iKnow = !mine || wa.revealAll || wa.done || wa.solved.includes(me.id);
      const solved = wa.solved.filter((id) => exists.has(id));
      const playingIds = room.players.map((p) => p.id).filter((id) => wa.assign[id]);
      out.whoami = {
        round: wa.round,
        playing: !!mine,
        done: wa.done,
        revealAll: wa.revealAll,
        solved,
        total: playingIds.length,
        me: mine ? (iKnow ? entryView(byId.get(mine)) : { hidden: true }) : null,
        others: room.players
          .filter((p) => p.id !== me.id && wa.assign[p.id])
          .map((p) => ({ playerId: p.id, person: entryView(byId.get(wa.assign[p.id])), addedByMe: byId.get(wa.assign[p.id]).by === me.id })),
        notes: (wa.notes[me.id] || []).map((n) => ({ ...n })),
        final: wa.done
          ? solved.concat(playingIds.filter((id) => !solved.includes(id))).map((id, i) => ({
            playerId: id, place: solved.includes(id) ? i + 1 : null, person: entryView(byId.get(wa.assign[id])),
          }))
          : null,
      };
    }

    const gt = room.gotcha;
    if (room.stage === 'gotcha' && gt) {
      settleGotcha(room);
      const mine = gt.active[me.id] || null;
      const pend = pendingMove(room, me.id);
      const over = gt.step === 'over';
      // Mission text is told to the room when it is spent, not while it is live.
      // With the late-reveal setting, not until the very end.
      const tellText = (e) => (over || gt.revealNow) && e.type !== 'misfire' && e.type !== 'refresh';
      out.gotcha = {
        step: gt.step,
        revealNow: gt.revealNow,
        finalRefresh: gt.finalRefresh,
        refreshed: gt.refreshed,
        cooldownMs: gt.cooldownMs,
        tiers: TIERS,
        // THE SECRET. Only ever the asking phone's own live mission: another bro's is
        // the one thing this game must never hand over, because knowing what someone
        // is trying to do is exactly how you catch them.
        mission: mine ? { text: mine.text, textHe: mine.textHe, tier: mine.tier, tierHe: mine.tierHe } : null,
        tier: gt.tier[me.id] || 'easy',
        tokens: gt.tokens[me.id] || 0,
        rerolls: gt.rerolls[me.id] || 0,
        myCatches: gt.catches[me.id] || 0,
        myCaught: gt.caught[me.id] || 0,
        myMisfires: gt.misfires[me.id] || 0,
        coolUntil: gt.cooldownTo[me.id] || 0,
        // What this bro has already climbed. Spent, so safe to show them.
        ladder: (gt.ladder[me.id] || []).map((m) => ({ tier: m.tier, text: m.text, textHe: m.textHe })),
        // A move of their own that is still inside the five seconds.
        pending: pend ? { type: pend.type, until: pend.undoUntil, tier: pend.tier || null } : null,
        // The live board. Deliberately public: knowing who is one rung from winning,
        // and who still has a shot left, is the whole tension of the thing.
        board: gotchaBoard(room),
        feed: gt.feed.map((e) => ({
          id: e.id, type: e.type, at: e.at,
          actorId: e.actorId, byId: e.byId || null, atId: e.atId || null,
          tier: e.tier || null, toTier: e.toTier || null,
          left: e.left == null ? null : e.left,
          given: e.given || null,
          // Still inside its five seconds, so not yet true for anyone but its owner.
          pending: !!e.undoUntil,
          text: tellText(e) ? e.text || null : null,
          textHe: tellText(e) ? e.textHe || null : null,
        })),
        winnerId: over ? gt.winnerId : null,
        // Each bro's three missions, only once the night is done.
        winLadder: over && gt.winnerId
          ? (gt.ladder[gt.winnerId] || []).map((m) => ({ tier: m.tier, text: m.text, textHe: m.textHe }))
          : null,
        titles: over ? gt.titles : null,
      };
    }
    const sc = room.scale;
    if (room.stage === 'scale' && sc) {
      const open = sc.step === 'reveal' || sc.step === 'summary' || sc.step === 'over';
      const ids = playing(room).map((p) => p.id);
      // Before the line is drawn the board is everyone the round was dealt to, so the
      // room can see who has not written yet. After that it is the line itself.
      const board = sc.step === 'clues' ? scaleDealt(room) : sc.line;
      const truth = open ? scaleTrueOrder(room) : [];
      out.scale = {
        step: sc.step,
        round: sc.round,
        rangeMax: sc.rangeMax,
        scoring: sc.scoring,
        custom: sc.custom,
        prompt: sc.prompt ? {
          question: sc.prompt.question, questionHe: sc.prompt.questionHe,
          low: sc.prompt.low, lowHe: sc.prompt.lowHe,
          high: sc.prompt.high, highHe: sc.prompt.highHe,
          category: sc.prompt.category, categoryHe: sc.prompt.categoryHe,
        } : null,
        // THE SECRET, part one: your own number, nobody else's, until the reveal.
        myNumber: sc.numbers[me.id] != null ? sc.numbers[me.id] : null,
        myClue: sc.clues[me.id] || '',
        // The clue board is public on purpose: it is the shared memory of what was
        // said out loud. The numbers behind the clues are not.
        clues: board.map((id) => ({ playerId: id, text: sc.clues[id] || null })),
        // Who this round belongs to, so a phone never builds a line the server will refuse.
        line: sc.line.slice(),
        inLine: sc.line.includes(me.id),
        // Dealt in, wrote nothing: shown as sitting the round out rather than silently dropped.
        satThisOne: sc.step === 'clues' ? [] : scaleDealt(room).filter((id) => !sc.clues[id]),
        endsAt: sc.endsAt,
        canOrder: canOrder(room),
        // Counts, not the names behind them. Who laughed at whom is the kind of thing a
        // room works out by looking up from their phones, which is the point of the game.
        reactions: Object.keys(sc.reactions).reduce((out, id) => {
          out[id] = SCALE_REACTIONS
            .filter((e) => sc.reactions[id][e] && sc.reactions[id][e].length)
            .map((e) => ({ emoji: e, n: sc.reactions[id][e].length, mine: sc.reactions[id][e].includes(me.id) }));
          return out;
        }, {}),
        reactionSet: SCALE_REACTIONS,
        // THE SECRET, part two: nobody sees another bro's ordering before the reveal.
        myOrder: sc.orders[me.id] || null,
        myLocked: !!sc.locked[me.id],
        shown: sc.shown[me.id] || sc.line.slice(),
        lockedCount: sc.line.filter((id) => sc.locked[id]).length,
        lockedIds: sc.line.filter((id) => sc.locked[id]),
        total: ids.map((id) => ({ playerId: id, n: sc.total[id] || 0 }))
          .sort((a, b) => b.n - a.n),
        revealed: sc.revealed,
        truth: open ? truth.map((id) => ({ playerId: id, number: sc.numbers[id], clue: sc.clues[id] || null })) : null,
        guesses: open ? sc.line.map((id) => ({
          playerId: id,
          order: sc.orders[id] || null,
          locked: !!sc.locked[id],
          score: sc.roundScore[id] == null ? null : sc.roundScore[id],
          error: sc.error[id] == null ? null : sc.error[id],
        })) : null,
        tags: open ? sc.tags : null,
      };
    }
    const lk = room.likely;
    if (room.stage === 'likely' && lk) {
      const voted = Object.keys(lk.votes).filter((id) => exists.has(id));
      out.likely = {
        round: lk.round,
        rounds: lk.rounds,
        step: lk.step,
        seconds: lk.seconds,
        endsAt: lk.endsAt,
        allowSelf: selfVoteOn(room),
        showVoters: lk.showVoters,
        custom: lk.custom,
        question: lk.q ? { text: lk.q.text, textHe: lk.q.textHe, category: lk.q.category, categoryHe: lk.q.categoryHe } : null,
        myVote: lk.votes[me.id] || null,
        votedCount: voted.length,
        // Who has locked in is public. Who they picked is not, until the reveal.
        voted: lk.step === 'vote' ? voted : [],
        result: lk.step === 'reveal' && lk.result
          ? {
            tally: lk.result.tally.filter((t) => exists.has(t.id)),
            winners: lk.result.winners.filter((id) => exists.has(id)),
            votes: lk.showVoters ? { ...lk.result.votes } : null,
            total: Object.keys(lk.result.votes).length,
            agree: lk.result.agree,
          }
          : null,
        titles: lk.step === 'over' && lk.titles
          ? { pick: { ...lk.titles.pick }, invisible: { ...lk.titles.invisible }, loyal: { ...lk.titles.loyal }, odd: { ...lk.titles.odd } }
          : null,
        duo: lk.step === 'over' && room.players.length === 2 ? { ...lk.duo } : null,
        scores: lk.step === 'over'
          ? room.players.map((p) => ({ id: p.id, n: lk.got[p.id] || 0 })).sort((a, b) => b.n - a.n)
          : null,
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

module.exports = { createStore, GameError, TEAMS, GAMES, drawNumbers, scoreGuess, TIERS, SCALE_CATEGORIES, GOTCHA_COOLDOWNS, DEMO_CODE, DEMO_BOTS, DEMO_BOTS_MAX, WORDS_PER_PLAYER, PEOPLE_PER_PLAYER, TALK_PER_PLAYER_MS, COUNTDOWN_MS };
