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

**What's new in v3:** a **combo flame meter** (Spark → Ember → Flame →
Blaze tiers, six lit segments, floating `+450` score popups on both panels
and tier-up headlines), a **lantern-trail voyage map** (twelve lanterns on a
string, lit gold where a scene is complete, dashed trail linking the scene
cards), a **stamped postcard album** (finish either visit to a place to earn
its postcard, with postmark and star stamp — six to collect), a **Zen mode**
(no timer, no heart loss), **staged hints** (press H again to narrow the
ring twice), **cracked-heart** wrong-click feedback, bigger ORIGINAL/TWIN
labels and counter, and foreground-framed panels (corner foliage, bokeh
lanterns, drifting pollen, deeper vignette — identical on both twins, so the
frame never fakes a difference).

## How to play

- **Mouse / touch:** click either panel where the pictures differ. A mint ring
  and sparkle burst mark each find on both panels; the HUD counter always
  shows `Found n / total · k remaining`, with progress dots underneath.
- **🔥 Combo flame:** consecutive finds stoke the flame — Spark, Ember (×2),
  Flame (×4), Blaze (×6) — each step worth +50 on the next find (300 → 600).
  The meter, tier name and next-find value sit in the HUD; score popups rise
  from every find. A miss snuffs the combo back to Spark.
- **🔎 Magnifier — Z** (or hold **Shift**): a 2.1× brass lens follows the
  mouse and zooms **both panels in sync**, so you compare through the glass
  and click to mark without leaving the lens.
- **Wrong clicks** cost 150 points, 5 seconds and one of five hearts — the
  lost heart cracks and shakes, and stays cracked. Five misses snuff the
  lanterns and the missed differences are revealed in red rings.
- **H** — staged hint (limited per level, −100 pts): a dashed golden ring
  circles the neighbourhood of a remaining difference. Press **H** again
  while it is up to narrow the ring twice more (−50 each, no hint spent),
  with stage pips showing how tight it has closed.
- **🌿 Zen — N:** no timer, no heart loss, no game over; wrong clicks still
  cost points and the combo. Stars/grades use a neutral speed. Persisted.
- **P / Esc** pause · **M** mute · **R** restart · **A** postcard album ·
  **arrow keys + Enter** in menus · **1–9** on the level map.
- Finishing banks 10 points per second left (timed mode). Stars (1–3), an
  accuracy readout and a letter grade (S/A/B/C) reward clean, hint-light,
  speedy voyages. Twelve achievements, including Zen Lantern and Postcard
  Collector.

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
| 12 | Twin Lantern Finale | Night market | 12 | 1:40 | The market burns brightest |

Each place is visited twice; the second visit is duskier, denser and subtler
(fewer vanishing acts, more recolors/resizes/flips). A **daily challenge**
(date-seeded, 9 differences, 2:00, same twin for everyone that day) sits
beside the voyage. The **level map** follows the lantern trail with real
scene previews, stars and locks; the **postcard album** collects one stamped
card per place.

Differences are always fair: elements are large, mutation radii are generous
(≥26px, most 30–58px), and differences are spaced apart (the picker targets
≥84px gaps). Scenes are deterministic from a seed, so a level is the same
painting every visit — only your eye improves.

Screens: title with live twin preview, achievement shelf and postcard count;
lantern-trail level map; postcard album; pause; help; level-complete
breakdown with grade medallion; game-over with missed differences revealed.
Sound is WebAudio oscillator chimes (find arpeggios rise with your combo,
tier-ups chime, hearts crack), mutable with **M**. Subtle life everywhere:
bobbing boats, swaying lanterns, flapping butterflies, fountain arcs,
falling snow/petals/leaves, fireflies and drifting pollen.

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
`?shot=play|title|garden|album&seed=20261216` (see `shots.json`; `map` and
`complete` also work). The cover shows Night Market at Found 3/8 with the
Ember combo meter lit, `+450` popups, one cracked heart and the magnifier
open on an unfound lantern; the garden shot is Zen mode with a stage-2
narrowed hint ring.

## Layout

- `game/index.html` — page shell
- `game/src/logic.js` — pure logic: seeded RNG, 12 levels / 6 scene layouts,
  twin mutation, hit-testing, scoring, combo tiers, staged-hint radii,
  postcards, grades, daily spec, achievements (unit-testable under Node)
- `game/src/scenes.js` — procedural painter for all six places (both panels),
  including the seeded foreground frame
- `game/src/main.js` — HUD (counter, combo meter, hearts), screens (title,
  lantern-trail map, postcard album), magnifier, popups, input, shot setups
- `game/src/audio.js` — oscillator SFX
- `main.ts` / `serve.ts` — hand-in and local static server
- `vendor/makefun-game.ts` — kit library, unchanged

MIT licensed; see `LICENSE`.
