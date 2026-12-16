// The Twin Lanterns v3 — pure game logic: seeded scenes, differences, hit-testing, scoring.
// No DOM here, so this module can be unit-tested under Node exactly as the browser runs it.
// Twelve levels across SIX genuinely different scene layouts (harbour, market street,
// glasshouse garden, station platform, snow village, night market), a daily challenge,
// achievements and letter grades. v3 adds combo flame tiers with floating score popups,
// a lantern-trail voyage map, a postcard album, a no-timer Zen mode, staged narrowing
// hints and cracked-heart wrong-click feedback.

export const PANEL_W = 592;
export const PANEL_H = 500;
export const MIN_DIFF_GAP = 84;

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

// scene: which layout painter + element placement to use. Two visits per scene,
// the second visit is duskier/nightier, denser and subtler.
export const LEVELS = [
  { name: 'Dawn over Lanternwick', sub: 'First light on the harbour', scene: 'harbour', diffs: 5, time: 150, hints: 3, subtle: 0.0 },
  { name: 'Market Morning', sub: 'Striped awnings, busy stalls', scene: 'market', diffs: 6, time: 145, hints: 3, subtle: 0.12 },
  { name: 'The Glasshouse', sub: 'Ferns, fountain and butterflies', scene: 'garden', diffs: 6, time: 140, hints: 3, subtle: 0.22 },
  { name: 'Platform Nine-ish', sub: 'The little train is boarding', scene: 'station', diffs: 7, time: 135, hints: 3, subtle: 0.32 },
  { name: 'Snowfall Village', sub: 'Cabins, pines and a snowman', scene: 'snow', diffs: 7, time: 130, hints: 2, subtle: 0.42 },
  { name: 'Night Market', sub: 'Lanterns, steam and snacks', scene: 'nightmarket', diffs: 8, time: 125, hints: 2, subtle: 0.5 },
  { name: 'Festival at Sunset', sub: 'Paper lanterns over the water', scene: 'harbour', diffs: 8, time: 120, hints: 2, subtle: 0.58 },
  { name: 'Autumn Fair', sub: 'Pumpkins and cider stalls', scene: 'market', diffs: 9, time: 115, hints: 2, subtle: 0.66 },
  { name: 'Moonlit Garden', sub: 'Fireflies in the glasshouse', scene: 'garden', diffs: 9, time: 110, hints: 2, subtle: 0.72 },
  { name: 'The Midnight Train', sub: 'Last departure, lamplit platform', scene: 'station', diffs: 10, time: 105, hints: 2, subtle: 0.8 },
  { name: 'Starlight Snowfall', sub: 'A hush of white and gold', scene: 'snow', diffs: 10, time: 100, hints: 1, subtle: 0.88 },
  { name: 'Twin Lantern Finale', sub: 'The night market burns brightest', scene: 'nightmarket', diffs: 12, time: 100, hints: 1, subtle: 1.0 },
];
export const SCENE_LABEL = { harbour: 'Harbour', market: 'Market street', garden: 'Glasshouse', station: 'Station platform', snow: 'Snow village', nightmarket: 'Night market' };

