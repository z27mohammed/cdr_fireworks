let strings = {}, lang = 'en';
export function setLanguage(code, texts) {
  lang = code; strings = texts;
  document.documentElement.lang = code; document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
}
export const language = () => lang;
export const has = (key) => key in strings;
export const t = (key, vars) => (strings[key] ?? key).replace(/\{(\w+)\}/g, (all, k) => vars?.[k] ?? all);
/** the text for an error key of the server */
export const error = (key, vars) => t(has(key) ? key : 'failed', vars);

const two = (n) => String(n).padStart(2, '0');
/** 75 -> 1:15, 3675 -> 1:01:15 */
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
/** 12.35 -> 0:12.35 */
export const exact = (ms) => `${Math.floor(ms / 60000)}:${(Math.floor(ms / 10) / 100 % 60).toFixed(2).padStart(5, '0')}`;

// The letters of the poster font. A text with any other letter is set in the second poster font as a whole: a line never mixes the two.
// Checked against the font by tests/tools/fonts.py --check.
const OWN = /^[\u0020-\u007e\u00a0-\u0107\u010c-\u010e\u0112-\u0113\u0116-\u011b\u011e-\u011f\u0122-\u0123\u0126-\u0127\u012a-\u012b\u012e-\u012f\u0131\u0136-\u0137\u0139-\u013e\u0141-\u0148\u014c-\u014d\u0150-\u015b\u015e-\u0165\u016a-\u016b\u016e-\u017e\u0192\u0218-\u021b\u0300-\u0304\u0306-\u0308\u030a-\u030c\u0312\u0326-\u0328\u060c\u0615\u061b\u061f\u0621-\u063a\u0640-\u0658\u0660-\u0671\u0679\u067e\u0686\u0688\u0691\u0698\u06a1\u06a4\u06a9\u06af\u06ba\u06be\u06c1-\u06c3\u06cc\u06d2-\u06d4\u06d8\u06ed\u06f0-\u06f9\u1e80-\u1e85\u1ef2-\u1ef3\u2013-\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2039-\u203a\u20ac\u20ba\u20bd\u2122\u2212]*$/;
/** The class for a text in the poster font */
export const poster = (text) => (OWN.test(text) ? '' : 'other');
