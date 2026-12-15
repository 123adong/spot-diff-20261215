// The Twin Lanterns — procedural harbour-town painter. Every element is drawn with canvas
// shapes (no images), so the left and right panels are the same scene with mutated elements.
import { PANEL_W, PANEL_H, THEMES, makeRng } from './logic.js';

const INK = 'rgba(24,20,38,0.55)';
const FLOWER = ['#ff5964', '#ffd166', '#ff8fab', '#c77dff', '#ff9e64'];
const CLOTH = ['#e4572e', '#2a9d8f', '#e9c46a', '#7d5ba6', '#4361ee'];
const CAT = ['#3a3a44', '#e07a3f', '#e8e3d8', '#8a7d6b', '#5d6e8a'];

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circ(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function poly(ctx, pts, fill) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }

export function drawPanel(ctx, ox, oy, level, elements, t, seed) {
  const th = THEMES[level.theme];
  const rng = makeRng(seed ^ 0x51ab);
  ctx.save();
  rr(ctx, ox, oy, PANEL_W, PANEL_H, 18); ctx.clip();
  ctx.translate(ox, oy);

  // Sky, celestial body with halo, distant headlands
  const sky = ctx.createLinearGradient(0, 0, 0, 330);
  sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  const [bx, by] = [th.bodyPos[0] * PANEL_W, th.bodyPos[1] * PANEL_H];
  const halo = ctx.createRadialGradient(bx, by, 4, bx, by, 120);
  halo.addColorStop(0, th.night ? 'rgba(240,244,255,0.5)' : 'rgba(255,214,130,0.75)');
  halo.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = halo; ctx.fillRect(bx - 120, by - 120, 240, 240);
  if (th.body === 'moon') {
    circ(ctx, bx, by, 27, '#f4f1de');
    circ(ctx, bx - 8, by - 6, 5, '#ddd8c2'); circ(ctx, bx + 9, by + 8, 4, '#ddd8c2'); circ(ctx, bx + 3, by - 13, 3, '#e6e1cd');
  } else { circ(ctx, bx, by, 30, '#ffd98a'); circ(ctx, bx, by, 23, '#ffe9b0'); }
  poly(ctx, [[-10, 300], [90, 196], [210, 252], [330, 206], [470, 258], [602, 214], [602, 330], [-10, 330]], th.hill);
  poly(ctx, [[-10, 322], [130, 248], [290, 292], [430, 252], [602, 296], [602, 340], [-10, 340]], th.hill2);
  // tiny distant cottages on the hill
  for (let i = 0; i < 9; i++) {
    const hx = 30 + rng() * 530, hy = 238 + rng() * 42;
    ctx.fillStyle = 'rgba(20,26,40,0.35)'; ctx.fillRect(hx, hy, 13, 9);
    poly(ctx, [[hx - 2, hy], [hx + 6.5, hy - 6], [hx + 15, hy]], 'rgba(20,26,40,0.45)');
    ctx.fillStyle = th.night ? '#ffd98a' : 'rgba(255,255,255,0.5)'; ctx.fillRect(hx + 4, hy + 3, 3.4, 3.4);
  }

  // Elements behind the quay line first (sky + houses), then the rest in id order by layer.
  const layer = (k) => ({ star: 0, cloud: 1, bird: 2, lighthouse: 3, house: 3, lantern: 4, flag: 4, tree: 5, lamp: 6, sign: 6, umbrella: 7, person: 7, cat: 7, barrel: 7, pumpkin: 7, boat: 8, buoy: 8, gull: 8, flower: 9 }[k] ?? 5);

  // Quay + water base (drawn between house layer and quay life)
  const drawGround = () => {
    ctx.fillStyle = th.quay; ctx.fillRect(0, 318, PANEL_W, 62);
    ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(0, 318, PANEL_W, 5);
    // cobblestones
    ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 1.4;
    for (let row = 0; row < 4; row++) for (let i = 0; i < 15; i++) {
      ctx.beginPath(); ctx.ellipse(22 + i * 40 + (row % 2) * 18, 332 + row * 13, 17, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const wat = ctx.createLinearGradient(0, 378, 0, PANEL_H);
    wat.addColorStop(0, th.water[0]); wat.addColorStop(1, th.water[1]);
    ctx.fillStyle = wat; ctx.fillRect(0, 378, PANEL_W, PANEL_H - 378);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 378, PANEL_W, 3);
    // moon/sun glitter path + ripples (seeded, identical in both panels)
    for (let i = 0; i < 46; i++) {
      const gx = bx + (rng() - 0.5) * (60 + i * 2.2), gy = 386 + rng() * 104;
      ctx.strokeStyle = `rgba(255,233,168,${0.14 + rng() * 0.3})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gx - 7 - rng() * 9, gy); ctx.lineTo(gx + 7 + rng() * 9, gy); ctx.stroke();
    }
    for (let i = 0; i < 34; i++) {
      const gx = rng() * PANEL_W, gy = 386 + rng() * 104;
      ctx.strokeStyle = `rgba(255,255,255,${0.08 + rng() * 0.16})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + 9, gy - 3, gx + 18, gy); ctx.stroke();
    }
    // foreground flower bed strip
    ctx.fillStyle = th.night ? '#1f3a2c' : '#3d7d4a'; ctx.fillRect(0, 482, PANEL_W, 18);
  };

  const sorted = [...elements].filter((e) => !e.gone).sort((a, b) => layer(a.kind) - layer(b.kind) || a.id - b.id);
  let groundDrawn = false;
  for (const e of sorted) {
    if (!groundDrawn && layer(e.kind) >= 5) { drawGround(); drawBunting(ctx, th, t); groundDrawn = true; }
    drawElement(ctx, e, th, t);
  }
  if (!groundDrawn) { drawGround(); drawBunting(ctx, th, t); }

  drawWeather(ctx, th, t, seed);
  // soft vignette for a painted feel
  const vg = ctx.createRadialGradient(PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.42, PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,8,26,0.20)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, PANEL_W, PANEL_H);
  ctx.restore();
  rr(ctx, ox, oy, PANEL_W, PANEL_H, 18);
  ctx.strokeStyle = 'rgba(255,226,160,0.85)'; ctx.lineWidth = 3; ctx.stroke();
  rr(ctx, ox - 5, oy - 5, PANEL_W + 10, PANEL_H + 10, 22);
  ctx.strokeStyle = 'rgba(20,16,40,0.65)'; ctx.lineWidth = 5; ctx.stroke();
}