// One palette per level: sky, far/mid ground bands, foreground ground, walls/roofs,
// accent, celestial body, weather, lamp glow, night flag.
export const THEMES = [
  { sky: ['#2e5f8a', '#f6c177'], hill: '#3d6b6f', hill2: '#2c5257', ground: '#8a6a4f', water: ['#2f7d9b', '#174e66'], walls: ['#f4e3c1', '#eec9a3', '#f7d9b0', '#e8b4a0', '#dfe8c8'], roofs: ['#b5523c', '#96503f', '#7d4a56', '#a8643c'], accent: '#ffd166', body: 'sun', bodyPos: [0.80, 0.18], night: false, weather: 'none', lampGlow: 0.55 },
  { sky: ['#4aa3df', '#cdeffd'], hill: '#7db3c9', hill2: '#5d94ad', ground: '#b08a5e', water: ['#3aa6c9', '#1d6f96'], walls: ['#fff3d6', '#ffe0b3', '#ffd6c2', '#e3f2c9', '#d6ecff'], roofs: ['#d1603d', '#b5523c', '#8a5a44', '#c97b4a'], accent: '#ff5964', body: 'sun', bodyPos: [0.14, 0.15], night: false, weather: 'none', lampGlow: 0.12 },
  { sky: ['#9fd8c9', '#eaf7d8'], hill: '#5da873', hill2: '#47855a', ground: '#7d9c5a', water: ['#7fd4c1', '#3d9c8a'], walls: ['#f7f0d8', '#e8f2c9', '#f4e3c1', '#d6ecff', '#ffe0b3'], roofs: ['#4a8a6e', '#357a5d', '#5da873', '#2f7d5d'], accent: '#ff8fab', body: 'sun', bodyPos: [0.82, 0.14], night: false, weather: 'petals', lampGlow: 0.25 },
  { sky: ['#7db3d6', '#f2e3c1'], hill: '#6e8aa6', hill2: '#55708c', ground: '#8a7d6b', water: ['#5d94b4', '#38667f'], walls: ['#e8dcc3', '#dcc9a3', '#e3d3b8', '#cfd6c3', '#d6c9b3'], roofs: ['#6e4a4a', '#5d4a56', '#74604a', '#7d5548'], accent: '#e4572e', body: 'sun', bodyPos: [0.16, 0.16], night: false, weather: 'none', lampGlow: 0.3 },
  { sky: ['#8fb4d6', '#eef6fc'], hill: '#b9d2e4', hill2: '#9dbdd4', ground: '#eef4fa', water: ['#a8d4e8', '#6ea8c4'], walls: ['#c98a5a', '#b57a4e', '#d69c66', '#a86e44', '#c28454'], roofs: ['#7d4a3a', '#6e4234', '#8a5540', '#5d3a30'], accent: '#ff5964', body: 'sun', bodyPos: [0.78, 0.15], night: false, weather: 'snow', lampGlow: 0.7 },
  { sky: ['#1c1440', '#5b3a6e'], hill: '#33254d', hill2: '#261a3d', ground: '#4c3a56', water: ['#3d2c56', '#241a3d'], walls: ['#e8d9b8', '#dcc3a3', '#e3c9d6', '#d9d6b8', '#c9bfd6'], roofs: ['#8a3d56', '#a84a3c', '#6e3d6e', '#96503f'], accent: '#ffd166', body: 'moon', bodyPos: [0.84, 0.14], night: true, weather: 'none', lampGlow: 1.0 },
  { sky: ['#5b3a6e', '#ff9e64'], hill: '#5d4a6e', hill2: '#463a56', ground: '#7d5a4c', water: ['#7d5a8a', '#3d2c56'], walls: ['#f7d9b0', '#f4c6a5', '#eec9d6', '#f7e3c1', '#d9d6b8'], roofs: ['#8a3d56', '#a84a3c', '#6e3d6e', '#96503f'], accent: '#ffe29a', body: 'sun', bodyPos: [0.5, 0.26], night: false, weather: 'petals', lampGlow: 0.9 },
  { sky: ['#7d9ec4', '#f6d9a8'], hill: '#a8845a', hill2: '#8a6b4a', ground: '#9c7a52', water: ['#4a8aa6', '#2c5d76'], walls: ['#f7e3c1', '#f0d0a3', '#e8c39a', '#f4d9b8', '#e3d3a8'], roofs: ['#96503f', '#7d4a38', '#a8643c', '#8a5a44'], accent: '#e07a3f', body: 'sun', bodyPos: [0.2, 0.16], night: false, weather: 'leaves', lampGlow: 0.45 },
  { sky: ['#14264d', '#2c5d6e'], hill: '#1f4a44', hill2: '#173832', ground: '#2c5548', water: ['#2c7d8a', '#174e5d'], walls: ['#cfd6b8', '#bcc9a8', '#d6cdb8', '#aebba8', '#c3d6c9'], roofs: ['#2c6e5d', '#24594c', '#357a66', '#1f4a44'], accent: '#ffe9a8', body: 'moon', bodyPos: [0.18, 0.15], night: true, weather: 'fireflies', lampGlow: 1.0 },
  { sky: ['#101c3d', '#33507d'], hill: '#233d4f', hill2: '#1a2f3f', ground: '#4c4238', water: ['#1d4a66', '#0f2c44'], walls: ['#c9c3b3', '#b8b3a8', '#c3bcc9', '#aebba8', '#b3c3cf'], roofs: ['#5d3d4a', '#4a3d56', '#6e4a3c', '#553d3d'], accent: '#ffe9a8', body: 'moon', bodyPos: [0.82, 0.15], night: true, weather: 'none', lampGlow: 1.0 },
  { sky: ['#141c44', '#3d4a7d'], hill: '#5d74a6', hill2: '#47598a', ground: '#dbe7f4', water: ['#7da8cc', '#4a74a0'], walls: ['#b57a4e', '#a86e44', '#c28454', '#96603c', '#ad7448'], roofs: ['#6e4234', '#5d3a30', '#7d4a3a', '#52332a'], accent: '#ffd166', body: 'moon', bodyPos: [0.2, 0.14], night: true, weather: 'snow', lampGlow: 1.0 },
  { sky: ['#0d0a30', '#4a2c6e'], hill: '#2c1f4d', hill2: '#1f163d', ground: '#3d2c50', water: ['#2c2c66', '#14143d'], walls: ['#e3d3b8', '#d6c3a3', '#e8c9d6', '#cfd6b8', '#d9c9e8'], roofs: ['#7d3d6e', '#96503f', '#6e3d7d', '#8a3d56'], accent: '#ffd166', body: 'moon', bodyPos: [0.5, 0.13], night: true, weather: 'stars', lampGlow: 1.0 },
];

