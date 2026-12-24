// The show format and its rules, the same as shared/show.lua. Works in a page and in node.
//   show = { name, message, zero, cues: [[ms, track, effect, colour, height, size, angle], ...] }
import { EFFECTS } from './effects.js';

export const TRACKS = 8;
export const TAIL = 5000;
export const LIMITS = { cues: 800, perSecond: 30, length: 600, effects: 40, tracks: TRACKS };
export const T = 0, TRACK = 1, EFFECT = 2, COLOUR = 3, HEIGHT = 4, SIZE = 5, ANGLE = 6;

export const rise = (height) => Math.floor(900 + height * 9);
export const isAir = (cue) => EFFECTS[cue[EFFECT]].kind === 'air';
/** when something of this cue is seen first */
export const begins = (cue) => cue[T] - (isAir(cue) ? rise(cue[HEIGHT]) : 0);
export const lengthOf = (show) => Math.max(show.zero, show.cues.length ? show.cues.at(-1)[T] : 0) + TAIL;
export const sortCues = (cues) => cues.sort((a, b) => a[T] - b[T] || a[TRACK] - b[TRACK]);

const fail = (key) => { throw Object.assign(new Error(key), { key }); };
const num = (v, lo, hi, key = 'bad_cue') => { if (typeof v === 'string') v = v.trim() === '' ? NaN : Number(v); return typeof v === 'number' && v >= lo && v <= hi ? v : fail(key); };
export function text(v, max, key) {
  if (typeof v !== 'string') fail(key);
  v = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return [...v].length > max ? fail(key) : v;
}
const round = (v, step = 1) => Math.floor(v * step + 0.5) / step;

/** A clean copy with nothing but known, valid fields. Throws an error with a key for the message. */
export function clean(raw, limits = LIMITS) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.cues)) fail('bad_show');
  const name = text(raw.name, 40, 'bad_name') || fail('bad_name');
  const message = text(raw.message ?? '', 60, 'bad_message');
  if (!raw.cues.length) fail('empty_show');
  if (raw.cues.length > limits.cues) fail('too_many_cues');
  const longest = limits.length * 1000;
  const cues = sortCues(raw.cues.map((c) => {
    if (!Array.isArray(c) || typeof c[EFFECT] !== 'string' || !Object.hasOwn(EFFECTS, c[EFFECT])) fail('bad_cue');
    if (typeof c[COLOUR] !== 'string' || !/^[0-9a-f]{6}$/i.test(c[COLOUR])) fail('bad_cue');
    const track = num(c[TRACK], 1, TRACKS);
    if (track % 1) fail('bad_cue');
    return [round(num(c[T], 0, longest)), track, c[EFFECT], c[COLOUR].toLowerCase(), round(num(c[HEIGHT], 0, 200)), round(num(c[SIZE], 0.3, 4), 10), round(num(c[ANGLE], -45, 45))];
  }));
  for (let i = limits.perSecond; i < cues.length; i++) if (cues[i][T] - cues[i - limits.perSecond][T] < 1000) fail('too_dense');
  return { name, message, zero: Math.floor(num(raw.zero ?? 0, 0, longest, 'bad_show')), cues };
}

/** Share text: one line per cue, so it can be read, compared and mended by hand */
export function toText(show) {
  return `{"cdr_fireworks":1,"name":${JSON.stringify(show.name)},"message":${JSON.stringify(show.message)},"zero":${show.zero},"cues":[\n${show.cues.map((c) => JSON.stringify(c)).join(',\n')}\n]}`;
}
export function fromText(value, limits) {
  let raw;
  try { raw = JSON.parse(value.slice(value.indexOf('{'), value.lastIndexOf('}') + 1)); } catch { fail('not_a_show'); }
  if (raw?.cdr_fireworks !== 1) fail('not_a_show');
  return clean(raw, limits);
}

/** What {year} becomes when this show plays at this time ('YYYY-MM-DD HH:MM'), the same rule as in server/schedule.lua */
export function yearOf(id, time) {
  const [year, month] = time.split('-').map(Number);
  return id === 'new_year' && month === 12 ? year + 1 : year;
}

/** How many effects are alive in each step of time, for the load bar */
export function load(cues, step = 250) {
  const out = [];
  for (const c of cues) {
    const to = Math.ceil((c[T] + EFFECTS[c[EFFECT]].life) / step);
    for (let i = Math.max(0, Math.floor(c[T] / step)); i < to; i++) out[i] = (out[i] ?? 0) + 1;
  }
  return Array.from(out, (v) => v ?? 0);
}

/** Launch point and burst of a cue on a row of launch points in metres: { x0, x, y } */
export function where(points, cue) {
  const x0 = points[(cue[TRACK] - 1) % points.length];
  return { x0, x: x0 + Math.tan((cue[ANGLE] * Math.PI) / 180) * cue[HEIGHT], y: cue[HEIGHT] };
}
/** The row that the preview uses */
export const row = (count, gap = 38) => Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * gap);
export const tracksOf = (cues) => cues.reduce((n, c) => Math.max(n, c[TRACK]), 1);