function drawBunting(ctx, th, t) {
  // Sagging strings between lamp tops — lanterns/flags hang from these.
  ctx.strokeStyle = 'rgba(24,20,38,0.5)'; ctx.lineWidth = 1.6;
  for (let s = 0; s < 6; s++) {
    const x0 = 88 + s * 76, x1 = x0 + 76;
    ctx.beginPath(); ctx.moveTo(x0, 252);
    ctx.quadraticCurveTo((x0 + x1) / 2, 272 + Math.sin(t * 0.001 + s) * 1.5, x1, 252); ctx.stroke();
  }
  void th;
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
      circ(ctx, x, y, th.weather === 'snow' ? 2.4 : 3.1, col);
    }
  }
}

function drawElement(ctx, e, th, t) {
  const { x, y, s } = e;
  ctx.save(); ctx.translate(x, y); if (e.flip) ctx.scale(-1, 1); ctx.scale(s, s);
  const lit = th.night || th.lampGlow > 0.7;
  switch (e.kind) {
    case 'cloud': {
      ctx.fillStyle = th.night ? 'rgba(180,195,225,0.75)' : 'rgba(255,255,255,0.92)';
      for (const [cx, cy, r] of [[-26, 4, 17], [0, -6, 23], [27, 4, 18], [2, 8, 20]]) circ(ctx, cx, cy, r, ctx.fillStyle);
      ctx.fillStyle = th.night ? 'rgba(120,140,180,0.5)' : 'rgba(190,215,235,0.55)';
      ctx.beginPath(); ctx.ellipse(2, 13, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'bird': case 'gull': {
      const flap = Math.sin(t * 0.012 + e.id * 2.1) * 5;
      ctx.strokeStyle = e.kind === 'gull' ? '#f2f2f2' : (th.night ? '#aebfe0' : '#33475e');
      ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(-13, flap); ctx.quadraticCurveTo(-5, -5, 0, 0); ctx.quadraticCurveTo(5, -5, 13, flap); ctx.stroke();
      if (e.kind === 'gull') { circ(ctx, 0, 1, 3.4, '#ffffff'); poly(ctx, [[3, 0], [9, 1.6], [3, 3]], '#ff9e4a'); }
      break;
    }
    case 'star': {
      const tw = 0.75 + Math.sin(t * 0.004 + e.id * 1.7) * 0.25;
      ctx.fillStyle = `rgba(255,240,190,${tw})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = i % 2 ? 2.6 : 7; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'lighthouse': {
      // striped tower on rocks, rotating-ish beam at night
      poly(ctx, [[-30, 52], [-12, 34], [16, 36], [32, 52]], '#5d5566');
      if (lit) {
        const beam = ctx.createLinearGradient(0, -92, 150, -70);
        beam.addColorStop(0, 'rgba(255,233,150,0.55)'); beam.addColorStop(1, 'rgba(255,233,150,0)');
        ctx.fillStyle = beam; poly(ctx, [[4, -96], [158, -118], [158, -44], [4, -84]], beam);
      }
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? '#e4572e' : '#f7f0e0'; const w = 30 - i * 2.6; ctx.fillRect(-w / 2, 40 - i * 24, w, 24); }
      ctx.fillStyle = '#33475e'; ctx.fillRect(-13, -88, 26, 10);
      circ(ctx, 0, -95, 8, lit ? '#ffe98a' : '#cfe8f2');
      poly(ctx, [[-15, -100], [0, -116], [15, -100]], '#33475e');
      ctx.fillStyle = '#5d3d2c'; rr(ctx, -5, 22, 10, 18, 4); ctx.fill();
      break;
    }
    case 'house': {
      const wall = th.walls[e.c % th.walls.length], roof = th.roofs[e.c % th.roofs.length];
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 30, 38, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = wall; rr(ctx, -31, -16, 62, 46, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; rr(ctx, -31, -16, 62, 46, 3); ctx.stroke();
      poly(ctx, [[-37, -14], [0, -44], [37, -14]], roof);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.3;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-37 + i * 9, -14 - i * 1); ctx.lineTo(0, -44 + i * 2); ctx.lineTo(37 - i * 9, -14 - i * 1); ctx.stroke(); }
      ctx.fillStyle = '#8a7d6b'; ctx.fillRect(17, -42, 9, 17); // chimney
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      circ(ctx, 22 + Math.sin(t * 0.002 + e.id) * 2, -48, 4.5, 'rgba(255,255,255,0.65)');
      circ(ctx, 26 + Math.sin(t * 0.002 + e.id + 1) * 3, -57, 6, 'rgba(255,255,255,0.45)');
      // windows (lit at dusk/night), door, flower box
      for (const wx of [-20, 9]) {
        ctx.fillStyle = lit ? '#ffd98a' : '#bfe0ee'; rr(ctx, wx, -6, 12, 14, 2); ctx.fill();
        ctx.strokeStyle = '#5d4a38'; ctx.lineWidth = 1.6; rr(ctx, wx, -6, 12, 14, 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(wx + 6, -6); ctx.lineTo(wx + 6, 8); ctx.moveTo(wx, 1); ctx.lineTo(wx + 12, 1); ctx.stroke();
      }
      ctx.fillStyle = CLOTH[e.c % CLOTH.length]; rr(ctx, -7, 4, 14, 26, 6); ctx.fill();
      circ(ctx, 3.4, 17, 1.8, '#ffd166');
      ctx.fillStyle = '#7d4a38'; ctx.fillRect(-23, 10, 18, 5);
      for (let i = 0; i < 4; i++) circ(ctx, -20 + i * 5, 9, 2.6, FLOWER[(e.c + i) % FLOWER.length]);
      break;
    }
    case 'tree': {
      const greens = th.night ? ['#2c5d44', '#35704f', '#2c5d44', '#3d7d56', '#2c5d44'] : ['#3d8a4f', '#4da65e', '#357a47', '#5cb86e', '#2f7d5d'];
      if (e.c === 4 && !th.night) greens[0] = '#e07a3f'; // one autumn tree among the green
      ctx.fillStyle = '#6e4a30'; ctx.fillRect(-3.5, -2, 7, 26);
      poly(ctx, [[-3, 4], [-16, -14], [-9, -16], [-1, -2]], '#6e4a30');
      const bob = Math.sin(t * 0.0016 + e.id) * 1.2;
      for (const [cx, cy, r, gi] of [[0, -34, 24, 0], [-19, -18, 17, 1], [19, -18, 17, 2], [0, -16, 19, 3]]) circ(ctx, cx, cy + bob, r, greens[(e.c + gi) % greens.length]);
      for (let i = 0; i < 6; i++) { const a = e.v * 6.28 + i * 1.05; circ(ctx, Math.cos(a) * 17, -26 + Math.sin(a) * 14 + bob, 2.7, FLOWER[e.c % FLOWER.length]); }
      if (th.weather === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(0, -50 + bob, 17, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'lamp': {
      if (th.lampGlow > 0.2) {
        const g = ctx.createRadialGradient(0, -72, 2, 0, -72, 46);
        g.addColorStop(0, `rgba(255,214,130,${0.55 * th.lampGlow})`); g.addColorStop(1, 'rgba(255,214,130,0)');
        ctx.fillStyle = g; ctx.fillRect(-46, -118, 92, 92);
      }
      ctx.fillStyle = '#2c3444'; ctx.fillRect(-2.4, -66, 4.8, 74);
      ctx.fillRect(-7, 6, 14, 5);
      poly(ctx, [[-10, -84], [10, -84], [6, -66], [-6, -66]], '#2c3444');
      circ(ctx, 0, -74, 7.5, th.lampGlow > 0.2 ? '#ffe2a0' : '#dfe9ee');
      poly(ctx, [[-12, -84], [0, -94], [12, -84]], '#2c3444');
      break;
    }
    case 'lantern': {
      const sway = Math.sin(t * 0.0022 + e.id * 1.3) * 3;
      ctx.strokeStyle = 'rgba(24,20,38,0.6)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(sway, -4); ctx.stroke();
      const g = ctx.createRadialGradient(sway, 6, 2, sway, 6, 30);
      g.addColorStop(0, 'rgba(255,214,130,0.6)'); g.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.fillStyle = g; ctx.fillRect(sway - 30, -24, 60, 60);
      ctx.fillStyle = FLOWER[e.c % FLOWER.length];
      ctx.beginPath(); ctx.ellipse(sway, 6, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.2;
      for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.ellipse(sway, 6, Math.abs(dx) + 2, 12, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#ffd166'; ctx.fillRect(sway - 4, -8, 8, 3); ctx.fillRect(sway - 1, 18, 2, 7);
      break;
    }
    case 'flag': {
      const wave = Math.sin(t * 0.006 + e.id * 2) * 2.4;
      poly(ctx, [[0, -12], [0, 8], [17, -2 + wave]], FLOWER[e.c % FLOWER.length]);
      break;
    }
    case 'person': {
      const coat = CLOTH[e.c % CLOTH.length];
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 22, 11, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a3f52'; ctx.fillRect(-6, 8, 4.6, 14); ctx.fillRect(1.6, 8, 4.6, 14);
      ctx.fillStyle = coat; rr(ctx, -8, -12, 16, 22, 6); ctx.fill();
      ctx.strokeStyle = coat; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-7, -8); ctx.lineTo(-12, 4); ctx.moveTo(7, -8); ctx.lineTo(12, 2); ctx.stroke();
      circ(ctx, 0, -19, 7.6, '#f2c79b');
      ctx.fillStyle = CLOTH[(e.c + 2) % CLOTH.length];
      ctx.beginPath(); ctx.arc(0, -21, 8, Math.PI, 0); ctx.fill(); ctx.fillRect(-9.5, -22, 19, 3); // hat
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-8, -13, 16, 3.4); // scarf
      break;
    }
    case 'cat': {
      const fur = CAT[e.c % CAT.length];
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 11, 14, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = fur; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      const wag = Math.sin(t * 0.005 + e.id * 2.4) * 4;
      ctx.beginPath(); ctx.moveTo(-11, 6); ctx.quadraticCurveTo(-20, -2, -17 + wag, -13); ctx.stroke();
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, 3, 14, 8.6, 0, 0, Math.PI * 2); ctx.fill();
      circ(ctx, 12, -4, 7.4, fur);
      poly(ctx, [[7, -9], [8.4, -16], [12, -10]], fur); poly(ctx, [[13, -10.4], [16.4, -16], [17.6, -9]], fur);
      circ(ctx, 14.6, -4.6, 1.5, th.night ? '#ffe98a' : '#22222c');
      ctx.fillStyle = fur; ctx.fillRect(-8, 8, 4, 5); ctx.fillRect(5, 8, 4, 5);
      ctx.fillStyle = '#ff5964'; ctx.fillRect(7, 1.6, 9, 3); // collar
      break;
    }
    case 'barrel': {
      ctx.fillStyle = '#9a6b44'; rr(ctx, -11, -14, 22, 28, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1.4;
      for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(dx, -13); ctx.lineTo(dx, 13); ctx.stroke(); }
      ctx.fillStyle = '#4a4f5e'; ctx.fillRect(-11.5, -9, 23, 3.4); ctx.fillRect(-11.5, 5, 23, 3.4);
      ctx.fillStyle = '#b5855a'; ctx.beginPath(); ctx.ellipse(0, -14, 11, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      circ(ctx, 0, -17, 4.6, FLOWER[e.c % FLOWER.length]); // a flower / apple on top
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#6e4a30'; ctx.fillRect(-2, -6, 4, 26);
      ctx.fillStyle = CLOTH[e.c % CLOTH.length]; rr(ctx, -17, -24, 34, 19, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; rr(ctx, -14.5, -21.5, 29, 14, 3); ctx.stroke();
      circ(ctx, 0, -14.5, 4.4, '#fff7e0');
      poly(ctx, [[-2.6, -16.5], [3.4, -14.5], [-2.6, -12.5]], CLOTH[e.c % CLOTH.length]);
      break;
    }
    case 'umbrella': {
      const col = FLOWER[e.c % FLOWER.length];
      ctx.strokeStyle = '#3a3f52'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 20); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#f7f0e0' : col;
        ctx.beginPath(); ctx.moveTo(0, -26);
        ctx.arc(0, -8, 27, Math.PI + (i * Math.PI) / 5, Math.PI + ((i + 1) * Math.PI) / 5);
        ctx.closePath(); ctx.fill();
      }
      circ(ctx, 0, -28, 2.6, col);
      break;
    }
    case 'pumpkin': {
      ctx.fillStyle = '#e07a2e'; ctx.beginPath(); ctx.ellipse(0, 2, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(140,70,20,0.55)'; ctx.lineWidth = 1.6;
      for (const dx of [-8, -3.5, 3.5, 8]) { ctx.beginPath(); ctx.ellipse(dx * 0.4, 2, Math.abs(dx) + 3, 11, 0, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#4a7d3a'; ctx.fillRect(-2, -13, 4.4, 6);
      break;
    }
    case 'boat': {
      const bob = Math.sin(t * 0.002 + e.id * 1.9) * 2.4;
      ctx.translate(0, bob);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 17, 34, 5, 0, 0, Math.PI * 2); ctx.stroke();
      poly(ctx, [[-30, 2], [30, 2], [21, 16], [-21, 16]], CLOTH[e.c % CLOTH.length]);
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-30, -1, 60, 3.6);
      ctx.fillStyle = '#6e4a30'; ctx.fillRect(-1.6, -40, 3.2, 42);
      poly(ctx, [[2, -39], [2, -4], [24, -4]], '#f7f0e0');
      poly(ctx, [[-2, -36], [-2, -4], [-19, -4]], FLOWER[e.c % FLOWER.length]);
      poly(ctx, [[1.6, -40], [13, -36.4], [1.6, -32.8]], '#ff5964'); // pennant
      if (lit) { circ(ctx, 0, -44, 3.4, '#ffe98a'); }
      break;
    }
    case 'buoy': {
      const bob = Math.sin(t * 0.003 + e.id * 2.7) * 2;
      ctx.translate(0, bob);
      poly(ctx, [[-9, 8], [9, 8], [5, -8], [-5, -8]], FLOWER[e.c % FLOWER.length]);
      ctx.fillStyle = '#f7f0e0'; ctx.fillRect(-7.4, -1, 14.8, 4.4);
      circ(ctx, 0, -12, 3.6, lit ? '#ffe98a' : '#ff5964');
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 11, 15, 3.6, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    }
    case 'flower': {
      ctx.strokeStyle = '#2f7d4a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(2, 0, 0, -7); ctx.stroke();
      ctx.fillStyle = '#3d9c5e'; ctx.beginPath(); ctx.ellipse(-4.4, 2, 4.6, 2.2, -0.6, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; circ(ctx, Math.cos(a) * 5, -10 + Math.sin(a) * 5, 4.4, FLOWER[e.c % FLOWER.length]); }
      circ(ctx, 0, -10, 3.6, '#ffd166');
      break;
    }
    default: circ(ctx, 0, 0, 8, th.accent);
  }
  ctx.restore();
}
