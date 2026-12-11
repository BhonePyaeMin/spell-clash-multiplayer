// Tiny synthesized sound-effect engine (no audio assets needed).
let ctx = null; let master = null; let volume = 0.6;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }
function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0, delay = 0) {
  const c = ensure(); if (!c) return; const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, hp = 800, delay = 0) {
  const c = ensure(); if (!c) return; const t = c.currentTime + delay;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(); s.buffer = buf; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = c.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
export const sfx = {
  unlock: ensure,
  click: () => tone(520, 0.08, 'triangle', 0.25),
  tick: () => tone(900, 0.05, 'square', 0.12),
  dice: () => { for (let i = 0; i < 7; i++) noise(0.05, 0.25, 1500, i * 0.07); },
  diceLand: () => tone(180, 0.18, 'triangle', 0.4, -80),
  swing: () => noise(0.18, 0.22, 1800),
  throw: () => { noise(0.1, 0.15, 2500); tone(400, 0.12, 'sine', 0.12, 300); },
  shoot: () => { tone(220, 0.15, 'sawtooth', 0.15, 600); noise(0.08, 0.12, 3000); },
  hit: () => { tone(160, 0.14, 'square', 0.3, -90); noise(0.1, 0.3, 500); },
  block: () => { tone(900, 0.12, 'square', 0.2, -300); tone(1400, 0.08, 'triangle', 0.15); },
  hurt: () => tone(260, 0.25, 'sawtooth', 0.25, -150),
  dodge: () => noise(0.22, 0.15, 400),
  equip: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.25, 0, i * 0.07)),
  funny: () => { tone(300, 0.12, 'square', 0.25, 200); tone(500, 0.12, 'square', 0.25, -250, 0.12); tone(250, 0.2, 'square', 0.25, 300, 0.24); },
  wrong: () => { tone(150, 0.35, 'sawtooth', 0.3, -60); },
  treasure: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.25, 0, i * 0.08)),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.3, 0, i * 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.2, 0, i * 0.16)),
  notify: () => tone(700, 0.1, 'sine', 0.2),
};
