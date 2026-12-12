// Tiny synthesized sound: no audio files, everything is oscillators.
// Footsteps alternate pitch, keys chime, doors grind, gargoyles drum
// when close, and the exit lands with a small chord.

let ctx = null;
let master = null;
let stepFlip = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.4, freq = 800, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  step() { stepFlip = !stepFlip; tone(stepFlip ? 210 : 175, 0.05, 'triangle', 0.10); },
  bump() { tone(82, 0.09, 'sine', 0.35, 55); noise(0.05, 0.12, 400); },
  key() { tone(1318, 0.12, 'sine', 0.4); tone(1975, 0.2, 'sine', 0.35, null, 0.07); },
  door() { noise(0.45, 0.5, 300); tone(98, 0.45, 'sawtooth', 0.16, 65); tone(784, 0.15, 'sine', 0.25, null, 0.4); },
  locked() { tone(196, 0.1, 'square', 0.18); tone(185, 0.14, 'square', 0.18, null, 0.1); },
  gem() { tone(1568, 0.1, 'sine', 0.3); tone(2093, 0.16, 'sine', 0.25, null, 0.05); },
  oil() { tone(523, 0.12, 'triangle', 0.3, 784); },
  chalk() { noise(0.08, 0.2, 2400); },
  flare() { noise(0.5, 0.35, 3200); tone(880, 0.4, 'sine', 0.2, 1760); },
  bomb() { noise(0.7, 0.9, 500); tone(60, 0.6, 'sine', 0.8, 32); },
  hurt() { tone(392, 0.18, 'sawtooth', 0.3, 196); noise(0.15, 0.3, 900); },
  drum() { tone(72, 0.14, 'sine', 0.5, 48); },
  portal() { tone(440, 0.35, 'sine', 0.3, 1320); tone(660, 0.35, 'sine', 0.2, 1980, 0.05); },
  spike() { noise(0.12, 0.4, 5000); tone(1175, 0.1, 'square', 0.15, 587); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.4, null, i * 0.11)); },
  click() { tone(660, 0.05, 'triangle', 0.2); },
};