export const KIND_RADIUS = {
  house: 52, lighthouse: 46, tree: 40, lamp: 34, boat: 48, bird: 28, cloud: 46, star: 26,
  flower: 28, cat: 30, person: 32, barrel: 30, flag: 30, pumpkin: 30, umbrella: 36,
  lantern: 32, sign: 34, gull: 28, buoy: 28, stall: 56, crate: 32, pot: 30, plant: 42,
  fountain: 52, bench: 42, butterfly: 28, mushroom: 30, can: 30, train: 58, clock: 40,
  suitcase: 32, pine: 42, cabin: 54, snowman: 40, sled: 36, cart: 56, beehive: 32,
};

// ---------- scene builders: one layout per scene type, big readable elements ----------
function baseSky(add, R, th, rng) {
  const clouds = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < clouds; i++) add('cloud', R(60, PANEL_W - 60), R(34, 100), R(0.95, 1.5));
  for (let i = 0; i < 4; i++) add('bird', R(46, PANEL_W - 46), R(40, 128), R(0.95, 1.35));
  if (th.night || th.weather === 'stars') for (let i = 0; i < 22; i++) add('star', R(16, PANEL_W - 16), R(14, 148), R(0.6, 1.3));
  else for (let i = 0; i < 4; i++) add('star', R(24, PANEL_W - 24), R(16, 66), R(0.5, 0.8));
}
function stringLights(add, R, y, n, kinds) {
  for (let i = 0; i < n; i++) add(kinds[i % kinds.length], 52 + i * ((PANEL_W - 104) / (n - 1)) + R(-6, 6), y + Math.sin(i * 1.15) * 9 + R(-3, 3), R(1.0, 1.35));
}

