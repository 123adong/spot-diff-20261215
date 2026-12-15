// The Twin Lanterns v2 — spot-the-difference across six painted places.
// Twelve scenes (harbour, market, glasshouse, station, snow village, night
// market — each visited twice), a synced dual-panel magnifier, achievements,
// a daily challenge and letter grades. Click either picture on a difference.
import { LEVELS, SCENE_LABEL, PANEL_W, PANEL_H, makeTwin, hitDiff, findPoints, starsFor, gradeFor, fmtTime, SCORE, hashSeed, dailySpec, ACHIEVEMENTS } from './logic.js';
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

let screen = 'title'; // title | map | play
let overlay = null;   // null | pause | help | complete | gameover
let levelIndex = 0, twin = null, seed = baseSeed, mode = 'voyage'; // voyage | daily
let levelTime = 120, levelTitle = '', levelSub = '';
let timeLeft = 0, score = 0, totalScore = 0, streak = 0, bestStreak = 0, mistakes = 0, hintsLeft = 0, hintsUsed = 0;
let message = '', messageUntil = 0, lastTickSec = -1, shakeUntil = 0;
let particles = [], wrongMarks = [], hintRing = null, foundAt = new Map(), revealAll = false;
let buttons = [], focusIdx = 0, hover = null, completeInfo = null, loseReason = '';
let magOn = false, shiftDown = false, mouse = { x: W / 2, y: H / 2 };
let toast = null, newlyEarned = [];
let progress = loadProgress();

function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem('twin-lanterns-v2') || '{}');
    return { unlocked: p.unlocked || 1, stars: p.stars || {}, best: p.best || 0, ach: p.ach || {}, dailyDone: p.dailyDone || '' };
  } catch { return { unlocked: 1, stars: {}, best: 0, ach: {}, dailyDone: '' }; }
}
function saveProgress() { try { localStorage.setItem('twin-lanterns-v2', JSON.stringify(progress)); } catch { /* private mode */ } }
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
  overlay = null; screen = 'play'; completeInfo = null; lastTickSec = -1; newlyEarned = [];
}
function say(s, ms = 3400) { message = s; messageUntil = performance.now() + ms; }

