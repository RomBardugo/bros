# Bros

Live party games for a group. Everyone plays from their own phone: the host creates a room, friends join with a 4-digit code, and the host picks the game.

Games:
- **Imposter**: everyone gets the same secret word except the imposter(s), who only get a category hint. Hold the card to peek, talk it out in speaking order (15 seconds per bro still in, so the clock shrinks as bros get voted out), then vote on the phones: tap a bro and everyone sees who voted for who; switch by tapping someone else. An imposter who gets away gets one shot at typing the word: right wins it, wrong hands the win to the crew. No sound, so no phone gives the imposter away.
- **Charades**: players drop as many words in the hat as they like, the host sets the teams and picks who acts. The actor and the host see the word; the host taps Got it (+1) or Skip (−1). Skipped words go back in the hat, and the hat tops itself up as you work through it, so the game lasts as long as you want it to. Game sounds included, with a mute button.
- **3 of Hearts**: a deck of face-down cards. Players take turns flipping one; whoever flips the 3 of hearts wins. The host picks the deck: one card per player (someone wins in a single round) or the full 52. On the messy pile, the bro whose turn it is can drag cards around and every phone watches them move; nobody else can touch the cards. Wins are tallied for the night.
- **Guess Who**: everyone adds people to a pool (a name, a photo, or both). Each player is given a different person from the pool, never one they added. Every phone shows everyone else's person but hides your own. The guessing happens out loud; tap "I guessed it!" to see yours. The host can reveal everyone or deal a new round.
- **Most Likely To**: a question comes up — *who's most likely to show up late to their own wedding?* — and everyone votes for a bro in secret. Nobody sees a pick until the clock runs out, or until everyone is in, whichever comes first; most votes wins the title, and a tie gives it to everyone tied. The host sets the rounds (5–20), the question pack (Friends, Family, Awkward, Grown-up or Mixed), the time to vote (10/15/30s) and two switches: whether you can vote for yourself and whether names show under each bro at the reveal. The host can skip a question or type their own. After the last round, four titles go out from the whole night's votes: Pick of the night, The invisible one, The loyal one and The odd one out — a title the whole room ties for goes to nobody. Needs 2 bros. With exactly 2, voting for yourself is always on, the reveal says whether you two agree, and the end screen shows how many rounds you agreed on. The 130 questions live in `questions.js`, in four categories, and never repeat in a room until the pack runs dry.

- **Don’t Get Got**: the odd one out here — there is no clock and no turn order, and the phone is meant to stay on the table. It is a race up three rungs: clear an **easy**, a **medium** and a **hard** mission and the night is yours. Each mission is a precise thing to pull off on the people in the room, in normal conversation, without being rumbled (*work the words “anteater” into the conversation naturally, without anyone asking what it has to do with anything*; *get two other players to swap seats, without saying “swap seats”*; *say with total confidence that Will Smith played the lead in The Matrix, get corrected, and insist for two more sentences that you are right*). Then you own up: **I did it** moves you up a rung, **Busted** burns the mission and lets you name the bro who caught you — they keep their accusation and earn a swap, and you redraw at the same level. You get **one accusation for the whole night**, and to use it you have to say out loud what you think the mission was; get it wrong and it is gone. The moment anyone taps, every other phone buzzes — that is the funny part, so the host can also save every reveal for the end. Five seconds to undo a mis-tap. The host sets the accusations (1–3), the free swaps (0–3), whether a caught bro waits 3 or 5 minutes before the next mission, and whether the last rung hands everyone a fresh accusation. Needs 3 bros. The **75 missions** live in `missions.js`, 25 per level.
- **Number Scale**: every bro gets a different secret number from 1 to 100 and the same absurd question — *something the surgeon whispers to you a second before the anaesthetic kicks in*, where 1 is professional and reassuring and 100 is you fighting with everything you have to stay awake. You answer **out loud**, at your number's level, then type what you said so the room remembers it. Then everyone privately puts the bros in order, lowest to highest, from what they said — everyone who wrote something, that is: miss the question and you sit that round out and are back in on the next one. Anyone's answer can be given a 😂, 🔥, 💀, 🤯 or 🤨 — tap a reaction somebody has already given to join it, or the ☺+ to start a new one; you see how many gave each, never who. The reveal opens the real order one card at a time, and the scoring pays 10 for a bro in exactly the right place, 5 for one place out and 15 more for getting everyone else right — you are never scored on placing yourself. Two tags go out each round: *read the room* and *miles off*. The host sets 1–100 or 1–10, the question packs and whether to keep score, can swap a question or ask their own, and can put **30 seconds** on the clock whenever the talking has died down — it does not start by itself, because the answers happen out loud. Needs 3 bros. The 30 questions live in `scale-prompts.js`, in three packs: Classic, Dates & friends and Embarrassing.

Both of those are **companion games**: the real game happens between the people in the room, and the app is only the referee holding the secrets and the score. Numbers are drawn at least 5 apart so two bros are never impossible to tell apart, and nothing secret — a live mission, a number, an ordering — is ever sent to another phone before the reveal.

Everyone joins with a name, then picks a character on "Pick your look" (21 characters in `characters.js`, pictures in `characters/`). Each character can belong to only one player in a room: the server checks it, so two phones tapping the same one at once can't both get it, and it frees up again when that player leaves. A character is always shown together with the player's name, and your own name sits in a coral pill.

