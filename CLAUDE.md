# CLAUDE.md

Notes for Claude (and anyone else) working on **Bros**, a site for live party games. Everyone plays from their own phone in one shared room. See `README.md` for what each game does from the player's side.

## Status (2027-01-02)

- **Live:** https://bros-tyel.onrender.com (Render free plan, one instance). https://brozgamez.onrender.com is a second service, kept for the owner to switch to later; it has its own rooms and is not kept up to date. Deploy to the live one.
- **Deploys are manual.** Pushing to `main` does NOT deploy by itself, because the Render service was created from the public repo URL and has no GitHub webhook. After a push, the owner opens Render and runs **Manual Deploy → Deploy latest commit**. So treat a push to `main` as "going live" and only push there when the owner approves.
- **On `main`:** the coral/cream design with 21 player characters, all seven games, the yellow "?" how-to-play popup, English and Hebrew, the latest Imposter changes (see below), **Most Likely To**, the two **companion games** (Don’t Get Got and Number Scale) with the owner's own mission and prompt banks, the per-player **sit this one out**, and the **animated home screen**. The owner still has to run Manual Deploy in Render for it to be live.
- **Removed, twice over. Don't bring either back.**
  - **The Race** was built and taken out on 2026-12-24: the owner didn't find it fun. The mockups in `mockups/` still show it.
  - **Trivia** was built and taken out on 2026-12-27, same reason, after a second pass that rebuilt its whole question bank around funnier categories. It is gone from `rooms.js`, `app.js`, `styles.css`, `i18n.js` and the docs, and `trivia-questions.js`, `test-trivia.js` and the trivia mockups are deleted. Its **18+ category lives on in Most Likely To**, which the owner kept.
  - The pattern is worth reading before building the next new game: two of the last three new games were cut for not being fun. Build a mockup, get a yes, and expect the real test to be whether a room actually enjoys it.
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
| `missions.js` | Don’t Get Got: 75 missions, 25 in each tier (easy, medium, hard), bilingual, with a `minPlayers` and a `category` each. Server-side only. Stable ids (`dgg-easy-01`), so a room never repeats one. |
| `scale-prompts.js` | Number Scale: 30 prompts in three categories (Classic, Dates & friends, Embarrassing), each with its own 1-end and 100-end labels, bilingual. Stable ids (`ns-classic-01`). Server-side only. |
| `questions.js` | Most Likely To: 155 questions as `[English, Hebrew]` pairs in five categories (Friends, Family, Awkward, Grown-up, 18+). Server-side only, like `words.js`. Each gets a stable `id` so a room never repeats one. |
| `bots.js` | The demo room's mock bros. One pure function, `nextBotAction`, returns the single action a bot would take next, or `WAIT`, or nothing. `rooms.js` runs it through the ordinary `act()`. Server-side only. |
| `analytics.js` | Counts what the room does, rolled up per day in memory. Takes events from `rooms.js` through the `onEvent` hook. Holds no list of events, so memory stays flat however long the server runs. |
| `stats-store.js` | Writes each day's numbers to a file on the Render disk and reads them back at boot, so `/stats` outlives a deploy. Off, and the app unchanged, unless `STATS_DIR` is set. |
| `stats-import.js` | Reads the nights that exist only as `[stats]` lines in the Render log back into the store. One-off, through `STATS_SEED`; also a CLI. |
| `stats-page.js` | Builds the `/stats` page: plain server-rendered HTML, no scripts and no fonts, so it opens on a phone on bad wifi. |
| `characters.js` | The 21 characters (id, name, colors). Shared by the server and the client (UMD). The art is in `characters/*.svg`. |
| `art/` | Game card art. `welcome-crew.svg` is also the home-screen animation — see below. |
| `styles.css` | All styles. The new-design blocks are at the end of the file. |
| `sound.js` | Charades sounds, with a mute button. |
| `render.yaml` | Render blueprint. |

Rooms live in memory, so run **one instance**. A restart closes every open room.

## Rules that must hold