function markFound(d, now) {
  d.found = true; foundAt.set(d.id, now);
  const pts = findPoints(streak); streak++; bestStreak = Math.max(bestStreak, streak);
  score += pts;
  for (const p of PANELS) burst(p.x + d.x, p.y + d.y);
  sfx.find(streak);
  earn('first-find');
  if (streak >= 3) earn('streak-3');
  if (streak >= 6) earn('streak-6');
  if (magActive()) earn('magnifier');
  say(`Found! ${d.label}  +${pts}${streak >= 2 ? `  ·  streak ×${streak}` : ''}   ·   ${remaining()} remaining`);
  if (remaining() === 0) completeLevel();
}
function burst(x, y) {
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, v = 46 + Math.random() * 170;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 66, life: 0, ttl: 0.55 + Math.random() * 0.55, r: 2 + Math.random() * 3.6, c: ['#ffd166', '#ffe9a8', '#ff8fab', '#7bf1d3'][i % 4] });
  }
}
function completeLevel() {
  const timeBonus = Math.ceil(timeLeft) * SCORE.timePerSec;
  score += timeBonus; totalScore += score;
  const stars = starsFor({ mistakes, hintsUsed, timeLeft, timeTotal: levelTime });
  const grade = gradeFor({ mistakes, hintsUsed, timeLeft, timeTotal: levelTime, diffs: twin.diffs.length });
  const accuracy = Math.round((twin.diffs.length / Math.max(1, twin.diffs.length + mistakes)) * 100);
  completeInfo = { timeBonus, stars, grade, accuracy, score, timeLeft: Math.ceil(timeLeft) };
  if (mode === 'voyage') {
    progress.stars[levelIndex] = Math.max(progress.stars[levelIndex] || 0, stars);
    progress.unlocked = Math.min(LEVELS.length, Math.max(progress.unlocked, levelIndex + 2));
    progress.best = Math.max(progress.best, totalScore);
    const done = Object.keys(progress.stars).length;
    if (done >= 6) earn('half-voyage');
    if (done >= LEVELS.length) earn('full-voyage');
  } else {
    progress.dailyDone = dailySpec().key;
    earn('daily');
  }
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
  if (hintsLeft <= 0) { say('No hints left — try the magnifier (Z)!'); sfx.wrong(); return; }
  const open = twin.diffs.filter((d) => !d.found);
  if (!open.length) return;
  const d = open[Math.floor(Math.random() * open.length)];
  hintsLeft--; hintsUsed++; score = Math.max(0, score + SCORE.hint); streak = 0;
  hintRing = { x: d.x, y: d.y, until: now + 2600 };
  sfx.hint();
  say(`Hint ring: look ${d.y < PANEL_H / 3 ? 'high' : d.y > (PANEL_H * 2) / 3 ? 'low' : 'mid-scene'}, ${d.x < PANEL_W / 3 ? 'left' : d.x > (PANEL_W * 2) / 3 ? 'right' : 'centre'}  (${SCORE.hint})`);
}
function panelClick(mx, my, now) {
  if (screen !== 'play' || overlay) return;
  for (let pi = 0; pi < 2; pi++) {
    const p = PANELS[pi];
    if (mx >= p.x && mx <= p.x + PANEL_W && my >= p.y && my <= p.y + PANEL_H) {
      const d = hitDiff(twin.diffs, mx - p.x, my - p.y);
      if (d) markFound(d, now);
      else {
        mistakes++; streak = 0; score = Math.max(0, score + SCORE.misclick);
        timeLeft = Math.max(0, timeLeft - SCORE.wrongTime);
        wrongMarks.push({ x: mx, y: my, at: now });
        shakeUntil = now + 260; sfx.wrong();
        say(mistakes >= 5 ? 'The lanterns gutter out…' : `Not there! ${SCORE.misclick} pts, −${SCORE.wrongTime}s · ${5 - mistakes} hearts left`);
        if (mistakes >= 5) gameOver('Five wrong guesses snuffed the lanterns.');
        else if (timeLeft <= 0) gameOver('The penalty ate the last of the light.');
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
    const pulse = 60 + Math.sin(t * 0.012) * 10;
    const hx = Math.max(66, Math.min(PANEL_W - 66, hintRing.x));
    const hy = Math.max(66, Math.min(PANEL_H - 66, hintRing.y));
    for (const p of PANELS) {
      ctx.beginPath(); ctx.arc(p.x + hx, p.y + hy, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 3.6; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
      text('?', p.x + hx, p.y + hy - pulse - 11, 25, '#ffd166');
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
}
function drawHUD(t) {
  text(`✦ ${levelTitle}`, 28, 40, 22.5, '#ffe9a8', 'left');
  text(levelSub, 28, 68, 15.5, 'rgba(255,243,214,0.75)', 'left', 400, 'Verdana, sans-serif');
  pill(438, 22, 404, 58, 'rgba(18,14,42,0.88)', '#ffd166');
  text(`Found ${foundCount()} / ${twin.diffs.length}`, 548, 52, 27, '#7bf1d3');
  text(`·  ${remaining()} remaining`, 716, 52, 24, remaining() <= 2 ? '#ffd166' : '#fff3d6');
  twin.diffs.forEach((d, i) => {
    const x = 640 - (twin.diffs.length - 1) * 11 + i * 22;
    ctx.beginPath(); ctx.arc(x, 94, 6.4, 0, Math.PI * 2);
    ctx.fillStyle = d.found ? '#12b886' : 'rgba(255,243,214,0.25)'; ctx.fill();
    ctx.strokeStyle = d.found ? '#7bf1d3' : 'rgba(255,226,160,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (d.found) text('✓', x, 94.5, 10, '#ffffff');
  });
  text(`Score ${overlay === 'complete' ? totalScore : score + totalScore}`, 1252, 38, 22, '#fff3d6', 'right');
  let hearts = '';
  for (let i = 0; i < 5; i++) hearts += i < 5 - mistakes ? '♥' : '♡';
  text(hearts, 1252, 66, 21, mistakes >= 4 ? '#ff5964' : '#ff8fab', 'right', 700, 'Verdana, sans-serif');
  const frac = Math.max(0, timeLeft / levelTime);
  pill(24, 86, 380, 13, 'rgba(255,243,214,0.16)');
  if (frac > 0) { rr(24, 86, Math.max(13, 380 * frac), 13, 6.5); ctx.fillStyle = frac < 0.2 ? '#ff5964' : frac < 0.45 ? '#ffb84d' : '#7bf1d3'; ctx.fill(); }
  text(`⏱ ${fmtTime(timeLeft)}`, 416, 93, 17, frac < 0.2 && Math.sin(t * 0.02) > 0 ? '#ff5964' : '#fff3d6', 'left', 700, 'Verdana, sans-serif');
  text(streak >= 2 ? `🔥 streak ×${streak} (+${findPoints(streak)} next)` : `streak ×${streak}`, 876, 93, 15.5, streak >= 2 ? '#ffd166' : 'rgba(255,243,214,0.55)', 'left', 700, 'Verdana, sans-serif');
}
function drawBottomBar(t) {
  pill(24, 620, 1232, 84, 'rgba(18,14,42,0.78)', 'rgba(255,226,160,0.4)');
  button(38, 638, 138, 48, `💡 Hint (${hintsLeft}) H`, () => useHint(performance.now()), { size: 16.5 });
  button(186, 638, 168, 48, magOn ? '🔎 Lens ON  Z' : '🔎 Lens  Z', () => { magOn = !magOn; sfx.click(); say(magOn ? 'Magnifier on — both panels zoom together. Click through the lens!' : 'Magnifier off'); }, { size: 16.5, active: magOn });
  button(364, 638, 118, 48, '⏸ Pause  P', () => { overlay = 'pause'; focusIdx = 0; sfx.click(); }, { size: 16.5 });
  button(492, 638, 132, 48, '↻ Restart  R', () => { sfx.click(); if (mode === 'daily') startDaily(); else startLevel(levelIndex, true); }, { size: 16.5 });
  button(634, 638, 104, 48, '🗺 Map', () => { sfx.click(); screen = 'map'; overlay = null; focusIdx = 0; }, { size: 16.5 });
  button(748, 638, 124, 48, isMuted() ? '🔇 Sound  M' : '🔊 Sound  M', () => { toggleMute(); }, { size: 16.5 });
  const msg = t < messageUntil ? message : 'Click a difference — Z for the magnifier.';
  text(msg, 1064, 646, 15.5, '#ffe9a8', 'center', 600, 'Verdana, sans-serif');
  text('Mouse mark · Z / Shift lens · H hint · P pause · R restart', 1064, 674, 13, 'rgba(255,243,214,0.65)', 'center', 400, 'Verdana, sans-serif');
  text('Arrow keys + Enter work in menus', 1064, 693, 12.5, 'rgba(255,243,214,0.5)', 'center', 400, 'Verdana, sans-serif');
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
  pill(PANELS[0].x + 14, PANELS[0].y + PANEL_H - 44, 118, 30, 'rgba(18,14,42,0.72)');
  text('◐ ORIGINAL', PANELS[0].x + 73, PANELS[0].y + PANEL_H - 28, 14.5, '#ffe9a8', 'center', 700, 'Verdana, sans-serif');
  pill(PANELS[1].x + PANEL_W - 132, PANELS[1].y + PANEL_H - 44, 118, 30, 'rgba(18,14,42,0.72)');
  text('TWIN ◑', PANELS[1].x + PANEL_W - 73, PANELS[1].y + PANEL_H - 28, 14.5, '#7bf1d3', 'center', 700, 'Verdana, sans-serif');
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
      `Find: +${SCORE.find} pts (+streak bonus)   ·   Wrong click: ${SCORE.misclick} pts, −${SCORE.wrongTime}s, one heart`,
      `Hint (H): −${-SCORE.hint} pts, circles the neighbourhood   ·   Finish: +${SCORE.timePerSec} per second left`,
      'Twelve scenes, six places, plus a daily twin. Earn stars, grades',
      'and achievements; five wrong guesses snuff the lanterns.',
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
      [`Time bonus (${completeInfo.timeLeft}s left)`, `+${completeInfo.timeBonus}`],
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
  pill(300, 552, 680, 46, 'rgba(18,14,42,0.9)', '#ffd166');
  text('12 scenes · 🔎 synced magnifier · 📅 daily twin · stars, grades & achievements', W / 2, 576, 17.5, '#7bf1d3', 'center', 600, 'Verdana, sans-serif');
  button(268, 614, 180, 56, '▶  Play', () => { sfx.click(); startLevel(Math.min(progress.unlocked - 1, LEVELS.length - 1)); }, { primary: true, size: 23 });
  button(462, 614, 196, 56, '🗺  Level map', () => { sfx.click(); screen = 'map'; focusIdx = 0; }, { size: 20 });
  const dailyDone = progress.dailyDone === dailySpec().key;
  button(672, 614, 196, 56, dailyDone ? '📅 Daily ✓' : '📅  Daily twin', () => { sfx.click(); startDaily(); }, { size: 20 });
  button(882, 614, 196, 56, '❓ How to play', () => { overlay = 'help'; focusIdx = 0; }, { size: 19 });
  // achievement shelf
  const earned = ACHIEVEMENTS.filter((a) => progress.ach[a.id]).length;
  text(`🏆 ${earned}/${ACHIEVEMENTS.length}`, 486, 694, 16, '#ffd166', 'center', 700, 'Verdana, sans-serif');
  ACHIEVEMENTS.forEach((a, i) => {
    ctx.globalAlpha = progress.ach[a.id] ? 1 : 0.3;
    text(a.icon, 536 + i * 26, 694, 16, '#fff3d6', 'center', 400, 'Verdana, sans-serif');
    ctx.globalAlpha = 1;
  });
  if (progress.best) text(`Best voyage: ${progress.best}`, 1156, 642, 15.5, 'rgba(255,243,214,0.85)', 'center', 600, 'Verdana, sans-serif');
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
  text('🗺 The Twin Lantern Voyage', W / 2, 66, 40, '#ffe9a8');
  text('Twelve scenes, six places — every card is a real preview of its painting', W / 2, 104, 17.5, 'rgba(255,243,214,0.85)', 'center', 400, 'Verdana, sans-serif');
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
  button(352, 652, 260, 50, '← Back to title', () => { screen = 'title'; focusIdx = 0; }, { size: 19 });
  button(632, 652, 260, 50, '📅 Daily twin', () => { sfx.click(); startDaily(); }, { size: 19 });
  void t;
}

// ---------- main loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  buttons = [];
  if (screen === 'play' && !overlay && !shot) {
    timeLeft -= dt;
    const sec = Math.ceil(timeLeft);
    if (sec !== lastTickSec) { lastTickSec = sec; if (sec <= 10 && sec > 0) sfx.tick(); }
    if (timeLeft <= 0) { timeLeft = 0; gameOver('Time ran out and the lanterns went dark.'); }
  }
  for (const pt of particles) { pt.life += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; }
  particles = particles.filter((p) => p.life < p.ttl);
  wrongMarks = wrongMarks.filter((m) => now - m.at < 750);

  drawBackdrop(now);
  if (screen === 'title') drawTitle(now);
  else if (screen === 'map') drawMap(now);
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
  if (shot === 'map') {
    progress.unlocked = 12;
    progress.stars = { 0: 3, 1: 3, 2: 2, 3: 3, 4: 2, 5: 2, 6: 1, 7: 2 };
    progress.ach = { 'first-find': true, 'streak-3': true, 'no-hint': true, 'three-stars': true, magnifier: true };
    screen = 'map'; setStatus('READY map'); return;
  }
  if (shot === 'complete') {
    startLevel(3);
    twin.diffs.forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
    timeLeft = 52; mistakes = 1; hintsUsed = 1; score = 2150; totalScore = 0; bestStreak = 5;
    completeLevel();
    return;
  }
  if (shot === 'garden') {
    startLevel(2);
    twin.diffs.slice(0, 2).forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
    timeLeft = 96; score = 700; streak = 2; mistakes = 0; hintsLeft = 2; hintsUsed = 1;
    const next = twin.diffs.slice(2).find((d) => d.x > 100 && d.x < PANEL_W - 100 && d.y > 100 && d.y < PANEL_H - 100) || twin.diffs[2];
    hintRing = { x: next.x, y: next.y, until: performance.now() + 600000 };
    say(`Found! ${twin.diffs[1].label} · ${remaining()} remaining`);
    messageUntil = performance.now() + 600000;
    setStatus('READY play'); return;
  }
  // play (cover): Night Market, 3 of 8 found, magnifier lens open over an
  // unfound difference so both panels zoom together in the screenshot.
  startLevel(5);
  twin.diffs.slice(0, 3).forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
  timeLeft = 78; score = 1400; streak = 3; mistakes = 1; hintsLeft = 1; hintsUsed = 1;
  const target = twin.diffs.slice(3).find((d) => d.x > 130 && d.x < PANEL_W - 150 && d.y > 130 && d.y < PANEL_H - 150) || twin.diffs[3];
  magOn = true;
  mouse = { x: PANELS[1].x + target.x, y: PANELS[1].y + target.y };
  say('🔎 Magnifier on — both panels zoom together (Z)');
  messageUntil = performance.now() + 600000;
  setStatus('READY play');
}
setupShot();
requestAnimationFrame(frame);
