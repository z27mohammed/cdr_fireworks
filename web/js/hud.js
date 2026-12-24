// What every player sees: the countdown, the message at the big moment, and the help while launch points are set.
import { clock, poster, t } from './i18n.js';
import { fill, h } from './ui.js';
import { shared } from './shared.js';

const root = document.querySelector('#count'), PETALS = 10, SHOWN = 8000, FADE = 900;
let job = null;             // what is counted down: { zero, total, name, place, message }. zero = its moment, on the clock of the page
let next = null;            // a countdown that came while a message was on the screen
let message = false, shown = '', timer = 0;
const digits = (text) => [...text].map((c) => h('span', { class: c === ':' ? 'colon' : 'digit' }, c));
const petals = () => Array.from({ length: PETALS }, (_, i) => h('i', { '--n': i }));
const until = (which) => which.zero - performance.now();

/** data = { left (ms), total (ms), name, place, message }, or false for an empty screen */
export function count(data) {
  if (!data) { next = null; return after(); }
  const came = { ...data, zero: performance.now() + data.left };
  if (poster(data.message ?? '')) document.fonts?.load('900 1em Vollkorn', data.message); // so that it is there when the message is needed
  // The next show may be announced in the very moment in which this one has its message. The message comes first and stays until its end.
  if (!message && job?.message && until(job) < 150) moment();
  if (message && !(came.name === job.name && came.place === job.place && data.left > 0)) { next = came; return; } // the same show again = it was started anew
  message = false;
  job = came; shown = ''; step();
}
function step() {
  clearTimeout(timer);
  const left = until(job), size = shared.settings.countdown;
  if (left <= 0) { if (left > -2000 || job.waited) moment(); else after(); return; }
  timer = setTimeout(step, Math.max(15, Math.min(1000, left % 1000 || 1000))); // wakes up exactly when the number changes
  if (size === 'off' || left > job.total) { root.className = ''; return; }
  const s = Math.ceil(left / 1000), big = s <= 10 && size === 'large', now = `${big}${s}`;
  if (now === shown) return;
  shown = now;
  if (!big) {
    root.className = 'waiting on';
    root.replaceChildren(h('div', { class: 'label-print' }, job.name && h('span', { class: 'of', dir: 'auto' }, job.name), h('div', { class: 'digits', dir: 'ltr' }, digits(clock(s))), job.place && h('span', { class: 'of', dir: 'auto' }, job.place)));
    return;
  }
  if (!root.classList.contains('last')) { root.className = 'last on'; root.replaceChildren(h('div', { class: 'disc' }, petals(), h('b'))); }
  root.querySelectorAll('i').forEach((p, i) => p.classList.toggle('gone', PETALS - i > s));
  root.querySelector('b').replaceWith(h('b', { dir: 'ltr' }, String(s)));
}
function moment() {
  clearTimeout(timer);
  const size = shared.settings.countdown;
  if (size === 'off' || !job.message) return after();
  message = true; root.className = `moment on ${size}`;
  fill(root, size === 'large' && h('div', { class: 'rays' }, petals()), h('p', { dir: 'auto', class: poster(job.message) }, job.message));
  timer = setTimeout(() => { root.classList.remove('on'); timer = setTimeout(after, FADE); }, SHOWN);
}
/** The screen is free: for the countdown that has waited, or for the message whose moment came in the meantime */
function after() {
  const said = message && job.message;
  clearTimeout(timer); message = false; root.replaceChildren(); root.className = '';
  job = next; next = null; shown = '';
  if (!job || until(job) < -SHOWN - FADE - 500 || (until(job) <= 0 && job.message === said)) { job = null; return; } // too late, or the same words again
  job.waited = true; step();
}

const help = document.querySelector('#placing');
export function placing(data) {
  help.hidden = !data;
  if (!data) return;
  const key = (k, label) => h('span', null, h('kbd', null, k), label);
  help.replaceChildren(h('strong', null, t('placing_title', { n: data.count, max: data.max })), key('E', t('key_add')), key('Backspace', t('key_back')), key('Enter', t('key_done')));
}
