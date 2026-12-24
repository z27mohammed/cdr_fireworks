// The printed figure of each effect, flat like in an old catalogue. Palette, timeline and inspector use the same drawing.
import { EFFECTS, coloursOf } from './effects.js';

const TAU = Math.PI * 2;
const polar = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
const dot = (x, px, py, r) => { x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };
/** a petal from r0 to r1 */
const petal = (x, a, r0, r1, wide) => { x.save(); x.rotate(a); x.beginPath(); x.moveTo(r0, 0); x.quadraticCurveTo((r0 + r1) / 2, -wide, r1, 0); x.quadraticCurveTo((r0 + r1) / 2, wide, r0, 0); x.fill(); x.restore(); };
const flower = (x, n, r0, r1, wide, turn = 0) => { for (let i = 0; i < n; i++) petal(x, (i / n) * TAU + turn, r0, r1, wide); };

// every figure is drawn around 0,0 with a radius of 1
const DRAW = {
  willow(x, [a, b]) {
    x.lineWidth = 0.1; x.lineCap = 'round'; x.strokeStyle = b; x.beginPath(); x.moveTo(0, 0.95); x.lineTo(0, -0.3); x.stroke();
    x.strokeStyle = a; x.lineWidth = 0.13;
    for (const s of [-1, 1]) for (const [w, d] of [[0.34, 0.1], [0.66, 0.34], [0.94, 0.72]]) { x.beginPath(); x.moveTo(0, -0.42); x.quadraticCurveTo(s * w * 0.75, -0.95, s * w, d); x.stroke(); }
    x.fillStyle = b; dot(x, 0, -0.44, 0.15);
  },
  shots(x, [a, b]) {
    x.lineWidth = 0.09; x.lineCap = 'round'; x.strokeStyle = b;
    for (const [px, py] of [[-0.62, -0.3], [0, -0.62], [0.62, -0.3]]) { x.beginPath(); x.moveTo(0, 0.95); x.quadraticCurveTo(px * 0.3, 0.2, px, py); x.stroke(); x.save(); x.translate(px, py); x.fillStyle = a; flower(x, 6, 0.06, 0.34, 0.12); x.restore(); }
  },
  stars(x, [a, b]) { x.fillStyle = a; flower(x, 5, 0, 0.98, 0.26, -TAU / 4); x.fillStyle = b; flower(x, 5, 0, 0.56, 0.16, -TAU / 4 + TAU / 10); },
  fountain(x, [a, b]) {
    x.lineCap = 'round'; x.lineWidth = 0.12;
    for (const [w, t, c] of [[0.85, -0.05, a], [0.55, -0.55, b], [0.2, -0.88, a]]) for (const s of [-1, 1]) { x.strokeStyle = c; x.beginPath(); x.moveTo(0, 0.8); x.quadraticCurveTo(s * w * 0.35, t - 0.35, s * w, t + 0.45); x.stroke(); }
    x.fillStyle = b; x.fillRect(-0.24, 0.78, 0.48, 0.17);
  },
  peony(x, [a, b, c]) { x.fillStyle = a; for (let i = 0; i < 12; i++) dot(x, ...polar(0.82, (i / 12) * TAU), 0.15); x.fillStyle = c; for (let i = 0; i < 8; i++) dot(x, ...polar(0.46, (i / 8) * TAU + 0.2), 0.13); x.fillStyle = b; dot(x, 0, 0, 0.17); },
  salute(x, [a, b]) { x.fillStyle = b; flower(x, 8, 0.3, 1, 0.13); x.fillStyle = a; dot(x, 0, 0, 0.42); },
  fizzle(x, [a, b]) { for (let i = 0; i < 26; i++) { x.fillStyle = i % 3 ? a : b; dot(x, ...polar(Math.sqrt((i + 0.6) / 27) * 0.94, i * 2.39996), i % 2 ? 0.055 : 0.1); } },
  burst(x, [a, b, c]) { x.fillStyle = a; flower(x, 14, 0.2, 1, 0.09); x.fillStyle = c ?? b; flower(x, 14, 0.14, 0.72, 0.07, TAU / 28); x.fillStyle = b; dot(x, 0, 0, 0.18); },
  ring(x, [a, b, c]) { [a, b, c].forEach((col, k) => { x.fillStyle = col; for (let i = 0; i < 5; i++) dot(x, ...polar(0.8, ((k * 5 + i) / 15) * TAU), 0.13); }); x.fillStyle = b; dot(x, 0, 0, 0.24); },
  spiral(x, [a, b, c]) { [a, b, c].forEach((col, k) => { x.fillStyle = col; for (let i = 0; i < 7; i++) dot(x, ...polar(0.16 + i * 0.125, i * 0.42 + (k / 3) * TAU), 0.055 + i * 0.016); }); },
  repeat(x, [a, b, c]) { for (const [px, py, r, col, mid] of [[-0.42, 0.3, 0.52, a, b], [0.46, 0.42, 0.44, c, b], [0.12, -0.46, 0.5, b, a]]) { x.save(); x.translate(px, py); x.scale(r, r); x.fillStyle = col; flower(x, 9, 0.15, 1, 0.16); x.fillStyle = mid; dot(x, 0, 0, 0.24); x.restore(); } },
};

/** Draws the figure of an effect at x, y with a radius of r */
export function drawFigure(ctx, effect, colour, x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.scale(r, r);
  DRAW[EFFECTS[effect].figure](ctx, coloursOf(effect, colour).map((c) => `#${c}`));
  ctx.restore();
}

const cache = new Map();
/** The same as a small canvas, kept for the next time */
export function sprite(effect, colour, px) {
  const key = `${effect}${EFFECTS[effect].tint ? colour : ''}${px}`;
  let c = cache.get(key);
  if (!c) {
    if (cache.size > 400) cache.clear();
    c = document.createElement('canvas'); c.width = c.height = px; drawFigure(c.getContext('2d'), effect, colour, px / 2, px / 2, px / 2 - 1); cache.set(key, c);
  }
  return c;
}
/** A canvas element for the page */
export function figure(effect, colour, size = 48) {
  const c = document.createElement('canvas'); c.width = c.height = size * 2; c.className = 'figure'; c.setAttribute('aria-hidden', 'true');
  drawFigure(c.getContext('2d'), effect, colour, size, size, size - 3);
  return c;
}