const BUILDERS = {
  harbour(add, R, th, rng, lv) {
    baseSky(add, R, th, rng);
    add('lighthouse', R(58, 76), 272, R(1.12, 1.28));
    for (const hx of [156, 248, 340, 432, 518]) add('house', hx + R(-6, 6), 292 + R(-3, 3), R(1.22, 1.45));
    for (const tx of [118, 292, 384, 476]) if (rng() < 0.92) add('tree', tx + R(-7, 7), 330, R(0.78, 1.0));
    for (const lx of [96, 204, 312, 420, 528]) add('lamp', lx + R(-4, 4), 338, R(1.05, 1.2));
    stringLights(add, R, 250, 8, ['lantern', 'flag']);
    for (let i = 0; i < 4; i++) add('person', R(96, PANEL_W - 60), R(342, 362), R(1.05, 1.25));
    for (let i = 0; i < 3; i++) add('cat', R(86, PANEL_W - 70), R(350, 368), R(1.0, 1.3));
    for (let i = 0; i < 4; i++) add('barrel', R(76, PANEL_W - 56), R(344, 366), R(1.0, 1.25));
    for (let i = 0; i < 2; i++) add('sign', R(130, PANEL_W - 110), R(320, 338), R(1.0, 1.2));
    if (th.weather === 'rain') for (let i = 0; i < 3; i++) add('umbrella', R(110, PANEL_W - 90), R(326, 346), R(1.05, 1.25));
    for (const bx of [128, 296, 462]) add('boat', bx + R(-24, 24), R(416, 448), R(1.05, 1.35));
    for (let i = 0; i < 4; i++) add('buoy', R(56, PANEL_W - 56), R(396, 466), R(1.0, 1.3));
    for (let i = 0; i < 3; i++) add('gull', R(66, PANEL_W - 66), R(386, 418), R(0.95, 1.25));
    for (let i = 0; i < 8; i++) add('flower', 40 + i * 74 + R(-12, 12), R(480, 492), R(1.0, 1.4));
    void lv;
  },
  market(add, R, th, rng, lv) {
    baseSky(add, R, th, rng);
    for (const hx of [84, 196, 308, 420, 516]) add('house', hx + R(-6, 6), 238 + R(-4, 4), R(1.05, 1.28));
    stringLights(add, R, 168, 9, ['flag', 'lantern']);
    for (const sx of [92, 228, 364, 500]) add('stall', sx + R(-6, 6), 352, R(1.08, 1.28));
    for (const lx of [160, 296, 432]) add('lamp', lx, 330, R(1.05, 1.2));
    for (let i = 0; i < 5; i++) add('person', R(60, PANEL_W - 50), R(392, 420), R(1.1, 1.32));
    for (let i = 0; i < 3; i++) add('cat', R(70, PANEL_W - 60), R(428, 452), R(1.05, 1.3));
    for (let i = 0; i < 6; i++) add('crate', R(52, PANEL_W - 46), R(420, 458), R(1.0, 1.3));
    for (let i = 0; i < 4; i++) add('barrel', R(60, PANEL_W - 52), R(408, 446), R(1.0, 1.25));
    for (let i = 0; i < 3; i++) add('sign', R(90, PANEL_W - 80), R(286, 306), R(1.05, 1.25));
    for (let i = 0; i < 5; i++) add('pot', 56 + i * 122 + R(-14, 14), R(462, 478), R(1.0, 1.3));
    if (lv === 7) for (let i = 0; i < 6; i++) add('pumpkin', R(60, PANEL_W - 52), R(428, 464), R(1.05, 1.35));
    for (let i = 0; i < 6; i++) add('flower', 48 + i * 100 + R(-12, 12), R(484, 494), R(1.0, 1.35));
  },
  garden(add, R, th, rng) {
    // inside the glasshouse: fewer sky bits, lots of green
    for (let i = 0; i < 3; i++) add('cloud', R(80, PANEL_W - 80), R(36, 84), R(0.8, 1.15));
    for (let i = 0; i < 3; i++) add('bird', R(60, PANEL_W - 60), R(52, 110), R(0.9, 1.2));
    if (th.night) for (let i = 0; i < 20; i++) add('star', R(16, PANEL_W - 16), R(14, 150), R(0.6, 1.25));
    for (const tx of [72, 520]) add('tree', tx + R(-6, 6), 300, R(1.15, 1.4));
    for (const px of [150, 442]) add('plant', px + R(-8, 8), 318, R(1.2, 1.5));
    add('fountain', 296 + R(-8, 8), 372, R(1.15, 1.35));
    for (const bx of [128, 464]) add('bench', bx, 428, R(1.1, 1.3));
    stringLights(add, R, 196, 7, ['lantern', 'lantern', 'flag']);
    for (let i = 0; i < 6; i++) add('butterfly', R(60, PANEL_W - 60), R(180, 330), R(1.05, 1.4));
    for (let i = 0; i < 6; i++) add('pot', 52 + i * 98 + R(-12, 12), R(452, 472), R(1.05, 1.35));
    for (let i = 0; i < 5; i++) add('mushroom', R(56, PANEL_W - 56), R(430, 466), R(1.0, 1.35));
    for (let i = 0; i < 3; i++) add('cat', R(80, PANEL_W - 70), R(404, 440), R(1.05, 1.3));
    for (let i = 0; i < 2; i++) add('can', R(90, PANEL_W - 90), R(436, 462), R(1.05, 1.3));
    add('beehive', R(486, 530), 268, R(1.05, 1.3));
    for (const lx of [196, 396]) add('lamp', lx, 372, R(1.0, 1.15));
    for (let i = 0; i < 9; i++) add('flower', 38 + i * 65 + R(-10, 10), R(482, 494), R(1.05, 1.45));
  },
  station(add, R, th, rng) {
    baseSky(add, R, th, rng);
    for (const hx of [96, 496]) add('house', hx, 232, R(1.1, 1.3));
    add('clock', 296, 196, R(1.15, 1.35));
    stringLights(add, R, 150, 7, ['flag', 'lantern']);
    add('train', 128, 348, R(1.05, 1.2));
    add('train', 368, 348, R(1.05, 1.2));
    for (const lx of [64, 296, 528]) add('lamp', lx, 372, R(1.05, 1.22));
    for (const bx of [150, 442]) add('bench', bx, 442, R(1.1, 1.3));
    for (let i = 0; i < 5; i++) add('person', R(60, PANEL_W - 50), R(400, 432), R(1.1, 1.32));
    for (let i = 0; i < 5; i++) add('suitcase', R(56, PANEL_W - 56), R(436, 466), R(1.05, 1.35));
    for (let i = 0; i < 3; i++) add('crate', R(60, PANEL_W - 56), R(424, 456), R(1.0, 1.25));
    for (let i = 0; i < 2; i++) add('cat', R(80, PANEL_W - 70), R(446, 468), R(1.05, 1.3));
    for (let i = 0; i < 3; i++) add('sign', R(100, PANEL_W - 90), R(272, 292), R(1.05, 1.25));
    for (let i = 0; i < 4; i++) add('pot', 66 + i * 154 + R(-12, 12), R(470, 484), R(1.0, 1.25));
  },
  snow(add, R, th, rng) {
    baseSky(add, R, th, rng);
    for (const cx of [118, 296, 474]) add('cabin', cx + R(-7, 7), 300 + R(-3, 3), R(1.2, 1.45));
    for (const px of [52, 208, 386, 544]) add('pine', px + R(-6, 6), 330, R(1.1, 1.45));
    add('snowman', R(150, 200), 420, R(1.15, 1.4));
    add('sled', R(392, 452), 452, R(1.1, 1.35));
    for (const lx of [96, 296, 496]) add('lamp', lx, 384, R(1.05, 1.22));
    stringLights(add, R, 222, 8, ['lantern', 'flag']);
    for (let i = 0; i < 4; i++) add('person', R(70, PANEL_W - 60), R(398, 434), R(1.1, 1.32));
    for (let i = 0; i < 2; i++) add('cat', R(80, PANEL_W - 70), R(438, 464), R(1.05, 1.3));
    for (let i = 0; i < 4; i++) add('barrel', R(60, PANEL_W - 56), R(410, 448), R(1.0, 1.25));
    for (let i = 0; i < 3; i++) add('sign', R(100, PANEL_W - 90), R(352, 372), R(1.0, 1.2));
    for (let i = 0; i < 5; i++) add('flower', 60 + i * 120 + R(-12, 12), R(482, 494), R(0.95, 1.25));
  },
  nightmarket(add, R, th, rng) {
    for (let i = 0; i < 3; i++) add('cloud', R(70, PANEL_W - 70), R(36, 88), R(0.9, 1.3));
    for (let i = 0; i < 22; i++) add('star', R(16, PANEL_W - 16), R(14, 150), R(0.6, 1.3));
    for (const hx of [84, 220, 372, 508]) add('house', hx + R(-6, 6), 240 + R(-4, 4), R(1.05, 1.28));
    stringLights(add, R, 158, 9, ['lantern', 'lantern', 'flag']);
    stringLights(add, R, 216, 8, ['lantern', 'flag', 'lantern']);
    for (const sx of [100, 296, 492]) add('cart', sx + R(-6, 6), 368, R(1.12, 1.32));
    for (let i = 0; i < 5; i++) add('person', R(56, PANEL_W - 48), R(414, 444), R(1.1, 1.32));
    for (let i = 0; i < 3; i++) add('cat', R(66, PANEL_W - 60), R(446, 468), R(1.05, 1.3));
    for (let i = 0; i < 5; i++) add('crate', R(50, PANEL_W - 46), R(434, 464), R(1.0, 1.3));
    for (let i = 0; i < 3; i++) add('barrel', R(60, PANEL_W - 52), R(420, 452), R(1.0, 1.25));
    for (let i = 0; i < 3; i++) add('sign', R(90, PANEL_W - 80), R(286, 306), R(1.05, 1.25));
    for (const lx of [196, 396]) add('lamp', lx, 352, R(1.05, 1.2));
    for (let i = 0; i < 6; i++) add('flower', 48 + i * 100 + R(-12, 12), R(484, 494), R(1.0, 1.35));
  },
};

