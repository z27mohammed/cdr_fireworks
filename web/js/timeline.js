// The timeline: tracks, ruler, playhead, load bar. Drawn on one canvas so that 800 effects stay smooth.
// Time runs from left to right in every language, like a film.
import { EFFECTS } from './effects.js';
import { COLOUR, EFFECT, T, TRACK, TRACKS, begins, isAir, lengthOf, load } from './show.js';
import { sprite } from './figures.js';
import { clock, t } from './i18n.js';

const STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Timeline {
  /** host: element that gets the canvas. hooks: { time(), seek(ms), add(ms, track), changed() } */
  constructor(host, editor, hooks) {
    this.host = host; this.editor = editor; this.hooks = hooks;
    this.canvas = document.createElement('canvas'); this.canvas.tabIndex = 0; this.canvas.setAttribute('role', 'application');
    host.append(this.canvas); this.ctx = this.canvas.getContext('2d');
    this.zoom = 24; this.scroll = -0.6; this.snap = 0.25; this.fingers = new Map(); this.drag = null; this.hover = null; this.ghost = null;
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => this.down(e)); c.addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, (e) => this.up(e));
    c.addEventListener('pointerleave', () => { if (!this.drag) { this.hover = null; this.draw(); } });
    c.addEventListener('dblclick', (e) => { const p = this.at(e); if (p.y > this.top && !this.hit(p.x, p.y)) hooks.add(this.snapped(this.toTime(p.x)), this.toTrack(p.y)); });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey) return this.zoomAt(this.at(e).x, Math.exp(-e.deltaY * 0.0022));
      this.scrollTo(this.scroll + ((Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 24 : 1)) / this.zoom);
    }, { passive: false });
    new ResizeObserver(() => this.resize()).observe(host);
  }

  resize() {
    const b = this.host.getBoundingClientRect(), k = window.devicePixelRatio || 1, css = getComputedStyle(this.host);
    this.k = k; this.w = b.width; this.h = b.height;
    if (!b.width) return;
    this.canvas.width = Math.round(b.width * k); this.canvas.height = Math.round(b.height * k);
    const v = (n) => css.getPropertyValue(n).trim();
    this.tone = { deep: v('--deep'), field: v('--field'), line: v('--line'), paper: v('--paper'), soft: v('--soft'), red: v('--red'), ink: v('--ink'), gold: v('--gold') };
    this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    this.font = css.fontFamily; this.ruler = 1.75 * this.rem; this.bar = 0.8 * this.rem; this.top = this.ruler + this.bar; this.rowH = (this.h - this.top) / TRACKS;
    this.side = 2.2 * this.rem;
    this.draw();
  }

  toX(ms) { return this.side + (ms / 1000 - this.scroll) * this.zoom; }
  toTime(x) { return ((x - this.side) / this.zoom + this.scroll) * 1000; }
  toTrack(y) { return clamp(Math.floor((y - this.top) / this.rowH) + 1, 1, TRACKS); }
  snapped(ms, free) { const s = free ? 0.01 : this.snap || 0.01; return Math.round(clamp(Math.round(ms / 1000 / s) * s * 1000, 0, this.editor.limits.length * 1000)); }
  at(e) { const b = this.canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  get radius() { return Math.min(this.rowH * 0.46, 1.25 * this.rem); }

  hit(x, y) {
    const { cues } = this.editor.show, r = this.radius + 1;
    for (let i = cues.length - 1; i >= 0; i--) {
      const c = cues[i], dx = this.toX(c[T]) - x, dy = this.rowY(c[TRACK]) - y;
      if (dx * dx + dy * dy <= r * r) return c;
    }
    return null;
  }
  rowY(track) { return this.top + (track - 0.5) * this.rowH; }

  end() { return this.editor.show.cues.length ? lengthOf(this.editor.show) / 1000 : 30; }
  scrollTo(s) { this.scroll = clamp(s, -0.6, Math.max(-0.6, this.end() + 20 - (this.w - this.side) / this.zoom * 0.5)); this.draw(); }
  zoomAt(x, factor) { const s = this.toTime(x) / 1000; this.zoom = clamp(this.zoom * factor, 3, 320); this.scroll = s - (x - this.side) / this.zoom; this.scrollTo(this.scroll); this.hooks.changed(); }
  showAll() { this.zoom = clamp((this.w - this.side - 12) / (this.end() + 1), 3, 60); this.scroll = -0.6; this.draw(); this.hooks.changed(); }
  /** keeps the playhead in sight */
  follow(ms) { const x = this.toX(ms); if (x > this.w - 40 || x < this.side) this.scrollTo(ms / 1000 - 1); }
  reveal(cue) { const x = this.toX(cue[T]); if (x < this.side + 20 || x > this.w - 30) this.scrollTo(cue[T] / 1000 - (this.w - this.side) / this.zoom / 2); }

  // pointer --------------------------------------------------------------------
  down(e) {
    if (e.button) return;
    this.canvas.setPointerCapture(e.pointerId); this.canvas.focus({ preventScroll: true });
    const p = this.at(e), ed = this.editor;
    this.fingers.set(e.pointerId, p);
    if (this.fingers.size === 2) { const [a, b] = this.fingers.values(); this.drag = { kind: 'pinch', wide: Math.abs(a.x - b.x) || 1, zoom: this.zoom }; return; }
    const flag = Math.abs(this.toX(ed.show.zero) - p.x) < 9;
    if (p.y < this.ruler) {
      if (flag && ed.show.zero > 0) { this.drag = { kind: 'zero' }; return; }
      this.drag = { kind: 'seek' }; this.hooks.seek(this.snapped(this.toTime(p.x), true)); return;
    }
    const cue = this.hit(p.x, p.y);
    if (cue) {
      if (e.shiftKey || e.ctrlKey || e.metaKey) { ed.toggle(cue); return; }
      if (!ed.selected.has(cue)) ed.select([cue]);
      this.drag = { kind: 'cue', from: p, cue, time: cue[T], track: cue[TRACK], t: 0, n: 0, key: `drag${Date.now()}`, off: this.toTime(p.x) - cue[T], was: ed.selected.size > 1 };
    } else this.drag = { kind: e.pointerType === 'touch' ? 'pan' : 'box', from: p, scroll: this.scroll, to: p, add: e.shiftKey ? [...ed.selected] : [] };
  }
  move(e) {
    const p = this.at(e), d = this.drag, ed = this.editor;
    if (this.fingers.has(e.pointerId)) this.fingers.set(e.pointerId, p);
    if (!d) {
      const over = p.y > this.top ? this.hit(p.x, p.y) : null;
      this.canvas.style.cursor = over ? 'grab' : p.y < this.ruler ? (ed.show.zero > 0 && Math.abs(this.toX(ed.show.zero) - p.x) < 9 ? 'ew-resize' : 'text') : 'default';
      if (over !== this.hover) { this.hover = over; this.draw(); }
      return;
    }
    if (d.kind === 'pinch') { const [a, b] = this.fingers.values(); if (b) this.zoomAt((a.x + b.x) / 2, (d.zoom * (Math.abs(a.x - b.x) || 1)) / d.wide / this.zoom); return; }
    if (d.kind === 'seek') return this.hooks.seek(this.snapped(this.toTime(clamp(p.x, this.side, this.w)), true));
    if (d.kind === 'zero') return ed.commit({ zero: this.snapped(this.toTime(p.x), e.altKey) }, 'zero');
    if (Math.hypot(p.x - d.from.x, p.y - d.from.y) > 4) d.moved = true;
    if (!d.moved) return;
    if (d.kind === 'pan') return this.scrollTo(d.scroll - (p.x - d.from.x) / this.zoom);
    if (d.kind === 'cue') {
      this.canvas.style.cursor = 'grabbing';
      const dt = this.snapped(this.toTime(p.x) - d.off, e.altKey) - d.time - d.t, dn = this.toTrack(p.y) - d.track - d.n;
      const [mt, mn] = ed.move(dt, dn, d.key);
      d.t += mt; d.n += mn;
      return;
    }
    d.to = p;
    const [x0, x1] = [d.from.x, p.x].sort((a, b) => a - b), [y0, y1] = [d.from.y, p.y].sort((a, b) => a - b);
    ed.select([...d.add, ...ed.show.cues.filter((c) => { const x = this.toX(c[T]), y = this.rowY(c[TRACK]); return x >= x0 && x <= x1 && y >= y0 && y <= y1; })]);
  }
  up(e) {
    this.fingers.delete(e.pointerId);
    const d = this.drag; this.drag = null; this.canvas.style.cursor = 'default';
    if (!d) return;
    if ((d.kind === 'box' || d.kind === 'pan') && !d.moved) { if (!d.add.length) this.editor.select([]); this.hooks.seek(this.snapped(this.toTime(d.from.x))); }
    if (d.kind === 'cue' && !d.moved && d.was) this.editor.select([d.cue]);
    this.editor.settle(); this.draw();
  }
  /** While an effect is dragged from the palette: shows where it would land. Returns { ms, track } or null. */
  aim(clientX, clientY, effect, colour) {
    const b = this.canvas.getBoundingClientRect(), x = clientX - b.left, y = clientY - b.top;
    const inside = effect && x > this.side && x < b.width && y > this.top && y < b.height;
    this.ghost = inside ? { ms: this.snapped(this.toTime(x)), track: this.toTrack(y), effect, colour } : null;
    this.draw();
    return this.ghost;
  }

  // paint ------------------------------------------------------------------------
  draw() { if (!this.queued && this.w) { this.queued = true; requestAnimationFrame(() => { this.queued = false; this.paint(); }); } }
  paint() {
    const { ctx: x, w, h, tone, side, top, rowH, ruler, rem, zoom, editor: ed } = this, { cues, zero } = ed.show;
    x.setTransform(this.k, 0, 0, this.k, 0, 0);
    x.fillStyle = tone.deep; x.fillRect(0, 0, w, h);
    for (let i = 0; i < TRACKS; i += 2) { x.fillStyle = tone.field; x.fillRect(0, top + i * rowH, w, rowH); }
    // ruler and grid
    const step = STEPS.find((s) => s * zoom >= 4.4 * rem) ?? 60, fine = STEPS.findLast((s) => s < step && s * zoom >= 0.55 * rem && Math.abs(step / s - Math.round(step / s)) < 1e-6);
    x.font = `${0.78 * rem}px ${this.font}`; x.textBaseline = 'middle'; x.textAlign = 'left';
    const first = Math.max(0, Math.floor(this.scroll / step) * step);
    for (let s = first; this.toX(s * 1000) < w; s = +(s + step).toFixed(3)) {
      const px = this.toX(s * 1000);
      x.fillStyle = tone.line; x.fillRect(px, ruler * 0.35, 1, h);
      x.fillStyle = tone.soft; x.fillText(step < 1 ? `${clock(s)}${(s % 1).toFixed(2).slice(1).replace(/0$/, '')}` : clock(s), px + 5, ruler * 0.52);
      if (fine) for (let f = 1; f < Math.round(step / fine); f++) { x.globalAlpha = 0.45; x.fillStyle = tone.line; x.fillRect(px + f * fine * zoom, ruler * 0.72, 1, h); x.globalAlpha = 1; }
    }
    // how many effects are alive
    if (this.loadOf !== cues) { this.loadOf = cues; this.loads = load(cues); }
    const max = ed.limits.effects, bar = this.bar;
    this.loads.forEach((n, i) => { const px = this.toX(i * 250); if (!n || px > w || px < side - zoom) return; const f = Math.min(1, n / max); x.fillStyle = n > max ? tone.red : tone.gold; x.globalAlpha = n > max ? 1 : 0.3 + 0.5 * f; x.fillRect(px, top - Math.max(1.5, f * bar * 0.92), Math.max(1, zoom / 4 + 0.5), Math.max(1.5, f * bar * 0.92)); });
    x.globalAlpha = 1;
    // the big moment
    if (zero > 0) {
      const px = this.toX(zero);
      x.fillStyle = tone.gold; x.fillRect(px - 0.75, 0, 1.5, h);
      x.beginPath(); x.moveTo(px, 0); x.lineTo(px + rem, 0); x.lineTo(px + rem * 0.68, rem * 0.38); x.lineTo(px + rem, rem * 0.76); x.lineTo(px, rem * 0.76); x.fill();
    }
    // effects
    const r = this.radius, size = Math.round(r * 2 * this.k);
    const cueAt = (c, alpha = 1) => {
      const px = this.toX(c[T]), y = this.rowY(c[TRACK]);
      if (px < side - r * 2 - zoom * 5 || this.toX(begins(c)) > w + r) return;
      const tail = isAir(c) ? this.toX(begins(c)) : this.toX(c[T] + EFFECTS[c[EFFECT]].burst);
      x.globalAlpha = 0.5 * alpha; x.fillStyle = tone.soft;
      if (isAir(c)) { x.fillRect(tail, y - 0.75, Math.max(0, px - r * 0.8 - tail), 1.5); x.beginPath(); x.arc(tail, y, 2, 0, 7); x.fill(); }
      else if (tail > px + r) x.fillRect(px + r, y - 0.75, tail - px - r, 1.5);
      x.globalAlpha = alpha;
      if (ed.selected.has(c)) { x.fillStyle = tone.paper; x.beginPath(); x.arc(px, y, r + 2.5, 0, 7); x.fill(); x.fillStyle = tone.ink; x.beginPath(); x.arc(px, y, r + 0.5, 0, 7); x.fill(); }
      else if (c === this.hover) { x.strokeStyle = tone.soft; x.lineWidth = 1.5; x.beginPath(); x.arc(px, y, r + 2, 0, 7); x.stroke(); }
      x.drawImage(sprite(c[EFFECT], c[COLOUR], size), px - r, y - r, r * 2, r * 2);
      x.globalAlpha = 1;
    };
    for (const c of cues) if (!ed.selected.has(c)) cueAt(c);
    for (const c of cues) if (ed.selected.has(c)) cueAt(c);
    if (this.ghost) { const g = this.ghost; x.fillStyle = tone.paper; x.globalAlpha = 0.14; x.fillRect(side, top + (g.track - 1) * rowH, w, rowH); x.globalAlpha = 1; cueAt([g.ms, g.track, g.effect, g.colour, 90, 1, 0], 0.85); }
    if (this.drag?.kind === 'box' && this.drag.moved) { const { from: a, to: b } = this.drag; x.fillStyle = tone.paper; x.globalAlpha = 0.12; x.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); x.globalAlpha = 0.8; x.strokeStyle = tone.paper; x.lineWidth = 1; x.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y); x.globalAlpha = 1; }
    // playhead
    const now = this.hooks.time(), px = this.toX(now);
    if (px >= side) { x.fillStyle = tone.red; x.fillRect(px - 1, 0, 2, h); x.beginPath(); x.moveTo(px - 0.5 * rem, 0); x.lineTo(px + 0.5 * rem, 0); x.lineTo(px + 0.5 * rem, 0.6 * rem); x.lineTo(px, 1.15 * rem); x.lineTo(px - 0.5 * rem, 0.6 * rem); x.fill(); }
    // track numbers
    x.fillStyle = tone.deep; x.fillRect(0, 0, side, h);
    x.textAlign = 'center'; x.font = `600 ${0.9 * rem}px ${this.font}`;
    for (let i = 1; i <= TRACKS; i++) { if (i % 2) { x.fillStyle = tone.field; x.fillRect(0, top + (i - 1) * rowH, side, rowH); } x.fillStyle = tone.soft; x.fillText(i, side / 2, this.rowY(i) + 1); }
    x.fillStyle = tone.line; x.fillRect(side - 1, 0, 1, h);
    this.canvas.setAttribute('aria-label', t('timeline_label'));
  }
}
