// Dates in words and fields for a date, in the language of the page. The browser inside the game is always American: its own
// date field would read 11/10 as the tenth of November. All times here are times on the wall of the server, without a time zone.
import { language, t } from './i18n.js';
import { group, h, select } from './ui.js';

/** An owner may add a language file with a name that the browser does not know */
function tag() { try { return language() === 'en' ? 'en-GB' : Intl.getCanonicalLocales(language())[0]; } catch { return 'en-GB'; } }
const format = (options) => new Intl.DateTimeFormat(`${tag()}-u-ca-gregory-nu-latn`, { timeZone: 'UTC', hourCycle: 'h23', ...options });
/** 0.25 or 0,25 */
export const decimal = (n, digits = 0) => new Intl.NumberFormat(`${tag()}-u-nu-latn`, { minimumFractionDigits: digits }).format(n);
const two = (n) => String(n).padStart(2, '0');
/** 'YYYY-MM-DD HH:MM' as a number to count with */
export const wall = (at) => Date.parse(`${at.replace(' ', 'T')}:00Z`);
/** lunedì 11 ottobre 2027 alle ore 20:30 */
export const inWords = (at) => format({ dateStyle: 'full', timeStyle: 'short' }).format(wall(at));
/** 11 ottobre 2027 alle ore 20:30:00 */
export const withSeconds = (ms) => format({ dateStyle: 'long', timeStyle: 'medium' }).format(ms);

/** A good first proposal for a plan: eight in the evening, today or tomorrow */
export function evening(now) {
  const day = wall(`${now.slice(0, 10)} 20:00`), at = new Date(day - wall(now) > 1800000 ? day : day + 86400000);
  return at.toISOString().slice(0, 16).replace('T', ' ');
}

/** Day, month by name, year, hour and minute, and the whole moment in words below. onchange gets 'YYYY-MM-DD HH:MM'. */
export function dateFields(at, now, onchange) {
  let [y, m, d, hour, minute] = at.split(/\D/).map(Number);
  const range = (from, to, text) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, text(from + i)]);
  const pick = (key, options, value, set) => select(options, value, (v) => { set(Number(v)); days(); tell(); }, { 'aria-label': t(key), 'data-part': key });
  const month = (n) => format({ month: 'long' }).format(Date.UTC(2027, n - 1, 1)), thisYear = Number(now.slice(0, 4));
  const day = pick('day', [], d, (v) => { d = v; }), words = h('p', { class: 'hint words', 'aria-live': 'polite' });
  const days = () => { const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); d = Math.min(d, last); day.replaceChildren(...range(1, last, String).map(([v, text]) => h('option', { value: v, selected: v === d }, text))); };
  const tell = () => { const chosen = `${y}-${two(m)}-${two(d)} ${two(hour)}:${two(minute)}`; words.textContent = inWords(chosen); onchange(chosen); };
  days(); tell();
  return h('div', { class: 'moment-fields' },
    group(t('date'), h('div', { class: 'date' }, day, pick('month', range(1, 12, month), m, (v) => { m = v; }), pick('year', range(Math.min(thisYear, y), Math.max(thisYear + 5, y), String), y, (v) => { y = v; }))),
    group(t('clock'), h('div', { class: 'date', dir: 'ltr' }, pick('hour', range(0, 23, two), hour, (v) => { hour = v; }), ':', pick('minute', range(0, 59, two), minute, (v) => { minute = v; }))), words);
}
