// The Twin Lanterns — pure game logic: seeded scenes, differences, hit-testing, scoring.
// No DOM here, so this module can be unit-tested under Node exactly as the browser runs it.

export const PANEL_W = 592;
export const PANEL_H = 500;

// Deterministic PRNG (mulberry32) so every scene and screenshot is reproducible.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hashSeed = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

export const LEVELS = [
  { name: 'Dawn over Lanternwick', sub: 'First light on the harbour', diffs: 5, time: 150, hints: 3, subtle: 0.0, theme: 0 },
  { name: 'Market Morning', sub: 'Bunting, barrels and busy quays', diffs: 6, time: 140, hints: 3, subtle: 0.15, theme: 1 },
  { name: 'The Rainy Pier', sub: 'Umbrellas up, puddles everywhere', diffs: 7, time: 135, hints: 3, subtle: 0.3, theme: 2 },
  { name: 'Festival at Sunset', sub: 'Paper lanterns and dancing flags', diffs: 7, time: 125, hints: 2, subtle: 0.45, theme: 3 },
  { name: 'Moonlit Docks', sub: 'Silver water, sleepy cats', diffs: 8, time: 120, hints: 2, subtle: 0.55, theme: 4 },
  { name: 'Autumn Fair', sub: 'Pumpkins, leaves and cider stalls', diffs: 9, time: 110, hints: 2, subtle: 0.65, theme: 5 },
  { name: 'Snowfall Cove', sub: 'A hush of white over the town', diffs: 10, time: 105, hints: 2, subtle: 0.8, theme: 6 },
  { name: 'Starlight Finale', sub: 'The twin lanterns burn brightest', diffs: 12, time: 100, hints: 1, subtle: 1.0, theme: 7 },
];

