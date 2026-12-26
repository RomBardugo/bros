# CLAUDE.md

Notes for Claude (and anyone else) working on **BrozGamez** (called Bros until 2026-12-24), a site for live party games. Everyone plays from their own phone in one shared room. See `README.md` for what each game does from the player's side.

## Status (2026-12-24)

- **Live:** https://bros-tyel.onrender.com (Render free plan, one instance). https://brozgamez.onrender.com is a second service, kept for the owner to switch to later; it has its own rooms and is not kept up to date. Deploy to the live one.
- **Deploys are manual.** Pushing to `main` does NOT deploy by itself, because the Render service was created from the public repo URL and has no GitHub webhook. After a push, the owner opens Render and runs **Manual Deploy → Deploy latest commit**. So treat a push to `main` as "going live" and only push there when the owner approves.
- **On `main`:** the coral/cream design with 21 player characters, all six games (including **Trivia**), the yellow "?" how-to-play popup, English and Hebrew, the latest Imposter changes (see below), **Most Likely To**, and **Trivia** with its 390-question bank. The owner still has to run Manual Deploy in Render for it to be live.
- **Removed:** a sixth game, **The Race**, was built and taken out on 2026-12-24 because the owner didn't find it fun. Don't bring it back. The mockups in `mockups/` still show it.
- **Open items:**
  - A *Scores* screen exists in the design (points per player across the night). The app has no scoring for it yet, so the owner needs to decide the rules first.
  - Guess Who is styled as a draft and waits for the owner's feedback.
  - Possible next step: connect GitHub in Render so pushes deploy automatically.

## Stack and layout

Plain Node.js (18+) with **no dependencies** and no build step. The layout is flat:

| File | What it does |
| --- | --- |
| `server.js` | HTTP server. Serves the static files from a whitelist (plus `characters/*.svg` and `art/*.svg`), the JSON API under `/api/rooms/...`, and live updates over Server-Sent Events (`/api/rooms/:code/events`). `GET /healthz` is the health check. |
| `rooms.js` | All room and game state, kept in memory. Each player action is an entry in the `actions` table (`peek`, `vote`, `draw`, `moveCard`, `pickCharacter`, `setName`, ...), and those entries enforce the rules. `view(room, me)` builds what each phone is allowed to see, so secrets never reach the wrong phone. |
| `app.js` | The whole client in one file. Screens are HTML strings, applied by a small DOM morph patcher. Clicks go through `data-act="name"` → `actions[name]`, and inputs bind with `data-model`. `GAMES` and `RULES` (the "?" popup steps) live here. |
| `i18n.js` | Hebrew strings keyed by the English text (`I18N.HE`), plus `PATTERNS` for translating server error messages. |
| `words.js` | Word pools as `[English, Hebrew]` pairs: `WORD_BANK` (Imposter, about 280 words in 14 categories) and `CHARADES_WORDS` (about 200). Duplicates in `CHARADES_WORDS` are removed when the file loads. |
| `questions.js` | Most Likely To: 155 questions as `[English, Hebrew]` pairs in five categories (Friends, Family, Awkward, Grown-up, 18+). Server-side only, like `words.js`. Each gets a stable `id` so a room never repeats one. |
| `trivia-questions.js` | Trivia: 390 questions in 13 categories, each `[English, Hebrew, 4 answers, the same 4 in Hebrew, index of the right one]`. Server-side only. Each gets a stable `id`, and the file refuses to load if a row has the wrong number of answers or a right answer out of range. |
| `analytics.js` | Counts what the room does, rolled up per day in memory. Takes events from `rooms.js` through the `onEvent` hook. Holds no list of events, so memory stays flat however long the server runs. |
| `stats-page.js` | Builds the `/stats` page: plain server-rendered HTML, no scripts and no fonts, so it opens on a phone on bad wifi. |
| `characters.js` | The 21 characters (id, name, colors). Shared by the server and the client (UMD). The art is in `characters/*.svg`. |
| `art/` | Game card art. |
| `styles.css` | All styles. The new-design blocks are at the end of the file. |
| `sound.js` | Charades sounds, with a mute button. |
| `render.yaml` | Render blueprint. |

Rooms live in memory, so run **one instance**. A restart closes every open room.

## Rules that must hold

- **Every character always shows the player's name** next to it. On your own phone, your name sits in the coral pill.
- **One character per player per room.** The server enforces this in `addPlayer` / `pickCharacter` and returns a 409 with "X has it. Pick another one!". A character frees up when its player leaves.
- **Language:** the host picks English or Hebrew on the join screen before creating the room. After that it is **locked**: the server refuses `setLang`, and the room shows no flags. Hebrew uses a right-to-left layout.
- **New UI text** must go through `T('...')` in `app.js` **and** get a Hebrew line in `i18n.js`. Hebrew uses masculine forms. Wording to keep: bros = ברוז (one bro = ברו), never אחים; the code placeholder is ברו קוד; 3 of Hearts = 3 לב אדום; Imposter = המתחזה.
- **New games** need `RULES` steps (3 or 4 short steps) for the "?" popup.
- **The owner approves the look first.** For visual changes, show screenshots or a mockup before building, unless the owner says no mockup is needed.