- **Every character always shows the player's name** next to it. On your own phone, your name sits in the coral pill.
- **No cap on how many bros a room holds.** There was one at 12; the owner took it off
  on 2027-01-01, mid-party, with 21 people in a live room. `roomInfo` still sends
  `full`, always `false`, so an older page still understands the answer. Three things
  had to give way with the cap, and all three are in `rooms.js`: characters repeat once
  the 21 run out (below), the 3 of Hearts deck takes as many packs as the room needs
  (`newDeck`), and Number Scale widens its range rather than hand two bros the same
  number (`scaleRange` — a room of 12 on the 1-10 scale is the ordinary way to hit it).
  `test-crowd.js` covers all of it.
- **One character per player per room, while there are characters to go round.** The
  server enforces this in `addPlayer` / `pickCharacter` and returns a 409 with "X has
  it. Pick another one!". A character frees up when its player leaves. **Past 21
  players the rule relaxes** and two bros may wear the same face: turning someone away
  at the door is a worse answer, and every character carries its player's name anyway,
  which is what the rule was protecting. The client's pick grid opens back up at the
  same point — greying out all 21 would leave the next bro nothing to tap.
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
    The host's number of packs is a **floor, not a ceiling**: a room bigger than a pack
    gets as many as it needs, or the bros at the end of the order never draw.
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
    it by name, and it wears a red badge. `ADULT` is exported from `questions.js` so the
    name of the category lives with the questions.
