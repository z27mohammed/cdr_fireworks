// Thumps, crackles and whistles made from noise and a falling tone. No sound files.
let ctx, noise, out;
function start() {
  if (ctx) return ctx.state === 'suspended' ? void ctx.resume() : undefined;
  const Audio = window.AudioContext; if (!Audio) return;
  ctx = new Audio();
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 6; out.connect(ctx.destination);
}
/** a puff of noise through a filter */
function puff(at, volume, seconds, type, from, to, q = 0.7) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + seconds);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + Math.min(0.012, seconds / 4)); g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  s.connect(f).connect(g).connect(out); s.start(at, Math.random()); s.stop(at + seconds + 0.02);
}
function thump(at, volume, from, seconds) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(28, at + seconds);
  g.gain.setValueAtTime(Math.max(0.0002, volume), at); g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  o.connect(g).connect(out); o.start(at); o.stop(at + seconds + 0.02);
}
let recent = [];
/** kind: 'launch' or the name of an effect. volume 0 to 1, far 0 to 1 (muffled), delay in ms */
export function play({ kind, volume, far = 0, delay = 0 }) {
  if (!(volume > 0.01)) return;
  start();
  if (!ctx || ctx.state !== 'running') return;
  recent = recent.filter((x) => x > ctx.currentTime - 0.25);
  if (recent.length > 9) return; // more than this is only noise
  const at = ctx.currentTime + Math.min(5000, delay) / 1000 + 0.01, high = 9000 * (1 - far) ** 2 + 380;
  recent.push(ctx.currentTime);
  if (kind === 'launch') { thump(at, volume * 0.7, 110, 0.16); puff(at, volume * 0.35, 0.8, 'bandpass', 500, Math.min(high, 2400), 2.5); return; }
  if (kind === 'fountain') { puff(at, volume * 0.22, 4.6, 'highpass', Math.min(high, 2600), Math.min(high, 3400)); return; }
  if (kind !== 'fizzle') { thump(at, volume, 92, 0.55); puff(at, volume * 0.8, 0.9, 'lowpass', high, 90); }
  const crackle = { fizzle: 26, mortar: 18, candle: 10, rocket: 12 }[kind] ?? (kind.startsWith('repeat') ? 12 : 0);
  if (far < 0.75) for (let i = 0; i < crackle; i++) puff(at + 0.25 + Math.random() * 1.5, volume * (0.1 + Math.random() * 0.2), 0.03, 'bandpass', Math.min(high, 2500 + Math.random() * 4000), 1500, 3);
}