## Game notes

- **Imposter:** no sound, so no phone gives the imposter away.
  - The talk clock is 15 seconds per bro still in.
  - Votes are public. A player can switch their vote by tapping someone else.
  - An imposter who isn't caught gets one guess at the word. A right guess means the imposters win; a wrong guess means the crew wins.
  - At the start, a player counts as **ready when they let go** of the held card, and the game starts once everyone has let go. A player who is still holding is not ready.
  - The talk screen shows only **who starts**, not the whole speaking order.
  - The big full-width "Hold to peek" shows the word with its category to the crew, and IMPOSTER with the hint to the imposter.
  - Word pools should stay general and funny.
- **Charades:**
  - Skip = −1 point, and the skipped word goes back in the hat.
  - The host builds the teams.
  - With fewer than 4 players, a team can have 1 bro, so 2 people can play.
  - **Nobody is capped on words.** `WORDS_PER_PLAYER` (5) is only what the hat is
    stocked to and the number the lobby nudges towards; `WORDS_HARD_CAP` (200) is a
    guard against a runaway client, not a rule of the game.
  - **The hat tops itself up.** `topUpWords` keeps `HAT_FLOOR` (6) playable words in
    front of the team whose turn it is, pulling from `CHARADES_WORDS` and, once that
    is exhausted, letting made-up words come round again. Words a bro wrote are never
    recycled. So the game ends when the host ends it, not when the hat empties.
- **3 of Hearts:**
  - Decks are one card per player or the full 52, with a messy or an ordered layout.
  - On the messy pile, only the current player can drag cards, and the drags show on every phone.
  - The winning card is highlighted.
- **Guess Who** (id `whoami`): works with 2 players or more. Nobody is ever given a person they added themselves.
- **Most Likely To** (id `likely`): needs 2 bros.
  - With **exactly 2 players**, voting for yourself is always on (`selfVoteOn`), otherwise every round would be a 1-1 tie. The reveal says whether the two agree, nobody is crowned when they don't, and the end screen shows the agreed count instead of the titles that need a crowd.
  - Votes are **secret until the reveal**. `view()` sends `voted` (who has locked in) during the vote and the picks only once the step is `reveal`, so a phone cannot see them early.
  - The reveal fires as soon as everyone is in, or when the clock runs out.
  - A tie gives the title to everyone tied. A round nobody voted in does not count and is re-run with a new question; after **three silent rounds in a row the game ends**, so an abandoned room stops rescheduling its clock.
  - Used question ids live on the room (`room.usedQuestionIds`), like `usedWordKeys`, so a rematch in the same room does not repeat questions.
  - A title the whole room ties for goes to nobody; "the loyal one" also needs at least 2 votes for the same bro.
  - The host can skip a question, type their own, reveal early or end the night.
  - **18+ is opt-in.** "Mixed" means every category *except* 18+; the host has to pick
    it by name. Same rule, same red badge, as Trivia.
- **Trivia** (id `trivia`): needs 2 bros.
  - **The server owns the clock.** A phone sends only the answer it tapped; the time is
    taken from the server's clock when the answer lands, so a slow phone is not punished
    and a doctored one cannot claim it answered in 0.1s.
  - **1,000 a question:** `TRIVIA_RIGHT_POINTS` (500) for being right, plus up to
    `TRIVIA_SPEED_POINTS` (500) scaled by the clock left. Wrong scores nothing however
    fast, so being right always beats being quick.
  - The four answers are **shuffled per question**, so the right one is not always in
    the same corner.
  - `view()` sends no `right`, no `picks` and no `quickest` until the step is `reveal`.
    During the question a phone learns only *how many* are in, never who picked what.
  - Steps run `question` → `reveal` (7s) → `board` (4s) → next, and the host can cut any
    of them short. A skipped question does not cost a round.
  - **No repeats:** `room.usedTriviaIds` remembers the night, and `trivia.asked`
    remembers the round. The night's memory can run dry and reset mid-round; the
    round's cannot, so one round never repeats itself.
  - 18+ is opt-in, as above. With no category picked the pool is everything except 18+.
  - **The categories are chosen to be fun, not to be a school syllabus.** The owner cut
    History and re-pointed the rest at the surprising, stupid and grubby end: Science
    became *Gross science*, and *Conspiracies*, *The internet* and *Drunk & hungover*
    were added. A question earns its place by having an answer worth arguing about. If
    you add a category, hold it to that: no capital cities, no formulas.
  - `TRIVIA_CATS` in `app.js` must match `TRIVIA_CATEGORIES` from the bank exactly, in
    the same order. The server rejects any category it does not know, so a typo in one
    list makes that button fail rather than fall back.
  - Three prizes come off the night's own numbers, and each is only given if somebody
    actually fits it.

