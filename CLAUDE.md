# CLAUDE.md

Notes for Claude (and anyone else) working on **Bros**, a site for live party games. Everyone plays from their own phone in one shared room. See `README.md` for what each game does from the player's side.

## Status (2026-12-24)

- **Live:** https://bros-tyel.onrender.com (Render free plan, one instance).
- **Deploys are manual.** Pushing to `main` does NOT deploy by itself, because the Render service was created from the public repo URL and has no GitHub webhook. After a push, the owner opens Render and runs **Manual Deploy → Deploy latest commit**. So treat a push to `main` as "going live" and only push there when the owner approves.
- **On `main`:** the coral/cream design with 21 player characters, all six games, the yellow "?" how-to-play popup, English and Hebrew, and the latest Imposter changes (see below).
- **Built, not yet deployed** (branch `claude/the-race`): **The Race**, the sixth game, and the Hebrew name change for Most Likely To. The owner still has to run Manual Deploy in Render for anything to go live.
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
| `questions.js` | Most Likely To: 130 questions as `[English, Hebrew]` pairs in four categories (Friends, Family, Awkward, Grown-up). Server-side only, like `words.js`. Each gets a stable `id` so a room never repeats one. |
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
- **3 of Hearts:**
  - Decks are one card per player or the full 52, with a messy or an ordered layout.
  - On the messy pile, only the current player can drag cards, and the drags show on every phone.
  - The winning card is highlighted.
- **Guess Who** (id `whoami`): works with 2 players or more. Nobody is ever given a person they added themselves.
- **The Race** (id `race`): needs 2 bros, and runs 8 at a time — the rest sit the heat out.
  - **The phone runs the race; the server arbitrates.** Waiting for a round trip on every footstep would feel like mud, so each phone runs the physics itself at screen rate and reports its position about three times a second (`raceTick`). Those ticks are `quiet: true` handlers: they do not broadcast. A server timer pushes the standings to everyone every 400 ms instead, so 8 phones tapping do not cause 30 broadcasts a second.
  - The server **caps** what a phone may claim: forwards only, and never faster than the top speed, halved while slowed and zero while frozen. So a tampered client cannot fly, and ignoring a sabotage on your own phone buys nothing.
  - The server lays the track (`layTrack`) and sends it to every phone, so the hazards are identical and in the same places. There is nothing to hide in it.
  - **Running is a rhythm, not a race of thumbs.** Alternating Left/Right fills the pace bar; pace decays, so about 2.3 taps a second holds it full. The bar runs past a drawn cap mark: taps beyond it are visibly wasted.
  - **Two verbs.** Raised hazards (crate, rock, tyre, cone) mean jump; flat ones (puddle, oil) sit against one side and mean swerve. A fake block is see-through with a dashed edge — run through it; jumping it costs you.
  - No tap can stall you: an early verb costs a little at most once every 500 ms, and a trip or a wrong foot leaves a floor under the pace. Without that you could hammer a pad and stop dead in front of a hazard, forever.
  - Sabotage charges from distance covered, with a chunk for each clean hazard, so a bro who keeps tripping still gets one. Two in hand at most. Five kinds: banana, freeze, fog, fake block, lightning. The host can turn any of them off, or the lot.
  - Points per heat are `runners - place + 1`, and one extra for the win. They add up over a series of 1, 3 or 5.
- **Most Likely To** (id `likely`): needs 3 bros.
  - Votes are **secret until the reveal**. `view()` sends `voted` (who has locked in) during the vote and the picks only once the step is `reveal`, so a phone cannot see them early.
  - The reveal fires as soon as everyone is in, or when the clock runs out.
  - A tie gives the title to everyone tied. A round nobody voted in does not count and is re-run with a new question; after **three silent rounds in a row the game ends**, so an abandoned room stops rescheduling its clock.
  - Used question ids live on the room (`room.usedQuestionIds`), like `usedWordKeys`, so a rematch in the same room does not repeat questions.
  - A title the whole room ties for goes to nobody; "the loyal one" also needs at least 2 votes for the same bro.
  - The host can skip a question, type their own, reveal early or end the night.

## Run and test locally

```bash
npm start            # http://localhost:3000
PORT=3123 npm start
```

`node test-likely.js` and `node test-race.js` check those two games' rules against
`rooms.js` with a faked clock (29 and 46 checks, no dependencies, no runner). The other
four games have no automated tests.

The Race cannot be driven by Playwright's own `click`: its round trip is far slower than
a thumb, so the runner never gets going. Dispatch the taps inside the page instead — a
`setInterval` that clicks `.pad.foot.next` every 190 ms, and `.pad.act.now` once when its
timing bar is high.

For everything else, drive several phone-sized browser pages against a local server with
Playwright: create a room, have 3 more pages join, then play each game in English and
Hebrew and watch for page errors. Each phone needs **its own browser context** — the
session lives in `localStorage`, so pages sharing a context share a player.

## Git

- `main` is what Render deploys. Work on a branch, then fast-forward `main` once the owner approves.
- Keep personal details out of this public repo.