// Palettes per theme: sky, hills, water, quay, house walls/roofs, accent, celestial body, weather.
export const THEMES = [
  { sky: ['#2e5f8a', '#f6c177'], hill: '#3d6b6f', hill2: '#2c5257', water: ['#2f7d9b', '#174e66'], quay: '#8a6a4f', walls: ['#f4e3c1', '#eec9a3', '#f7d9b0', '#e8b4a0', '#dfe8c8'], roofs: ['#b5523c', '#96503f', '#7d4a56', '#a8643c'], accent: '#ffd166', body: 'sun', bodyPos: [0.78, 0.20], night: false, weather: 'none', lampGlow: 0.55 },
  { sky: ['#4aa3df', '#cdeffd'], hill: '#5d9c6e', hill2: '#47855a', water: ['#3aa6c9', '#1d6f96'], quay: '#a3805c', walls: ['#fff3d6', '#ffe0b3', '#ffd6c2', '#e3f2c9', '#d6ecff'], roofs: ['#d1603d', '#b5523c', '#8a5a44', '#c97b4a'], accent: '#ff5964', body: 'sun', bodyPos: [0.16, 0.16], night: false, weather: 'none', lampGlow: 0.15 },
  { sky: ['#46586e', '#9db4c4'], hill: '#4c665e', hill2: '#3a524c', water: ['#4a7d94', '#2c5266'], quay: '#6e5d4c', walls: ['#d9d3c3', '#cbb9a3', '#d5c6b8', '#bcc8b4', '#c3ced6'], roofs: ['#6e4a4a', '#5d4a56', '#74604a', '#7d5548'], accent: '#ffd166', body: 'sun', bodyPos: [0.82, 0.14], night: false, weather: 'rain', lampGlow: 0.8 },
  { sky: ['#5b3a6e', '#ff9e64'], hill: '#5d4a6e', hill2: '#463a56', water: ['#7d5a8a', '#3d2c56'], quay: '#7d5a4c', walls: ['#f7d9b0', '#f4c6a5', '#eec9d6', '#f7e3c1', '#d9d6b8'], roofs: ['#8a3d56', '#a84a3c', '#6e3d6e', '#96503f'], accent: '#ffe29a', body: 'sun', bodyPos: [0.5, 0.30], night: false, weather: 'petals', lampGlow: 0.9 },
  { sky: ['#101c3d', '#33507d'], hill: '#233d4f', hill2: '#1a2f3f', water: ['#1d4a66', '#0f2c44'], quay: '#4c4238', walls: ['#c9c3b3', '#b8b3a8', '#c3bcc9', '#aebba8', '#b3c3cf'], roofs: ['#5d3d4a', '#4a3d56', '#6e4a3c', '#553d3d'], accent: '#ffe9a8', body: 'moon', bodyPos: [0.80, 0.16], night: true, weather: 'none', lampGlow: 1.0 },
  { sky: ['#7d9ec4', '#f6d9a8'], hill: '#8a6b4a', hill2: '#6e5638', water: ['#4a8aa6', '#2c5d76'], quay: '#8a6a4c', walls: ['#f7e3c1', '#f0d0a3', '#e8c39a', '#f4d9b8', '#e3d3a8'], roofs: ['#96503f', '#7d4a38', '#a8643c', '#8a5a44'], accent: '#e07a3f', body: 'sun', bodyPos: [0.22, 0.18], night: false, weather: 'leaves', lampGlow: 0.4 },
  { sky: ['#8fb4d6', '#e8f2fa'], hill: '#a8c4d6', hill2: '#8fb0c4', water: ['#5d94b4', '#38667f'], quay: '#9db4c4', walls: ['#f7efe0', '#eef0e6', '#f4e3d6', '#e6ecf2', '#f0e8da'], roofs: ['#7d5a6e', '#6e5a7d', '#8a6a5a', '#5d6e8a'], accent: '#ff8a7d', body: 'sun', bodyPos: [0.74, 0.15], night: false, weather: 'snow', lampGlow: 0.85 },
  { sky: ['#0d1430', '#4a3d7d'], hill: '#2c2c56', hill2: '#1f1f44', water: ['#2c3d7d', '#141f4a'], quay: '#443c50', walls: ['#d6cdb8', '#c9bfd6', '#d9c9b3', '#bcc9d6', '#cfd6b8'], roofs: ['#6e3d6e', '#553d7d', '#7d4a56', '#4a3d6e'], accent: '#ffd166', body: 'moon', bodyPos: [0.18, 0.15], night: true, weather: 'stars', lampGlow: 1.0 },
];

// Element kinds that can carry a difference, with their typical hit radius (panel px).
export const KIND_RADIUS = { house: 46, lighthouse: 40, tree: 34, lamp: 30, boat: 40, bird: 26, cloud: 40, star: 24, flower: 22, cat: 26, person: 28, barrel: 26, flag: 26, pumpkin: 24, umbrella: 30, lantern: 26, sign: 28, gull: 24, buoy: 24, windowcat: 22 };