export function buildScene(levelIndex, seed) {
  const lv = LEVELS[levelIndex];
  const th = THEMES[levelIndex];
  const rng = makeRng(seed ^ hashSeed(lv.name));
  const els = [];
  let id = 0;
  const add = (kind, x, y, s, extra = {}) => { const e = { id: id++, kind, x: Math.round(x), y: Math.round(y), s: +s.toFixed(3), c: Math.floor(rng() * 5), v: +rng().toFixed(4), flip: rng() < 0.5, ...extra }; els.push(e); return e; };
  const R = (a, b) => a + rng() * (b - a);
  BUILDERS[lv.scene](add, R, th, rng, levelIndex);
  return els;
}

const ALLOWED = {
  house: ['recolor', 'resize'], lighthouse: ['recolor', 'resize'], tree: ['remove', 'recolor', 'resize'],
  lamp: ['remove', 'recolor'], boat: ['remove', 'recolor', 'flip', 'move'], bird: ['remove', 'move', 'flip'],
  cloud: ['remove', 'move', 'resize'], star: ['remove', 'resize'], flower: ['remove', 'recolor', 'resize'],
  cat: ['remove', 'recolor', 'flip', 'move'], person: ['recolor', 'flip', 'move'], barrel: ['remove', 'recolor'],
  flag: ['recolor', 'flip'], pumpkin: ['remove', 'resize', 'recolor'], umbrella: ['recolor', 'remove'],
  lantern: ['recolor', 'remove', 'resize'], sign: ['recolor', 'flip'], gull: ['remove', 'flip', 'move'],
  buoy: ['remove', 'recolor', 'move'], stall: ['recolor', 'resize'], crate: ['remove', 'recolor', 'flip'],
  pot: ['remove', 'recolor', 'resize'], plant: ['remove', 'recolor', 'resize'], fountain: ['recolor', 'resize'],
  bench: ['remove', 'recolor', 'flip'], butterfly: ['remove', 'recolor', 'move', 'flip'],
  mushroom: ['remove', 'recolor', 'resize'], can: ['remove', 'recolor', 'flip'],
  train: ['recolor', 'resize'], clock: ['recolor', 'resize'], suitcase: ['remove', 'recolor', 'flip'],
  pine: ['remove', 'recolor', 'resize'], cabin: ['recolor', 'resize'], snowman: ['remove', 'recolor', 'resize'],
  sled: ['remove', 'recolor', 'flip'], cart: ['recolor', 'resize'], beehive: ['remove', 'recolor'],
};
export const DIFF_LABEL = { remove: 'something vanished', recolor: 'a colour changed', resize: 'a size changed', move: 'something moved', flip: 'something flipped' };
const R2 = (rng, a, b) => a + rng() * (b - a);

