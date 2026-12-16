// The Twin Lanterns v3 — spot-the-difference across six painted places.
// Twelve scenes (harbour, market, glasshouse, station, snow village, night
// market — each visited twice), a synced dual-panel magnifier, achievements,
// a daily challenge and letter grades. Click either picture on a difference.
// v3: combo flame meter with floating score popups, a lantern-trail voyage
// map, a stamped postcard album, a no-timer Zen mode (N), staged narrowing
// hints (press H again to tighten the ring) and cracked-heart feedback.
import { LEVELS, SCENE_LABEL, PANEL_W, PANEL_H, makeTwin, hitDiff, findPoints, starsFor, gradeFor, fmtTime, SCORE, hashSeed, dailySpec, ACHIEVEMENTS, comboTier, comboSegments, HINT_RADII, hintRadius, POSTCARDS, postcardEarned, postcardsEarned } from './logic.js';
import { drawPanel } from './scenes.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const W = 1280, H = 720;
const PANELS = [{ x: 24, y: 106 }, { x: 664, y: 106 }];
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = Number(params.get('seed')) || 20261215;

let screen = 'title'; // title | map | album | play
let overlay = null;   // null | pause | help | complete | gameover
let levelIndex = 0, twin = null, seed = baseSeed, mode = 'voyage'; // voyage | daily
let levelTime = 120, levelTitle = '', levelSub = '';
let timeLeft = 0, score = 0, totalScore = 0, streak = 0, bestStreak = 0, mistakes = 0, hintsLeft = 0, hintsUsed = 0;
let message = '', messageUntil = 0, lastTickSec = -1, shakeUntil = 0;
let particles = [], wrongMarks = [], hintRing = null, foundAt = new Map(), revealAll = false;
let popups = [], crackedHeart = -1, heartShakeAt = 0, lastTier = 'Spark';
let buttons = [], focusIdx = 0, hover = null, completeInfo = null, loseReason = '';
let magOn = false, shiftDown = false, mouse = { x: W / 2, y: H / 2 };
let toast = null, newlyEarned = [];
let progress = loadProgress();
let zen = !!progress.zen; // Zen: no timer, no heart loss, no game over

function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem('twin-lanterns-v3') || localStorage.getItem('twin-lanterns-v2') || '{}');
    return { unlocked: p.unlocked || 1, stars: p.stars || {}, best: p.best || 0, ach: p.ach || {}, dailyDone: p.dailyDone || '', zen: !!p.zen };
  } catch { return { unlocked: 1, stars: {}, best: 0, ach: {}, dailyDone: '', zen: false }; }
}
function saveProgress() { try { localStorage.setItem('twin-lanterns-v3', JSON.stringify(progress)); } catch { /* private mode */ } }
function setZen(on) {
  zen = on; progress.zen = on; saveProgress();
  say(on ? '🌿 Zen mode — no timer, no heart loss. Just look.' : '⏱ Timed mode — beat the lantern light!');
}
function addPopup(x, y, label, color, big = false) {
  popups.push({ x, y, label, color, big, at: performance.now(), ttl: shot ? 600000 : 1350 });
}
function setStatus(s) { statusEl.textContent = s; }
window.onerror = (msg) => { setStatus('ERROR ' + msg); };

const foundCount = () => twin.diffs.filter((d) => d.found).length;
const remaining = () => twin.diffs.length - foundCount();
const magActive = () => (magOn || shiftDown) && screen === 'play' && !overlay;

function earn(id) {
  if (progress.ach[id]) return;
  progress.ach[id] = true; saveProgress();
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a) { toast = { ...a, until: performance.now() + 3600 }; newlyEarned.push(a); sfx.unlock(); }
}

function startLevel(i, keepTotal = false) {
  mode = 'voyage'; levelIndex = i;
  seed = baseSeed + i * 104729;
  twin = makeTwin(i, seed);
  levelTime = LEVELS[i].time; levelTitle = `Level ${i + 1} · ${LEVELS[i].name}`; levelSub = LEVELS[i].sub;
  hintsLeft = LEVELS[i].hints;
  beginPlay(keepTotal);
  say(`${LEVELS[i].name} — find ${twin.diffs.length} differences!  Z = magnifier`);
  setStatus(`READY play level ${i + 1}`);
}
function startDaily() {
  const spec = dailySpec();
  mode = 'daily'; levelIndex = spec.levelIndex; seed = spec.seed;
  twin = makeTwin(spec.levelIndex, spec.seed, spec.diffs);
  levelTime = spec.time; hintsLeft = spec.hints;
  levelTitle = `📅 Daily · ${LEVELS[spec.levelIndex].name}`; levelSub = `${spec.key} · same twin for everyone today`;
  beginPlay(false);
  say(`Daily challenge — find ${twin.diffs.length} differences!  Z = magnifier`);
  setStatus('READY daily');
}
function beginPlay(keepTotal) {
  timeLeft = levelTime; score = 0; streak = 0; bestStreak = 0; mistakes = 0; hintsUsed = 0;
  if (!keepTotal) totalScore = 0;
  particles = []; wrongMarks = []; hintRing = null; foundAt = new Map(); revealAll = false;
  popups = []; crackedHeart = -1; lastTier = 'Spark';
  overlay = null; screen = 'play'; completeInfo = null; lastTickSec = -1; newlyEarned = [];
}
function say(s, ms = 3400) { message = s; messageUntil = performance.now() + ms; }

