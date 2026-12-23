// audio.js — WebAudio engine hum and item jingles, synthesized live.
// No audio assets; starts on the first user gesture, M mutes.

let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (engineGain) engineGain.gain.value = 0;
  return muted;
}

export function updateEngine(speedKmh, racing) {
  if (!ctx || !engineOsc) return;
  const target = muted || !racing ? 0 : 0.028 + Math.min(0.03, speedKmh / 6000);
  engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.09);
  engineOsc.frequency.setTargetAtTime(58 + speedKmh * 1.55, ctx.currentTime, 0.07);
}

function blip(freq, at, dur, type = 'square', vol = 0.06) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, ctx.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.02);
}

export function playJingle(kind) {
  if (!ctx || muted) return;
  if (kind === 'pickup') { blip(880, 0, 0.12); blip(1320, 0.09, 0.16); }
  else if (kind === 'boost') { blip(392, 0, 0.14, 'sawtooth'); blip(587, 0.08, 0.14, 'sawtooth'); blip(880, 0.16, 0.22, 'sawtooth'); }
  else if (kind === 'spin') { blip(660, 0, 0.12); blip(494, 0.11, 0.12); blip(330, 0.22, 0.24); }
  else if (kind === 'count') blip(440, 0, 0.16);
  else if (kind === 'go') blip(880, 0, 0.4, 'square', 0.09);
  else if (kind === 'win') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => blip(f, i * 0.14, 0.3));
}
