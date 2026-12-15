# The Twin Lanterns — a spot-the-difference voyage

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/123adong/spot-diff-20261215/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/123adong/spot-diff-20261215/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

Two near-identical paintings hang side by side — the **Original** and its
**Twin**. Somewhere between them, a handful of details have quietly changed:
a lamp vanished, a train repainted, a cat flipped, a lantern shrunk. Click
either picture on every difference before the lanterns dim. Original theme,
art, names and sounds; every scene is drawn procedurally on canvas — no
images, no libraries, no network.

**What's new in v2:** twelve scenes across **six genuinely different places**
(harbour, market street, glasshouse garden, station platform, snow village,
night market — each visited twice, the second visit duskier and subtler),
bigger and clearer elements, a **synced dual-panel magnifier**, a level map
with real scene previews, ten achievements, a daily challenge, and S/A/B/C
letter grades.

## How to play

- **Mouse / touch:** click either panel where the pictures differ. A mint ring
  and sparkle burst mark each find on both panels; the HUD counter always
  shows `Found n / total · k remaining`.
- **🔎 Magnifier — Z** (or hold **Shift**): a 2.1× brass lens follows the
  mouse and zooms **both panels in sync**, so you compare through the glass
  and click to mark without leaving the lens.
- **Wrong clicks** cost 150 points, 5 seconds and one of five hearts.
- **H** — hint (limited per level, −100 pts): a dashed golden ring circles the
  neighbourhood of a remaining difference.
- **P / Esc** pause · **M** mute · **R** restart · **arrow keys + Enter** in
  menus · **1–9** on the level map.
- Finds score 300 points plus a streak bonus; finishing banks 10 points per
  second left. Stars (1–3), an accuracy readout and a letter grade reward
  clean, hint-light, speedy voyages.

## The voyage — 12 scenes, 6 places

| # | Scene | Place | Differences | Time | Twist |
|---|-------|-------|-------------|------|-------|
| 1 | Dawn over Lanternwick | Harbour | 5 | 2:30 | Big, friendly changes |
| 2 | Market Morning | Market street | 6 | 2:25 | Striped awnings, busy stalls |
| 3 | The Glasshouse | Garden | 6 | 2:20 | Fountain, ferns, butterflies |
| 4 | Platform Nine-ish | Station | 7 | 2:15 | The little train is boarding |
| 5 | Snowfall Village | Snow village | 7 | 2:10 | Cabins, pines, a snowman |
| 6 | Night Market | Night market | 8 | 2:05 | Lanterns, steam and snacks |
| 7 | Festival at Sunset | Harbour | 8 | 2:00 | Paper lanterns over the water |
| 8 | Autumn Fair | Market street | 9 | 1:55 | Pumpkins and cider stalls |
| 9 | Moonlit Garden | Garden | 9 | 1:50 | Fireflies in the glasshouse |
| 10 | The Midnight Train | Station | 10 | 1:45 | Last departure, lamplit platform |
| 11 | Starlight Snowfall | Snow village | 10 | 1:40 | A hush of white and gold |
| 12 | Twin Lantern Finale | Night market | 12 | 1:40 | Subtlest changes, one hint |

Plus a **📅 daily twin**: a date-seeded scene (9 differences) that is the same
for everyone that day. Ten **achievements** (first find, streaks, owl eyes,
flawless twin, daily lantern, lens craft…) are collected on the title shelf.

Each scene is seeded and deterministic, packed with 50–76 hand-drawn elements
— a striped lighthouse, market stalls, a glasshouse fountain, a passenger
train under a station clock, snow cabins, steaming night-market carts — and
the Twin mutates a well-spread selection (removed / recoloured / resized /
moved / flipped). Later scenes favour smaller, subtler mutations and give
less time. Progress, stars, achievements and best voyage score persist in
`localStorage`.

Screens: title with live twin preview and achievement shelf, level map with
real preview thumbnails, stars and locks, pause, help, level-complete
breakdown with grade medallion, and game-over with the missed differences
revealed in red rings. Sound is WebAudio oscillator chimes (find arpeggios
rise with your streak), mutable with **M**. Subtle life everywhere: bobbing
boats, swaying lanterns, flapping butterflies, fountain arcs, train-window
passengers, falling snow/petals/leaves and fireflies.

## Run it

Static files, no build step, fully offline:

```sh
node serve.ts          # serves game/ — open the printed address
```

Hand-in (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real headless-Chromium renders of deterministic states:
`?shot=play|title|garden|map&seed=20261215` (see `shots.json`; `complete`
also works).

## Layout

- `game/index.html` — page shell
- `game/src/logic.js` — pure logic: seeded RNG, 12 levels / 6 scene layouts,
  twin mutation, hit-testing, scoring, grades, daily spec, achievements
  (unit-testable under Node)
- `game/src/scenes.js` — procedural painter for all six places (both panels)
- `game/src/main.js` — HUD, screens, magnifier, input, particles, shot setups
- `game/src/audio.js` — oscillator SFX
- `main.ts` / `serve.ts` — hand-in and local static server
- `vendor/makefun-game.ts` — kit library, unchanged

MIT licensed; see `LICENSE`.