- **Don’t Get Got** (id `gotcha`) and **Number Scale** (id `scale`) are **companion games**:
  the play happens face to face and the app only holds the secrets and the score. They
  are a different shape from the other five, so expect them to break assumptions that
  hold elsewhere.
  - **Don’t Get Got is a race up three rungs, not a score.** Clear an easy, a medium and
    a hard mission and the night is yours. There are no points anywhere in it; if you
    find yourself adding a tally, you are rebuilding the version the owner replaced.
  - **Don’t Get Got has no turn order and almost no clock.** Nobody is waiting on
    anybody, and the room only moves when a bro owns up or the host ends it. The only
    two timers are `gotchaSettle` (the 5-second undo window, which has to close itself:
    a bro can win and the room then put their phones down, so nothing else would ever
    run) and `gotchaCool:<id>` (the optional wait after being caught). Don't add a
    third without a reason.
  - **One accusation each, for the whole night.** Not one per target. It is spent only
    on a wrong accusation, and `missionCaught` refuses a catcher who has none left —
    a bro on zero is kept out of the "who got you?" list *and* rejected if one is sent
    anyway, because the list is only the client's half of it.
  - **Being caught costs the mission, never the rung.** The caught bro redraws at the
    same tier; the catcher keeps their accusation and gains a swap. Dropping a rung was
    tried and makes the game unwinnable in a sharp room.
  - **The feed is the game's only output, so it has to interrupt.** Phones are face down.
    A new entry fires a sound, a vibration and a toast on every other phone; that moment
    is the point of the game. `react()` diffs the feed by entry id to find it.
  - **The undo window is 5 seconds**, enforced on the server (`GOTCHA_UNDO_MS`), and the
    feed entry carries the mission object and the id of the one drawn after it, so an
    undo can hand the old mission back and release the new one. A client-only undo would
    have left the room already told.
  - **A swapped mission stays marked used.** Otherwise the swap buys nothing: the same
    mission comes round again later in the same room.
  - **The mission bank is the owner's, word for word, and precise on purpose.** Every
    mission names the exact word, sentence or action and says what counts as being
    rumbled. A loose one ("get someone to laugh") ends in an argument rather than a
    catch, because nobody can say whether it happened. Keep new ones that tight.
  - **`minPlayers` is enforced** in `tierPool`: a mission that needs a third bro to
    work is never dealt to a room that small. A room of three therefore sees 25 easy,
    23 medium and only 6 hard, which is thin but recycles rather than running dry.
  - **Number Scale draws numbers at least 5 apart** (`drawNumbers`). Two bros on 51 and 52
    cannot be ordered by anyone however good their answers were, which turns the round
    into a coin toss. The gap relaxes to 3 and then to 1 only if the range genuinely
    cannot hold it, and the function never returns a short list.
  - **Nobody is scored on placing themselves.** `scoreGuess` skips the scorer: they know
    their own number, so it would be free marks that scale with nothing. Both functions
    are pure and exported, and `test-games.js` covers them directly.
  - **The ordering list is shuffled per phone** (`sc.shown`), not sent in true order or in
    the order bros typed. Either would hand out the answer.
  - **Drag by the handle, or the arrows — both, and keep both.** This used to say "no
    drag", for three reasons. The owner asked for a drag on 2027-01-01, so it is there,
    built so those three reasons do not come back:
    - *A drag fights the page scroll.* `touch-action: none` is on the **handle alone**,
      never on the row or the list, so a finger anywhere else still scrolls the page.
      Put it on `.order-row` and the line becomes a trap on a long list.
    - *It needs two hands.* The **arrows stay**. They are the one-handed way, the
      screen-reader way, and on a line of twenty they beat dragging a row past fifteen
      others. Don't remove them to tidy the row up.
    - *It reads backwards in right-to-left.* The axis is **vertical**, so it does not.
      The handle sits at the row's start edge via `margin-inline-start`, which flips.
    - Rows move by `transform` only while the finger is down, and `ui.order` is not
      touched until the row lands, so a half-finished drag cannot leave the line in a
      state nobody chose. `render()` returns early while `ordDrag` is set — otherwise
      another bro locking in redraws the list from under the finger — and the positions
      are rewritten by hand during the move, or a row reads "1" while sitting third.
  - **What `view()` must never send**, and the reason each one matters:
    - another bro's **active mission text** — knowing it is exactly how you avoid being got;
    - a **secret number** before the reveal, including on the ordering screen, where it is
      held rather than printed because that is the phase with a bro either side of you;
    - another bro's **ordering** before the reveal.
    `test-games.js` asserts all three, and the browser test re-checks them against the
    real page HTML rather than the API, because a leak in a template is still a leak.
  - **Writing a clue is what puts a bro in the round.** One who wrote nothing is not in
    the line, is not ordered, does not order and is not scored: they are shown as sitting
    that round out, by name to the room and on their own phone, and they are back in on
    the next question. This replaced the older rule that kept them in the line "so the
    positions do not shift". The owner asked for the change on 2027-01-02, and it is also
    what stops the room waiting on the one bro who is not looking at their phone.
  - A bro who **did not lock** before a forced reveal scores nothing and is shown as such.
  - **A round has a roster, fixed when it is dealt** (`sc.dealt`), and a line, fixed when
    the clues close (`sc.line`). Neither is ever recomputed from `playing(room)`, and this
    is the single most important thing in the game:
    - The numbers and the per-phone shuffled lines are dealt **once**. Checking the steps
      against the room instead wedged a live party on 2027-01-02: a bro walked in
      mid-round, so the clue step waited for a clue he had no number to give, and then
      **every lock was refused for everybody** — each phone sent the line it had been
      shown, one bro short of what the server was counting, and got "Put everyone in the
      line first" for ever. `test-scale.js` opens with that exact case.
    - `playing(room)` answers "who is in the room". Once a round is running that is a
      different question from "who is in this round", and only the second one is the
      game's. `scaleDealt(room)` is the roster still present; `sc.line` is who is sorted.
    - `dropFromGame` takes a leaver out of `dealt` and `line` too, or the step it was
      waiting on never closes.
  - **Reacting to an answer** (😂 🔥 💀 🤯 🤨) is on the clue board and on the reveal.
    Five things about it are load-bearing:
    - **The set is closed and the server holds it** (`SCALE_REACTIONS`). This is the one
      place in Bros where a phone puts something on every other phone in the room, so it
      may only pick from a list, never send text. An open field there is a message board
      with the owner's name on it.
    - **Counts go out, names do not.** `view()` sends each answer's reactions as
      `{ emoji, n, mine }` — how many, and whether this phone is one of them. Who laughed
      at whom is for the room to work out by looking up from their phones.
    - **Not on the ordering screen**, and not as taste: the rows there carry the drag,
      whose spacing maths assumes every row is one height (`mine.height + ROW_GAP`). A
      reaction strip makes rows differ, and the line would shift by the wrong amount
      mid-drag. Putting them there means fixing the drag to measure each row first.
    - **The reveal is the real home for them.** The clue board closes the instant the last
      bro writes, so in a round where everyone answers there is no board left to react on.
      That was found by a test expecting otherwise, not by guessing.
    - They are cleared with each new question, and a bro who leaves or bows out takes
      theirs with them, given and received.
  - **The clock is the host's, and it starts when they say.** `scaleClock` gives the room
    30 seconds (`SCALE_CLOCK_MS`) on the clues or on the ordering, and `scaleClockStop`
    takes it back. It is deliberately **not** started with the round: these answers are
    given out loud and at the room's own pace, and a clock running from the first second
    turns a companion game into a quiz. Out of time on the clues closes the line around
    whoever wrote something; with fewer than two of those there is nothing to order, so
    the room stays put rather than break.

