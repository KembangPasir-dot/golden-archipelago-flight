// Original generated audio: engine hum, wind, chimes, booms. No samples.
let ctx = null, engine = null, engineGain = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 55;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filt).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch (e) { ctx = null; }
}
export function setEngine(throttle, speed, on) {
  if (!ctx || !engine) return;
  engine.frequency.value = 48 + throttle * 95 + speed * 0.25;
  engineGain.gain.value = muted || !on ? 0 : 0.015 + throttle * 0.05;
}
export function toggleMute() { muted = !muted; return muted; }
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  drop: () => tone(620, 0.35, 'sine', 0.1, -380),
  good: () => { tone(784, 0.16); setTimeout(() => tone(1047, 0.28), 120); },
  bad: () => tone(180, 0.3, 'square', 0.07, -70),
  fire: () => tone(320, 0.4, 'sawtooth', 0.09, 700),
  boom: () => tone(90, 0.7, 'triangle', 0.28, -55),
  pickup: () => { tone(587, 0.15); setTimeout(() => tone(880, 0.3), 110); },
  alarm: () => tone(1180, 0.14, 'square', 0.05),
  click: () => tone(520, 0.07, 'triangle', 0.08),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4), i * 150)),
};
