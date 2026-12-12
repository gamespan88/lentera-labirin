// audio.js — procedural WebAudio: footsteps, keys, flares, shadows, the win chime.
// No assets; the context only starts after a real user gesture.
let ctx = null;
export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}
function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
const SOUNDS = {
  step: () => tone(180 + Math.random() * 40, 0.05, 'triangle', 0.018),
  bump: () => tone(90, 0.08, 'square', 0.03),
  locked: () => { tone(140, 0.12, 'square', 0.05); tone(110, 0.16, 'square', 0.05, null, 0.1); },
  unlock: () => { tone(520, 0.1, 'triangle', 0.07); tone(780, 0.18, 'triangle', 0.07, null, 0.09); },
  key: () => { tone(880, 0.1, 'sine', 0.08); tone(1320, 0.22, 'sine', 0.08, null, 0.09); },
  oil: () => tone(420, 0.2, 'sine', 0.06, 640),
  chalk: () => tone(1200, 0.06, 'triangle', 0.035, 700),
  flare: () => tone(300, 0.5, 'sawtooth', 0.045, 1500),
  trap: () => tone(700, 0.18, 'sawtooth', 0.07, 160),
  shadow: () => tone(220, 0.45, 'sine', 0.1, 55),
  dark: () => tone(330, 0.9, 'sine', 0.08, 70),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.09, null, i * 0.13)),
};
export function playEvent(name) { if (ctx && SOUNDS[name]) SOUNDS[name](); }