- **Sitting a game out** (any player, any game): a bro who has had enough taps **Sit
  this one out** under the game. They stay in the room and in the player list, and
  they are back in automatically at the lobby. Three things make this safe, and all
  three matter:
  - `room.satOut` holds the ids, and **`playing(room)` is what game logic must count**,
    never `room.players`. Most Likely To and Charades read the room live every round,
    so without this they sit waiting for a vote or hand the turn to someone who left.
  - **The server refuses their actions** (`OUT_OK` is the short allowlist). Marking them
    out is not enough: a vote from the waiting screen would still land in the tally.
  - `dropFromGame` is shared with `removePlayer`, so bowing out and leaving the room
    cannot drift apart. The host hands over through `passHost`, which prefers someone
    still playing, and a game everybody bows out of goes back to the lobby.
  - **There is no way back into a round in progress**, by design: roles, hands and turn
    order were dealt without them. Don't add a rejoin button without solving that per
    game first.

## The home screen moves

The crowd on the welcome screen is animated, and the animation is a `<style>` block
**inside `art/welcome-crew.svg`**. CSS animations run in an SVG loaded through an
ordinary `<img>`, so this costs nothing but the bytes and `app.js` does not take part.
Three things are worth knowing before touching it:

- **The characters bob on deliberately mismatched clocks** (3.9s to 5.1s, with negative
  delays). Equal durations read as a marching band rather than a room of people. The
  props animate on their owner's clock: the fist with the mascot, the mug and the hand
  with the beer guy, or they drift out of the hand they are drawn in.
- **Chromium does not pass `prefers-reduced-motion` into an SVG loaded as an `<img>`.**
  The media query inside the file is correct — it works when the SVG is opened as its
  own document — and does nothing on the home screen. So `app.js` checks the preference
  itself (`stillArt()`) and asks for **`art/welcome-crew-still.svg`**, a name with no
  file behind it: `server.js` answers it with `welcome-crew.svg` minus the `<style>`
  block (`stripStyle`). That is one file on disk on purpose. A second copy would hold
  15KB of duplicated path data and drift from the original the first time the art was
  touched. If you rename either constant, rename it in both files.
