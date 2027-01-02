'use strict';

// The demo room's mock bros.
//
// One function, and it is pure: given the room as it stands, it returns the single
// action this bot would take next, or null if the bot has nothing to do. It never
// touches the room. `rooms.js` runs whatever comes back through the ordinary `act()`
// path, with the bot's own token, so a bot goes through every rule a real phone does
// - the host check, the sat-out allowlist, the lot. That is the point of the demo:
// it exercises the real game, not a second copy of it that can drift from it.
//
// Being pure also means test-bots.js can ask "what would this bot do here?" without
// a clock or a server.
//
// A returned action can still be refused - the room may have moved on between the
// decision and the call - so the caller swallows a GameError and tries again later.
//
// Three answers, and the difference between the last two matters. An action means
// do this now. WAIT means "I have something to do and I am taking my time over it":
// a bro does not own up to a mission the second he is handed it. null means there is
// genuinely nothing for this bot to do. The caller stops its loop after a few rounds
// of nothing, so a bot that returned null while it was only dawdling would send the
// whole room to sleep and never wake up.

// Enough for a full room: eleven mock bros plus the one real phone is MAX_PLAYERS.
const BOT_NAMES = ['Dani', 'Omer', 'Yuval', 'Shir', 'Noam', 'Tal', 'Gal', 'Roni', 'Adi', 'Lior', 'Maya'];

// Nothing clever: a bot's charades word or scale answer only has to look like
// something a person typed, so the owner can see the screen as it will really be.
const BOT_WORDS = [
  'Pizza', 'Astronaut', 'Karaoke', 'Traffic jam', 'Wedding', 'Penguin',
  'Sunburn', 'Group chat', 'Haircut', 'Airport', 'Laundry', 'Fireworks',
  'Sunglasses', 'Helicopter', 'Toothache', 'Snowman', 'Lifeguard', 'Vacuum',
  'Blind date', 'Earthquake', 'Ice cream', 'Detective', 'Campfire', 'Taxi',
  'Shoelace', 'Volcano', 'Babysitter', 'Parachute', 'Sneeze', 'Lighthouse',
  'Roller coaster', 'Waiter', 'Thunderstorm', 'Mermaid', 'Dishwasher', 'Juggler',
];
const BOT_PEOPLE = [
  'My old maths teacher', 'The neighbour upstairs', 'My cousin from Haifa',
  'The guy from the gym', 'My first boss', 'The barista downstairs',
  'My driving instructor', 'The loud one from work', 'My landlord',
  'The bus driver on the 18', 'My dentist', 'The one who never texts back',
  'My army bunkmate', 'The woman at the kiosk', 'My sister\u2019s ex',
  'The guy who fixed my boiler', 'My flatmate from uni', 'The dog walker',
  'My aunt with the opinions', 'The referee from Saturday', 'My old manager',
  'The girl from the bakery', 'My cousin who moved abroad', 'The night guard',
];
const BOT_CLUES = [
  'somewhere in the middle', 'pretty tame, honestly', 'a bit much',
  'completely over the line', 'mild but weird', 'nobody would survive it',
  'about as bad as it sounds', 'barely worth mentioning',
];

const WAIT = 'wait';

const pick = (list, rnd) => list[Math.floor(rnd() * list.length) % list.length];

function shuffled(list, rnd) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Everyone this bot could point at. Most games refuse a vote for yourself.
function others(ids, meId) {
  return ids.filter((id) => id !== meId);
}

function lobbyMove(room, bot, rnd) {
  // Charades and Guess Who are the two games that need something from every bro
  // before the host can start. A demo that cannot start them is not a demo.
  if (room.game === 'charades' && bot.words.length < 3) {
    const has = new Set(bot.words.map((w) => w.text.toLowerCase()));
    const free = BOT_WORDS.filter((w) => !has.has(w.toLowerCase()));
    if (free.length) return { type: 'addWord', text: pick(free, rnd) };
  }
  if (room.game === 'whoami' && bot.people.length < 2) {
    const has = new Set(bot.people.map((e) => (e.name || '').toLowerCase()));
    const free = BOT_PEOPLE.filter((n) => !has.has(n.toLowerCase()));
    if (free.length) return { type: 'addPerson', name: pick(free, rnd) };
  }
  return null;
}

