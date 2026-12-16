// The Twin Lanterns v3 — procedural painter for six scene layouts.
// Every element is canvas shapes (no images); both panels share the scene,
// the Twin carries the mutated elements. Richer light: halos, window glow,
// water glitter, glasshouse panes, platform lamps, snow sparkle. v3 adds a
// foreground frame to every panel — corner foliage silhouettes, hanging
// bokeh lanterns, drifting pollen/sparkles and a deeper vignette — drawn
// identically on both twins from the scene seed, so it never fakes a diff.
import { PANEL_W, PANEL_H, THEMES, LEVELS, makeRng } from './logic.js';

const INK = 'rgba(24,20,38,0.55)';
const FLOWER = ['#ff5964', '#ffd166', '#ff8fab', '#c77dff', '#ff9e64'];
const CLOTH = ['#e4572e', '#2a9d8f', '#e9c46a', '#7d5ba6', '#4361ee'];
const CAT = ['#3a3a44', '#e07a3f', '#e8e3d8', '#8a7d6b', '#5d6e8a'];
const GREEN = ['#3d8a4f', '#4da65e', '#357a47', '#5cb86e', '#2f7d5d'];

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circ(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function poly(ctx, pts, fill) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function shadow(ctx, w) { ctx.fillStyle = 'rgba(10,8,26,0.20)'; ctx.beginPath(); ctx.ellipse(0, 2, w, w * 0.16, 0, 0, Math.PI * 2); ctx.fill(); }
function glow(ctx, x, y, r, a) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, `rgba(255,214,130,${a})`); g.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const LAYER = { star: 0, cloud: 1, bird: 2, butterfly: 6, lighthouse: 3, house: 3, cabin: 3, clock: 3, tree: 4, pine: 4, plant: 4, lantern: 5, flag: 5, stall: 6, cart: 6, train: 6, fountain: 6, beehive: 5, lamp: 7, sign: 7, umbrella: 8, person: 8, cat: 8, barrel: 8, pumpkin: 8, crate: 8, suitcase: 8, bench: 8, snowman: 8, sled: 8, mushroom: 8, can: 8, pot: 9, boat: 8, buoy: 8, gull: 8, flower: 10 };

export function drawPanel(ctx, ox, oy, levelIndex, elements, t, seed) {
  const lv = LEVELS[levelIndex];
  const th = THEMES[levelIndex];
  const rng = makeRng(seed ^ 0x51ab);
  ctx.save();
  rr(ctx, ox, oy, PANEL_W, PANEL_H, 18); ctx.clip();
  ctx.translate(ox, oy);

  drawBackdropScene(ctx, lv.scene, th, rng, t);

  const sorted = [...elements].filter((e) => !e.gone).sort((a, b) => (LAYER[a.kind] ?? 5) - (LAYER[b.kind] ?? 5) || a.id - b.id);
  let groundDrawn = false;
  for (const e of sorted) {
    if (!groundDrawn && (LAYER[e.kind] ?? 5) >= 6) { drawGround(ctx, lv.scene, th, rng, t); groundDrawn = true; }
    drawElement(ctx, e, th, t);
  }
  if (!groundDrawn) drawGround(ctx, lv.scene, th, rng, t);

  drawWeather(ctx, th, t, seed);
  drawForeground(ctx, lv.scene, th, t, seed);
  const vg = ctx.createRadialGradient(PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.40, PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.96);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.72, 'rgba(10,8,26,0.06)'); vg.addColorStop(1, 'rgba(10,8,26,0.30)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  ctx.restore();
  rr(ctx, ox, oy, PANEL_W, PANEL_H, 18);
  ctx.strokeStyle = 'rgba(255,226,160,0.85)'; ctx.lineWidth = 3; ctx.stroke();
  rr(ctx, ox - 5, oy - 5, PANEL_W + 10, PANEL_H + 10, 22);
  ctx.strokeStyle = 'rgba(20,16,40,0.65)'; ctx.lineWidth = 5; ctx.stroke();
}

