// Paints the sky at one moment of a show. The picture depends on nothing but the show and the time,
// so the playhead can jump anywhere and every screen paints the same sparks.
import { EFFECTS, coloursOf } from './effects.js';
import { COLOUR, EFFECT, HEIGHT, SIZE, T, isAir, rise, row, where } from './show.js';

const TAU = Math.PI * 2;
const VIEW = 205;            // metres of sky above the water
const WATER = 0.83;          // where the water begins, as part of the height
const LONGEST = 7000, EARLIEST = 2800;

// random numbers that are always the same
const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
const rnd = (seed, i) => hash(Math.imul(seed + 1, 7919) + Math.imul(i + 1, 104729));

/** Directions on a ball, evenly spread, a little shaken: x, y, speed */
const balls = Array.from({ length: 6 }, (_, s) => {
  const n = 120, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const z = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - z * z), a = i * 2.39996 + s + rnd(s, i) * 0.35;
    out.set([Math.cos(a) * r, Math.sin(a) * r, 0.86 + rnd(s + 9, i) * 0.16], i * 3);
  }
  return out;
});

const rgba = (hex, a) => `rgba(${parseInt(hex.slice(0, 2), 16)},${parseInt(hex.slice(2, 4), 16)},${parseInt(hex.slice(4, 6), 16)},${a})`;