function markFound(d, now) {
  d.found = true; foundAt.set(d.id, now);
  if (hintRing && hintRing.id === d.id) hintRing = null;
  const pts = findPoints(streak); streak++; bestStreak = Math.max(bestStreak, streak);
  score += pts;
  const tier = comboTier(streak);
  for (const p of PANELS) {
    burst(p.x + d.x, p.y + d.y);
    addPopup(p.x + d.x, p.y + d.y - d.r - 16, `+${pts}`, tier.color, streak >= 4);
  }
  if (tier.name !== lastTier && streak >= 2) {
    addPopup(W / 2, 150, `${tier.icon} ${tier.name} combo ×${streak}!`, tier.color, true);
    sfx.combo(COMBO_TIER_INDEX(tier));
  }
  lastTier = tier.name;
  sfx.find(streak);
  earn('first-find');
  if (streak >= 3) earn('streak-3');
  if (streak >= 6) earn('streak-6');
  if (magActive()) earn('magnifier');
  say(`Found! ${d.label}  +${pts}${streak >= 2 ? `  ·  ${tier.icon} ${tier.name} combo ×${streak}` : ''}   ·   ${remaining()} remaining`);
  if (remaining() === 0) completeLevel();
}
const COMBO_TIER_INDEX = (tier) => Math.max(0, ['Spark', 'Ember', 'Flame', 'Blaze'].indexOf(tier.name));
function burst(x, y) {
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, v = 46 + Math.random() * 170;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 66, life: 0, ttl: 0.55 + Math.random() * 0.55, r: 2 + Math.random() * 3.6, c: ['#ffd166', '#ffe9a8', '#ff8fab', '#7bf1d3'][i % 4] });
  }
}
function completeLevel() {
  const timeBonus = zen ? 0 : Math.ceil(timeLeft) * SCORE.timePerSec;
  score += timeBonus; totalScore += score;
  const effLeft = zen ? levelTime * 0.5 : timeLeft; // Zen: neutral speed for stars/grade
  const stars = starsFor({ mistakes, hintsUsed, timeLeft: effLeft, timeTotal: levelTime });
  const grade = gradeFor({ mistakes, hintsUsed, timeLeft: effLeft, timeTotal: levelTime, diffs: twin.diffs.length });
  const accuracy = Math.round((twin.diffs.length / Math.max(1, twin.diffs.length + mistakes)) * 100);
  completeInfo = { timeBonus, stars, grade, accuracy, score, timeLeft: Math.ceil(timeLeft) };
  if (mode === 'voyage') {
    progress.stars[levelIndex] = Math.max(progress.stars[levelIndex] || 0, stars);
    progress.unlocked = Math.min(LEVELS.length, Math.max(progress.unlocked, levelIndex + 2));
    progress.best = Math.max(progress.best, totalScore);
    const done = Object.keys(progress.stars).length;
    if (done >= 6) earn('half-voyage');
    if (done >= LEVELS.length) earn('full-voyage');
    if (postcardsEarned(progress.stars) >= POSTCARDS.length) earn('postcard');
    else if (POSTCARDS.some((c) => postcardEarned(c, progress.stars) && (c.level === levelIndex || c.level + 6 === levelIndex))) sfx.stamp();
  } else {
    progress.dailyDone = dailySpec().key;
    earn('daily');
  }
  if (zen) earn('zen');
  if (hintsUsed === 0) earn('no-hint');
  if (mistakes === 0 && hintsUsed === 0) earn('perfect');
  if (stars === 3) earn('three-stars');
  saveProgress();
  overlay = 'complete'; focusIdx = 0;
  sfx.win();
  for (let i = 0; i < 6; i++) burst(180 + i * 185, 170 + (i % 2) * 100);
  setStatus('READY complete');
}
function gameOver(reason) {
  loseReason = reason; revealAll = true; overlay = 'gameover'; focusIdx = 0;
  sfx.lose(); setStatus('READY gameover');
}
function useHint(now) {
  if (overlay || screen !== 'play') return;
  // Staged hint: pressing H again while a ring is up narrows it (stage 1→3)
  // for a smaller fee and no extra hint spent.
  if (hintRing && now < hintRing.until && hintRing.stage < HINT_RADII.length - 1) {
    hintRing.stage++;
    hintRing.until = now + 3400;
    score = Math.max(0, score + SCORE.hintNarrow);
    sfx.hint();
    say(`Hint narrowed ${hintRing.stage + 1}/${HINT_RADII.length} — the ring tightens…  (${SCORE.hintNarrow})`);
    return;
  }
  if (hintsLeft <= 0) { say('No hints left — try the magnifier (Z)!'); sfx.wrong(); return; }
  const open = twin.diffs.filter((d) => !d.found);
  if (!open.length) return;
  const d = open[Math.floor(Math.random() * open.length)];
  hintsLeft--; hintsUsed++; score = Math.max(0, score + SCORE.hint); streak = 0; lastTier = 'Spark';
  hintRing = { id: d.id, x: d.x, y: d.y, stage: 0, until: now + 3400 };
  sfx.hint();
  say(`Hint 1/${HINT_RADII.length}: look ${d.y < PANEL_H / 3 ? 'high' : d.y > (PANEL_H * 2) / 3 ? 'low' : 'mid-scene'}, ${d.x < PANEL_W / 3 ? 'left' : d.x > (PANEL_W * 2) / 3 ? 'right' : 'centre'} — press H again to narrow  (${SCORE.hint})`);
}
function panelClick(mx, my, now) {
  if (screen !== 'play' || overlay) return;
  for (let pi = 0; pi < 2; pi++) {
    const p = PANELS[pi];
    if (mx >= p.x && mx <= p.x + PANEL_W && my >= p.y && my <= p.y + PANEL_H) {
      const d = hitDiff(twin.diffs, mx - p.x, my - p.y);
      if (d) markFound(d, now);
      else {
        mistakes++; streak = 0; lastTier = 'Spark'; score = Math.max(0, score + SCORE.misclick);
        if (!zen) timeLeft = Math.max(0, timeLeft - SCORE.wrongTime);
        wrongMarks.push({ x: mx, y: my, at: now });
        addPopup(mx, my - 26, `${SCORE.misclick}`, '#ff5964');
        shakeUntil = now + 300; heartShakeAt = now;
        if (!zen) crackedHeart = 5 - mistakes; // the heart just lost stays cracked
        sfx.wrong(); if (!zen) sfx.crack();
        if (zen) say(`Not there! ${SCORE.misclick} pts · 🌿 Zen — no heart lost, keep looking`);
        else say(mistakes >= 5 ? 'The lanterns gutter out…' : `Not there! ${SCORE.misclick} pts, −${SCORE.wrongTime}s · 💔 ${5 - mistakes} hearts left`);
        if (!zen && mistakes >= 5) gameOver('Five wrong guesses snuffed the lanterns.');
        else if (!zen && timeLeft <= 0) gameOver('The penalty ate the last of the light.');
      }
      return;
    }
  }
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size, color = '#fff7e0', align = 'center', weight = 700, font = 'Georgia, "Times New Roman", serif') {
  ctx.font = `${weight} ${size}px ${font}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function pill(x, y, w, h, fill, stroke) { rr(x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } }
function button(x, y, w, h, label, action, opts = {}) {
  const idx = buttons.length;
  const focused = (screen !== 'play' || overlay) && focusIdx === idx;
  const hov = hover && hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
  rr(x, y, w, h, 14);
  ctx.fillStyle = opts.primary ? (hov || focused ? '#ffb84d' : '#f49c2e') : opts.active ? 'rgba(123,241,211,0.38)' : (hov || focused ? 'rgba(255,226,160,0.30)' : 'rgba(24,20,48,0.72)');
  ctx.fill();
  ctx.strokeStyle = focused ? '#ffffff' : opts.active ? '#7bf1d3' : opts.primary ? '#ffe2a0' : 'rgba(255,226,160,0.65)';
  ctx.lineWidth = focused ? 3.4 : 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19, opts.primary ? '#3a2200' : '#fff3d6');
  buttons.push({ x, y, w, h, action, label });
}
function drawBackdrop(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#171233'); g.addColorStop(0.55, '#241a4d'); g.addColorStop(1, '#120e2a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const x = (hashSeed('bg' + i) % W), y = (hashSeed('by' + i) % H);
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.001 + i * 1.7));
    ctx.fillStyle = `rgba(255,233,168,${tw * 0.7})`;
    ctx.beginPath(); ctx.arc(x, y, i % 7 === 0 ? 2.2 : 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,226,160,0.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-10, 6); ctx.quadraticCurveTo(W / 2, 44, W + 10, 6); ctx.stroke();
  const cols = ['#ff5964', '#ffd166', '#ff8fab', '#7bf1d3', '#c77dff'];
  for (let i = 0; i < 17; i++) {
    const u = (i + 0.5) / 17, x = u * W, y = 8 + Math.sin(u * Math.PI) * 24 + Math.sin(t * 0.002 + i) * 1.6;
    const gl = ctx.createRadialGradient(x, y + 9, 1, x, y + 9, 22);
    gl.addColorStop(0, 'rgba(255,214,130,0.5)'); gl.addColorStop(1, 'rgba(255,214,130,0)');
    ctx.fillStyle = gl; ctx.fillRect(x - 22, y - 13, 44, 44);
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath(); ctx.ellipse(x, y + 9, 8.5, 10.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 3, y - 3, 6, 2.6);
  }
}

// Panels render to offscreen canvases first so the magnifier can zoom both
// panels in sync from the same pixels the player sees.
const offPanels = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = PANEL_W + 12; c.height = PANEL_H + 12; return c; });
function renderPanels(t) {
  const sides = [twin.left, twin.right];
  for (let i = 0; i < 2; i++) {
    const octx = offPanels[i].getContext('2d');
    octx.clearRect(0, 0, PANEL_W + 12, PANEL_H + 12);
    drawPanel(octx, 6, 6, levelIndex, sides[i], t, seed);
    ctx.drawImage(offPanels[i], PANELS[i].x - 6, PANELS[i].y - 6);
  }
}
const MAG_R = 96, MAG_ZOOM = 2.1;
function drawMagnifier() {
  if (!magActive()) return;
  // lens centre in panel coordinates, from whichever panel the mouse is over
  let lx = null, ly = null;
  for (const p of PANELS) {
    if (mouse.x >= p.x && mouse.x <= p.x + PANEL_W && mouse.y >= p.y && mouse.y <= p.y + PANEL_H) { lx = mouse.x - p.x; ly = mouse.y - p.y; }
  }
  if (lx === null) return;
  for (let i = 0; i < 2; i++) {
    const cx = PANELS[i].x + lx, cy = PANELS[i].y + ly;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, MAG_R, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#171233'; ctx.fillRect(cx - MAG_R, cy - MAG_R, MAG_R * 2, MAG_R * 2);
    ctx.translate(cx, cy); ctx.scale(MAG_ZOOM, MAG_ZOOM);
    ctx.drawImage(offPanels[i], -(lx + 6), -(ly + 6));
    ctx.restore();
    // brass rim + handle + crosshair + label
    ctx.beginPath(); ctx.arc(cx, cy, MAG_R, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, MAG_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(58,34,0,0.85)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#b57a2e'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + MAG_R * 0.72, cy + MAG_R * 0.72);
    ctx.lineTo(cx + MAG_R * 0.72 + 34, cy + MAG_R * 0.72 + 34); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy); ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy + 16); ctx.stroke();
    pill(cx - 52, cy - MAG_R - 30, 104, 24, 'rgba(18,14,42,0.88)', '#ffd166');
    text(`🔎 ${MAG_ZOOM}× zoom`, cx, cy - MAG_R - 17, 14.5, '#ffe9a8', 'center', 700, 'Verdana, sans-serif');
  }
}
function drawMarkers(t) {
  for (const d of twin.diffs) {
    if (!d.found && !revealAll) continue;
    for (const p of PANELS) {
      const x = p.x + d.x, y = p.y + d.y;
      const age = foundAt.has(d.id) ? Math.min(1, (t - foundAt.get(d.id)) / 380) : 1;
      const ease = 0.35 + 0.65 * (1 - Math.pow(1 - age, 3));
      const r = d.r * 0.92 * ease + Math.sin(t * 0.005 + d.id) * 1.6;
      // soft halo so the ring pops on any scene
      ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2);
      ctx.fillStyle = d.found ? 'rgba(18,184,134,0.16)' : 'rgba(255,89,100,0.16)'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = d.found ? '#7bf1d3' : '#ff5964'; ctx.lineWidth = 4.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r + 4.6, 0, Math.PI * 2);
      ctx.strokeStyle = d.found ? 'rgba(123,241,211,0.45)' : 'rgba(255,89,100,0.5)'; ctx.lineWidth = 2.2; ctx.stroke();
      if (d.found) {
        ctx.beginPath(); ctx.arc(x + r * 0.72, y - r * 0.72, 11.5, 0, Math.PI * 2);
        ctx.fillStyle = '#12b886'; ctx.fill(); ctx.strokeStyle = '#eafff6'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath();
        ctx.moveTo(x + r * 0.72 - 5.2, y - r * 0.72); ctx.lineTo(x + r * 0.72 - 1.4, y - r * 0.72 + 4.2); ctx.lineTo(x + r * 0.72 + 5.6, y - r * 0.72 - 4.6); ctx.stroke();
      }
    }
  }
  if (hintRing && t < hintRing.until) {
    const base = hintRadius(hintRing.stage);
    const pulse = base + Math.sin(t * 0.012) * 6;
    const hx = Math.max(base, Math.min(PANEL_W - base, hintRing.x));
    const hy = Math.max(base + 24, Math.min(PANEL_H - base - 24, hintRing.y));
    for (const p of PANELS) {
      ctx.beginPath(); ctx.arc(p.x + hx, p.y + hy, pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,209,102,0.07)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 3.8; ctx.setLineDash([11, 8]); ctx.stroke(); ctx.setLineDash([]);
      // stage pips: how tight the ring has narrowed
      for (let s = 0; s < HINT_RADII.length; s++) {
        ctx.beginPath(); ctx.arc(p.x + hx - 18 + s * 18, p.y + hy - pulse - 14, 5.4, 0, Math.PI * 2);
        ctx.fillStyle = s <= hintRing.stage ? '#ffd166' : 'rgba(255,243,214,0.3)'; ctx.fill();
      }
      pill(p.x + hx - 42, p.y + hy + pulse + 4, 84, 22, 'rgba(18,14,42,0.82)');
      text(`hint ${hintRing.stage + 1}/${HINT_RADII.length}`, p.x + hx, p.y + hy + pulse + 15, 13.5, '#ffd166', 'center', 700, 'Verdana, sans-serif');
    }
  }
  for (const m of wrongMarks) {
    const age = (t - m.at) / 700; if (age > 1) continue;
    ctx.strokeStyle = `rgba(255,89,100,${1 - age})`; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
    const r = 14 + age * 8;
    ctx.beginPath();
    ctx.moveTo(m.x - r, m.y - r); ctx.lineTo(m.x + r, m.y + r);
    ctx.moveTo(m.x + r, m.y - r); ctx.lineTo(m.x - r, m.y + r); ctx.stroke();
  }
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.ttl);
    ctx.fillStyle = pt.c; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawPopups(t);
}
// Floating score popups: +pts rises from each find on both panels, combo
// tier-ups headline centre screen, wrong clicks flash their penalty.
function drawPopups(t) {
  for (const pp of popups) {
    const age = (t - pp.at) / pp.ttl;
    if (age < 0 || age > 1) continue;
    const rise = shot ? 10 : age * 46;
    const scale = pp.big ? 1 + Math.max(0, 0.35 - age * 1.4) : 1;
    ctx.globalAlpha = shot ? 1 : Math.min(1, (1 - age) * 2.4);
    const size = (pp.big ? 27 : 21) * scale;
    ctx.font = `800 ${size}px Verdana, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(18,14,42,0.9)';
    ctx.strokeText(pp.label, pp.x, pp.y - rise);
    ctx.fillStyle = pp.color; ctx.fillText(pp.label, pp.x, pp.y - rise);
  }
  ctx.globalAlpha = 1;
}
function drawHUD(t) {
  text(`✦ ${levelTitle}`, 28, 38, 23, '#ffe9a8', 'left');
  text(levelSub, 28, 66, 15.5, 'rgba(255,243,214,0.75)', 'left', 400, 'Verdana, sans-serif');
  // big centre counter — the spot-the-difference state at a glance
  pill(422, 16, 436, 64, 'rgba(18,14,42,0.92)', '#ffd166');
  text(`Found ${foundCount()} / ${twin.diffs.length}`, 540, 49, 31, '#7bf1d3');
  text(`·  ${remaining()} remaining`, 724, 49, 26, remaining() <= 2 ? '#ffd166' : '#fff3d6');
  twin.diffs.forEach((d, i) => {
    const x = 640 - (twin.diffs.length - 1) * 11.5 + i * 23;
    ctx.beginPath(); ctx.arc(x, 93, 7, 0, Math.PI * 2);
    ctx.fillStyle = d.found ? '#12b886' : 'rgba(255,243,214,0.25)'; ctx.fill();
    ctx.strokeStyle = d.found ? '#7bf1d3' : 'rgba(255,226,160,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (d.found) text('✓', x, 93.5, 11, '#ffffff');
  });
  text(`Score ${overlay === 'complete' ? totalScore : score + totalScore}`, 1252, 36, 23, '#fff3d6', 'right');
  // hearts, drawn one by one so a lost heart can crack and shake
  for (let i = 0; i < 5; i++) {
    const hx = 1252 - (4 - i) * 27;
    const alive = zen || i < 5 - mistakes;
    const shaking = i === crackedHeart && t - heartShakeAt < 650;
    const off = shaking ? Math.sin(t * 0.09) * 3 : 0;
    text(alive ? '♥' : '♡', hx + off, 66, 24, alive ? (mistakes >= 4 && !zen ? '#ff5964' : '#ff8fab') : 'rgba(255,243,214,0.4)', 'center', 700, 'Verdana, sans-serif');
    if (i === crackedHeart && !alive) {
      ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx + off - 2, 56); ctx.lineTo(hx + off + 2, 63); ctx.lineTo(hx + off - 3, 69); ctx.lineTo(hx + off + 1, 76);
      ctx.stroke();
    }
  }
  if (zen) {
    pill(24, 82, 380, 20, 'rgba(46,125,93,0.5)', '#7bf1d3');
    text('🌿 ZEN · no timer · no heart loss  (N)', 214, 92, 14.5, '#d8fff2', 'center', 700, 'Verdana, sans-serif');
  } else {
    const frac = Math.max(0, timeLeft / levelTime);
    pill(24, 84, 330, 15, 'rgba(255,243,214,0.16)');
    if (frac > 0) { rr(24, 84, Math.max(15, 330 * frac), 15, 7.5); ctx.fillStyle = frac < 0.2 ? '#ff5964' : frac < 0.45 ? '#ffb84d' : '#7bf1d3'; ctx.fill(); }
    text(`⏱ ${fmtTime(timeLeft)}`, 364, 92, 18, frac < 0.2 && Math.sin(t * 0.02) > 0 ? '#ff5964' : '#fff3d6', 'left', 700, 'Verdana, sans-serif');
  }
  // combo flame meter: tier name + six segments + next-find value
  const tier = comboTier(streak), segs = comboSegments(streak);
  const flicker = streak >= 2 ? Math.sin(t * 0.02) * 1.6 : 0;
  text(`${tier.icon}`, 884, 92 + flicker * 0.4, 19 + flicker, tier.color, 'left', 700, 'Verdana, sans-serif');
  text(streak >= 2 ? `${tier.name} ×${streak}` : 'combo', 912, 92, 15.5, streak >= 2 ? tier.color : 'rgba(255,243,214,0.55)', 'left', 700, 'Verdana, sans-serif');
  for (let i = 0; i < 6; i++) {
    const sx = 1002 + i * 21;
    rr(sx, 85, 17, 14, 4);
    ctx.fillStyle = i < segs ? tier.color : 'rgba(255,243,214,0.16)'; ctx.fill();
    if (i < segs) { ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.2; ctx.stroke(); }
  }
  text(`+${findPoints(streak)} next`, 1136, 92, 15, tier.color, 'left', 700, 'Verdana, sans-serif');
}
function drawBottomBar(t) {
  pill(24, 620, 1232, 84, 'rgba(18,14,42,0.78)', 'rgba(255,226,160,0.4)');
  button(36, 638, 126, 48, `💡 Hint (${hintsLeft}) H`, () => useHint(performance.now()), { size: 15.5 });
  button(172, 638, 152, 48, magOn ? '🔎 Lens ON  Z' : '🔎 Lens  Z', () => { magOn = !magOn; sfx.click(); say(magOn ? 'Magnifier on — both panels zoom together. Click through the lens!' : 'Magnifier off'); }, { size: 15.5, active: magOn });
  button(334, 638, 122, 48, zen ? '🌿 Zen ON  N' : '🌿 Zen  N', () => { sfx.click(); setZen(!zen); }, { size: 15.5, active: zen });
  button(466, 638, 108, 48, '⏸ Pause  P', () => { overlay = 'pause'; focusIdx = 0; sfx.click(); }, { size: 15.5 });
  button(584, 638, 122, 48, '↻ Restart  R', () => { sfx.click(); if (mode === 'daily') startDaily(); else startLevel(levelIndex, true); }, { size: 15.5 });
  button(716, 638, 96, 48, '🗺 Map', () => { sfx.click(); screen = 'map'; overlay = null; focusIdx = 0; }, { size: 15.5 });
  button(822, 638, 112, 48, isMuted() ? '🔇 Sound  M' : '🔊 Sound  M', () => { toggleMute(); }, { size: 15 });
  const msg = t < messageUntil ? message : 'Click a difference — Z for the magnifier.';
  text(msg.length > 44 ? msg.slice(0, 43) + '…' : msg, 1096, 646, 13.5, '#ffe9a8', 'center', 600, 'Verdana, sans-serif');
  text('Mark · Z lens · H hint×3 · N zen · P pause · R restart', 1096, 674, 12.5, 'rgba(255,243,214,0.65)', 'center', 400, 'Verdana, sans-serif');
  text('Arrow keys + Enter work in menus', 1096, 693, 12, 'rgba(255,243,214,0.5)', 'center', 400, 'Verdana, sans-serif');
}
function drawToast(t) {
  if (!toast || t > toast.until || overlay) return;
  const slide = Math.min(1, (toast.until - t) / 400);
  const y = 118 - (1 - slide) * 30;
  pill(440, y, 400, 52, 'rgba(28,22,64,0.96)', '#ffd166');
  text(`${toast.icon} Achievement: ${toast.name}`, 640, y + 19, 18.5, '#ffe9a8');
  text(toast.desc, 640, y + 39, 13.5, 'rgba(255,243,214,0.85)', 'center', 400, 'Verdana, sans-serif');
}
function drawPlay(t) {
  ctx.save();
  if (t < shakeUntil) ctx.translate(Math.sin(t * 0.09) * 5, Math.cos(t * 0.11) * 3);
  renderPanels(t);
  // big corner labels so the pair reads instantly: ORIGINAL vs TWIN
  pill(PANELS[0].x + 14, PANELS[0].y + 14, 158, 38, 'rgba(18,14,42,0.82)', 'rgba(255,226,160,0.8)');
  text('◐ ORIGINAL', PANELS[0].x + 93, PANELS[0].y + 34, 18, '#ffe9a8', 'center', 800, 'Verdana, sans-serif');
  pill(PANELS[1].x + PANEL_W - 172, PANELS[1].y + 14, 158, 38, 'rgba(18,14,42,0.82)', 'rgba(123,241,211,0.85)');
  text('TWIN ◑', PANELS[1].x + PANEL_W - 93, PANELS[1].y + 34, 18, '#7bf1d3', 'center', 800, 'Verdana, sans-serif');
  // centre seam badge: the two paintings are a pair
  ctx.beginPath(); ctx.arc(W / 2, PANELS[0].y + PANEL_H / 2, 21, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,14,42,0.92)'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6; ctx.stroke();
  text('🏮', W / 2, PANELS[0].y + PANEL_H / 2 + 1, 19, '#ffe9a8', 'center', 400, 'Verdana, sans-serif');
  drawMarkers(t);
  drawMagnifier();
  ctx.restore();
  drawHUD(t);
  drawBottomBar(t);
  drawToast(t);
  if (overlay) drawOverlay(t);
}
function dimPanel(w, h) {
  ctx.fillStyle = 'rgba(10,8,30,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2, y = (H - h) / 2;
  rr(x, y, w, h, 26); ctx.fillStyle = 'rgba(28,22,64,0.97)'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  return { x, y };
}
function drawOverlay(t) {
  if (overlay === 'pause') {
    const { x, y } = dimPanel(460, 380);
    text('⏸ Paused', W / 2, y + 62, 40, '#ffe9a8');
    text('The lanterns hold their breath…', W / 2, y + 104, 17, 'rgba(255,243,214,0.8)', 'center', 400, 'Verdana, sans-serif');
    button(x + 90, y + 140, 280, 54, '▶ Resume  (P)', () => { overlay = null; }, { primary: true, size: 21 });
    button(x + 90, y + 208, 280, 54, '↻ Restart level', () => { if (mode === 'daily') startDaily(); else startLevel(levelIndex, true); }, { size: 20 });
    button(x + 90, y + 276, 280, 54, '🗺 Level map', () => { screen = 'map'; overlay = null; focusIdx = 0; }, { size: 20 });
  } else if (overlay === 'help') {
    const { x, y } = dimPanel(760, 540);
    text('How to play', W / 2, y + 50, 38, '#ffe9a8');
    const lines = [
      'Two pictures of the same place — almost identical.',
      'Click either picture on anything that differs: vanished, recoloured,',
      'resized, moved or flipped. A ring marks each find on both panels.',
      '',
      '🔎 Magnifier (Z, or hold Shift): a 2.1× lens zooms BOTH panels in sync —',
      'move the mouse and compare through the glass, click to mark.',
      '',
      `Find: +${SCORE.find} pts, combo flame tiers add up to +${6 * SCORE.streakStep} more`,
      `Wrong click: ${SCORE.misclick} pts, −${SCORE.wrongTime}s, one cracked heart (five = lights out)`,
      `Hint (H): −${-SCORE.hint} pts; press H again to narrow the ring twice (−${-SCORE.hintNarrow} each)`,
      '🌿 Zen mode (N): no timer, no heart loss — just look.',
      'Twelve scenes, six places, a daily twin, a lantern-trail map and',
      'a postcard album: finish a place to earn its stamped postcard.',
    ];
    lines.forEach((l, i) => text(l, W / 2, y + 104 + i * 31, 17.5, '#fff3d6', 'center', 400, 'Verdana, sans-serif'));
    button(x + 240, y + 452, 280, 54, 'Got it!', () => { overlay = null; }, { primary: true, size: 21 });
  } else if (overlay === 'complete') {
    const { x, y } = dimPanel(600, 500);
    text(mode === 'daily' ? '📅 Daily complete!' : '✦ Level complete! ✦', W / 2, y + 52, 37, '#ffe9a8');
    for (let i = 0; i < 3; i++) text(i < completeInfo.stars ? '★' : '☆', W / 2 - 104 + i * 52, y + 112, 50, i < completeInfo.stars ? '#ffd166' : 'rgba(255,243,214,0.35)');
    // grade medallion
    ctx.beginPath(); ctx.arc(W / 2 + 128, y + 112, 34, 0, Math.PI * 2);
    ctx.fillStyle = completeInfo.grade === 'S' ? '#ffd166' : 'rgba(123,241,211,0.25)'; ctx.fill();
    ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 3; ctx.stroke();
    text(completeInfo.grade, W / 2 + 128, y + 113, 40, completeInfo.grade === 'S' ? '#3a2200' : '#7bf1d3');
    const rows = [
      ['Differences found', `${twin.diffs.length} / ${twin.diffs.length}  ·  0 remaining`],
      ['Accuracy · best streak', `${completeInfo.accuracy}%  ·  ×${bestStreak}`],
      [zen ? '🌿 Zen finish (no time bonus)' : `Time bonus (${completeInfo.timeLeft}s left)`, `+${completeInfo.timeBonus}`],
      ['Mistakes / hints', `${mistakes} / ${hintsUsed}`],
      ['Level score', `${completeInfo.score}`],
      [mode === 'daily' ? 'Daily total' : 'Voyage total', `${totalScore}`],
    ];
    rows.forEach(([a, b], i) => {
      text(a, x + 64, y + 172 + i * 34, 18, 'rgba(255,243,214,0.85)', 'left', 400, 'Verdana, sans-serif');
      text(b, x + 536, y + 172 + i * 34, 18, '#7bf1d3', 'right', 700, 'Verdana, sans-serif');
    });
    if (newlyEarned.length) {
      text('New: ' + newlyEarned.map((a) => `${a.icon} ${a.name}`).join('   '), W / 2, y + 386, 16.5, '#ffd166', 'center', 700, 'Verdana, sans-serif');
    }
    const last = levelIndex >= LEVELS.length - 1;
    button(x + 60, y + 414, 210, 54, '🗺 Map', () => { screen = 'map'; overlay = null; focusIdx = 0; }, { size: 20 });
    if (mode === 'daily') {
      button(x + 300, y + 414, 240, 54, '▶ Voyage', () => startLevel(Math.min(progress.unlocked - 1, LEVELS.length - 1)), { primary: true, size: 20 });
    } else {
      button(x + 300, y + 414, 240, 54, last ? '✦ Play again' : 'Next scene ▶', () => startLevel(last ? 0 : levelIndex + 1, !last), { primary: true, size: 20 });
    }
  } else if (overlay === 'gameover') {
    const { x, y } = dimPanel(560, 430);
    text('🕯 The lanterns dim…', W / 2, y + 58, 36, '#ff8fab');
    text(loseReason, W / 2, y + 106, 17.5, '#fff3d6', 'center', 400, 'Verdana, sans-serif');
    text(`You found ${foundCount()} of ${twin.diffs.length} — ${remaining()} still hiding`, W / 2, y + 142, 19, '#ffd166', 'center', 600, 'Verdana, sans-serif');
    text('(the red rings behind this card show where they were)', W / 2, y + 172, 14.5, 'rgba(255,243,214,0.65)', 'center', 400, 'Verdana, sans-serif');
    text(`Score ${score}   ·   Best voyage ${progress.best}`, W / 2, y + 216, 19, '#7bf1d3', 'center', 700, 'Verdana, sans-serif');
    button(x + 60, y + 320, 200, 54, '🗺 Map', () => { screen = 'map'; overlay = null; focusIdx = 0; }, { size: 20 });
    button(x + 280, y + 320, 220, 54, '↻ Try again', () => { if (mode === 'daily') startDaily(); else startLevel(levelIndex, true); }, { primary: true, size: 20 });
  }
  void t;
}