## Staying connected

Phones hold one Server-Sent Events stream each, and **that stream is the weak point**:
a phone that is backgrounded (locked, or someone opening WhatsApp mid-round) can have
it killed with **no error event ever firing**, so `readyState` still reads open while
nothing is arriving. Before this was handled, such a phone sat on the reveal for ever
and never saw the next question. Four things keep it honest, and a change to any of
them should keep the others working:

- The server sends a **named `ping` event** every 20 seconds, not a bare `: ping`
  comment. A comment keeps the socket warm but fires nothing in the browser, so the
  page could not tell a live stream from a dead one.
- `watchdog()` in `app.js` reconnects after **45 seconds of silence**, checked every 10.
- `visibilitychange` and `pageshow` (back/forward cache) re-sync the moment the app
  comes back to the front. `store.connect` broadcasts, so reconnecting fetches state.
- `POST /actions` **returns the caller's own fresh view**, and `send()` applies it. The
  bro who pressed sees the result without waiting for the broadcast to come round,
  and a tap still registers on screen even while the stream is down.

`applyState` ignores a state older than the one on screen, since an action reply can
overtake a broadcast. An action refused because the room has already moved on
(`Not now`, 409) re-syncs quietly instead of showing the player an error.

**Nothing on a game clock may crash the process.** Rooms live in memory, so a crash does
not restart one room, it closes every room in the building mid-game. `setTimer` catches
and reports through `onError`, `broadcast` and each phone's `view()` are wrapped, and
`server.js` keeps last-resort `uncaughtException` / `unhandledRejection` guards.

## Telemetry

`/stats` answers three questions: how many came by, which game the room actually
wants, and how long it was played.

- **What is recorded.** Page opens and a per-day count of distinct phones; rooms made;
  bros joined; per game, starts, rematches, minutes, bro-minutes and average players.
- **What is never recorded.** No names, no room codes, no IP addresses, no words,
  questions or answers, and no per-event log. Only daily totals exist.
- **The phone id** is a random string the phone makes for itself and keeps in
  `localStorage` under `bros.aid`. It is only ever counted. Clearing site data throws
  it away. In private mode the visit still counts, just not as a unique one.
- **"Most liked" is bro-minutes** — minutes played times how many were playing — with
  **rematches** next to it, because a room starting the same game twice in a row is the
  clearest "that was good" the app can see without asking anybody.
- **Honest limits.** The app cannot tell "played to the end" from "walked away" without
  knowing every game's last screen, so it does not claim to: it reports a game dropped
  inside a minute as `Dropped` and leaves it there. A visitor is counted once *a day*,
  so a month's "visitors" is the sum of its nights, not distinct people.
- **A game is only counted when it ends**, so an abandoned room reports its minutes
  when it is swept, up to six hours later. Those minutes are filed against the night
  the game *started*, and the idle time before the sweep is not billed as play
  (`endPlay(room, endedAt)` takes the end from `room.touchedAt`).

### Seeing it

`/stats` needs `?key=` matching the **`STATS_KEY`** environment variable, set in
Render. With no key set, the page opens only from the machine the server runs on, so a
fresh deploy never serves the numbers to whoever guesses the path. A wrong key gets a
404, not a 403. `/stats.json?key=...` returns the same numbers as JSON.

### The free-plan catch

**Everything above lives in memory, and a free Render instance wipes its memory every
time it sleeps** — 15 minutes after the last visitor. So `/stats` only shows what has
happened since the instance last woke, which in practice means tonight.

The mitigation is the server log, which outlives the instance: the day's totals are
written as a `[stats] {...}` line every five minutes and again on `SIGTERM`, which is
what Render sends before it sleeps one. Those lines are in Render's log viewer and can
be read back. For history that survives properly, the numbers need to go somewhere
outside the instance — `createAnalytics({ sink })` takes a `(day, row)` callback for
exactly that, and `load(rows)` puts them back at boot.

## Run and test locally

```bash
npm start            # http://localhost:3000
PORT=3123 npm start
```

`node test-likely.js` (35 checks), `node test-trivia.js` (38), `node test-charades.js`
(9) and `node test-analytics.js` (25) check those rules against `rooms.js` with a faked
clock, so a whole night runs in milliseconds. No dependencies, no runner. The other
three games have no automated tests.

`test-analytics.js` is the one to run after touching `rooms.js` lifecycle code: it
covers the counting, that an abandoned room still reports its minutes against the right
night, that going back twice does not count a game twice, and that no name or room code
reaches the store.

For everything else, drive several phone-sized browser pages against a local server with
Playwright: create a room, have 3 more pages join, then play each game in English and
Hebrew and watch for page errors. Each phone needs **its own browser context** — the
session lives in `localStorage`, so pages sharing a context share a player.

## Git

- `main` is what Render deploys. Work on a branch, then fast-forward `main` once the owner approves.
- Keep personal details out of this public repo.
