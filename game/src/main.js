// The Twin Lanterns — a spot-the-difference voyage through Lanternwick harbour.
// Two near-identical painted panels; find every difference before the lanterns dim.
import { LEVELS, PANEL_W, PANEL_H, makeTwin, hitDiff, findPoints, starsFor, fmtTime, SCORE, hashSeed } from './logic.js';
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
let levelIndex = 0, twin = null, seed = baseSeed;
let timeLeft = 0, score = 0, totalScore = 0, streak = 0, mistakes = 0, hintsLeft = 0, hintsUsed = 0;
let message = '', messageUntil = 0, lastTickSec = -1, shakeUntil = 0, startedAt = 0;
let particles = [], wrongMarks = [], hintRing = null, foundAt = new Map(), revealAll = false;
let buttons = [], focusIdx = 0, hover = null, completeInfo = null, loseReason = '';
let progress = loadProgress();

function loadProgress() {
  try { const p = JSON.parse(localStorage.getItem('twin-lanterns') || '{}'); return { unlocked: p.unlocked || 1, stars: p.stars || {}, best: p.best || 0 }; }
  catch { return { unlocked: 1, stars: {}, best: 0 }; }
}
function saveProgress() { try { localStorage.setItem('twin-lanterns', JSON.stringify(progress)); } catch { /* private mode */ } }
function setStatus(s) { statusEl.textContent = s; }
window.onerror = (msg) => { setStatus('ERROR ' + msg); };

const foundCount = () => twin.diffs.filter((d) => d.found).length;
const remaining = () => twin.diffs.length - foundCount();

function startLevel(i, keepTotal = false) {
  levelIndex = i;
  seed = baseSeed + i * 104729;
  twin = makeTwin(i, seed);
  timeLeft = LEVELS[i].time; score = 0; streak = 0; mistakes = 0;
  hintsLeft = LEVELS[i].hints; hintsUsed = 0;
  if (!keepTotal) totalScore = 0;
  particles = []; wrongMarks = []; hintRing = null; foundAt = new Map(); revealAll = false;
  overlay = null; screen = 'play'; completeInfo = null; lastTickSec = -1;
  say(`${LEVELS[i].name} — find ${twin.diffs.length} differences!`);
  setStatus(`READY play level ${i + 1}`);
}
function say(s, ms = 3400) { message = s; messageUntil = performance.now() + ms; }