// Create the twin. diffCount overrides the level's count (daily challenge).
export function makeTwin(levelIndex, seed, diffCount = null) {
  const lv = LEVELS[levelIndex];
  const want = diffCount ?? lv.diffs;
  const left = buildScene(levelIndex, seed);
  const right = left.map((e) => ({ ...e }));
  const rng = makeRng((seed ^ 0x9e3779b9) + levelIndex * 7919);
  const pool = left.filter((e) => ALLOWED[e.kind]);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const diffs = [];
  // Two passes: strict spacing first, then relax a little so 12-diff finales always fill.
  for (const gap of [MIN_DIFF_GAP, 68]) {
    for (const cand of pool) {
      if (diffs.length >= want) break;
      if (diffs.some((d) => d.id === cand.id)) continue;
      if (diffs.some((d) => Math.hypot(d.x - cand.x, d.y - cand.y) < gap)) continue;
      const allowed = ALLOWED[cand.kind];
      let mut;
      const roll = rng();
      if (lv.subtle < 0.35) mut = allowed.includes('remove') && roll < 0.45 ? 'remove' : allowed[Math.floor(rng() * allowed.length)];
      else if (lv.subtle > 0.6) { const soft = allowed.filter((m) => m !== 'remove'); mut = soft.length && roll < 0.75 ? soft[Math.floor(rng() * soft.length)] : allowed[Math.floor(rng() * allowed.length)]; }
      else mut = allowed[Math.floor(rng() * allowed.length)];
      const target = right.find((e) => e.id === cand.id);
      const before = { ...target };
      if (mut === 'remove') target.gone = true;
      else if (mut === 'recolor') target.c = (target.c + 1 + Math.floor(rng() * 3)) % 5;
      else if (mut === 'resize') target.s = +(target.s * (lv.subtle > 0.6 ? (rng() < 0.5 ? 0.74 : 1.36) : (rng() < 0.5 ? 0.58 : 1.58))).toFixed(3);
      else if (mut === 'move') { const d = lv.subtle > 0.6 ? 30 : 46; target.x += (rng() < 0.5 ? -d : d); target.y += Math.round(R2(rng, -9, 9)); }
      else if (mut === 'flip') target.flip = !target.flip;
      diffs.push({
        id: cand.id, kind: cand.kind, mut, label: DIFF_LABEL[mut],
        x: (before.x + target.x) / 2, y: (before.y + target.y) / 2,
        r: Math.max(KIND_RADIUS[cand.kind] || 30, mut === 'move' ? 44 : 0),
        found: false,
      });
    }
    if (diffs.length >= want) break;
  }
  return { left, right, diffs };
}