// Cached scene thumbnails for the level map (real renders, drawn once).
const thumbCache = new Map();
function thumbnail(i) {
  if (!thumbCache.has(i)) {
    const c = document.createElement('canvas'); c.width = PANEL_W; c.height = PANEL_H;
    const twinI = makeTwin(i, baseSeed + i * 104729);
    drawPanel(c.getContext('2d'), 0, 0, i, twinI.left, 4000, baseSeed + i * 104729);
    thumbCache.set(i, c);
  }
  return thumbCache.get(i);
}
function drawTitle(t) {
  const preview = drawTitle.preview || (drawTitle.preview = makeTwin(5, baseSeed + 5 * 104729));
  const keepIndex = levelIndex, keepSeed = seed, keepTwin = twin;
  levelIndex = 5; seed = baseSeed + 5 * 104729; twin = preview;
  renderPanelsAt(t, 150);
  levelIndex = keepIndex; seed = keepSeed; twin = keepTwin;
  ctx.fillStyle = 'rgba(12,9,34,0.42)'; ctx.fillRect(0, 0, W, H);
  preview.diffs.slice(0, 3).forEach((d) => {
    for (const p of PANELS) {
      ctx.beginPath(); ctx.arc(p.x + d.x, 150 + d.y, d.r * 0.92, 0, Math.PI * 2);
      ctx.strokeStyle = '#7bf1d3'; ctx.lineWidth = 4; ctx.stroke();
    }
  });
  text('✦ THE TWIN LANTERNS ✦', W / 2, 78, 56, '#ffe9a8');
  text('Spot the difference across six painted places — harbour to night market', W / 2, 122, 20.5, '#fff3d6', 'center', 400);
  pill(252, 548, 776, 46, 'rgba(18,14,42,0.9)', '#ffd166');
  text('12 scenes · 🔎 synced magnifier · 🔥 combo flames · 💌 postcard album · 🌿 Zen mode', W / 2, 572, 17.5, '#7bf1d3', 'center', 600, 'Verdana, sans-serif');
  button(178, 610, 164, 56, '▶  Play', () => { sfx.click(); startLevel(Math.min(progress.unlocked - 1, LEVELS.length - 1)); }, { primary: true, size: 23 });
  button(356, 610, 178, 56, '🗺  Level map', () => { sfx.click(); screen = 'map'; focusIdx = 0; }, { size: 19 });
  const dailyDone = progress.dailyDone === dailySpec().key;
  button(548, 610, 178, 56, dailyDone ? '📅 Daily ✓' : '📅  Daily twin', () => { sfx.click(); startDaily(); }, { size: 19 });
  button(740, 610, 178, 56, `💌  Album ${postcardsEarned(progress.stars)}/6`, () => { sfx.click(); screen = 'album'; focusIdx = 0; }, { size: 19 });
  button(932, 610, 178, 56, '❓ How to play', () => { overlay = 'help'; focusIdx = 0; }, { size: 18 });
  button(1052, 30, 200, 46, zen ? '🌿 Zen ON  N' : '🌿 Zen mode  N', () => { sfx.click(); setZen(!zen); }, { size: 16, active: zen });
  // achievement shelf
  const earned = ACHIEVEMENTS.filter((a) => progress.ach[a.id]).length;
  text(`🏆 ${earned}/${ACHIEVEMENTS.length}`, 486, 694, 16, '#ffd166', 'center', 700, 'Verdana, sans-serif');
  ACHIEVEMENTS.forEach((a, i) => {
    ctx.globalAlpha = progress.ach[a.id] ? 1 : 0.3;
    text(a.icon, 536 + i * 26, 694, 16, '#fff3d6', 'center', 400, 'Verdana, sans-serif');
    ctx.globalAlpha = 1;
  });
  if (progress.best) text(`Best voyage: ${progress.best}`, 1046, 694, 15.5, 'rgba(255,243,214,0.85)', 'center', 600, 'Verdana, sans-serif');
  text(`💌 postcards ${postcardsEarned(progress.stars)}/6`, 268, 694, 15.5, '#ff8fab', 'center', 600, 'Verdana, sans-serif');
  if (overlay === 'help') drawOverlay(t);
}
function renderPanelsAt(t, oy) {
  const sides = [twin.left, twin.right];
  for (let i = 0; i < 2; i++) {
    const octx = offPanels[i].getContext('2d');
    octx.clearRect(0, 0, PANEL_W + 12, PANEL_H + 12);
    drawPanel(octx, 6, 6, levelIndex, sides[i], t, seed);
    ctx.drawImage(offPanels[i], PANELS[i].x - 6, oy - 6);
  }
}
function drawMap(t) {
  text('🗺 The Twin Lantern Voyage', W / 2, 52, 40, '#ffe9a8');
  text('Follow the lantern trail — twelve scenes, six places, every card a real preview', W / 2, 88, 17.5, 'rgba(255,243,214,0.85)', 'center', 400, 'Verdana, sans-serif');
  drawLanternTrail(t, 116);
  LEVELS.forEach((lv, i) => {
    const x = 34 + (i % 4) * 308, y = 130 + Math.floor(i / 4) * 172, w = 292, h = 158;
    const locked = i >= progress.unlocked;
    const stars = progress.stars[i] || 0;
    const hov = hover && hover.x >= x && hover.x <= x + w && hover.y >= y && hover.y <= y + h;
    rr(x, y, w, h, 16);
    ctx.fillStyle = locked ? 'rgba(32,28,58,0.92)' : hov ? 'rgba(48,38,92,0.97)' : 'rgba(28,22,64,0.95)'; ctx.fill();
    ctx.strokeStyle = locked ? 'rgba(255,243,214,0.28)' : '#ffd166'; ctx.lineWidth = hov && !locked ? 3.4 : 2.2; ctx.stroke();
    ctx.save();
    rr(x + 10, y + 12, 152, 128, 10); ctx.clip();
    ctx.drawImage(thumbnail(i), x + 10, y + 12, 152, 128);
    if (locked) { ctx.fillStyle = 'rgba(14,11,34,0.72)'; ctx.fillRect(x + 10, y + 12, 152, 128); }
    ctx.restore();
    if (locked) text('🔒', x + 86, y + 76, 34, '#fff3d6');
    text(`${i + 1}`, x + 32, y + 32, 19, '#3a2200');
    ctx.beginPath(); ctx.arc(x + 32, y + 32, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,209,102,0.92)'; ctx.fill();
    text(`${i + 1}`, x + 32, y + 33, 17, '#3a2200');
    // name wrapped to two lines max
    const words = lv.name.split(' ');
    let line1 = '', line2 = '';
    for (const wd of words) { if ((line1 + ' ' + wd).trim().length <= 13) line1 = (line1 + ' ' + wd).trim(); else line2 = (line2 + ' ' + wd).trim(); }
    text(line1, x + 176, y + 34, 17.5, locked ? 'rgba(255,243,214,0.45)' : '#ffe9a8', 'left');
    if (line2) text(line2, x + 176, y + 56, 17.5, locked ? 'rgba(255,243,214,0.45)' : '#ffe9a8', 'left');
    text(SCENE_LABEL[lv.scene], x + 176, y + (line2 ? 82 : 64), 13.5, 'rgba(123,241,211,0.85)', 'left', 600, 'Verdana, sans-serif');
    text(`${lv.diffs} diffs · ${fmtTime(lv.time)}`, x + 176, y + (line2 ? 104 : 88), 13.5, 'rgba(255,243,214,0.7)', 'left', 400, 'Verdana, sans-serif');
    text('★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars), x + 176, y + 132, 19, '#ffd166', 'left');
    if (!locked) buttons.push({ x, y, w, h, action: () => { sfx.unlock(); startLevel(i); }, label: lv.name });
  });
  // dashed golden trail linking the scene badges in voyage order
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 3; ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
  ctx.beginPath();
  LEVELS.forEach((lv, i) => {
    const x = 34 + (i % 4) * 308 + 32, y = 130 + Math.floor(i / 4) * 172 + 32;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke(); ctx.setLineDash([]);
  button(222, 652, 260, 50, '← Back to title', () => { screen = 'title'; focusIdx = 0; }, { size: 19 });
  button(502, 652, 260, 50, `💌 Postcard album ${postcardsEarned(progress.stars)}/6`, () => { sfx.click(); screen = 'album'; focusIdx = 0; }, { size: 18 });
  button(782, 652, 260, 50, '📅 Daily twin', () => { sfx.click(); startDaily(); }, { size: 19 });
  void t;
}
// The lantern trail: twelve lanterns on a string, lit gold where a scene is
// complete, mint for the next stop, dim beyond. Shared by map and album.
function drawLanternTrail(t, y) {
  const x0 = 190, x1 = W - 190;
  ctx.strokeStyle = 'rgba(255,226,160,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0 - 26, y - 8);
  ctx.quadraticCurveTo(W / 2, y + 14, x1 + 26, y - 8); ctx.stroke();
  LEVELS.forEach((lv, i) => {
    const u = i / (LEVELS.length - 1);
    const x = x0 + u * (x1 - x0);
    const yy = y - 8 + Math.sin(u * Math.PI) * 11 + Math.sin(t * 0.002 + i * 1.3) * 1.6;
    const done = (progress.stars[i] || 0) > 0;
    const next = i === progress.unlocked - 1 && !done;
    if (done || next) {
      const g = ctx.createRadialGradient(x, yy + 8, 1, x, yy + 8, 24);
      g.addColorStop(0, done ? 'rgba(255,205,110,0.55)' : 'rgba(123,241,211,0.5)');
      g.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 24, yy - 16, 48, 48);
    }
    ctx.fillStyle = done ? '#ffb84d' : next ? '#7bf1d3' : 'rgba(120,112,160,0.55)';
    ctx.beginPath(); ctx.ellipse(x, yy + 8, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 3.4, yy - 5, 6.8, 3);
    text(`${i + 1}`, x, yy + 27, 11.5, done ? '#ffd166' : 'rgba(255,243,214,0.55)', 'center', 700, 'Verdana, sans-serif');
  });
}
// Postcard album: one stamped card per place, earned by completing either
// visit. Unearned cards stay as dim silhouettes with a hint of where to go.
function drawAlbum(t) {
  text('💌 The Postcard Album', W / 2, 52, 40, '#ffe9a8');
  text(`Finish a place to earn its stamped postcard — ${postcardsEarned(progress.stars)} of 6 collected`, W / 2, 88, 17.5, 'rgba(255,243,214,0.85)', 'center', 400, 'Verdana, sans-serif');
  drawLanternTrail(t, 116);
  POSTCARDS.forEach((card, i) => {
    const x = 44 + (i % 3) * 408, y = 152 + Math.floor(i / 3) * 244, w = 384, h = 226;
    const earned = postcardEarned(card, progress.stars);
    const stars = Math.max(progress.stars[card.level] || 0, progress.stars[card.level + 6] || 0);
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate((i % 2 ? 1 : -1) * 0.012);
    rr(-w / 2, -h / 2, w, h, 12);
    ctx.fillStyle = earned ? '#fff6e0' : 'rgba(36,30,72,0.95)'; ctx.fill();
    ctx.strokeStyle = earned ? '#e8c98a' : 'rgba(255,243,214,0.3)'; ctx.lineWidth = 2.4; ctx.stroke();
    // photo window (real scene render)
    ctx.save();
    rr(-w / 2 + 14, -h / 2 + 14, 216, 152, 8); ctx.clip();
    ctx.drawImage(thumbnail(card.level), -w / 2 + 14, -h / 2 + 14, 216, 152);
    if (!earned) { ctx.fillStyle = 'rgba(14,11,34,0.78)'; ctx.fillRect(-w / 2 + 14, -h / 2 + 14, 216, 152); }
    ctx.restore();
    if (!earned) text('🔒', -w / 2 + 122, -h / 2 + 90, 36, '#fff3d6');
    // stamp with perforated edge
    const sx = w / 2 - 78, sy = -h / 2 + 14;
    ctx.fillStyle = earned ? '#ff8fab' : 'rgba(120,112,160,0.5)';
    ctx.fillRect(sx, sy, 60, 72);
    ctx.strokeStyle = earned ? '#fff6e0' : 'rgba(255,243,214,0.4)'; ctx.lineWidth = 3; ctx.setLineDash([4, 4]);
    ctx.strokeRect(sx + 2, sy + 2, 56, 68); ctx.setLineDash([]);
    text('🏮', sx + 30, sy + 30, 26, '#fff3d6', 'center', 400, 'Verdana, sans-serif');
    text(earned ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '· · ·', sx + 30, sy + 58, 13, '#fff6e0', 'center', 700, 'Verdana, sans-serif');
    // postmark
    if (earned) {
      ctx.strokeStyle = 'rgba(90,70,140,0.75)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(sx - 8, sy + 26, 25, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx - 8, sy + 26, 19, 0, Math.PI * 2); ctx.stroke();
      text('TWIN', sx - 8, sy + 21, 10.5, 'rgba(90,70,140,0.85)', 'center', 800, 'Verdana, sans-serif');
      text('POST', sx - 8, sy + 33, 10.5, 'rgba(90,70,140,0.85)', 'center', 800, 'Verdana, sans-serif');
    }
    text(card.place, -w / 2 + 16, h / 2 - 46, 19, earned ? '#4a3418' : 'rgba(255,243,214,0.6)', 'left');
    const cap = earned ? card.caption : `Complete ${LEVELS[card.level].name} or ${LEVELS[card.level + 6].name} to earn this card.`;
    wrapText(cap, -w / 2 + 16, h / 2 - 24, 352, 13.5, earned ? 'rgba(74,52,24,0.85)' : 'rgba(255,243,214,0.55)');
    ctx.restore();
  });
  button(352, 652, 260, 50, '← Back to title', () => { screen = 'title'; focusIdx = 0; }, { size: 19 });
  button(632, 652, 260, 50, '🗺 Level map', () => { sfx.click(); screen = 'map'; focusIdx = 0; }, { size: 19 });
}
function wrapText(s, x, y, maxW, size, color) {
  ctx.font = `400 ${size}px Verdana, sans-serif`;
  const words = s.split(' '); let line = '', ly = y;
  for (const wd of words) {
    if (ctx.measureText(line + ' ' + wd).width > maxW && line) { text(line, x, ly, size, color, 'left', 400, 'Verdana, sans-serif'); line = wd; ly += size + 4; }
    else line = (line + ' ' + wd).trim();
  }
  if (line) text(line, x, ly, size, color, 'left', 400, 'Verdana, sans-serif');
}

// ---------- main loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  buttons = [];
  if (screen === 'play' && !overlay && !shot && !zen) {
    timeLeft -= dt;
    const sec = Math.ceil(timeLeft);
    if (sec !== lastTickSec) { lastTickSec = sec; if (sec <= 10 && sec > 0) sfx.tick(); }
    if (timeLeft <= 0) { timeLeft = 0; gameOver('Time ran out and the lanterns went dark.'); }
  }
  for (const pt of particles) { pt.life += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; }
  particles = particles.filter((p) => p.life < p.ttl);
  wrongMarks = wrongMarks.filter((m) => now - m.at < 750);
  popups = popups.filter((pp) => now - pp.at < pp.ttl);

  drawBackdrop(now);
  if (screen === 'title') drawTitle(now);
  else if (screen === 'map') drawMap(now);
  else if (screen === 'album') drawAlbum(now);
  else drawPlay(now);
  requestAnimationFrame(frame);
}

// ---------- input ----------
function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) / r.width) * W, y: ((ev.clientY - r.top) / r.height) * H };
}
canvas.addEventListener('pointermove', (ev) => { hover = toGame(ev); mouse = hover; });
canvas.addEventListener('pointerdown', (ev) => {
  const { x, y } = toGame(ev);
  mouse = { x, y };
  const b = [...buttons].reverse().find((bb) => x >= bb.x && x <= bb.x + bb.w && y >= bb.y && y <= bb.y + bb.h);
  if (b) { b.action(); return; }
  panelClick(x, y, performance.now());
});
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Shift') shiftDown = true;
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); say(isMuted() ? 'Sound off' : 'Sound on'); return; }
  if (k === 'n') { setZen(!zen); return; }
  if (k === 'a' && screen !== 'play') { screen = 'album'; focusIdx = 0; return; }
  if (screen === 'play') {
    if (k === 'h') useHint(performance.now());
    else if (k === 'z' || k === 'l') { magOn = !magOn; sfx.click(); say(magOn ? 'Magnifier on — both panels zoom together' : 'Magnifier off'); }
    else if (k === 'p' || k === 'escape') { overlay = overlay === 'pause' ? null : (overlay || 'pause'); focusIdx = 0; }
    else if (k === 'r' && !overlay) { if (mode === 'daily') startDaily(); else startLevel(levelIndex, true); }
  }
  if (['arrowright', 'arrowdown', 'arrowleft', 'arrowup', 'tab'].includes(k)) {
    ev.preventDefault();
    const dir = (k === 'arrowright' || k === 'arrowdown' || k === 'tab') ? 1 : -1;
    if (buttons.length) focusIdx = (focusIdx + dir + buttons.length) % buttons.length;
  } else if (k === 'enter' || k === ' ') {
    ev.preventDefault();
    if ((screen !== 'play' || overlay) && buttons[focusIdx]) buttons[focusIdx].action();
    else if (screen === 'title') startLevel(0);
  } else if (screen === 'map' && /^[1-9]$/.test(k)) {
    const i = Number(k) - 1;
    if (i < progress.unlocked) startLevel(i);
  }
});
window.addEventListener('keyup', (ev) => { if (ev.key === 'Shift') shiftDown = false; });

