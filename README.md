# The Twin Lanterns — a spot-the-difference voyage

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/123adong/spot-diff-20261215/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/123adong/spot-diff-20261215/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

Two near-identical paintings of Lanternwick harbour hang side by side — the
**Original** and its **Twin**. Somewhere between them, a handful of details
have quietly changed: a lamp vanished, a boat repainted, a cat flipped, a
lantern shrunk. Click either picture on every difference before the lanterns
dim. Original theme, art, names and sounds; every scene is drawn procedurally
on canvas — no images, no libraries, no network.

## How to play

- **Mouse / touch:** click either panel where the pictures differ. A mint ring
  and sparkle burst mark each find on both panels; the HUD counter always
  shows `Found n / total · k remaining`.
- **Wrong clicks** cost 150 points, 5 seconds and one of five hearts.
- **H** — hint (limited per level, −100 pts): a dashed golden ring circles the
  neighbourhood of a remaining difference.
- **P / Esc** pause · **M** mute · **R** restart · **arrow keys + Enter** in
  menus · **1–8** on the level map.
- Finds score 300 points plus a streak bonus; finishing banks 10 points per
  second left. Stars (1–3) reward clean, hint-light, speedy voyages.

## The voyage — 8 scenes

| # | Scene | Differences | Time | Twist |
|---|-------|-------------|------|-------|
| 1 | Dawn over Lanternwick | 5 | 2:30 | Big, friendly changes |
| 2 | Market Morning | 6 | 2:20 | Bunting and barrels |
| 3 | The Rainy Pier | 7 | 2:15 | Rain, umbrellas, grey light |
| 4 | Festival at Sunset | 7 | 2:05 | Paper lanterns, falling petals |
| 5 | Moonlit Docks | 8 | 2:00 | Stars, lit windows, sleepy cats |
| 6 | Autumn Fair | 9 | 1:50 | Pumpkins and drifting leaves |
| 7 | Snowfall Cove | 10 | 1:45 | Snow hushes the rooftops |
| 8 | Starlight Finale | 12 | 1:40 | Subtlest changes, one hint |

Each scene is seeded and deterministic, packed with 55+ hand-drawn elements —
houses with lit windows and chimney smoke, a striped lighthouse with a beam,
sailboats, buoys, gulls, cats, townsfolk, market signs, flower beds — and the
Twin mutates a well-spread selection (removed / recoloured / resized / moved /
flipped). Later levels favour smaller, subtler mutations and give less time.
Progress, stars and best voyage score persist in `localStorage`.

Screens: title with live twin preview, level map with star ratings and locks,
pause, help, level-complete breakdown, and game-over with the missed
differences revealed in red rings. Sound is WebAudio oscillator chimes
(find arpeggios rise with your streak), mutable with **M**.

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
`?shot=play|title|night|complete&seed=20261215` (see `shots.json`).

## Layout

- `game/index.html` — page shell
- `game/src/logic.js` — pure logic: seeded RNG, level/theme tables, scene
  generation, twin mutation, hit-testing, scoring (unit-testable under Node)
- `game/src/scenes.js` — procedural harbour painter (both panels)
- `game/src/main.js` — HUD, screens, input, particles, shot setups
- `game/src/audio.js` — oscillator SFX
- `main.ts` / `serve.ts` — hand-in and local static server
- `vendor/makefun-game.ts` — kit library, unchanged

MIT licensed; see `LICENSE`.