export function hitDiff(diffs, x, y) {
  let best = null, bestD = Infinity;
  for (const d of diffs) {
    if (d.found) continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist <= d.r && dist < bestD) { best = d; bestD = dist; }
  }
  return best;
}

export const SCORE = { find: 300, streakStep: 50, streakCap: 6, misclick: -150, hint: -100, hintNarrow: -50, timePerSec: 10, wrongTime: 5 };
export function findPoints(streak) { return SCORE.find + Math.min(streak, SCORE.streakCap) * SCORE.streakStep; }

// Combo flame tiers: consecutive finds without a miss stoke the lantern flame.
// The meter fills one segment per streak step; tier names headline the HUD.
export const COMBO_TIERS = [
  { min: 0, name: 'Spark', icon: '✦', color: '#ffe9a8' },
  { min: 2, name: 'Ember', icon: '🔥', color: '#ffb84d' },
  { min: 4, name: 'Flame', icon: '🔥', color: '#ff8a3d' },
  { min: 6, name: 'Blaze', icon: '⚡', color: '#ff5964' },
];
export function comboTier(streak) {
  let tier = COMBO_TIERS[0];
  for (const t of COMBO_TIERS) if (streak >= t.min) tier = t;
  return tier;
}
// Meter segments lit for a streak (0..6), capped like the points bonus.
export const comboSegments = (streak) => Math.max(0, Math.min(SCORE.streakCap, streak));

// Staged hints: first press rings the neighbourhood, pressing H again while the
// ring is up narrows it twice more (cheaper than a fresh hint, no hint spent).
export const HINT_RADII = [98, 64, 38];
export const hintRadius = (stage) => HINT_RADII[Math.max(0, Math.min(HINT_RADII.length - 1, stage))];