// Build one harbour-town scene: a list of placed elements in panel coordinates.
// Zones top→bottom: sky, hills, house row, quay (lamps/trees/people), water (boats), foreground.
export function buildScene(levelIndex, seed) {
  const lv = LEVELS[levelIndex];
  const th = THEMES[lv.theme];
  const rng = makeRng(seed ^ hashSeed(lv.name));
  const els = [];
  let id = 0;
  const add = (kind, x, y, s, extra = {}) => { const e = { id: id++, kind, x, y, s, c: Math.floor(rng() * 5), v: rng(), flip: rng() < 0.5, ...extra }; els.push(e); return e; };
  const R = (a, b) => a + rng() * (b - a);

  // Sky dressing
  const clouds = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < clouds; i++) add('cloud', R(50, PANEL_W - 50), R(28, 105), R(0.7, 1.25));
  const birds = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < birds; i++) add('bird', R(40, PANEL_W - 40), R(35, 130), R(0.7, 1.1));
  if (th.night || th.weather === 'stars') for (let i = 0; i < 26; i++) add('star', R(14, PANEL_W - 14), R(12, 150), R(0.5, 1.15));
  else for (let i = 0; i < 5; i++) add('star', R(20, PANEL_W - 20), R(14, 70), R(0.4, 0.7)); // faint sparkles, still diff-able

  // Lighthouse on the point (left), houses along the quay
  add('lighthouse', R(52, 72), 268, R(0.95, 1.1));
  const houseXs = [128, 196, 268, 344, 420, 496];
  for (const hx of houseXs) add('house', hx + R(-7, 7), 290 + R(-4, 4), R(1.02, 1.28));
  // Trees and lamps alternating along the quay
  for (const tx of [104, 232, 308, 384, 462, 540]) if (rng() < 0.88) add('tree', tx + R(-8, 8), 324, R(0.58, 0.82));
  for (const lx of [88, 164, 240, 320, 396, 472, 548]) add('lamp', lx + R(-5, 5), 330, R(0.9, 1.05));
  // Hanging lanterns / flags on strings between lamp tops
  for (let i = 0; i < 9; i++) add(rng() < 0.55 ? 'lantern' : 'flag', 96 + i * 50 + R(-7, 7), 262 + Math.sin(i * 1.3) * 7 + R(-3, 3), R(0.8, 1.1));
  // Quay life
  for (let i = 0; i < 4; i++) add('person', R(90, PANEL_W - 60), R(336, 356), R(0.85, 1.05));
  for (let i = 0; i < 3; i++) add('cat', R(80, PANEL_W - 70), R(344, 364), R(0.8, 1.1));
  for (let i = 0; i < 5; i++) add('barrel', R(70, PANEL_W - 50), R(338, 362), R(0.8, 1.1));
  for (let i = 0; i < 3; i++) add('sign', R(110, PANEL_W - 90), R(318, 336), R(0.85, 1.05));
  if (th.weather === 'rain') for (let i = 0; i < 3; i++) add('umbrella', R(100, PANEL_W - 80), R(322, 344), R(0.9, 1.1));
  if (lv.theme === 5) for (let i = 0; i < 5; i++) add('pumpkin', R(70, PANEL_W - 50), R(346, 368), R(0.8, 1.15));
  // Water: boats, buoys, gulls
  for (const bx of [110, 250, 392, 512]) add('boat', bx + R(-26, 26), R(408, 452), R(0.8, 1.15));
  for (let i = 0; i < 4; i++) add('buoy', R(50, PANEL_W - 50), R(392, 468), R(0.8, 1.1));
  for (let i = 0; i < 3; i++) add('gull', R(60, PANEL_W - 60), R(382, 420), R(0.75, 1.05));
  // Foreground flowers along the bottom edge
  for (let i = 0; i < 10; i++) add('flower', 26 + i * 60 + R(-14, 14), R(478, 492), R(0.75, 1.15));
  return els;
}

const MUTATIONS = ['remove', 'recolor', 'resize', 'move', 'flip', 'add'];
// Which mutations suit which kind (a moved house looks wrong; a flipped bird is perfect).
const ALLOWED = {
  house: ['recolor', 'resize'], lighthouse: ['recolor', 'resize'], tree: ['remove', 'recolor', 'resize'],
  lamp: ['remove', 'recolor'], boat: ['remove', 'recolor', 'flip', 'move'], bird: ['remove', 'move', 'flip'],
  cloud: ['remove', 'move', 'resize'], star: ['remove', 'resize'], flower: ['remove', 'recolor', 'resize'],
  cat: ['remove', 'recolor', 'flip', 'move'], person: ['recolor', 'flip', 'move'], barrel: ['remove', 'recolor'],
  flag: ['recolor', 'flip'], pumpkin: ['remove', 'resize', 'recolor'], umbrella: ['recolor', 'remove'],
  lantern: ['recolor', 'remove', 'resize'], sign: ['recolor', 'flip'], gull: ['remove', 'flip', 'move'],
  buoy: ['remove', 'recolor', 'move'], windowcat: ['remove', 'recolor'],
};
export const DIFF_LABEL = { remove: 'something vanished', recolor: 'a colour changed', resize: 'a size changed', move: 'something moved', flip: 'something flipped', add: 'something appeared' };