- **The animation hooks are classes added to the existing art**, not new drawing:
  `.bob` on each of the nine top-level groups, `.smoke`/`.s1`/`.s2`, `.glint` (clipped
  to `#lens`, the mascot's sunglasses), `.foam`, `.earL`/`.earR`. Re-exporting the SVG
  from a drawing tool will throw all of them away.

## The demo room

Type **`0000`** as the room code and you get a room of your own with **four mock bros**
already in it, so every game can be played and watched start to finish from one phone.
It is for the owner's own testing; nobody else is told about it, though the code is of
course guessable, and a stranger who finds it just gets a demo.

- **`newCode()` never hands `0000` out**, so a real room can never collide with it. With
  the guard removed a real room would not merely share the code, it would *become* a
  demo: `room.demo` is set from the code in `createRoom`.
- **Nothing from a demo reaches `/stats`.** `room_created`, `joined`, `game_started`,
  `game_ended` and `room_closed` are all skipped for it. Without that, the owner's own
  testing would be the busiest night on the chart, and testing happens far more often
  than parties.
- **The bots go through the real `act()`**, with their own tokens, so every rule applies
  to them — the host check, the sat-out allowlist, `view()` filtering. That is the point:
  the demo exercises the real game rather than a second copy that can drift from it.
- **A bot never acts for the human.** If the owner is the charades actor or it is their
  turn to draw, the room waits for them, exactly as it would with real people.
- **`WAIT` is not `null`.** A bot that is biding its time (Don't Get Got, Guess Who)
  returns `WAIT`; only "no bot has anything to do at all" stops the loop. Returning
  `null` while dawdling put the whole room to sleep mid-game, and it never woke up.
- **The loop stops when nobody is watching** and when it has had `BOT_IDLE_STOP` (3)
  ticks with nothing to do. It has to: `setTimer` calls `touch()`, so a loop that always
  rescheduled would keep the room out of the sweep for ever and broadcast to nobody.
  A human action or a reconnect wakes it.
- **An abandoned demo is replaced, not rejoined.** Nobody watching and quiet for
  `DEMO_STALE_MS` (45s) means the next person to type the code gets a clean room.
  Rejoining would drop them into a game whose roles were dealt without them, as a sixth
  bro, standing next to the player they used to be. Coming back inside that window, or
  reconnecting with the session still in the phone, keeps the game you left.
- **The host says how many mock bros** there are, in the lobby, from none up to 20 (one
  per spare character, so no two turn up wearing the same face). A big demo moves more
  bots per tick than a small one: one at a time reads best with four, and is
  unwatchable with twenty.
- **The last human out closes it**, bots and all.
- The lobby wears a **Demo** badge and a line saying the others are mock players. A room
  that plays itself must never be mistaken for a real night.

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

### Where the numbers actually live

Counting happens in memory, and **memory does not survive a deploy, a restart or a
crash**. On the free plan it did not survive the night either: the instance slept 15
minutes after the last visitor and woke up empty. The owner moved to the paid plan on
2027-01-02, so it no longer sleeps, but a deploy still wipes it — and the owner deploys
far more often than he throws a party.

So the day's numbers go to a **disk**, through `stats-store.js`:

- **It is off unless `STATS_DIR` is set**, and everything runs exactly as it did before
  when it is. No disk, a full disk, an unreadable file: all of them mean "carry on
  counting in memory". Telemetry is never worth taking the server down for, so every
  call in there swallows its own errors.
- **One small JSON file per day**, written at most every 10 seconds (`sink` fires on
  every tracked event, which is far too often to touch a disk). A crash costs at most
  that window.
- **Written to a `.tmp` and renamed.** Renaming is atomic, so a crash mid-write can
  never leave half a file that fails to parse at the next boot. A `.tmp` found at boot
  is swept up.
- **A finished day keeps only how many phones came, never which.** Today's row holds
  the id set because it is still deduplicating; the moment the day turns, the file is
  rewritten as a count. That keeps the promise above that only daily totals exist, and
  it is also the difference between a few KB a year and about 44MB of raw ids.
  `analytics.js` carries that count in `day.seeded`, and `load()` takes `visitors` as
  either a list or a number.
- **`load()` runs before anything can be counted.** The other way round, the first event
  of the night creates today's row and the stored one overwrites it.
- **`SIGTERM` flushes the store directly**, not by way of the server's `close` handler:
  phones hold open SSE streams, so `server.close()` often does not finish inside the
  two seconds before the process exits.
- The window on disk is 400 days; older files are deleted as they are read past.

### Importing the nights from before the disk

Every night before 2027-01-02 exists only as `[stats]` lines in Render's log viewer.
`stats-import.js` turns a saved log into stored days, either as a CLI
(`node stats-import.js <log-file>`) or at boot by pointing **`STATS_SEED`** at a file.
It only fills days the disk does not already have, so it is idempotent and safe to
leave set; a night counted live is never overwritten by one reconstructed from a log.

Three things it has to get right, each found by testing rather than reasoning:

- **The breadcrumb says `peakRooms`; a stored row says `peak`.** Miss the rename and
  every imported night reports a peak of zero.
- **A day can hold several runs.** Counting was in memory, so each restart began again
  at zero and a day's lines climb, drop to nothing and climb again. The last line of a
  day is the last *run*, not the day, so each run is closed off and the totals added.
  The run boundary comes from the **boot line** the server prints (`Bros is live on`,
  or the newer `[stats] store at`), with a fall in the counters as a fallback for a
  pasted excerpt that has no boot line in it. The fallback alone is not enough: a
  two-run test produced two identical lines, nothing fell, and the restart was
  invisible — six visits were reported as three.
- **A truncated line must be reported, not skipped.** Log viewers cut long lines, and
  the regex is deliberately not anchored on a closing brace so a half-line is counted
  as unreadable instead of quietly dropping a night.

**The numbers it produces are not exact, and it says so.** Visits, rooms and joins add
up correctly: they are things that happened. *Visitors does not* — a phone that came
back after a restart is counted once per run, so the figure is an upper bound and there
is no way to tell from a count. Where a restart leaves no trace at all, visits are a
lower bound instead. An imported night is a reconstruction; a stored one is a record.

The **server log still carries the same numbers** as a `[stats] {...}` line every five
minutes and on `SIGTERM`. That is belt and braces, and it is what the history before
2027-01-02 exists as — Render's log viewer is the only place those nights were recorded.

`render.yaml` declares the disk (`/var/data`, 1GB) and `STATS_DIR`. A disk pins the
service to a **single instance** and rules out zero-downtime deploys; both were already
true of this app, because rooms live in memory.

## Run and test locally

```bash
npm start            # http://localhost:3000
PORT=3123 npm start
```

The Number Scale drag is client-only and has no unit test; it is covered by driving a
real page (a 5-bro line and a 21-bro one): the row lifts, the numbers follow it, the
line that lands is the line that locks in, a tap on the handle changes nothing, and a
swipe on the row body is still left to the page to scroll.

`node test-likely.js` (35 checks), `node test-sitout.js` (22), `node test-charades.js`
(9), `node test-analytics.js` (25), `node test-bots.js` (73), `node test-crowd.js` (32),
`node test-scale.js` (69), `node test-stats-store.js` (23), `node test-stats-import.js` (24)
and `node test-games.js` (125) check those rules
against `rooms.js` with a faked clock, so a whole night runs in milliseconds. No
dependencies, no runner. Imposter, 3 of Hearts and Guess Who have no tests of their
own, though `test-sitout.js` touches five of the seven games.

`test-games.js` is the one to run after touching either companion game. Alongside the
rules it asserts the three things that must never leak (another bro's live mission, a
secret number before the reveal, another bro's ordering), that a small room is never
dealt a mission it cannot do, and covers `drawNumbers` and
`scoreGuess` directly, since both are pure.

`test-bots.js` starts all seven games in a demo room and plays each one with the bots,
which makes it a rough smoke test of every game at once, and checks that nothing a demo
does reaches the analytics store.

`test-crowd.js` is the one to run after touching anything that counts players. It fills
a room with 13, 21, 30 and 60 bros and starts every game in it, which is how the things
that quietly assumed 12 were found.

`test-scale.js` is the one to run after touching Number Scale. It is built around the
question "who is in this round": a bro walking in mid-round, a bro writing nothing, a bro
bowing out mid-round, the host's clock, the reactions, and a second round starting clean.
The first two of those each used to leave a live room unable to move.

`test-stats-store.js` is the one to run after touching anything that persists the
numbers. It covers a night surviving a restart without double-counting a phone, a
finished day keeping its count and losing its ids, and the three ways a disk can be
unusable (absent, unwritable, holding a corrupt file) — none of which may throw.

`test-stats-import.js` covers reading the log back: a night split across restarts
adding up, the two runs that reach the same totals and need the boot line to be told
apart, a truncated line being reported rather than dropped, and an import never
overwriting a night the disk already holds.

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
