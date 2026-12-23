# Screens for Most Likely To and The Race

Mockups built from the spec doc, for approval before any game code is written.
Nothing here ships: it is a static page that borrows the live `styles.css` and the
real character pictures, so what you see is what the games will look like.

Open it locally:

```bash
npm start                       # or any static server from the repo root
# then: http://localhost:3000/mockups/new-games.html
```

`server.js` only serves a whitelist, so for now point a plain static server at the
repo root, or open the file after running `python3 -m http.server` from the root.

| File | What it is |
| --- | --- |
| `new-games.html` | The sheet: eleven phone-sized screens with captions. |
| `new-games.js` | The screens, written the way `app.js` builds HTML, so they port over. |
| `new-games.css` | **Every new style.** On approval this moves to the end of `styles.css`. |
| `live-art.js` | The four live game-card pictures, copied out of `app.js` so the room screen is honest. |
| `shots/` | PNGs of each screen at 390 × 844 (iPhone), two of them full length. |

## What is in the eleven screens

1. The room with six game cards (the two new pictures in place)
2. Most Likely To — host sets it up
3. Most Likely To — question and vote
4. Most Likely To — locked in, waiting
5. Most Likely To — the reveal
6. Most Likely To — titles of the night
7. The Race — host sets it up
8. The Race — 3, 2, 1
9. The Race — running, lanes run up the screen (**A**)
10. The Race — running, lanes run across (**B**)
11. The Race — hit by sabotage
12. The Race — podium and prizes

## Choices made in the design that the spec left open

- **Colours.** Most Likely To takes the yellow (`--orange`), The Race takes the coral
  (`--coral`). That gives six games six colours with nothing repeated.
- **English names.** "Most Likely To" and "The Race". The Hebrew needs deciding —
  the doc calls them *מי הכי סביר ש...* and *מירוץ*.
- **The round counter moved out of the header** on Most Likely To and into the top of
  the question card, so the title, mute and "?" all fit without truncating.
- **Voters show inside the result chart**, as small faces under each bro, rather than
  in a separate card — closer to the spec's wording and it saves a screenful.
- **The track is a real surface**: asphalt with grain, a red-and-white kerb down each
  side, painted lane edges, centre dashes, rubber laid on the racing line and grass
  beyond. All CSS gradients, so nothing extra to load.
- **Obstacles are drawn from above with a cast shadow** — a wooden crate, a rippling
  puddle, a faceted rock, a traffic cone and a tyre — so the track reads as something
  you run over. The spec lists three types; the cone and tyre are extras in the same
  family, there to keep a long race from repeating itself. Say the word and I drop them.
- **The gameplay shows on screen**: a bro mid-jump has a dashed ring and a dropped
  shadow, a bro who missed is face-down with stars, everyone trails speed streaks, and
  the jump pad shows the timing bar and the PERFECT window while an obstacle is in range.
- **The race is seen from straight above**, and only profile pictures move — no character
  bodies on the track. Your lane is the wide one in the middle, with a slice of the bro
  either side of you, so you can see who is pulling ahead without leaving the lane view.
  Screens 9 and 10 are the same view in two orientations; **A** (running up the screen) is
  the one to beat — it gives more track ahead of you and does not repeat the mini track.
- **The jump cue** ("Jump!") sits just above the obstacle, never on top of it.
- **The mini track puts the name in its own column** instead of on the rail, so it stays
  readable when a bro is near the start.

## Known gaps, on purpose

- English only. Every string gets its Hebrew line in `i18n.js` during the build, and
  the right-to-left layout is checked then.
- No "?" how-to-play steps yet — both games need 3–4 `RULES` steps before they ship.
- The mini track is drawn for 6 bros. Past 8 it needs shorter lanes; worth testing with
  a real crowd.
- Sounds and vibration are in the spec but cannot be shown in a still.
