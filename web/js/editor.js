// The document in the editor: cues, selection, undo, clipboard. Knows nothing about the page.
import { ANGLE, COLOUR, EFFECT, HEIGHT, LIMITS, SIZE, T, TRACK, TRACKS, isAir, sortCues } from './show.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const HISTORY = 200;

export class Editor {
  constructor() { this.limits = LIMITS; this.listeners = new Set(); this.copied = []; this.reset(null); }
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  changed(what) { for (const fn of this.listeners) fn(what); }

  /** Loads a show. Cues never change in place, so the steps of the history can share them. */
  reset(show, meta = {}) {
    this.id = meta.id ?? null; this.rev = meta.rev ?? null; this.included = !!meta.included;
    this.now = { name: show?.name ?? '', message: show?.message ?? '', zero: show?.zero ?? 0, cues: show ? show.cues.map((c) => c.slice()) : [] };
    this.selected = new Set(); this.past = []; this.future = []; this.savedState = meta.dirty ? null : this.now; this.merging = null;
    this.changed('all');
  }
  get show() { return this.now; }
  get dirty() { return this.now !== this.savedState; }
  /** version: the state that was sent. Changes made since then are still unsaved. */
  markSaved(meta, version = this.now) { Object.assign(this, meta); this.savedState = version; this.merging = null; this.changed('saved'); }

  /** key: steps with the same key in a row become one undo step (typing, dragging a slider) */
  commit(next, key = null) {
    if (!key || key !== this.merging) { this.past.push({ now: this.now, selected: this.selected }); if (this.past.length > HISTORY) this.past.shift(); }
    this.future = []; this.merging = key; this.now = { ...this.now, ...next };
    this.changed('cues');
  }
  settle() { this.merging = null; }
  jump(from, to) {
    const step = from.pop();
    if (!step) return false;
    to.push({ now: this.now, selected: this.selected });
    this.now = step.now; this.selected = new Set([...step.selected].filter((c) => step.now.cues.includes(c))); this.merging = null;
    this.changed('cues');
    return true;
  }
  undo() { return this.jump(this.past, this.future); }
  redo() { return this.jump(this.future, this.past); }

  select(cues, add = false) { this.selected = new Set(add ? [...this.selected, ...cues] : cues); this.changed('selection'); }
  toggle(cue) { this.selected.has(cue) ? this.selected.delete(cue) : this.selected.add(cue); this.changed('selection'); }
  selectAll() { this.select(this.now.cues); }
  get selection() { return this.now.cues.filter((c) => this.selected.has(c)); }

  /** Replaces the selected cues by fn(copy) and keeps them selected */
  edit(fn, key) {
    if (!this.selected.size) return;
    const chosen = new Set();
    const cues = this.now.cues.map((c) => { if (!this.selected.has(c)) return c; const n = fn(c.slice()) ?? c; chosen.add(n); return n; });
    this.commit({ cues: sortCues(cues) }, key);
    this.selected = chosen; this.changed('selection');
  }
  set(field, value, key) { this.edit((c) => { c[field] = value; return c; }, key); }

  /** Moves the selection as one block. Returns how far it really went: nothing leaves the timeline. */
  move(dt, dTrack, key) {
    const s = this.selection;
    if (!s.length) return [0, 0];
    dt = clamp(dt, -Math.min(...s.map((c) => c[T])), this.limits.length * 1000 - Math.max(...s.map((c) => c[T])));
    dTrack = clamp(dTrack, 1 - Math.min(...s.map((c) => c[TRACK])), TRACKS - Math.max(...s.map((c) => c[TRACK])));
    if (dt || dTrack) this.edit((c) => { c[T] = Math.round(c[T] + dt); c[TRACK] += dTrack; return c; }, key);
    return [dt, dTrack];
  }
  /** Mirrors the selection: the first track becomes the last one, leaning left becomes leaning right */
  mirror() {
    const s = this.selection, lo = Math.min(...s.map((c) => c[TRACK])), hi = Math.max(...s.map((c) => c[TRACK]));
    this.edit((c) => { c[TRACK] = lo + hi - c[TRACK]; c[ANGLE] = -c[ANGLE] || 0; return c; });
  }

  /** Adds cues and selects them. Returns false when the show is full. */
  add(cues) {
    if (this.now.cues.length + cues.length > this.limits.cues) return false;
    cues = cues.map((c) => { c = c.slice(); c[T] = Math.round(clamp(c[T], 0, this.limits.length * 1000)); return c; });
    this.commit({ cues: sortCues([...this.now.cues, ...cues]) });
    this.select(cues);
    return true;
  }
  remove() {
    if (!this.selected.size) return;
    this.commit({ cues: this.now.cues.filter((c) => !this.selected.has(c)) });
    this.select([]);
  }
  copy() { if (this.selected.size) this.copied = this.selection.map((c) => c.slice()); return this.copied.length; }
  cut() { this.copy(); this.remove(); }
  paste(at) {
    if (!this.copied.length) return true;
    const first = Math.min(...this.copied.map((c) => c[T]));
    return this.add(this.copied.map((c) => { c = c.slice(); c[T] += at - first; return c; }));
  }
  duplicate(gap) {
    const s = this.selection;
    if (!s.length) return true;
    const span = Math.max(...s.map((c) => c[T])) - Math.min(...s.map((c) => c[T]));
    return this.add(s.map((c) => { c = c.slice(); c[T] += span + gap; return c; }));
  }
}

export const DEFAULTS = { rocket: [0, 1.2], mortar: [0, 1], candle: [0, 1], fountain: [0, 1], peony: [90, 1.2], salute: [80, 1], fizzle: [75, 1.2] };
export const newCue = (t, track, effect, colour) => { const [height, size] = DEFAULTS[effect] ?? [95, 1.3]; return [t, track, effect, colour, height, size, 0]; };

/** One click, several cues. tracks = how many tracks take part. */
export const PATTERNS = {
  one: (cue) => [cue],
  salvo: (cue, tracks) => each(tracks, (i) => { const c = cue.slice(); c[TRACK] = i + 1; return c; }),
  wave: (cue, tracks) => each(tracks, (i) => { const c = cue.slice(); c[TRACK] = i + 1; c[T] += i * 200; return c; }),
  fan: (cue) => each(5, (i) => { const c = cue.slice(); c[ANGLE] = (i - 2) * 15; if (isAir(c)) c[HEIGHT] = Math.round(c[HEIGHT] * (1 - Math.abs(i - 2) * 0.07)); else c[T] += i * 120; return c; }),
  volley: (cue) => each(6, (i) => { const c = cue.slice(); c[T] += i * 350; if (isAir(c)) c[HEIGHT] = clamp(c[HEIGHT] + (i % 2 ? 14 : -10), 20, 200); return c; }),
};
const each = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
export { ANGLE, COLOUR, EFFECT, HEIGHT, SIZE, T, TRACK };
