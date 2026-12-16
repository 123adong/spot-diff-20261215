// WebAudio oscillator SFX — no audio files. Mutable; created lazily on first user gesture.
let ac = null, muted = false;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }
function ctx() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
  if (ac && ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur, type = 'sine', vol = 0.16, delay = 0, slide = 0) {
  if (muted) return;
  const a = ctx(); if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
export const sfx = {
  click: () => tone(660, 0.07, 'triangle', 0.1),
  find: (streak = 0) => { const base = 740 + Math.min(streak, 6) * 60; tone(base, 0.16, 'sine', 0.18); tone(base * 1.5, 0.22, 'sine', 0.15, 0.07); tone(base * 2, 0.3, 'triangle', 0.1, 0.14); },
  wrong: () => tone(170, 0.22, 'sawtooth', 0.1, 0, -70),
  hint: () => { tone(1046, 0.14, 'sine', 0.12); tone(1568, 0.2, 'sine', 0.1, 0.1); },
  tick: () => tone(1180, 0.05, 'square', 0.045),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, i * 0.11)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.14, i * 0.15)),
  unlock: () => { tone(880, 0.14, 'triangle', 0.13); tone(1320, 0.24, 'triangle', 0.12, 0.09); },
  crack: () => { tone(320, 0.09, 'square', 0.07, 0, -190); tone(210, 0.14, 'sawtooth', 0.08, 0.05, -110); },
  combo: (tier = 0) => [660, 880, 1174].forEach((f, i) => tone(f + tier * 90, 0.16, 'triangle', 0.13, i * 0.06)),
  stamp: () => { tone(196, 0.12, 'sine', 0.2, 0, -60); tone(784, 0.2, 'triangle', 0.12, 0.09); },
};