The host picks the language for the whole room: English (default) or Hebrew, with the small US / Israel flags when creating the room. It is locked once the room exists. Everyone in the room follows it, and Hebrew gets a right-to-left layout. Every Hebrew string lives in `i18n.js`, keyed by the English text; new text in `app.js` goes through `T('...')` and needs a Hebrew line there.

Every game has a yellow "?" button (in the lobby and at the top of the game) that opens a short step-by-step "How to play" popup. The steps live in `RULES` in `app.js`.

## Run it

Needs Node.js 18 or newer. There are no dependencies to install.

```bash
npm start            # http://localhost:3000
PORT=8080 npm start  # any port
```

To play on phones on the same Wi-Fi, open `http://<your-computer's-IP>:3000` on each phone.

## Deploy

### What the site counts

The server keeps a per-day tally so the owner can see how many people came by, which
game gets played most, and for how long. It records page opens, rooms made, bros
joined, and per game the starts, minutes and average players.

It does **not** record names, room codes, IP addresses, or anything typed or guessed in
a game, and it keeps no event log — only daily totals. Each phone makes up a random id
for itself, kept in `localStorage` as `bros.aid`, which is only ever counted; clearing
site data throws it away. The numbers are at `/stats`, behind the `STATS_KEY`
environment variable.

**Render (free):** this repo includes `render.yaml`. Push it to GitHub, then open `https://render.com/deploy?repo=<your GitHub repo URL>` (or in Render: New → Blueprint → pick the repo) and click Apply. Render gives you a link like `https://bros-xxxx.onrender.com` to share. On the free plan the app sleeps after 15 minutes with nobody on it; the first visit after that takes about a minute to wake up, and any open rooms are gone.

It's a single Node process, so any host that runs `npm start` works (Render, Railway, Fly.io, a small VPS). Keep in mind:

- **Run one instance.** Rooms (and Guess Who photos) live in the server's memory, so every phone in a room must reach the same process. A restart closes all open rooms.
- **Allow streaming responses.** Live updates use Server-Sent Events on `/api/rooms/:code/events`. Behind nginx, turn off buffering for that path (the server already sends `X-Accel-Buffering: no`).
- **Use HTTPS** in production so the invite button's share sheet and copy-to-clipboard work on phones.
- Health check: `GET /healthz`.

## How it works

```
server/
  index.js   HTTP server: static files, JSON API, live updates (SSE), Guess Who photos
  rooms.js   rooms, players, rules for all four games, what each phone may see
  words.js   Imposter word bank (category → words) and Charades extras, each in English and Hebrew
public/
  index.html, styles.css   Sticker Pop design
  app.js     all screens; re-renders from the server's state
  i18n.js    Hebrew for every string, plus the saved language choice
  sound.js   game sounds made with Web Audio (no audio files); never used in Imposter
test/
  rooms.test.js    game rules
  server.test.js   four simulated phones play all four games over HTTP
```

- The server is the source of truth. Phones send actions (`POST /api/rooms/:code/actions`) and get their own personal view of the room pushed back. Secrets never leave the server for players who shouldn't see them: the imposter never receives the word, Charades guessers never get the word, face-down cards carry no rank or suit, and in Guess Who your own person (name and photo) is never sent to your phone until you guess it or the host reveals.
- Guess Who photos are shrunk on the phone (max 360px JPEG) before upload, kept in memory with the room, and served from `/api/rooms/:code/images/:id?token=` only to phones allowed to see them.
- Timers (the 3-2-1, the turn clock, the discussion timer) run on the server, and phones correct for clock differences.
- Each phone keeps its seat in `localStorage`, so a refresh or a dropped connection rejoins the same room automatically.
- Invite links look like `/r/ABCD` and open straight to the name tag for that room.

### API

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/api/rooms` | `{ name, vibe }` | Creates a room; the caller is the host. Returns `{ code, token, playerId }`. |
| GET | `/api/rooms/:code` | | `{ exists, players, full, ... }` |
| POST | `/api/rooms/:code/join` | `{ name, vibe }` | Returns `{ code, token, playerId }`. |
| GET | `/api/rooms/:code/events?token=` | | SSE stream of `state` events for this player. |
| POST | `/api/rooms/:code/actions` | `{ token, type, ... }` | See `HANDLERS` in `server/rooms.js` for every action. |
| GET | `/api/rooms/:code/images/:id?token=` | | A Guess Who photo, if this player may see it. |

## Limits and next steps

- **No limit on how many play.** Past 21 bros two may share a character, since there are only 21 to go round; names always show, so you can still tell who is who. As many Charades words as you like (five each is the nudge) and 5 Guess Who people per player; 1–3 imposters; 2–4 teams.
- Most Likely To has an **18+ category**. It is opt-in: the host has to pick it by name, and it never turns up in the default mix.
- **Had enough of a game?** Tap *Sit this one out* and you drop to a waiting screen while the others finish. You stay in the room and you are back in for the next game.
- Rooms are in memory and close after 6 hours with nobody connected.
- **Room code `0000` is a demo room.** It comes with four mock bros already in it, so
  you can play every game through on your own to see how they go. The lobby says so,
  and nothing that happens in it is counted in the site's numbers.
- Fonts load from Google Fonts. Self-host them if you want the app to work fully offline.
- Ideas: renaming teams, more word packs, and persisting rooms in Redis so you can run more than one server.
