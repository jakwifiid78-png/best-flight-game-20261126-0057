// audio.js — a tiny synthesized soundscape: no audio files at all. The
// engine is one detuned sawtooth through a low-pass filter whose pitch and
// growl follow the throttle; rings chime, landings thump, and a wreck is a
// short burst of noise. Everything is created lazily on the first user
// gesture so browsers never block it.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let engineFilter = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 320;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch {
    ctx = null; // silent skies are still flyable skies
  }
}

export function setMuted(value) {
  muted = value;
  if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
}

export function isMuted() {
  return muted;
}

export function updateEngine(thrust, speed) {
  if (!ctx || !engineOsc || muted) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + thrust * 88 + speed * 0.22, t, 0.08);
  engineFilter.frequency.setTargetAtTime(240 + thrust * 720, t, 0.1);
  engineGain.gain.setTargetAtTime(0.015 + thrust * 0.05, t, 0.09);
}

function tone(freq, at, dur, type = 'sine', gain = 0.08) {
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(ctx.currentTime + at);
  osc.stop(ctx.currentTime + at + dur + 0.02);
}

export function playRingChime() {
  tone(880, 0, 0.16);
  tone(1318, 0.09, 0.22);
}

export function playThump() {
  tone(74, 0, 0.18, 'triangle', 0.16);
}

export function playSuccess() {
  tone(523, 0, 0.16);
  tone(659, 0.12, 0.16);
  tone(784, 0.24, 0.3);
}

export function playCrash() {
  if (!ctx || muted) return;
  const len = ctx.sampleRate * 0.4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const g = ctx.createGain();
  g.gain.value = 0.22;
  src.connect(g).connect(ctx.destination);
  src.start();
  tone(49, 0, 0.5, 'sine', 0.2);
}