// Foreground frame, identical on both panels (seeded): corner foliage /
// rooftop silhouettes, two out-of-focus hanging lanterns, drifting pollen.
// Kept to the edges and translucent so it frames the painting without ever
// hiding a difference.
function drawForeground(ctx, scene, th, t, seed) {
  const rng = makeRng(seed ^ 0x3f9a);
  const leaf = th.night ? 'rgba(16,26,34,0.55)' : 'rgba(28,52,40,0.42)';
  const leaf2 = th.night ? 'rgba(22,36,44,0.45)' : 'rgba(40,72,50,0.34)';
  // bottom-corner foliage clumps
  for (const side of [0, 1]) {
    const bx = side ? PANEL_W : 0, dir = side ? -1 : 1;
    for (let i = 0; i < 9; i++) {
      const x = bx + dir * (6 + rng() * 92), y = PANEL_H - rng() * 44;
      const r = 17 + rng() * 26, sway = Math.sin(t * 0.0011 + i * 1.9 + side * 3) * 2.2;
      circ(ctx, x + sway, y, r, i % 2 ? leaf : leaf2);
    }
    // top-corner branch with leaves
    ctx.strokeStyle = leaf; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx, -6);
    ctx.quadraticCurveTo(bx + dir * 74, 16, bx + dir * 132, 6 + Math.sin(t * 0.001 + side) * 2); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const x = bx + dir * (14 + rng() * 118), y = 2 + rng() * 30;
      circ(ctx, x, y, 11 + rng() * 15, i % 2 ? leaf2 : leaf);
    }
  }
  // two big soft bokeh lanterns hanging into the top corners
  for (const [lx, col] of [[64, '255,150,110'], [PANEL_W - 64, '255,205,120']]) {
    const sway = Math.sin(t * 0.0013 + lx) * 4, ly = 44 + Math.cos(t * 0.0011 + lx) * 2;
    ctx.strokeStyle = 'rgba(20,16,40,0.5)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(lx, -4); ctx.lineTo(lx + sway, ly - 24); ctx.stroke();
    const g = ctx.createRadialGradient(lx + sway, ly, 2, lx + sway, ly, 46);
    g.addColorStop(0, `rgba(${col},0.42)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.fillRect(lx + sway - 46, ly - 46, 92, 92);
    ctx.fillStyle = `rgba(${col},0.34)`;
    ctx.beginPath(); ctx.ellipse(lx + sway, ly, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.5)`; ctx.lineWidth = 1.6;
    for (const dx of [-9, 0, 9]) { ctx.beginPath(); ctx.ellipse(lx + sway + dx * 0.4, ly, Math.max(2, 17 - Math.abs(dx)), 21, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  // drifting pollen / dust motes catching the light
  for (let i = 0; i < 30; i++) {
    const x = (rng() * PANEL_W + Math.sin(t * 0.0007 + i * 2.4) * 18 + PANEL_W) % PANEL_W;
    const y = (rng() * PANEL_H + Math.cos(t * 0.0006 + i * 1.7) * 12 + PANEL_H) % PANEL_H;
    const a = 0.10 + 0.22 * Math.abs(Math.sin(t * 0.0016 + i * 2.1));
    circ(ctx, x, y, 1.6 + (i % 3), `rgba(255,236,180,${a})`);
  }
  void scene;
}

function drawSky(ctx, th) {
  const sky = ctx.createLinearGradient(0, 0, 0, 360);
  sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  const bx = th.bodyPos[0] * PANEL_W, by = th.bodyPos[1] * PANEL_H;
  glow(ctx, bx, by, 130, th.night ? 0.4 : 0.75);
  if (th.body === 'moon') {
    circ(ctx, bx, by, 30, '#f4f1de');
    circ(ctx, bx - 9, by - 7, 5.5, '#ddd8c2'); circ(ctx, bx + 10, by + 9, 4.4, '#ddd8c2'); circ(ctx, bx + 3, by - 14, 3.4, '#e6e1cd');
    circ(ctx, bx + 14, by - 12, 24, th.sky[0] + '55');
  } else { circ(ctx, bx, by, 34, '#ffd98a'); circ(ctx, bx, by, 26, '#ffe9b0'); }
  return { bx, by };
}

function drawBackdropScene(ctx, scene, th, rng, t) {
  const { bx } = drawSky(ctx, th);
  if (scene === 'harbour') {
    poly(ctx, [[-10, 300], [90, 192], [210, 250], [330, 202], [470, 256], [602, 210], [602, 330], [-10, 330]], th.hill);
    poly(ctx, [[-10, 324], [130, 246], [290, 292], [430, 250], [602, 296], [602, 342], [-10, 342]], th.hill2);
    for (let i = 0; i < 9; i++) {
      const hx = 30 + rng() * 530, hy = 236 + rng() * 42;
      ctx.fillStyle = 'rgba(20,26,40,0.35)'; ctx.fillRect(hx, hy, 14, 10);
      poly(ctx, [[hx - 2, hy], [hx + 7, hy - 7], [hx + 16, hy]], 'rgba(20,26,40,0.45)');
      ctx.fillStyle = th.night ? '#ffd98a' : 'rgba(255,255,255,0.5)'; ctx.fillRect(hx + 4.5, hy + 3, 3.6, 3.6);
    }
  } else if (scene === 'market' || scene === 'nightmarket') {
    // distant rooftops + a clock-ish tower silhouette
    poly(ctx, [[-10, 268], [70, 218], [150, 252], [240, 206], [340, 248], [440, 212], [602, 254], [602, 330], [-10, 330]], th.hill);
    ctx.fillStyle = th.hill2;
    ctx.fillRect(272, 118, 48, 150);
    poly(ctx, [[266, 120], [296, 82], [326, 120]], th.hill2);
    circ(ctx, 296, 148, 17, th.night ? '#ffe9a8' : '#fff7e0');
    ctx.strokeStyle = '#3a3450'; ctx.lineWidth = 2.4; ctx.beginPath();
    ctx.moveTo(296, 148); ctx.lineTo(296, 136); ctx.moveTo(296, 148); ctx.lineTo(305, 152); ctx.stroke();
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = th.night ? 'rgba(255,217,138,0.9)' : 'rgba(255,255,255,0.45)';
      ctx.fillRect(24 + rng() * 540, 238 + rng() * 34, 5, 6);
    }
  } else if (scene === 'garden') {
    // glasshouse: great arched panes over deep green
    const g = ctx.createLinearGradient(0, 120, 0, PANEL_H);
    g.addColorStop(0, th.hill); g.addColorStop(1, th.hill2);
    ctx.fillStyle = g; ctx.fillRect(0, 210, PANEL_W, PANEL_H - 210);
    for (let i = 0; i < 26; i++) { // soft foliage blobs
      circ(ctx, rng() * PANEL_W, 230 + rng() * 190, 22 + rng() * 34, `rgba(${th.night ? '30,90,70' : '70,150,90'},0.35)`);
    }
    ctx.strokeStyle = th.night ? 'rgba(200,230,255,0.5)' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    for (const inset of [6, 86, 166]) {
      ctx.beginPath(); ctx.arc(PANEL_W / 2, 470, 300 - inset * 0.55, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    }
    ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(PANEL_W / 2 + i * 26, 178 + Math.abs(i) * 6);
      ctx.quadraticCurveTo(PANEL_W / 2 + i * 92, 300, PANEL_W / 2 + i * 96, 470); ctx.stroke();
    }
    circ(ctx, PANEL_W / 2, 172, 13, th.night ? '#ffe9a8' : '#fff7e0');
    ctx.strokeStyle = th.night ? 'rgba(200,230,255,0.6)' : 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(PANEL_W / 2, 172, 13, 0, Math.PI * 2); ctx.stroke();
  } else if (scene === 'station') {
    poly(ctx, [[-10, 282], [110, 216], [250, 258], [390, 220], [602, 262], [602, 336], [-10, 336]], th.hill);
    // station building with canopy roof behind the train
    ctx.fillStyle = th.hill2; ctx.fillRect(120, 196, 352, 118);
    poly(ctx, [[104, 200], [296, 152], [488, 200]], th.hill2);
    ctx.fillStyle = th.night ? '#ffd98a' : '#cfe8f2';
    for (let i = 0; i < 6; i++) { rr(ctx, 146 + i * 56, 232, 34, 52, 14); ctx.fill(); }
    ctx.fillStyle = 'rgba(20,16,40,0.35)'; ctx.fillRect(104, 300, 384, 10);
    void t;
  } else if (scene === 'snow') {
    poly(ctx, [[-10, 320], [80, 176], [170, 262], [270, 150], [370, 258], [470, 184], [602, 300], [602, 360], [-10, 360]], th.hill);
    poly(ctx, [[80, 176], [104, 206], [80, 220], [56, 204]], 'rgba(255,255,255,0.95)');
    poly(ctx, [[270, 150], [298, 184], [270, 200], [242, 182]], 'rgba(255,255,255,0.95)');
    poly(ctx, [[470, 184], [492, 210], [470, 222], [448, 208]], 'rgba(255,255,255,0.9)');
    poly(ctx, [[-10, 344], [150, 292], [320, 330], [602, 306], [602, 380], [-10, 380]], th.hill2);
    for (let i = 0; i < 18; i++) circ(ctx, rng() * PANEL_W, 300 + rng() * 90, 3 + rng() * 5, 'rgba(255,255,255,0.5)');
  }
  void bx;
}

function drawGround(ctx, scene, th, rng, t) {
  if (scene === 'harbour') {
    ctx.fillStyle = th.ground; ctx.fillRect(0, 322, PANEL_W, 60);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, 322, PANEL_W, 5);
    ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 1.4;
    for (let row = 0; row < 4; row++) for (let i = 0; i < 15; i++) {
      ctx.beginPath(); ctx.ellipse(22 + i * 40 + (row % 2) * 18, 336 + row * 13, 17, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const wat = ctx.createLinearGradient(0, 380, 0, PANEL_H);
    wat.addColorStop(0, th.water[0]); wat.addColorStop(1, th.water[1]);
    ctx.fillStyle = wat; ctx.fillRect(0, 380, PANEL_W, PANEL_H - 380);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 380, PANEL_W, 3);
    const bx = th.bodyPos[0] * PANEL_W;
    for (let i = 0; i < 46; i++) {
      const gx = bx + (rng() - 0.5) * (60 + i * 2.2) + Math.sin(t * 0.0016 + i) * 3, gy = 388 + rng() * 100;
      ctx.strokeStyle = `rgba(255,233,168,${0.14 + rng() * 0.3})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gx - 8 - rng() * 9, gy); ctx.lineTo(gx + 8 + rng() * 9, gy); ctx.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const gx = rng() * PANEL_W, gy = 388 + rng() * 100;
      ctx.strokeStyle = `rgba(255,255,255,${0.08 + rng() * 0.16})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + 10, gy - 3, gx + 20, gy); ctx.stroke();
    }
    ctx.fillStyle = th.night ? '#1f3a2c' : '#3d7d4a'; ctx.fillRect(0, 484, PANEL_W, 16);
  } else if (scene === 'market' || scene === 'nightmarket') {
    const g = ctx.createLinearGradient(0, 300, 0, PANEL_H);
    g.addColorStop(0, th.ground); g.addColorStop(1, th.night ? '#2c2038' : '#8a6a4c');
    ctx.fillStyle = g; ctx.fillRect(0, 300, PANEL_W, PANEL_H - 300);
    ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1.6;
    for (let row = 0; row < 7; row++) for (let i = 0; i < 13; i++) {
      ctx.beginPath(); ctx.ellipse(26 + i * 46 + (row % 2) * 22, 322 + row * 27, 21, 8, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (th.night) for (let i = 0; i < 5; i++) glow(ctx, 80 + i * 112, 400, 66, 0.16);
    ctx.fillStyle = th.night ? '#241a33' : '#6e5638'; ctx.fillRect(0, 486, PANEL_W, 14);
  } else if (scene === 'garden') {
    const g = ctx.createLinearGradient(0, 340, 0, PANEL_H);
    g.addColorStop(0, th.ground); g.addColorStop(1, th.night ? '#1c3d30' : '#5d8a4a');
    ctx.fillStyle = g; ctx.fillRect(0, 340, PANEL_W, PANEL_H - 340);
    // winding stone path to the fountain
    ctx.fillStyle = th.night ? 'rgba(220,230,200,0.35)' : 'rgba(247,240,216,0.85)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(296 + Math.sin(i * 1.4) * 16, 412 + i * 15, 34 - i * 1.5, 8, 0, 0, Math.PI * 2); ctx.fill(); }
    for (let i = 0; i < 60; i++) {
      ctx.strokeStyle = `rgba(${th.night ? '120,200,150' : '60,140,80'},0.5)`; ctx.lineWidth = 1.8;
      const gx = rng() * PANEL_W, gy = 356 + rng() * 138;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 9); ctx.stroke();
    }
  } else if (scene === 'station') {
    // tracks + platform
    ctx.fillStyle = '#5d5566'; ctx.fillRect(0, 368, PANEL_W, 34);
    ctx.fillStyle = '#8a7d6b';
    for (let i = 0; i < 16; i++) ctx.fillRect(10 + i * 38, 374, 24, 22);
    ctx.fillStyle = '#c9ccd6'; ctx.fillRect(0, 372, PANEL_W, 4); ctx.fillRect(0, 394, PANEL_W, 4);
    const g = ctx.createLinearGradient(0, 402, 0, PANEL_H);
    g.addColorStop(0, th.ground); g.addColorStop(1, th.night ? '#33291f' : '#6e5d4c');
    ctx.fillStyle = g; ctx.fillRect(0, 402, PANEL_W, PANEL_H - 402);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(0, 404, PANEL_W, 5);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(i * 52, 402); ctx.lineTo(i * 52 - 14, PANEL_H); ctx.stroke(); }
    if (th.night) for (let i = 0; i < 3; i++) glow(ctx, 64 + i * 232, 420, 80, 0.18);
  } else if (scene === 'snow') {
    const g = ctx.createLinearGradient(0, 330, 0, PANEL_H);
    g.addColorStop(0, th.ground); g.addColorStop(1, th.night ? '#b9cbe4' : '#dbe9f6');
    ctx.fillStyle = g; ctx.fillRect(0, 330, PANEL_W, PANEL_H - 330);
    // frozen pond
    ctx.fillStyle = th.night ? 'rgba(140,180,225,0.75)' : 'rgba(168,212,232,0.9)';
    ctx.beginPath(); ctx.ellipse(300, 468, 190, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(300, 468, 190, 26, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 40; i++) circ(ctx, rng() * PANEL_W, 344 + rng() * 146, 1.6 + rng() * 2, 'rgba(255,255,255,0.85)');
    ctx.strokeStyle = 'rgba(120,150,190,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(90 + i * 86, 392 + (i % 2) * 22, 34, 7, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
}

function drawWeather(ctx, th, t, seed) {
  const rng = makeRng(seed ^ 0x77c3);
  if (th.weather === 'rain') {
    ctx.strokeStyle = 'rgba(210,230,245,0.5)'; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (rng() * (PANEL_W + 80) + t * 0.06) % (PANEL_W + 80) - 40;
      const y = (rng() * PANEL_H + t * 0.42) % PANEL_H;
      ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 13);
    }
    ctx.stroke();
  } else if (th.weather === 'snow' || th.weather === 'petals' || th.weather === 'leaves') {
    const col = th.weather === 'snow' ? 'rgba(255,255,255,0.92)' : th.weather === 'petals' ? 'rgba(255,183,197,0.9)' : 'rgba(224,122,63,0.9)';
    for (let i = 0; i < 70; i++) {
      const x = (rng() * PANEL_W + Math.sin(t * 0.001 + i) * 14 + PANEL_W) % PANEL_W;
      const y = (rng() * PANEL_H + t * (th.weather === 'snow' ? 0.035 : 0.05)) % PANEL_H;
      circ(ctx, x, y, th.weather === 'snow' ? 2.6 : 3.3, col);
    }
  } else if (th.weather === 'fireflies' || th.weather === 'stars') {
    for (let i = 0; i < 42; i++) {
      const x = (rng() * PANEL_W + Math.sin(t * 0.0009 + i * 2.2) * 22 + PANEL_W) % PANEL_W;
      const y = 120 + ((rng() * 340 + Math.cos(t * 0.0011 + i) * 12) % 340);
      const a = 0.35 + 0.6 * Math.abs(Math.sin(t * 0.002 + i * 1.9));
      circ(ctx, x, y, 2.4, `rgba(255,233,150,${a})`);
      circ(ctx, x, y, 5.5, `rgba(255,233,150,${a * 0.25})`);
    }
  }
}

function drawElement(ctx, e, th, t) {
  const { x, y, s } = e;
  ctx.save(); ctx.translate(x, y); if (e.flip) ctx.scale(-1, 1); ctx.scale(s, s);
  const lit = th.night || th.lampGlow > 0.7;
  const col = FLOWER[e.c % FLOWER.length], cloth = CLOTH[e.c % CLOTH.length];
  switch (e.kind) {
    case 'cloud': {
      ctx.fillStyle = th.night ? 'rgba(150,165,205,0.5)' : 'rgba(255,255,255,0.94)';
      for (const [cx, cy, r] of [[-28, 5, 19], [0, -7, 26], [29, 5, 20], [2, 9, 22]]) circ(ctx, cx, cy, r, ctx.fillStyle);
      ctx.fillStyle = th.night ? 'rgba(120,140,180,0.5)' : 'rgba(190,215,235,0.55)';
      ctx.beginPath(); ctx.ellipse(2, 15, 38, 9, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bird': case 'gull': {
      const flap = Math.sin(t * 0.012 + e.id * 2.1) * 6;
      ctx.strokeStyle = e.kind === 'gull' ? '#f2f2f2' : (th.night ? '#aebfe0' : '#33475e');
      ctx.lineWidth = 3.8; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(-15, flap); ctx.quadraticCurveTo(-6, -6, 0, 0); ctx.quadraticCurveTo(6, -6, 15, flap); ctx.stroke();
      if (e.kind === 'gull') { circ(ctx, 0, 1, 4, '#ffffff'); poly(ctx, [[3.4, 0], [10.5, 1.8], [3.4, 3.4]], '#ff9e4a'); }
      break;
    }
    case 'butterfly': {
      const flap = 0.45 + Math.abs(Math.sin(t * 0.014 + e.id * 2.6)) * 0.75;
      const bob = Math.sin(t * 0.004 + e.id * 1.8) * 4;
      ctx.translate(0, bob);
      for (const dir of [-1, 1]) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(dir * 10 * flap, -6, 11 * flap, 8, dir * -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(dir * 8 * flap, 6, 8.5 * flap, 6.4, dir * 0.5, 0, Math.PI * 2); ctx.fill();
        circ(ctx, dir * 10 * flap, -6, 2.6, 'rgba(255,255,255,0.85)');
      }
      ctx.fillStyle = '#33304a'; ctx.beginPath(); ctx.ellipse(0, 0, 3, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#33304a'; ctx.lineWidth = 1.8; ctx.beginPath();
      ctx.moveTo(0, -10); ctx.quadraticCurveTo(-7, -18, -10, -17);
      ctx.moveTo(0, -10); ctx.quadraticCurveTo(7, -18, 10, -17); ctx.stroke();
      break;
    }
    case 'star': {
      const tw = 0.75 + Math.sin(t * 0.004 + e.id * 1.7) * 0.25;
      ctx.fillStyle = `rgba(255,240,190,${tw})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 3 : 8.4; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'lighthouse': {
      poly(ctx, [[-34, 58], [-14, 38], [18, 40], [36, 58]], '#5d5566');
      if (lit) {
        const beam = ctx.createLinearGradient(0, -100, 170, -76);
        beam.addColorStop(0, 'rgba(255,233,150,0.55)'); beam.addColorStop(1, 'rgba(255,233,150,0)');
        poly(ctx, [[5, -104], [176, -128], [176, -48], [5, -92]], beam);
      }
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#e4572e' : '#f7f0e0'; const w = 34 - i * 3; ctx.fillRect(-w / 2, 44 - i * 27, w, 27); }
      ctx.fillStyle = '#33475e'; ctx.fillRect(-15, -98, 30, 11);
      circ(ctx, 0, -106, 9, lit ? '#ffe98a' : '#cfe8f2');
      if (lit) glow(ctx, 0, -106, 42, 0.55);
      poly(ctx, [[-17, -112], [0, -130], [17, -112]], '#33475e');
      ctx.fillStyle = '#5d3d2c'; rr(ctx, -6, 24, 12, 20, 5); ctx.fill();
      ctx.fillStyle = lit ? '#ffd98a' : '#bfe0ee'; rr(ctx, -5, -34, 10, 13, 2); ctx.fill();
      break;
    }
    case 'house': case 'cabin': {
      const wall = th.walls[e.c % th.walls.length], roof = th.roofs[e.c % th.roofs.length];
      ctx.save(); ctx.translate(0, 34); shadow(ctx, 44); ctx.restore();
      ctx.fillStyle = wall; rr(ctx, -35, -18, 70, 52, 4); ctx.fill();
      if (e.kind === 'cabin') {
        ctx.strokeStyle = 'rgba(90,55,30,0.5)'; ctx.lineWidth = 2.4;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-35, -4 + i * 13); ctx.lineTo(35, -4 + i * 13); ctx.stroke(); }
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; rr(ctx, -35, -18, 70, 52, 4); ctx.stroke();
      poly(ctx, [[-42, -16], [0, -50], [42, -16]], roof);
      if (e.kind === 'cabin') poly(ctx, [[-42, -16], [0, -50], [42, -16], [34, -16], [0, -42], [-34, -16]], 'rgba(255,255,255,0.92)');
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.4;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-42 + i * 10, -16); ctx.lineTo(0, -50 + i * 2); ctx.lineTo(42 - i * 10, -16); ctx.stroke(); }
      ctx.fillStyle = '#8a7d6b'; ctx.fillRect(19, -48, 10, 19);
      circ(ctx, 25 + Math.sin(t * 0.002 + e.id) * 2.4, -55, 5.2, 'rgba(255,255,255,0.65)');
      circ(ctx, 30 + Math.sin(t * 0.002 + e.id + 1) * 3.4, -65, 7, 'rgba(255,255,255,0.45)');
      for (const wx of [-23, 10]) {
        if (lit) glow(ctx, wx + 7, 1, 26, 0.4);
        ctx.fillStyle = lit ? '#ffd98a' : '#bfe0ee'; rr(ctx, wx, -7, 14, 16, 2); ctx.fill();
        ctx.strokeStyle = '#5d4a38'; ctx.lineWidth = 1.8; rr(ctx, wx, -7, 14, 16, 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(wx + 7, -7); ctx.lineTo(wx + 7, 9); ctx.moveTo(wx, 1); ctx.lineTo(wx + 14, 1); ctx.stroke();
      }
      ctx.fillStyle = cloth; rr(ctx, -8, 5, 16, 29, 7); ctx.fill();
      circ(ctx, 4, 20, 2.1, '#ffd166');
      if (e.kind === 'house') {
        ctx.fillStyle = '#7d4a38'; ctx.fillRect(-26, 12, 20, 6);
        for (let i = 0; i < 4; i++) circ(ctx, -23 + i * 6, 11, 3.1, FLOWER[(e.c + i) % FLOWER.length]);
      } else {
        ctx.fillStyle = '#2f7d4a'; circ(ctx, 0, -2, 7, '#2f7d4a'); circ(ctx, 0, -2, 2.6, '#ff5964');
      }
      break;
    }
    case 'tree': case 'pine': {
      ctx.save(); ctx.translate(0, 30); shadow(ctx, 30); ctx.restore();
      ctx.fillStyle = '#6e4a30'; ctx.fillRect(-4, -2, 8, 30);
      if (e.kind === 'pine') {
        const greens = th.night ? ['#24503c', '#2c5d44', '#35704f'] : ['#2f7d4a', '#3d9c5e', '#357a47'];
        for (let i = 0; i < 3; i++) {
          const w = 42 - i * 10, yy = 6 - i * 26;
          poly(ctx, [[-w / 2, yy], [w / 2, yy], [0, yy - 40]], greens[(e.c + i) % 3]);
          poly(ctx, [[-w / 4, yy - 18], [w / 4, yy - 18], [0, yy - 40]], 'rgba(255,255,255,0.85)');
        }
        for (let i = 0; i < 5; i++) circ(ctx, Math.sin(e.v * 9 + i * 2.4) * 14, -8 - i * 13, 3, FLOWER[(e.c + i) % FLOWER.length]);
        circ(ctx, 0, -82, 4.6, '#ffd166');
      } else {
        poly(ctx, [[-3, 4], [-18, -16], [-10, -18], [-1, -2]], '#6e4a30');
        const bob = Math.sin(t * 0.0016 + e.id) * 1.4;
        const greens = th.night ? ['#2c5d44', '#35704f', '#2c5d44', '#3d7d56', '#2c5d44'] : GREEN.slice();
        if (e.c === 4 && !th.night) greens[0] = '#e07a3f';
        for (const [cx, cy, r, gi] of [[0, -40, 28, 0], [-22, -21, 20, 1], [22, -21, 20, 2], [0, -19, 22, 3]]) circ(ctx, cx, cy + bob, r, greens[(e.c + gi) % greens.length]);
        for (let i = 0; i < 7; i++) { const a = e.v * 6.28 + i * 0.9; circ(ctx, Math.cos(a) * 20, -30 + Math.sin(a) * 16 + bob, 3.2, FLOWER[e.c % FLOWER.length]); }
        if (th.weather === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(0, -59 + bob, 20, 7, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      break;
    }
    case 'plant': {
      ctx.save(); ctx.translate(0, 34); shadow(ctx, 34); ctx.restore();
      const bob = Math.sin(t * 0.0018 + e.id) * 1.6;
      ctx.strokeStyle = '#2f7d4a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(0, 32);
        ctx.quadraticCurveTo(i * 12, 2 + bob, i * 17, -26 - (3 - Math.abs(i)) * 12 + bob); ctx.stroke();
        ctx.fillStyle = GREEN[(e.c + i + 3) % GREEN.length];
        ctx.beginPath(); ctx.ellipse(i * 17, -30 - (3 - Math.abs(i)) * 12 + bob, 13, 7, i * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < 4; i++) circ(ctx, -24 + i * 16, -14 + (i % 2) * 14 + bob, 5, FLOWER[(e.c + i) % FLOWER.length]);
      break;
    }
    case 'lamp': {
      if (th.lampGlow > 0.2) glow(ctx, 0, -80, 54, 0.55 * th.lampGlow);
      ctx.fillStyle = '#2c3444'; ctx.fillRect(-2.8, -72, 5.6, 82);
      ctx.fillRect(-8, 8, 16, 6);
      poly(ctx, [[-12, -92], [12, -92], [7, -72], [-7, -72]], '#2c3444');
      circ(ctx, 0, -81, 8.6, th.lampGlow > 0.2 ? '#ffe2a0' : '#dfe9ee');
      poly(ctx, [[-14, -92], [0, -103], [14, -92]], '#2c3444');
      break;
    }
    case 'lantern': {
      const sway = Math.sin(t * 0.0022 + e.id * 1.3) * 3.6;
      ctx.strokeStyle = 'rgba(24,20,38,0.6)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(sway, -6); ctx.stroke();
      glow(ctx, sway, 8, 38, 0.6);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(sway, 8, 13, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.4;
      for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.ellipse(sway, 8, Math.abs(dx) + 2.6, 15, 0, 0, Math.PI * 2); ctx.stroke(); }
      circ(ctx, sway, 8, 4.6, 'rgba(255,240,190,0.9)');
      ctx.fillStyle = '#ffd166'; ctx.fillRect(sway - 5, -9, 10, 3.6); ctx.fillRect(sway - 1.2, 23, 2.4, 9);
      break;
    }
    case 'flag': {
      const wave = Math.sin(t * 0.006 + e.id * 2) * 3;
      ctx.strokeStyle = 'rgba(24,20,38,0.6)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -12); ctx.stroke();
      poly(ctx, [[0, -14], [0, 12], [22, -1 + wave]], col);
      poly(ctx, [[0, -14], [0, -4], [11, -7 + wave * 0.5]], 'rgba(255,255,255,0.5)');
      break;
    }
    case 'stall': case 'cart': {
      ctx.save(); ctx.translate(0, 52); shadow(ctx, 58); ctx.restore();
      if (lit) glow(ctx, 0, -6, 74, 0.42);
      // counter + goods
      ctx.fillStyle = '#8a5a38'; rr(ctx, -52, 8, 104, 40, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.6;
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-52 + i * 21, 10); ctx.lineTo(-52 + i * 21, 46); ctx.stroke(); }
      for (let i = 0; i < 7; i++) circ(ctx, -42 + i * 14, 3 - (i % 2) * 4, 5.8, FLOWER[(e.c + i) % FLOWER.length]);
      for (let i = 0; i < 5; i++) circ(ctx, -34 + i * 17, 13, 4.6, CLOTH[(e.c + i) % CLOTH.length]);
      // posts + striped awning
      ctx.fillStyle = '#6e4a30'; ctx.fillRect(-52, -52, 6, 64); ctx.fillRect(46, -52, 6, 64);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#f7f0e0' : col;
        poly(ctx, [[-60 + i * 20, -38], [-40 + i * 20, -38], [-34 + i * 20, -66], [-54 + i * 20, -66]], ctx.fillStyle);
        circ(ctx, -50 + i * 20, -37, 7, ctx.fillStyle);
      }
      if (e.kind === 'cart') {
        circ(ctx, -34, 52, 13, '#4a3a2c'); circ(ctx, -34, 52, 5.4, '#c9a86a');
        circ(ctx, 34, 52, 13, '#4a3a2c'); circ(ctx, 34, 52, 5.4, '#c9a86a');
        // steam curls over the pots
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        for (const dx of [-22, 14]) {
          const wob = Math.sin(t * 0.004 + e.id + dx) * 3;
          ctx.beginPath(); ctx.moveTo(dx, -14);
          ctx.quadraticCurveTo(dx + 7 + wob, -26, dx + wob, -38); ctx.stroke();
        }
        ctx.fillStyle = '#9aa3b8'; rr(ctx, -20, -13, 25, 15, 5); ctx.fill(); rr(ctx, 16, -11, 21, 13, 5); ctx.fill();
        ctx.fillStyle = '#c9d2e4'; ctx.fillRect(-20, -15.4, 25, 4.4); ctx.fillRect(16, -13.4, 21, 4);
        circ(ctx, -7.5, -17.4, 3, '#5d5566'); circ(ctx, 26.5, -15.4, 2.6, '#5d5566');
      }
      // hanging mini lanterns under awning
      for (const dx of [-36, 0, 36]) { glow(ctx, dx, -26, 20, 0.5); circ(ctx, dx, -26, 6.4, FLOWER[(e.c + 2) % FLOWER.length]); }
      break;
    }
    case 'train': {
      ctx.save(); ctx.translate(0, 34); shadow(ctx, 104); ctx.restore();
      const body = cloth;
      ctx.fillStyle = body; rr(ctx, -104, -46, 208, 66, 12); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(-104, -52, 208, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-104, 8, 208, 12);
      for (let i = 0; i < 5; i++) {
        if (lit) glow(ctx, -76 + i * 38, -22, 26, 0.4);
        ctx.fillStyle = lit ? '#ffd98a' : '#cfe8f2'; rr(ctx, -90 + i * 38, -36, 28, 28, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.8; rr(ctx, -90 + i * 38, -36, 28, 28, 6); ctx.stroke();
        circ(ctx, -76 + i * 38, -20, 6.4, '#f2c79b'); // passenger
      }
      ctx.fillStyle = '#33304a'; rr(ctx, 78, -36, 20, 52, 5); ctx.fill();
      circ(ctx, 88, -18, 4.4, '#ffd166');
      for (const wx of [-76, -30, 30, 76]) { circ(ctx, wx, 28, 12, '#2c2c38'); circ(ctx, wx, 28, 5, '#8a8fa3'); }
      circ(ctx, -98, -2, 6, lit ? '#ffe98a' : '#dfe9ee');
      if (lit) glow(ctx, -104, -2, 34, 0.5);
      break;
    }
    case 'clock': {
      ctx.fillStyle = '#4a4238'; ctx.fillRect(-7, 18, 14, 66);
      ctx.fillRect(-20, 80, 40, 8);
      circ(ctx, 0, -14, 40, '#33304a');
      circ(ctx, 0, -14, 34, '#fff7e0');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        circ(ctx, Math.cos(a) * 27, -14 + Math.sin(a) * 27, i % 3 === 0 ? 3.2 : 1.9, '#33304a');
      }
      const mins = (t * 0.00002 + e.v) % 1, hrs = (t * 0.000002 + e.v * 0.6) % 1;
      ctx.strokeStyle = '#33304a'; ctx.lineCap = 'round';
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -14);
      ctx.lineTo(Math.cos(hrs * 6.28 - 1.57) * 18, -14 + Math.sin(hrs * 6.28 - 1.57) * 18); ctx.stroke();
      ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(0, -14);
      ctx.lineTo(Math.cos(mins * 6.28 - 1.57) * 26, -14 + Math.sin(mins * 6.28 - 1.57) * 26); ctx.stroke();
      circ(ctx, 0, -14, 4, col);
      poly(ctx, [[-30, -46], [0, -68], [30, -46]], col);
      break;
    }
    case 'fountain': {
      ctx.save(); ctx.translate(0, 40); shadow(ctx, 62); ctx.restore();
      ctx.fillStyle = '#9db4c4'; ctx.beginPath(); ctx.ellipse(0, 30, 62, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.water[0]; ctx.beginPath(); ctx.ellipse(0, 26, 54, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 26, 18 + i * 15 + Math.sin(t * 0.004 + i) * 2.4, 5 + i * 3.4, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#8aa4b8'; ctx.fillRect(-8, -22, 16, 48);
      ctx.beginPath(); ctx.ellipse(0, -24, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.water[0]; ctx.beginPath(); ctx.ellipse(0, -26, 25, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; circ(ctx, 0, -46, 9, col);
      // arcs of water
      ctx.strokeStyle = 'rgba(190,230,250,0.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(0, -50);
        ctx.quadraticCurveTo(dir * (26 + i * 13), -62 + i * 4, dir * (44 + i * 7), 22); ctx.stroke();
      }
      for (let i = 0; i < 8; i++) circ(ctx, Math.sin(t * 0.006 + i * 2.1) * 40, -6 + (i % 4) * 8, 2.4, 'rgba(220,242,255,0.9)');
      break;
    }
    case 'bench': {
      ctx.save(); ctx.translate(0, 26); shadow(ctx, 48); ctx.restore();
      ctx.fillStyle = '#7d5a3a';
      for (let i = 0; i < 3; i++) ctx.fillRect(-48, -26 + i * 13, 96, 8);
      ctx.fillRect(-48, 14, 96, 9);
      ctx.fillStyle = '#4a4238'; ctx.fillRect(-42, 22, 8, 18); ctx.fillRect(34, 22, 8, 18);
      ctx.fillStyle = col; rr(ctx, -18, -2, 24, 17, 4); ctx.fill(); // cushion / bag
      circ(ctx, 26, 6, 8, CAT[e.c % CAT.length]); // a cat asleep on the bench
      poly(ctx, [[20, 0], [21.4, -7], [25, -1]], CAT[e.c % CAT.length]);
      poly(ctx, [[28, -1], [31.4, -7], [32.6, 0]], CAT[e.c % CAT.length]);
      break;
    }
    case 'person': {
      ctx.save(); ctx.translate(0, 26); shadow(ctx, 14); ctx.restore();
      ctx.fillStyle = '#3a3f52'; ctx.fillRect(-7, 9, 5.4, 17); ctx.fillRect(2, 9, 5.4, 17);
      ctx.fillStyle = cloth; rr(ctx, -10, -14, 20, 26, 7); ctx.fill();
      ctx.strokeStyle = cloth; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
      const swing = Math.sin(t * 0.005 + e.id * 2) * 2.4;
      ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-14, 5 + swing); ctx.moveTo(8, -9); ctx.lineTo(14, 3 - swing); ctx.stroke();
      circ(ctx, 0, -22, 9, '#f2c79b');
      ctx.fillStyle = CLOTH[(e.c + 2) % CLOTH.length];
      ctx.beginPath(); ctx.arc(0, -24.4, 9.4, Math.PI, 0); ctx.fill(); ctx.fillRect(-11, -25.6, 22, 3.6);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-9.4, -15.4, 18.8, 4);
      circ(ctx, 13, 9, 5.4, FLOWER[(e.c + 1) % FLOWER.length]); // shopping bag
      break;
    }
    case 'cat': {
      const fur = CAT[e.c % CAT.length];
      ctx.save(); ctx.translate(0, 13); shadow(ctx, 17); ctx.restore();
      ctx.strokeStyle = fur; ctx.lineWidth = 5.2; ctx.lineCap = 'round';
      const wag = Math.sin(t * 0.005 + e.id * 2.4) * 4.6;
      ctx.beginPath(); ctx.moveTo(-13, 7); ctx.quadraticCurveTo(-24, -2, -20 + wag, -16); ctx.stroke();
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, 4, 17, 10.4, 0, 0, Math.PI * 2); ctx.fill();
      circ(ctx, 14.4, -5, 8.8, fur);
      poly(ctx, [[8.4, -11], [10, -19.4], [14.4, -12]], fur); poly(ctx, [[15.6, -12.4], [19.6, -19.4], [21, -10.8]], fur);
      circ(ctx, 17.4, -5.6, 1.8, th.night ? '#ffe98a' : '#22222c');
      ctx.fillStyle = fur; ctx.fillRect(-9.6, 9.6, 4.8, 6); ctx.fillRect(6, 9.6, 4.8, 6);
      ctx.fillStyle = '#ff5964'; ctx.fillRect(8.4, 2, 10.8, 3.6);
      circ(ctx, 13.8, 7.4, 2.2, '#ffd166');
      break;
    }
    case 'barrel': {
      ctx.save(); ctx.translate(0, 17); shadow(ctx, 15); ctx.restore();
      ctx.fillStyle = '#9a6b44'; rr(ctx, -13.4, -17, 26.8, 34, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.6;
      for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(dx, -16); ctx.lineTo(dx, 16); ctx.stroke(); }
      ctx.fillStyle = '#4a4f5e'; ctx.fillRect(-14, -11, 28, 4); ctx.fillRect(-14, 6, 28, 4);
      ctx.fillStyle = '#b5855a'; ctx.beginPath(); ctx.ellipse(0, -17, 13.4, 4.4, 0, 0, Math.PI * 2); ctx.fill();
      circ(ctx, 0, -21, 5.6, col);
      break;
    }
    case 'crate': {
      ctx.save(); ctx.translate(0, 17); shadow(ctx, 20); ctx.restore();
      ctx.fillStyle = '#b5855a'; rr(ctx, -19, -16, 38, 33, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(90,55,30,0.65)'; ctx.lineWidth = 2.6;
      rr(ctx, -19, -16, 38, 33, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-19, -16); ctx.lineTo(19, 17); ctx.moveTo(19, -16); ctx.lineTo(-19, 17); ctx.stroke();
      for (let i = 0; i < 4; i++) circ(ctx, -12 + i * 8, -19 - (i % 2) * 3, 5.2, FLOWER[(e.c + i) % FLOWER.length]);
      break;
    }
    case 'suitcase': {
      ctx.save(); ctx.translate(0, 17); shadow(ctx, 20); ctx.restore();
      ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(-8, -24); ctx.lineTo(8, -24); ctx.lineTo(8, -16); ctx.stroke();
      ctx.fillStyle = cloth; rr(ctx, -20, -16, 40, 33, 6); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(-20, -3, 40, 5);
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-4.4, -5.4, 8.8, 9.6);
      circ(ctx, -12, 8, 4.6, '#fff7e0'); circ(ctx, 11, -9, 4, FLOWER[(e.c + 2) % FLOWER.length]);
      circ(ctx, -12, 20, 4, '#33304a'); circ(ctx, 12, 20, 4, '#33304a');
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#6e4a30'; ctx.fillRect(-2.6, -8, 5.2, 32);
      if (lit) glow(ctx, 0, -18, 34, 0.4);
      ctx.fillStyle = cloth; rr(ctx, -21, -30, 42, 24, 5); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; rr(ctx, -17.6, -26.6, 35.2, 17.2, 4); ctx.stroke();
      circ(ctx, 0, -18, 5.4, '#fff7e0');
      poly(ctx, [[-3.2, -20.4], [4.2, -18], [-3.2, -15.6]], cloth);
      break;
    }
    case 'umbrella': {
      ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 24); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#f7f0e0' : col;
        ctx.beginPath(); ctx.moveTo(0, -32);
        ctx.arc(0, -10, 33, Math.PI + (i * Math.PI) / 5, Math.PI + ((i + 1) * Math.PI) / 5);
        ctx.closePath(); ctx.fill();
      }
      circ(ctx, 0, -34, 3.2, col);
      break;
    }
    case 'pumpkin': {
      ctx.save(); ctx.translate(0, 14); shadow(ctx, 18); ctx.restore();
      ctx.fillStyle = '#e07a2e'; ctx.beginPath(); ctx.ellipse(0, 2, 17, 13.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(140,70,20,0.55)'; ctx.lineWidth = 2;
      for (const dx of [-9.6, -4.2, 4.2, 9.6]) { ctx.beginPath(); ctx.ellipse(dx * 0.4, 2, Math.abs(dx) + 3.6, 13.4, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#4a7d3a'; ctx.fillRect(-2.6, -16, 5.2, 7.4);
      circ(ctx, -6, 0, 2.4, '#5d3a14'); circ(ctx, 6, 0, 2.4, '#5d3a14');
      ctx.strokeStyle = '#5d3a14'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(0, 4, 6.4, 0.25, Math.PI - 0.25); ctx.stroke();
      break;
    }
    case 'boat': {
      const bob = Math.sin(t * 0.002 + e.id * 1.9) * 2.8;
      ctx.translate(0, bob);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, 20, 40, 6, 0, 0, Math.PI * 2); ctx.stroke();
      poly(ctx, [[-36, 2], [36, 2], [25, 19], [-25, 19]], cloth);
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-36, -1.4, 72, 4.4);
      ctx.fillStyle = '#6e4a30'; ctx.fillRect(-2, -48, 4, 50);
      poly(ctx, [[2.6, -47], [2.6, -5], [29, -5]], '#f7f0e0');
      poly(ctx, [[-2.6, -43], [-2.6, -5], [-23, -5]], col);
      poly(ctx, [[2, -48], [16, -43.6], [2, -39.4]], '#ff5964');
      if (lit) { circ(ctx, 0, -53, 4.2, '#ffe98a'); glow(ctx, 0, -53, 26, 0.5); }
      break;
    }
    case 'buoy': {
      const bob = Math.sin(t * 0.003 + e.id * 2.7) * 2.4;
      ctx.translate(0, bob);
      poly(ctx, [[-11, 10], [11, 10], [6, -10], [-6, -10]], col);
      ctx.fillStyle = '#f7f0e0'; ctx.fillRect(-9, -1.4, 18, 5.4);
      circ(ctx, 0, -14.4, 4.4, lit ? '#ffe98a' : '#ff5964');
      if (lit) glow(ctx, 0, -14.4, 24, 0.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 13.4, 18, 4.4, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'flower': {
      ctx.strokeStyle = '#2f7d4a'; ctx.lineWidth = 3;
      const sway = Math.sin(t * 0.003 + e.id) * 2;
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(2 + sway, 0, sway, -9); ctx.stroke();
      ctx.fillStyle = '#3d9c5e'; ctx.beginPath(); ctx.ellipse(-5.4, 2.4, 5.6, 2.7, -0.6, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; circ(ctx, sway + Math.cos(a) * 6.2, -12.4 + Math.sin(a) * 6.2, 5.4, col); }
      circ(ctx, sway, -12.4, 4.4, '#ffd166');
      break;
    }
    case 'pot': {
      ctx.save(); ctx.translate(0, 15); shadow(ctx, 16); ctx.restore();
      poly(ctx, [[-14, -6], [14, -6], [10, 15], [-10, 15]], '#b55a3c');
      ctx.fillStyle = '#96503f'; ctx.fillRect(-15.4, -11, 30.8, 6.4);
      ctx.strokeStyle = '#2f7d4a'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(i * 6, -20, i * 9, -27 - (2 - Math.abs(i)) * 4); ctx.stroke(); }
      for (let i = 0; i < 3; i++) circ(ctx, -11 + i * 11, -28 - (i % 2) * 6, 5.4, FLOWER[(e.c + i) % FLOWER.length]);
      break;
    }
    case 'mushroom': {
      ctx.save(); ctx.translate(0, 14); shadow(ctx, 16); ctx.restore();
      ctx.fillStyle = '#f4ead2'; rr(ctx, -6.4, -4, 12.8, 18, 5); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, -3, 19, Math.PI, 0); ctx.closePath(); ctx.fill();
      for (const [dx, dy, r] of [[-9, -13, 3.4], [2, -18, 4], [10, -10, 2.8], [-2, -8, 2.4]]) circ(ctx, dx, dy, r, 'rgba(255,255,255,0.92)');
      circ(ctx, 15, 8, 6.4, col); circ(ctx, 15, 5.4, 1.8, '#ffffff');
      break;
    }
    case 'can': {
      ctx.save(); ctx.translate(0, 15); shadow(ctx, 17); ctx.restore();
      ctx.fillStyle = cloth; rr(ctx, -13, -12, 26, 27, 5); ctx.fill();
      poly(ctx, [[-13, -4], [-27, -15], [-23, -19], [-12, -11]], cloth);
      circ(ctx, -25, -17, 4.6, '#8a8fa3');
      ctx.strokeStyle = cloth; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.arc(15, 0, 9.4, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(-13, -14.4, 26, 4.4);
      circ(ctx, 0, 2, 4.4, '#fff7e0');
      break;
    }
    case 'beehive': {
      ctx.strokeStyle = '#6e4a30'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(26, -34); ctx.quadraticCurveTo(6, -28, 0, -18); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#e9b44c' : '#d69c33';
        ctx.beginPath(); ctx.ellipse(0, -10 + i * 11, 17 - Math.abs(i - 1.4) * 2.6, 8.4, 0, 0, Math.PI * 2); ctx.fill();
      }
      circ(ctx, 0, 16, 4.6, '#5d3a14');
      for (let i = 0; i < 3; i++) {
        const bx2 = Math.sin(t * 0.008 + e.id + i * 2.2) * 24, by2 = 4 + Math.cos(t * 0.011 + i * 2.6) * 12;
        circ(ctx, bx2, by2, 3.6, '#ffd166');
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.ellipse(bx2, by2 - 4.4, 4.4, 2.2, 0.5, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'snowman': {
      ctx.save(); ctx.translate(0, 34); shadow(ctx, 30); ctx.restore();
      circ(ctx, 0, 16, 24, '#ffffff'); circ(ctx, 0, -14, 17, '#ffffff'); circ(ctx, 0, -38, 12.4, '#ffffff');
      ctx.strokeStyle = 'rgba(140,170,210,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 16, 24, 0.4, 2.4); ctx.stroke();
      circ(ctx, -4.4, -41, 1.9, '#22222c'); circ(ctx, 4.4, -41, 1.9, '#22222c');
      poly(ctx, [[0, -38], [15, -35.4], [0, -33.4]], '#e07a2e');
      ctx.fillStyle = col; ctx.fillRect(-11, -28.4, 22, 5.4); ctx.fillRect(4, -24, 6.4, 17);
      circ(ctx, 0, -16, 2.6, '#22222c'); circ(ctx, 0, -5, 2.6, '#22222c'); circ(ctx, 0, 7, 2.6, '#22222c');
      ctx.strokeStyle = '#6e4a30'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      const wave = Math.sin(t * 0.004 + e.id) * 3;
      ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(-30, -28 + wave); ctx.moveTo(14, -16); ctx.lineTo(30, -24 - wave); ctx.stroke();
      ctx.fillStyle = '#33304a'; ctx.fillRect(-10.4, -56, 20.8, 4.4); ctx.fillRect(-7, -70, 14, 15);
      ctx.fillStyle = col; ctx.fillRect(-7, -59.4, 14, 4);
      break;
    }
    case 'sled': {
      ctx.save(); ctx.translate(0, 16); shadow(ctx, 38); ctx.restore();
      ctx.strokeStyle = '#8a8fa3'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-38, 12); ctx.lineTo(30, 12); ctx.quadraticCurveTo(44, 12, 42, -2); ctx.stroke();
      ctx.fillStyle = '#a8643c';
      for (let i = 0; i < 4; i++) ctx.fillRect(-36 + i * 4, -2 - i * 0, 70, 4.6);
      ctx.fillStyle = cloth; rr(ctx, -30, -6, 62, 7, 3); ctx.fill();
      // gift boxes aboard
      ctx.fillStyle = col; rr(ctx, -24, -28, 24, 22, 3); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-14.4, -28, 4.8, 22); ctx.fillRect(-24, -19.4, 24, 4.4);
      ctx.fillStyle = CLOTH[(e.c + 2) % CLOTH.length]; rr(ctx, 4, -22, 19, 16, 3); ctx.fill();
      ctx.fillStyle = '#fff7e0'; ctx.fillRect(11.4, -22, 4, 16);
      break;
    }
    default: circ(ctx, 0, 0, 10, th.accent);
  }
  ctx.restore();
}