// ---------- shot setups (deterministic mid-game states for screenshots) ----------
function setupShot() {
  if (!shot) { setStatus('READY title'); return; }
  if (shot === 'title') { screen = 'title'; setStatus('READY title'); return; }
  if (shot === 'map' || shot === 'album') {
    progress.unlocked = 12;
    progress.stars = { 0: 3, 1: 3, 2: 2, 3: 3, 4: 2, 5: 2, 6: 1, 7: 2 };
    progress.ach = { 'first-find': true, 'streak-3': true, 'no-hint': true, 'three-stars': true, magnifier: true, zen: true };
    screen = shot; setStatus('READY ' + shot); return;
  }
  if (shot === 'complete') {
    startLevel(3);
    twin.diffs.forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
    timeLeft = 52; mistakes = 1; hintsUsed = 1; score = 2150; totalScore = 0; bestStreak = 5;
    completeLevel();
    return;
  }
  if (shot === 'garden') {
    // Zen mode in the Glasshouse: staged hint narrowed to stage 2, combo lit.
    zen = true;
    startLevel(2);
    twin.diffs.slice(0, 2).forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
    timeLeft = 96; score = 700; streak = 2; mistakes = 0; hintsLeft = 2; hintsUsed = 1;
    const last = twin.diffs[1];
    for (const p of PANELS) addPopup(p.x + last.x, p.y + last.y - last.r - 16, '+350', '#ffb84d');
    const next = twin.diffs.slice(2).find((d) => d.x > 110 && d.x < PANEL_W - 110 && d.y > 110 && d.y < PANEL_H - 110) || twin.diffs[2];
    hintRing = { id: next.id, x: next.x, y: next.y, stage: 1, until: performance.now() + 600000 };
    say('🌿 Zen · hint narrowed 2/3 — press H to tighten again');
    messageUntil = performance.now() + 600000;
    setStatus('READY play'); return;
  }
  // play (cover): Night Market, 3 of 8 found with mint rings + check badges,
  // Ember combo meter lit, +450 popups rising, one cracked heart, and the
  // magnifier lens open over an unfound difference on both panels.
  startLevel(5);
  twin.diffs.slice(0, 3).forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
  timeLeft = 78; score = 1400; streak = 3; mistakes = 1; hintsLeft = 1; hintsUsed = 1;
  crackedHeart = 4; heartShakeAt = performance.now() - 900;
  const last = twin.diffs[2];
  for (const p of PANELS) addPopup(p.x + last.x, p.y + last.y - last.r - 16, '+450', '#ffb84d', true);
  addPopup(W / 2, 150, '🔥 Ember combo ×3!', '#ffb84d', true);
  const target = twin.diffs.slice(3).find((d) => d.x > 140 && d.x < PANEL_W - 160 && d.y > 140 && d.y < PANEL_H - 160) || twin.diffs[3];
  magOn = true;
  mouse = { x: PANELS[1].x + target.x, y: PANELS[1].y + target.y };
  say('🔎 Magnifier on — both panels zoom together (Z)');
  messageUntil = performance.now() + 600000;
  setStatus('READY play');
}
setupShot();
requestAnimationFrame(frame);