function markFound(d, panelIdx, now) {
  d.found = true; foundAt.set(d.id, now);
  const pts = findPoints(streak); streak++;
  score += pts;
  for (const p of PANELS) burst(p.x + d.x, p.y + d.y);
  sfx.find(streak);
  say(`Found! ${d.label}  +${pts}   ·   ${remaining()} remaining`);
  if (remaining() === 0) completeLevel(now);
}
function burst(x, y) {
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 150;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, ttl: 0.55 + Math.random() * 0.5, r: 2 + Math.random() * 3.4, c: ['#ffd166', '#ffe9a8', '#ff8fab', '#7bf1d3'][i % 4] });
  }
}
function completeLevel(now) {
  const timeBonus = Math.ceil(timeLeft) * SCORE.timePerSec;
  score += timeBonus; totalScore += score;
  const stars = starsFor({ mistakes, hintsUsed, timeLeft, timeTotal: LEVELS[levelIndex].time });
  completeInfo = { timeBonus, stars, score, timeLeft: Math.ceil(timeLeft) };
  progress.stars[levelIndex] = Math.max(progress.stars[levelIndex] || 0, stars);
  progress.unlocked = Math.min(LEVELS.length, Math.max(progress.unlocked, levelIndex + 2));
  progress.best = Math.max(progress.best, totalScore);
  saveProgress();
  overlay = 'complete'; focusIdx = 0;
  sfx.win();
  for (let i = 0; i < 5; i++) burst(200 + i * 220, 180 + (i % 2) * 90);
  setStatus('READY complete');
  void now;
}
function gameOver(reason) {
  loseReason = reason; revealAll = true; overlay = 'gameover'; focusIdx = 0;
  sfx.lose(); setStatus('READY gameover');
}
function useHint(now) {
  if (overlay || screen !== 'play') return;
  if (hintsLeft <= 0) { say('No hints left — trust your eyes!'); sfx.wrong(); return; }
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
      const lx = mx - p.x, ly = my - p.y;
      const d = hitDiff(twin.diffs, lx, ly);
      if (d) markFound(d, pi, now);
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
  ctx.fillStyle = opts.primary ? (hov || focused ? '#ffb84d' : '#f49c2e') : (hov || focused ? 'rgba(255,226,160,0.30)' : 'rgba(24,20,48,0.72)');
  ctx.fill();
  ctx.strokeStyle = focused ? '#ffffff' : opts.primary ? '#ffe2a0' : 'rgba(255,226,160,0.65)';
  ctx.lineWidth = focused ? 3.4 : 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19, opts.primary ? '#3a2200' : '#fff3d6');
  buttons.push({ x, y, w, h, action, label });
}
function drawBackdrop(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#171233'); g.addColorStop(0.55, '#241a4d'); g.addColorStop(1, '#120e2a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // drifting harbour stars / fireflies
  for (let i = 0; i < 70; i++) {
    const x = (hashSeed('bg' + i) % W), y = (hashSeed('by' + i) % H);
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.001 + i * 1.7));
    ctx.fillStyle = `rgba(255,233,168,${tw * 0.7})`;
    ctx.beginPath(); ctx.arc(x, y, i % 7 === 0 ? 2.2 : 1.3, 0, Math.PI * 2); ctx.fill();
  }
  // string of paper lanterns across the top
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
function drawMarkers(t) {
  for (const d of twin.diffs) {
    if (!d.found && !revealAll) continue;
    for (const p of PANELS) {
      const x = p.x + d.x, y = p.y + d.y;
      const age = foundAt.has(d.id) ? Math.min(1, (t - foundAt.get(d.id)) / 380) : 1;
      const r = (d.r * 0.92) * (0.4 + 0.6 * (1 - Math.pow(1 - age, 3))) + Math.sin(t * 0.005 + d.id) * 1.6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = d.found ? '#7bf1d3' : '#ff5964'; ctx.lineWidth = 4.4; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r + 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = d.found ? 'rgba(123,241,211,0.4)' : 'rgba(255,89,100,0.45)'; ctx.lineWidth = 2.2; ctx.stroke();
      // check badge
      if (d.found) {
        ctx.beginPath(); ctx.arc(x + r * 0.72, y - r * 0.72, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#12b886'; ctx.fill(); ctx.strokeStyle = '#eafff6'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.8; ctx.lineCap = 'round'; ctx.beginPath();
        ctx.moveTo(x + r * 0.72 - 5, y - r * 0.72); ctx.lineTo(x + r * 0.72 - 1.4, y - r * 0.72 + 4); ctx.lineTo(x + r * 0.72 + 5.4, y - r * 0.72 - 4.4); ctx.stroke();
      }
    }
  }
  if (hintRing && t < hintRing.until) {
    const pulse = 58 + Math.sin(t * 0.012) * 10;
    const hx = Math.max(64, Math.min(PANEL_W - 64, hintRing.x));
    const hy = Math.max(64, Math.min(PANEL_H - 64, hintRing.y));
    for (const p of PANELS) {
      ctx.beginPath(); ctx.arc(p.x + hx, p.y + hy, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,209,102,0.95)'; ctx.lineWidth = 3.4; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
      text('?', p.x + hx, p.y + hy - pulse - 10, 24, '#ffd166');
    }
  }
  for (const m of wrongMarks) {
    const age = (t - m.at) / 700; if (age > 1) continue;
    ctx.strokeStyle = `rgba(255,89,100,${1 - age})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
    const r = 13 + age * 7;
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
  const lv = LEVELS[levelIndex];
  text(`✦ Level ${levelIndex + 1} · ${lv.name}`, 28, 40, 23, '#ffe9a8', 'left');
  text(lv.sub, 28, 68, 15.5, 'rgba(255,243,214,0.75)', 'left', 400, 'Verdana, sans-serif');
  // Big remaining counter — the heart of the HUD
  pill(438, 22, 404, 58, 'rgba(18,14,42,0.88)', '#ffd166');
  text(`Found ${foundCount()} / ${twin.diffs.length}`, 548, 52, 27, '#7bf1d3');
  text(`·  ${remaining()} remaining`, 716, 52, 24, remaining() <= 2 ? '#ffd166' : '#fff3d6');
  // progress dots
  twin.diffs.forEach((d, i) => {
    const x = 640 - (twin.diffs.length - 1) * 11 + i * 22;
    ctx.beginPath(); ctx.arc(x, 94, 6.4, 0, Math.PI * 2);
    ctx.fillStyle = d.found ? '#12b886' : 'rgba(255,243,214,0.25)'; ctx.fill();
    ctx.strokeStyle = d.found ? '#7bf1d3' : 'rgba(255,226,160,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (d.found) text('✓', x, 94.5, 10, '#ffffff');
  });
  // score + hearts + timer
  text(`Score ${overlay === 'complete' ? totalScore : score + totalScore}`, 1252, 38, 22, '#fff3d6', 'right');
  let hearts = '';
  for (let i = 0; i < 5; i++) hearts += i < 5 - mistakes ? '♥' : '♡';
  text(hearts, 1252, 66, 21, mistakes >= 4 ? '#ff5964' : '#ff8fab', 'right', 700, 'Verdana, sans-serif');
  // timer bar under panels' top edge, full width
  const frac = Math.max(0, timeLeft / lv.time);
  pill(24, 86, 380, 13, 'rgba(255,243,214,0.16)');
  if (frac > 0) { rr(24, 86, Math.max(13, 380 * frac), 13, 6.5); ctx.fillStyle = frac < 0.2 ? '#ff5964' : frac < 0.45 ? '#ffb84d' : '#7bf1d3'; ctx.fill(); }
  text(`⏱ ${fmtTime(timeLeft)}`, 416, 93, 17, frac < 0.2 && Math.sin(t * 0.02) > 0 ? '#ff5964' : '#fff3d6', 'left', 700, 'Verdana, sans-serif');
  text(`streak ×${streak}`, 876, 93, 15.5, streak >= 2 ? '#ffd166' : 'rgba(255,243,214,0.55)', 'left', 700, 'Verdana, sans-serif');
}
function drawBottomBar(t) {
  pill(24, 620, 1232, 84, 'rgba(18,14,42,0.78)', 'rgba(255,226,160,0.4)');
  button(40, 638, 152, 48, `💡 Hint (${hintsLeft})  H`, () => useHint(performance.now()), { size: 17 });
  button(204, 638, 122, 48, '⏸ Pause  P', () => { overlay = 'pause'; focusIdx = 0; sfx.click(); }, { size: 17 });
  button(338, 638, 140, 48, '↻ Restart  R', () => { sfx.click(); startLevel(levelIndex, true); }, { size: 17 });
  button(490, 638, 112, 48, '🗺 Map', () => { sfx.click(); screen = 'map'; overlay = null; focusIdx = 0; }, { size: 17 });
  button(614, 638, 138, 48, isMuted() ? '🔇 Sound  M' : '🔊 Sound  M', () => { toggleMute(); }, { size: 17 });
  const msg = t < messageUntil ? message : 'Click either picture where they differ.';
  text(msg, 1006, 646, 16, '#ffe9a8', 'center', 600, 'Verdana, sans-serif');
  text('Mouse mark · H hint · P pause · M mute · R restart', 1006, 674, 13.5, 'rgba(255,243,214,0.65)', 'center', 400, 'Verdana, sans-serif');
  text('Arrow keys + Enter work in menus', 1006, 693, 12.5, 'rgba(255,243,214,0.5)', 'center', 400, 'Verdana, sans-serif');
}
function drawPlay(t) {
  ctx.save();
  if (t < shakeUntil) ctx.translate(Math.sin(t * 0.09) * 5, Math.cos(t * 0.11) * 3);
  drawPanel(ctx, PANELS[0].x, PANELS[0].y, LEVELS[levelIndex], twin.left, t, seed);
  drawPanel(ctx, PANELS[1].x, PANELS[1].y, LEVELS[levelIndex], twin.right, t, seed);
  // panel captions
  pill(PANELS[0].x + 14, PANELS[0].y + PANEL_H - 44, 118, 30, 'rgba(18,14,42,0.72)');
  text('◐ ORIGINAL', PANELS[0].x + 73, PANELS[0].y + PANEL_H - 28, 14.5, '#ffe9a8', 'center', 700, 'Verdana, sans-serif');
  pill(PANELS[1].x + PANEL_W - 132, PANELS[1].y + PANEL_H - 44, 118, 30, 'rgba(18,14,42,0.72)');
  text('TWIN ◑', PANELS[1].x + PANEL_W - 73, PANELS[1].y + PANEL_H - 28, 14.5, '#7bf1d3', 'center', 700, 'Verdana, sans-serif');
  drawMarkers(t);
  ctx.restore();
  drawHUD(t);
  drawBottomBar(t);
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
    text('The harbour holds its breath…', W / 2, y + 104, 17, 'rgba(255,243,214,0.8)', 'center', 400, 'Verdana, sans-serif');
    button(x + 90, y + 140, 280, 54, '▶ Resume  (P)', () => { overlay = null; }, { primary: true, size: 21 });
    button(x + 90, y + 208, 280, 54, '↻ Restart level', () => startLevel(levelIndex, true), { size: 20 });
    button(x + 90, y + 276, 280, 54, '🗺 Level map', () => { screen = 'map'; overlay = null; focusIdx = 0; }, { size: 20 });
  } else if (overlay === 'help') {
    const { x, y } = dimPanel(720, 500);
    text('How to play', W / 2, y + 52, 38, '#ffe9a8');
    const lines = [
      'Two pictures of Lanternwick harbour — almost identical.',
      'Click either picture on anything that differs: vanished,',
      'recoloured, resized, moved or flipped. A ring marks each find.',
      '',
      `Find: +${SCORE.find} pts (+streak bonus)   ·   Wrong click: ${SCORE.misclick} pts, −${SCORE.wrongTime}s, one heart`,
      `Hint (H): −${-SCORE.hint} pts, circles the neighbourhood   ·   Finish: +${SCORE.timePerSec} per second left`,
      'Five wrong guesses or an empty timer snuffs the lanterns.',
      'Eight scenes, dawn to starlight — later twins hide subtler secrets.',
    ];
    lines.forEach((l, i) => text(l, W / 2, y + 112 + i * 33, 18.5, '#fff3d6', 'center', 400, 'Verdana, sans-serif'));
    button(x + 220, y + 416, 280, 54, 'Got it!', () => { overlay = null; }, { primary: true, size: 21 });
  } else if (overlay === 'complete') {
    const { x, y } = dimPanel(560, 470);
    text('✦ Level complete! ✦', W / 2, y + 56, 38, '#ffe9a8');
    for (let i = 0; i < 3; i++) text(i < completeInfo.stars ? '★' : '☆', W / 2 - 52 + i * 52, y + 116, 52, i < completeInfo.stars ? '#ffd166' : 'rgba(255,243,214,0.35)');
    const rows = [
      [`Differences found`, `${twin.diffs.length} / ${twin.diffs.length}  ·  0 remaining`],
      [`Time bonus (${completeInfo.timeLeft}s left)`, `+${completeInfo.timeBonus}`],
      [`Mistakes / hints`, `${mistakes} / ${hintsUsed}`],
      [`Level score`, `${completeInfo.score}`],
      [`Voyage total`, `${totalScore}`],
    ];
    rows.forEach(([a, b], i) => {
      text(a, x + 64, y + 176 + i * 36, 18.5, 'rgba(255,243,214,0.85)', 'left', 400, 'Verdana, sans-serif');
      text(b, x + 496, y + 176 + i * 36, 18.5, '#7bf1d3', 'right', 700, 'Verdana, sans-serif');
    });
    const last = levelIndex >= LEVELS.length - 1;
    button(x + 60, y + 378, 200, 54, '🗺 Map', () => { screen = 'map'; overlay = null; focusIdx = 0; }, { size: 20 });
    button(x + 280, y + 378, 220, 54, last ? '✦ Play again' : 'Next scene ▶', () => startLevel(last ? 0 : levelIndex + 1, !last), { primary: true, size: 20 });
  } else if (overlay === 'gameover') {
    const { x, y } = dimPanel(560, 430);
    text('🕯 The lanterns dim…', W / 2, y + 58, 36, '#ff8fab');
    text(loseReason, W / 2, y + 106, 17.5, '#fff3d6', 'center', 400, 'Verdana, sans-serif');
    text(`You found ${foundCount()} of ${twin.diffs.length} — ${remaining()} still hiding`, W / 2, y + 142, 19, '#ffd166', 'center', 600, 'Verdana, sans-serif');
    text('(the red rings behind this card show where they were)', W / 2, y + 172, 14.5, 'rgba(255,243,214,0.65)', 'center', 400, 'Verdana, sans-serif');
    text(`Score ${score}   ·   Best voyage ${progress.best}`, W / 2, y + 216, 19, '#7bf1d3', 'center', 700, 'Verdana, sans-serif');
    button(x + 60, y + 320, 200, 54, '🗺 Map', () => { screen = 'map'; overlay = null; focusIdx = 0; }, { size: 20 });
    button(x + 280, y + 320, 220, 54, '↻ Try again', () => startLevel(levelIndex, true), { primary: true, size: 20 });
  }
  void t;
}
function drawTitle(t) {
  // Live twin preview behind the title card: level 1 scene, three rings already found.
  const preview = drawTitle.preview || (drawTitle.preview = makeTwin(3, baseSeed + 3 * 104729));
  drawPanel(ctx, PANELS[0].x, 150, LEVELS[3], preview.left, t, baseSeed);
  drawPanel(ctx, PANELS[1].x, 150, LEVELS[3], preview.right, t, baseSeed);
  ctx.fillStyle = 'rgba(12,9,34,0.45)'; ctx.fillRect(0, 0, W, H);
  preview.diffs.slice(0, 3).forEach((d) => {
    for (const p of PANELS) {
      ctx.beginPath(); ctx.arc(p.x + d.x, 150 + d.y, d.r * 0.92, 0, Math.PI * 2);
      ctx.strokeStyle = '#7bf1d3'; ctx.lineWidth = 4; ctx.stroke();
    }
  });
  text('✦ THE TWIN LANTERNS ✦', W / 2, 84, 58, '#ffe9a8');
  text('A spot-the-difference voyage through Lanternwick harbour', W / 2, 128, 21, '#fff3d6', 'center', 400);
  pill(340, 560, 600, 46, 'rgba(18,14,42,0.88)', '#ffd166');
  text('Two pictures · a handful of secrets · one ticking lantern', W / 2, 584, 18.5, '#7bf1d3', 'center', 600, 'Verdana, sans-serif');
  button(430, 622, 190, 56, '▶  Play', () => { sfx.click(); startLevel(Math.min(progress.unlocked - 1, LEVELS.length - 1)); }, { primary: true, size: 23 });
  button(640, 622, 210, 56, '🗺  Level map', () => { sfx.click(); screen = 'map'; focusIdx = 0; }, { size: 21 });
  button(1050, 622, 190, 56, '❓ How to play', () => { overlay = 'help'; focusIdx = 0; }, { size: 19 });
  if (progress.best) text(`Best voyage score: ${progress.best}`, 150, 650, 16, 'rgba(255,243,214,0.8)', 'center', 600, 'Verdana, sans-serif');
  if (overlay === 'help') drawOverlay(t);
}
function drawMap(t) {
  text('🗺 The Lanternwick Voyage', W / 2, 78, 42, '#ffe9a8');
  text('Eight scenes from dawn to starlight — each twin hides more, subtler secrets', W / 2, 118, 18, 'rgba(255,243,214,0.85)', 'center', 400, 'Verdana, sans-serif');
  // winding path
  const nodes = LEVELS.map((lv, i) => ({ x: 170 + i * 134, y: 330 + Math.sin(i * 1.25) * 105, lv }));
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.beginPath();
  nodes.forEach((n, i) => (i ? ctx.lineTo(n.x, n.y) : ctx.moveTo(n.x, n.y))); ctx.stroke(); ctx.setLineDash([]);
  nodes.forEach((n, i) => {
    const locked = i >= progress.unlocked;
    const stars = progress.stars[i] || 0;
    ctx.beginPath(); ctx.arc(n.x, n.y, 47, 0, Math.PI * 2);
    ctx.fillStyle = locked ? 'rgba(40,36,70,0.92)' : 'rgba(28,22,64,0.95)'; ctx.fill();
    ctx.strokeStyle = locked ? 'rgba(255,243,214,0.3)' : '#ffd166'; ctx.lineWidth = 3.4; ctx.stroke();
    text(locked ? '🔒' : `${i + 1}`, n.x, n.y - 8, locked ? 30 : 36, locked ? '#8a86a8' : '#ffe9a8');
    text(locked ? '· · ·' : '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars), n.x, n.y + 24, 17, '#ffd166');
    text(n.lv.name, n.x, n.y + 72, 15.5, locked ? 'rgba(255,243,214,0.4)' : '#fff3d6');
    text(`${n.lv.diffs} differences · ${fmtTime(n.lv.time)}`, n.x, n.y + 94, 13.5, 'rgba(255,243,214,0.6)', 'center', 400, 'Verdana, sans-serif');
    if (!locked) buttons.push({ x: n.x - 52, y: n.y - 52, w: 104, h: 104, action: () => { sfx.unlock(); startLevel(i); }, label: n.lv.name });
  });
  button(500, 622, 280, 54, '← Back to title', () => { screen = 'title'; focusIdx = 0; }, { size: 20 });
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
    if (timeLeft <= 0) { timeLeft = 0; gameOver('Time ran out and the harbour went dark.'); }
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
canvas.addEventListener('pointermove', (ev) => { hover = toGame(ev); });
canvas.addEventListener('pointerdown', (ev) => {
  const { x, y } = toGame(ev);
  const b = [...buttons].reverse().find((bb) => x >= bb.x && x <= bb.x + bb.w && y >= bb.y && y <= bb.y + bb.h);
  if (b) { b.action(); return; }
  panelClick(x, y, performance.now());
});
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { toggleMute(); say(isMuted() ? 'Sound off' : 'Sound on'); return; }
  if (screen === 'play') {
    if (k === 'h') useHint(performance.now());
    else if (k === 'p' || k === 'escape') { overlay = overlay === 'pause' ? null : (overlay || 'pause'); focusIdx = 0; }
    else if (k === 'r' && !overlay) startLevel(levelIndex, true);
  }
  if (['arrowright', 'arrowdown', 'arrowleft', 'arrowup', 'tab'].includes(k)) {
    ev.preventDefault();
    const dir = (k === 'arrowright' || k === 'arrowdown' || k === 'tab') ? 1 : -1;
    if (buttons.length) focusIdx = (focusIdx + dir + buttons.length) % buttons.length;
  } else if (k === 'enter' || k === ' ') {
    ev.preventDefault();
    if ((screen !== 'play' || overlay) && buttons[focusIdx]) buttons[focusIdx].action();
    else if (screen === 'title') startLevel(0);
  } else if (screen === 'map' && /^[1-8]$/.test(k)) {
    const i = Number(k) - 1;
    if (i < progress.unlocked) startLevel(i);
  }
});

// ---------- shot setups (deterministic mid-game states for screenshots) ----------
function setupShot() {
  if (!shot) { setStatus('READY title'); return; }
  if (shot === 'title') { screen = 'title'; setStatus('READY title'); return; }
  if (shot === 'map') { progress.unlocked = 8; progress.stars = { 0: 3, 1: 3, 2: 2, 3: 2, 4: 1 }; screen = 'map'; setStatus('READY map'); return; }
  if (shot === 'complete') {
    startLevel(2);
    twin.diffs.forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
    timeLeft = 47; mistakes = 1; hintsUsed = 1; score = 1850; totalScore = 0;
    completeLevel(performance.now());
    return;
  }
  // play (cover): Festival at Sunset, 3 of 7 found, 4 remaining, hint ring showing.
  // night: Moonlit Docks, 2 of 8 found. level2: Market Morning, 2 of 6 found.
  const cfg = { play: [3, 3, 74, 1250], night: [4, 2, 82, 800], level2: [1, 2, 96, 700] }[shot] || [3, 3, 74, 1250];
  startLevel(cfg[0]);
  twin.diffs.slice(0, cfg[1]).forEach((d) => { d.found = true; foundAt.set(d.id, performance.now() - 900); });
  timeLeft = cfg[2]; score = cfg[3]; streak = cfg[1]; mistakes = 1; hintsLeft = LEVELS[cfg[0]].hints - 1; hintsUsed = 1;
  const next = twin.diffs.slice(cfg[1]).find((d) => d.x > 90 && d.x < PANEL_W - 90 && d.y > 90 && d.y < PANEL_H - 90) || twin.diffs[cfg[1]];
  hintRing = { x: next.x, y: next.y, until: performance.now() + 600000 };
  say(`Found! ${twin.diffs[cfg[1] - 1].label} · ${remaining()} remaining`);
  messageUntil = performance.now() + 600000;
  setStatus('READY play');
}
setupShot();
requestAnimationFrame(frame);
