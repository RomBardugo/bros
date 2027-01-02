# Red Light (דג מלוח) — screens for approval

Mockups built from the friend's spec, for approval before any game code is written.
Nothing here ships: a static page that borrows the live `styles.css` and the real
character pictures, so what you see is what the game will look like.

```bash
cd /path/to/bros && python3 -m http.server 3198
# then: http://localhost:3198/mockups/redlight.html
```

`server.js` only serves a whitelist, so point a plain static server at the repo root.

| File | What it is |
| --- | --- |
| `redlight.html` | The sheet: eleven phone-sized screens with captions. |
| `redlight.js` | The screens, written the way `app.js` builds HTML, so they port over. |
| `redlight.css` | **Every new style.** On approval this moves to the end of `styles.css`. |

## The eleven screens

1. The room, with the eighth card
2. The host sets it up
3. The counter — eyes covered (everyone else blurred)
4. The counter — the turn, with the mid-step tell
5. Got him — the accusation was right
6. False accusation
7. Creeping up — an advancer's screen
8. Frozen — waiting to be pointed at
9. You got away with it
10. Touching the counter — round won
11. Where everybody stands

## The one change to the spec, and why

The spec catches **whoever tapped last**. That makes the best move "stop tapping early
and never touch the button again": the only way to be caught is to be last, so nobody
advances, nobody reaches the counter, and the bro who is furthest behind — the only one
with nothing to lose — is the one who keeps tapping and gets sent back. The mechanic
punishes whoever is already losing.

The owner chose the fix on 2027-01-02: **movement is the risk, not lastness.** Anyone
who tapped inside the last ~600 ms before the turn is at risk. They are drawn mid-step;
everyone who stopped earlier is drawn still. The counter accuses one of them.

This keeps everything the spec was actually after — there is always somebody to accuse,
always an argument, and the counter has a real but hurried read — while making creeping
forward worth doing again. It also adds a choice the spec did not have: several bros are
usually moving, so the counter has to decide **which** to go for, and the obvious answer
is whoever is closest to winning.

## Choices made where the spec left it open

- **Colour: mint green.** The one colour the other seven games leave free.
- **English name "Red Light"**, Hebrew **דג מלוח**. Every string gets its Hebrew line in
  `i18n.js` during the build; the right-to-left layout is checked then.
- **The axis is vertical.** The counter is at the top, the bros come up the screen at
  him, one lane each so nobody hides behind anybody. Vertical reads the same in Hebrew,
  which is why Number Scale's drag is vertical too.
- **The tell is pose, dust and a motion streak** — a tilt on its own was invisible on a
  phone, which was checked rather than assumed. No ring, no highlight: a labelled mover
  is not a guess. It holds for about a second and then everyone settles.
- **The counter shuts his eyes.** Rather than draw 21 more pictures, the eye region is
  painted over in that character's own skin and a closed lid is drawn on top. Two facts
  about the art make it work: every one of the 21 has an ear circle whose fill *is* the
  skin tone, and although the eye *shapes* differ wildly (circles from r=14.5 to r=19,
  ellipses, some behind glasses) the eye *region* is the same patch on all of them. The
  overlay is an SVG sharing the picture's own viewBox, so the lids land correctly
  whoever is counting. Checked against all 21 side by side, not assumed. A first pass
  put his hands over his eyes instead and the owner was right that it looked wrong.
  - The one cost: a character wearing glasses loses the lens area. On the four that have
    them it still reads fine, but it is worth a look if the art ever changes.
  - `SKIN` is derived from the art, so it has to be regenerated if a character is
    redrawn or added.
- **The blur is only on the counter's phone.** It is what makes it fair, and it is the
  whole reason he has to guess.
- **No cap on players** — the 10 in the spec predates the cap coming off on 2027-01-01.
- **Two settings only**: how far the yard is (10 / 14 / 20 steps) and what score ends the
  night. Everybody has known this game since they were five; there is nothing to set up.

## Decided without asking, because they are not design questions

- **Taps are stamped by the phone's clock**, with an offset measured against the server,
  never by arrival time. Stamping on arrival means the bro on the worst wifi is always
  "later" and is caught every round, which decides the game on connection quality.
- **Taps are sent in batches, not one request each.** A bro taps several times a second;
  one POST per tap is both slow and a lot of traffic.

## Known gaps, on purpose

- **English only** in the mockup.
- **No `RULES` steps yet** — the "?" popup needs 3–4 before it ships.
- **Six bros are drawn.** The lanes are the part that will not survive a crowd: at 21
  they are 18 px wide. A room that big probably needs two rows of lanes, or faces that
  shrink. Worth settling before the build, and worth testing with a real crowd after.
- **Sounds and vibration** are in the spec and cannot be shown in a still. The count, the
  step, the shout on the turn.
- **This is the first real-time game in Bros.** All seven others are turn-based or run on
  a clock measured in seconds. The freeze has to land on every phone at once, which is
  the real engineering risk and is not visible in a mockup.

## One thing in the spec that contradicts itself

The spec says the counter changes **every round in order** (line 61) and also that
**whoever touches him becomes the next counter** (line 46). The screens assume the
second, with the order as the fallback when nobody gets through. Worth confirming.