// Create the twin: clone the scene, apply N well-spread mutations, return both + diff records.
export function makeTwin(levelIndex, seed) {
  const lv = LEVELS[levelIndex];
  const left = buildScene(levelIndex, seed);
  const right = left.map((e) => ({ ...e }));
  const rng = makeRng((seed ^ 0x9e3779b9) + levelIndex * 7919);
  const pool = left.filter((e) => ALLOWED[e.kind]);
  // Shuffle pool, then greedily pick targets at least 86px apart so rings never overlap.
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const diffs = [];
  for (const cand of pool) {
    if (diffs.length >= lv.diffs) break;
    if (diffs.some((d) => Math.hypot(d.x - cand.x, d.y - cand.y) < 102)) continue;
    const allowed = ALLOWED[cand.kind];
    // Subtle levels favour small changes; early levels favour obvious removals/recolours.
    let mut;
    const roll = rng();
    if (lv.subtle < 0.35) mut = allowed.includes('remove') && roll < 0.45 ? 'remove' : allowed[Math.floor(rng() * allowed.length)];
    else if (lv.subtle > 0.6) { const soft = allowed.filter((m) => m !== 'remove'); mut = soft.length && roll < 0.75 ? soft[Math.floor(rng() * soft.length)] : allowed[Math.floor(rng() * allowed.length)]; }
    else mut = allowed[Math.floor(rng() * allowed.length)];
    const target = right.find((e) => e.id === cand.id);
    const before = { ...target };
    if (mut === 'remove') target.gone = true;
    else if (mut === 'recolor') target.c = (target.c + 1 + Math.floor(rng() * 3)) % 5;
    else if (mut === 'resize') target.s = +(target.s * (lv.subtle > 0.6 ? (rng() < 0.5 ? 0.72 : 1.38) : (rng() < 0.5 ? 0.55 : 1.6))).toFixed(3);
    else if (mut === 'move') { const d = lv.subtle > 0.6 ? 26 : 42; target.x += (rng() < 0.5 ? -d : d); target.y += R2(rng, -8, 8); }
    else if (mut === 'flip') target.flip = !target.flip;
    diffs.push({
      id: cand.id, kind: cand.kind, mut, label: DIFF_LABEL[mut],
      x: (before.x + target.x) / 2, y: (before.y + target.y) / 2,
      r: Math.max(KIND_RADIUS[cand.kind] || 28, mut === 'move' ? 40 : 0),
      found: false,
    });
  }
  return { left, right, diffs };
}
const R2 = (rng, a, b) => a + rng() * (b - a);

// Hit-test a click (panel coords) against unfound diffs. Returns the diff or null.
export function hitDiff(diffs, x, y) {
  let best = null, bestD = Infinity;
  for (const d of diffs) {
    if (d.found) continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist <= d.r && dist < bestD) { best = d; bestD = dist; }
  }
  return best;
}

// Scoring: base + streak bonus; hint and misclick penalties; time bonus on completion.
export const SCORE = { find: 300, streakStep: 50, streakCap: 5, misclick: -150, hint: -100, timePerSec: 10, wrongTime: 5 };
export function findPoints(streak) { return SCORE.find + Math.min(streak, SCORE.streakCap) * SCORE.streakStep; }
export function starsFor({ mistakes, hintsUsed, timeLeft, timeTotal }) {
  let s = 3;
  if (mistakes >= 2 || hintsUsed >= 2) s--;
  if (mistakes >= 4 || timeLeft < timeTotal * 0.15) s--;
  return Math.max(1, s);
}
export const fmtTime = (sec) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;