export class Sky {
  /** options.flashes: 0 to 1, options.scene: false paints only the lights on a transparent canvas */
  constructor(canvas, options = {}) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.flashes = 1; this.maxWidth = 1600; this.quality = 1; this.glows = new Map();
    Object.assign(this, options);
  }
  /** Fits the canvas to its box. Returns true when the size is new. */
  resize() {
    const box = this.canvas.getBoundingClientRect();
    const k = Math.min(globalThis.devicePixelRatio || 1, 2, this.maxWidth / Math.max(1, box.width)) * this.quality;
    const w = Math.max(2, Math.round(box.width * k)), h = Math.max(2, Math.round(box.height * k));
    if (w === this.canvas.width && h === this.canvas.height && this.back) return false;
    this.canvas.width = w; this.canvas.height = h; this.w = w; this.h = h;
    this.back = this.backdrop();
    // the river is painted from a small copy: painting a canvas onto itself in strips would copy all of it every time
    this.mirror = document.createElement('canvas'); this.mirror.width = Math.ceil(w / 2); this.mirror.height = Math.ceil((h * WATER) / 4);
    return true;
  }

  /** Call it once per frame while a show plays: below 25 frames per second the picture gets coarser, down to half */
  pace(now) {
    const gap = now - this.last; this.last = now;
    if (!(gap > 0 && gap < 200)) return;
    this.gap = this.gap ? this.gap * 0.95 + gap * 0.05 : gap;
    if (this.gap > 40 && this.quality > 0.5) { this.quality = Math.max(0.5, this.quality * 0.8); this.gap = 0; this.resize(); }
  }

  backdrop() {
    const c = document.createElement('canvas'), { w, h } = this; c.width = w; c.height = h;
    const x = c.getContext('2d'), sea = h * WATER;
    const sky = x.createLinearGradient(0, 0, 0, sea);
    sky.addColorStop(0, '#06111f'); sky.addColorStop(0.62, '#0d2740'); sky.addColorStop(1, '#25506f');
    x.fillStyle = sky; x.fillRect(0, 0, w, sea + 1);
    for (let i = 0; i < 170; i++) {
      x.globalAlpha = 0.15 + rnd(1, i) * 0.6 * (1 - rnd(3, i));
      x.fillStyle = '#e9eef0'; const s = (0.5 + rnd(4, i) * 0.9) * (h / 620);
      x.fillRect(rnd(2, i) * w, rnd(3, i) ** 1.4 * sea * 0.86, s, s);
    }
    x.globalAlpha = 1;
    // two rows of houses on the far shore, some windows are lit
    const u = h / 100;
    for (const [tone, low, high, wide, seed] of [['#173a55', 2, 9, 3.4, 20], ['#0a2033', 1, 5.4, 2.6, 40]]) {
      let px = -2 * u;
      for (let i = 0; px < w; i++) {
        const bw = (0.6 + rnd(seed, i)) * wide * u, middle = 1 - Math.abs((px + bw / 2) / w - 0.5) * 1.1;
        const bh = (low + rnd(seed + 1, i) ** 2 * high * middle) * u;
        x.fillStyle = tone; x.fillRect(px, sea - bh, bw + 1, bh + 1);
        if (rnd(seed + 5, i) > 0.82) x.fillRect(px + bw * 0.45, sea - bh - 2.4 * u, Math.max(1, 0.18 * u), 2.5 * u);
        x.fillStyle = '#f0c987';
        for (let k = 0; k < 9; k++) if (rnd(seed + 2, i * 11 + k) > 0.62) { x.globalAlpha = 0.25 + rnd(seed + 3, i * 11 + k) * 0.45; x.fillRect(px + bw * (0.12 + 0.76 * rnd(seed + 6, i * 11 + k)), sea - bh * (0.12 + 0.74 * rnd(seed + 7, i * 11 + k)), 0.28 * u, 0.36 * u); }
        x.globalAlpha = 1; px += bw;
      }
    }
    return c;
  }

  glow(colour) {
    let g = this.glows.get(colour);
    if (!g) {
      g = document.createElement('canvas'); g.width = g.height = 128;
      const x = g.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, rgba(colour, ((1 - i / 10) ** 3.2).toFixed(4))); // fades out without a rim
      x.fillStyle = r; x.fillRect(0, 0, 128, 128); this.glows.set(colour, g);
    }
    return g;
  }
  halo(x, y, r, colour, alpha) { if (alpha > 0.004) { this.ctx.globalAlpha = Math.min(1, alpha); this.ctx.drawImage(this.glow(colour), x - r, y - r, r * 2, r * 2); } }

  /** show = { cues }, t in ms (null = an empty sky), points = positions of the launch points in metres */
  draw(show, t, points = row(5)) {
    if (!this.back) this.resize();
    const { ctx, w, h } = this, sea = h * WATER;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.drawImage(this.back, 0, 0);
    const wide = points.at(-1) - points[0] + 150;
    this.k = Math.min((sea * 0.97) / VIEW, w / wide);
    this.sx = (m) => w / 2 + m * this.k; this.sy = (m) => sea - m * this.k;
    this.px = Math.max(0.8, h / 700); this.lit = 0;
    if (t !== null && show) {
      const { cues } = show;
      let i = 0, hi = cues.length;
      while (i < hi) { const mid = (i + hi) >> 1; if (cues[mid][T] < t - LONGEST) i = mid + 1; else hi = mid; }
      const first = i;
      for (; i < cues.length && cues[i][T] <= t; i++) this.smoke(cues[i], (t - cues[i][T]) / 1000, points, i);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (i = first; i < cues.length && cues[i][T] <= t + EARLIEST; i++) this.cue(cues[i], (t - cues[i][T]) / 1000, points, i);
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    this.water(sea, (t ?? 0) / 1000);
  }

  /** The river: the sky upside down, pressed flat, broken into strips */
  water(sea, s) {
    const { ctx, w, h } = this, deep = h - sea, strip = Math.max(2, Math.round(h / 260));
    const m = this.mirror, mw = m.width, mh = m.height;
    m.getContext('2d').drawImage(this.canvas, 0, 0, w, sea, 0, 0, mw, mh);
    ctx.fillStyle = '#071827'; ctx.fillRect(0, sea, w, deep);
    for (let y = 0; y < deep; y += strip) {
      const f = y / deep, from = (0.98 - f * 0.96) * mh, sway = Math.sin(y * 0.55 / this.px + s * 2.1) * (0.6 + f * 5) * this.px;
      ctx.globalAlpha = 0.62 - f * 0.34;
      ctx.drawImage(m, 0, from, mw, Math.max(1, (strip / deep) * mh * 0.96), sway, sea + y, w, strip);
    }
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#9fc0cf'; ctx.fillRect(0, sea, w, Math.max(1, this.px * 0.7)); ctx.globalAlpha = 1;
  }

  smoke(cue, age, points, seed) {
    if (age < 0.25 || age > 6.5 || cue[EFFECT] === 'fountain') return;
    const p = where(points, cue), ground = !isAir(cue), y = ground ? 62 * cue[SIZE] : p.y;
    const start = (EFFECTS[cue[EFFECT]].burst ?? 0) / 1000;
    if (age < start + 0.2) return;
    const a = age - start, r = (16 + a * 7) * cue[SIZE] * this.k;
    this.halo(this.sx(p.x + a * 2.6 + rnd(seed, 1) * 6), this.sy(y - a * 1.2), r, '8fa6b5', 0.13 * Math.min(1, a * 2) * (1 - age / 6.5));
  }

  cue(cue, age, points, seed) {
    const p = where(points, cue), name = cue[EFFECT], fx = EFFECTS[name], size = cue[SIZE], colours = coloursOf(name, cue[COLOUR]);
    if (isAir(cue)) {
      const up = rise(cue[HEIGHT]) / 1000;
      if (age < 0) { if (age > -up) this.comet(p.x0, 0, p.x, p.y, 1 + age / up, up, 'ffd9a0', seed); if (age + up < 0.5) this.sparkle(p.x0, age + up, seed); return; }
      return this.burst(fx.figure, p.x, p.y, size, age, colours, seed);
    }
    if (age < 0) return;
    if (name === 'fountain') return this.fountain(p.x0, size, age, colours, seed);
    const top = (name === 'rocket' ? 92 : 62) * size, up = fx.burst / 1000;
    if (age < 0.5) this.sparkle(p.x0, age, seed);
    if (name === 'mortar') {
      for (let i = 0; i < 5; i++) {
        const x = p.x0 + (i - 2) * 13 * size, y = top * (0.8 + rnd(seed, i) * 0.3), late = i * 0.09;
        if (age < up + late) this.comet(p.x0, 0, x, y, age / (up + late), up, colours[0], seed + i);
        else this.burst('crackle', x, y, size * 0.42, age - up - late, colours, seed + i);
      }
    } else if (age < up) this.comet(p.x0, 0, p.x0, top, age / up, up, colours[0], seed);
    else this.burst(fx.figure, p.x0, top, size, age - up, colours, seed);
  }

  sparkle(x, age, seed) {
    const { ctx } = this, f = age / 0.5;
    this.halo(this.sx(x), this.sy(2), 30 * this.k * (0.4 + f), 'ffd9a0', 0.8 * (1 - f));
    ctx.beginPath();
    for (let i = 0; i < 14; i++) { const a = Math.PI * (0.15 + 0.7 * rnd(seed, i)), r = (5 + 15 * rnd(seed, i + 20)) * f; ctx.moveTo(this.sx(x + Math.cos(a) * r * 0.7), this.sy(Math.sin(a) * r * 0.7)); ctx.lineTo(this.sx(x + Math.cos(a) * r), this.sy(Math.sin(a) * r)); }
    this.ink('ffe2b0', 1 - f, 1);
  }

  /** strokes the current path three times: two wide soft ones for the glow and a thin bright one */
  ink(colour, alpha, width) {
    const { ctx } = this;
    if (alpha <= 0.01) return;
    ctx.strokeStyle = `#${colour}`;
    ctx.globalAlpha = Math.min(1, alpha) * 0.06; ctx.lineWidth = width * 7 * this.px; ctx.stroke();
    ctx.globalAlpha = Math.min(1, alpha) * 0.15; ctx.lineWidth = width * 3 * this.px; ctx.stroke();
    ctx.globalAlpha = Math.min(1, alpha); ctx.lineWidth = width * this.px; ctx.stroke();
  }

  comet(x0, y0, x1, y1, f, seconds, colour, seed) {
    const { ctx } = this, at = (g) => { g = Math.max(0, g); const u = 1 - (1 - g) ** 2; return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u]; };
    const tail = 0.42 / seconds, [hx, hy] = at(f);
    for (let i = 0; i < 4; i++) {
      const [ax, ay] = at(f - (tail * i) / 4), [bx, by] = at(f - (tail * (i + 1)) / 4);
      ctx.beginPath(); ctx.moveTo(this.sx(ax), this.sy(ay)); ctx.lineTo(this.sx(bx), this.sy(by)); this.ink(colour, (0.9 - i * 0.23) * (1.05 - f * 0.45), 1.7 - i * 0.3);
    }
    ctx.beginPath(); // embers that fall behind
    for (let i = 0; i < 16; i++) {
      const g = f - (tail * 1.9 * i) / 16;
      if (g <= 0 || rnd(seed + Math.floor(f * 40), i) < 0.35) continue;
      const [ex, ey] = at(g), s = (i / 16) * 3; const px = this.sx(ex + (rnd(seed, i) - 0.5) * s), py = this.sy(ey - i * 0.16);
      ctx.moveTo(px, py); ctx.lineTo(px, py + this.px);
    }
    this.ink('ffbe73', 0.65, 0.9);
    this.halo(this.sx(hx), this.sy(hy), 10 * this.k, colour, 0.75);
  }

  fountain(x, size, age, colours, seed) {
    const L = 5, power = Math.min(1, age * 3, (L - age) * 1.6);
    if (age > L) return;
    const { ctx } = this;
    for (let c = 0; c < 2; c++) {
      ctx.beginPath();
      for (let i = c; i < 150; i += 2) {
        const live = 1.25, born = Math.floor((age / live) - i / 150) * live + (i / 150) * live, a = age - born;
        if (born < 0 || a < 0 || a > live) continue;
        const n = i + Math.round(born * 40), dir = (rnd(seed, n) - 0.5) * 0.5, v = (30 + rnd(seed + 1, n) * 13) * size ** 0.5 * power;
        const px = (q) => x + Math.sin(dir) * v * q * 0.8, py = (q) => v * q - 16 * q * q, b = Math.max(0, a - 0.05);
        if (py(a) < 0) continue;
        ctx.moveTo(this.sx(px(b)), this.sy(py(b))); ctx.lineTo(this.sx(px(a)), this.sy(py(a)));
      }
      this.ink(colours[c], 0.85 * power, 1.1);
    }
    this.halo(this.sx(x), this.sy(6 * size), 42 * size * this.k, colours[0], 0.5 * power * (0.85 + 0.15 * rnd(seed, Math.floor(age * 24))));
  }

  burst(figure, x, y, size, age, colours, seed) {
    if (figure === 'repeat') {
      for (let i = 0; i < 4; i++) {
        const a = age - i * 0.42, turn = i * 2.1 + seed;
        if (a >= 0) this.burst('burst', x + Math.cos(turn) * 24 * size * (i ? 1 : 0), y + Math.sin(turn) * 17 * size * (i ? 1 : 0), size * (i ? 0.55 : 0.8), a, [colours[i % 3], colours[(i + 1) % 3]], seed + i);
      }
      return;
    }
    const { ctx } = this;
    const S = {
      //        radius life  tail  fall  width
      burst: [54, 2.6, 0.34, 5, 1.25], peony: [50, 2.3, 0.1, 6, 1.9], ring: [52, 2.3, 0.14, 5, 1.9], spiral: [56, 2.6, 0.16, 5, 1.7],
      willow: [58, 3.1, 0.75, 13, 1.1], stars: [48, 2.3, 0.3, 7, 1.7], salute: [34, 0.75, 0.08, 4, 1.3], fizzle: [44, 3.2, 0.03, 5, 1.6], crackle: [44, 1.9, 0.12, 8, 1.3],
    }[figure];
    const [radius, life, tail, fall, width] = S;
    const cx = this.sx(x), cy = this.sy(y), R = radius * size * this.k;
    // the flash that lights the sky
    let flash = Math.max(0, 1 - age / (figure === 'salute' ? 0.32 : 0.4)) ** 2 * this.flashes;
    flash /= 1 + this.lit * 0.9; this.lit += flash; // many at once do not add up to a white picture
    this.halo(cx, cy, R * (figure === 'salute' ? 7 : 4.6), colours[0], flash * (figure === 'salute' ? 0.95 : 0.55));
    this.halo(cx, cy, R * 0.6, 'ffffff', flash * 0.9);
    if (age > life) return;
    this.halo(cx, cy, R * 2.3, colours[0], 0.24 * (1 - age / life) ** 2 * (0.4 + 0.6 * this.flashes));
    const drag = figure === 'fizzle' ? 1.5 : 2.7, fade = (1 - age / life) ** (figure === 'willow' ? 0.8 : 1.15);
    const go = (a) => 1 - Math.exp(-drag * a), drop = (a) => fall * a * a * 0.5 * size ** 0.5 * this.k * 1.6;
    const now = go(age), nowDrop = drop(age), b = Math.max(0, age - tail), was = Math.max(go(b), now * 0.24), wasDrop = drop(b);
    const m = (age + b) / 2, half = tail > 0.3 && b > 0.05 ? go(m) : 0, halfDrop = drop(m); // long tails bend
    const twinkle = age > life * 0.5 || figure === 'fizzle' || figure === 'crackle', beat = Math.floor(age * 16);
    const ball = balls[seed % 6], groups = colours.length;
    for (let c = 0; c < groups; c++) {
      ctx.beginPath();
      const spark = (i, dx, dy, v) => {
        if (twinkle && rnd(seed + beat, i) < (figure === 'fizzle' ? 0.55 : 0.32)) return;
        ctx.moveTo(cx + dx * R * v * was, cy - dy * R * v * was + wasDrop); if (half) ctx.lineTo(cx + dx * R * v * half, cy - dy * R * v * half + halfDrop); ctx.lineTo(cx + dx * R * v * now, cy - dy * R * v * now + nowDrop + 0.01);
      };
      if (figure === 'ring') {
        const tilt = 0.35 + rnd(seed, 3) * 0.45, turn = rnd(seed, 4) * 3, ct = Math.cos(turn), st = Math.sin(turn);
        for (let i = 0; i < 54; i++) if (Math.floor(i / 18) % groups === c) { const a = (i / 54) * TAU, ex = Math.cos(a), ey = Math.sin(a) * tilt; spark(i, ex * ct - ey * st, ex * st + ey * ct, 1); }
        if (c === 1) for (let i = 0; i < 26; i++) spark(i + 60, ball[i * 12], ball[i * 12 + 1], 0.42);
      } else if (figure === 'spiral') {
        for (let i = 0; i < 36; i++) { const f = (i + 3) / 38, a = f * 4.6 + (c / groups) * TAU + seed; spark(i + c * 40, Math.cos(a), Math.sin(a), f); }
      } else if (figure === 'stars') {
        for (let i = c; i < 60; i += groups) { const arm = i % 10, a = (arm / 10) * TAU + seed; const v = 0.35 + 0.65 * Math.floor(i / 10) / 5; spark(i, Math.cos(a), Math.sin(a), v); }
      } else if (figure === 'peony') {
        const v = [1, 0.52, 0.76][c];
        for (let i = c; i < 120; i += c === 1 ? 4 : 2) spark(i, ball[i * 3], ball[i * 3 + 1], v * ball[i * 3 + 2]);
      } else if (figure === 'burst') {
        const v = [1, 0.62, 0.84][c];
        for (let i = c; i < 120; i += c === 1 ? 4 : 2) spark(i, ball[i * 3], ball[i * 3 + 1], v * ball[i * 3 + 2]);
      } else {
        const step = figure === 'crackle' || figure === 'salute' ? 5 : 2;
        for (let i = c; i < 120; i += step) spark(i, ball[i * 3], ball[i * 3 + 1], ball[i * 3 + 2] * (figure === 'fizzle' ? 0.3 + 0.75 * rnd(seed + 2, i) : 1));
      }
      this.ink(colours[c], fade * 0.86, width * (0.8 + 0.14 * size));
    }
    // white hot in the first moment
    if (age < 0.3 && figure !== 'fizzle') { ctx.beginPath(); for (let i = 0; i < 120; i += 4) { ctx.moveTo(cx + ball[i * 3] * R * was, cy - ball[i * 3 + 1] * R * was); ctx.lineTo(cx + ball[i * 3] * R * now * 0.96, cy - ball[i * 3 + 1] * R * now * 0.96); } this.ink('ffffff', (1 - age / 0.3) * 0.4, width * 0.8); }
  }
}