// Postcard album: one stamped postcard per place, earned by completing either
// visit to that place. level = the first-visit scene shown on the card.
export const POSTCARDS = [
  { scene: 'harbour', level: 0, place: 'Lanternwick Harbour', caption: 'Greetings from the quay — mind the twin lighthouses.' },
  { scene: 'market', level: 1, place: 'Market Street', caption: 'Striped awnings, busy stalls, one cat asleep on the crates.' },
  { scene: 'garden', level: 2, place: 'The Glasshouse', caption: 'Ferns, a fountain, and butterflies that refuse to sit still.' },
  { scene: 'station', level: 3, place: 'Platform Nine-ish', caption: 'The little train is boarding. Mind the suitcases.' },
  { scene: 'snow', level: 4, place: 'Snowfall Village', caption: 'Cabins, pines and a snowman with excellent posture.' },
  { scene: 'nightmarket', level: 5, place: 'Night Market', caption: 'Lanterns, steam and snacks until the last bell.' },
];
// A postcard is earned when either visit (level or level+6) has any stars.
export const postcardEarned = (card, stars) => (stars[card.level] || 0) > 0 || (stars[card.level + 6] || 0) > 0;
export const postcardsEarned = (stars) => POSTCARDS.filter((c) => postcardEarned(c, stars)).length;
export function starsFor({ mistakes, hintsUsed, timeLeft, timeTotal }) {
  let s = 3;
  if (mistakes >= 2 || hintsUsed >= 2) s--;
  if (mistakes >= 4 || timeLeft < timeTotal * 0.15) s--;
  return Math.max(1, s);
}
// Letter grade from accuracy + speed + hint use, for the complete card.
export function gradeFor({ mistakes, hintsUsed, timeLeft, timeTotal, diffs }) {
  const acc = diffs / Math.max(1, diffs + mistakes);
  const speed = Math.max(0, timeLeft / timeTotal);
  const score = acc * 55 + speed * 35 + Math.max(0, 10 - hintsUsed * 5);
  return score >= 88 ? 'S' : score >= 74 ? 'A' : score >= 58 ? 'B' : 'C';
}
export const fmtTime = (sec) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;

// Daily challenge: date-seeded scene, same for everyone that day.
export function dailySpec(date = new Date()) {
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const h = hashSeed('daily-' + key);
  return { key, levelIndex: h % LEVELS.length, seed: h, diffs: 9, time: 120, hints: 2 };
}

// Achievements / collection. check(ctx) returns true when newly earned.
export const ACHIEVEMENTS = [
  { id: 'first-find', icon: '🔍', name: 'First Light', desc: 'Find your first difference' },
  { id: 'streak-3', icon: '🔥', name: 'On Fire', desc: 'Three finds in a row, no misses' },
  { id: 'streak-6', icon: '⚡', name: 'Lantern Lightning', desc: 'Six finds in a row, no misses' },
  { id: 'no-hint', icon: '🦉', name: 'Owl Eyes', desc: 'Finish a scene without hints' },
  { id: 'perfect', icon: '💎', name: 'Flawless Twin', desc: 'Finish with no mistakes or hints' },
  { id: 'three-stars', icon: '⭐', name: 'Star Keeper', desc: 'Earn a 3-star scene' },
  { id: 'half-voyage', icon: '⛵', name: 'Halfway Home', desc: 'Complete 6 of the 12 scenes' },
  { id: 'full-voyage', icon: '🏮', name: 'Twin Lantern Master', desc: 'Complete all 12 scenes' },
  { id: 'daily', icon: '📅', name: 'Daily Lantern', desc: 'Complete a daily challenge' },
  { id: 'magnifier', icon: '🔎', name: 'Lens Craft', desc: 'Find a difference with the magnifier on' },
  { id: 'zen', icon: '🌿', name: 'Zen Lantern', desc: 'Finish a scene in Zen (no-timer) mode' },
  { id: 'postcard', icon: '💌', name: 'Postcard Collector', desc: 'Earn the postcard from every place' },
];