function imposterMove(im, bot, rnd) {
  if (!im.participants.includes(bot.id)) return null;
  if (im.step === 'cards') {
    return im.seen.includes(bot.id) ? null : { type: 'peek' };
  }
  if (im.step === 'vote' && im.alive.includes(bot.id) && !im.votes[bot.id]) {
    const targets = others(im.alive, bot.id);
    if (targets.length) return { type: 'vote', playerId: pick(targets, rnd) };
  }
  if (im.step === 'guess' && im.alive.includes(bot.id) && im.imposters.includes(bot.id)
      && !(im.guesses && im.guesses[bot.id])) {
    // Wrong on purpose. A bot that guessed right would end the demo on a screen the
    // owner did not ask to see, and the losing branch is the one worth watching.
    return { type: 'guessWord', text: pick(BOT_WORDS, rnd) };
  }
  return null;
}

function charadesMove(ch, bot, rnd) {
  if (ch.actorId !== bot.id) return null; // only the actor touches anything
  if (ch.step === 'pick') return { type: 'startTurn' };
  if (ch.step === 'act' && ch.current && ch.current.wordId) {
    // Mostly right, sometimes skipped, so the owner sees both and the minus point.
    return { type: 'mark', result: rnd() < 0.8 ? 'got' : 'skip' };
  }
  return null;
}

function heartsMove(he, bot, rnd) {
  if (he.step !== 'draw' || !he.order.length) return null;
  if (he.order[he.turn % he.order.length] !== bot.id) return null;
  const down = [];
  for (let i = 0; i < he.deck.length; i++) if (!he.flipped[i]) down.push(i);
  return down.length ? { type: 'draw', index: pick(down, rnd) } : null;
}

function whoamiMove(wa, bot, rnd) {
  if (wa.done || !wa.assign[bot.id] || wa.solved.includes(bot.id)) return null;
  // Slowly, so the owner can watch the board fill rather than have it solved at once.
  return rnd() < 0.25 ? { type: 'gotIt' } : WAIT;
}

function likelyMove(lk, bot, ids, rnd) {
  if (lk.step !== 'vote' || lk.votes[bot.id]) return null;
  const targets = lk.allowSelf ? ids : others(ids, bot.id);
  return targets.length ? { type: 'likelyVote', playerId: pick(targets, rnd) } : null;
}

function gotchaMove(gt, bot, rnd) {
  if (gt.step !== 'play') return null;
  if (!gt.active[bot.id]) return null;          // cooling off, or out of the game
  if (gt.feed[0] && gt.feed[0].undoUntil) return null; // a move is still settling
  // Rarely. The race is the whole game, and a bot that climbed every tick would win
  // it before the owner had read their own mission.
  return rnd() < 0.12 ? { type: 'missionDone' } : WAIT;
}

function scaleMove(sc, bot, ids, rnd) {
  if (sc.step === 'clues' && !sc.clues[bot.id]) {
    return { type: 'scaleClue', text: pick(BOT_CLUES, rnd) };
  }
  // The line, not the room. Once a bro can miss the question and drop out of the round,
  // `ids` is the wrong list: ordering it gets every lock refused, and a bot outside the
  // line has nothing to lock at all.
  if (sc.step === 'order' && sc.line.includes(bot.id) && !sc.locked[bot.id]) {
    return { type: 'scaleLock', order: shuffled(sc.line, rnd) };
  }
  return null;
}

// `ids` is playing(room) - the bros actually in the running game, not everyone in
// the room. A bot that counted the sat-out would hand them votes nobody wants.
function nextBotAction(room, bot, ids, rnd) {
  const r = typeof rnd === 'function' ? rnd : Math.random;
  if (!bot || !bot.bot) return null;
  if (room.satOut && room.satOut.has(bot.id)) return null;
  switch (room.stage) {
    case 'lobby': return lobbyMove(room, bot, r);
    case 'imposter': return room.imposter ? imposterMove(room.imposter, bot, r) : null;
    case 'charades': return room.charades ? charadesMove(room.charades, bot, r) : null;
    case 'hearts': return room.hearts ? heartsMove(room.hearts, bot, r) : null;
    case 'whoami': return room.whoami ? whoamiMove(room.whoami, bot, r) : null;
    case 'likely': return room.likely ? likelyMove(room.likely, bot, ids, r) : null;
    case 'gotcha': return room.gotcha ? gotchaMove(room.gotcha, bot, r) : null;
    case 'scale': return room.scale ? scaleMove(room.scale, bot, ids, r) : null;
    default: return null;
  }
}

module.exports = { nextBotAction, WAIT, BOT_NAMES, BOT_WORDS, BOT_PEOPLE, BOT_CLUES };
