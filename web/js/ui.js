// Small helpers for elements, dialogs and messages. Text always goes in as text, never as HTML.
import { t } from './i18n.js';

export function h(tag, props, ...children) {
  const e = document.createElement(tag);
  if (tag === 'input') e.autocomplete = 'off';
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') e[k] = v;
    else if (k.startsWith('--')) e.style.setProperty(k, v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...children.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}

/** Swaps the content of an element; false and null are left out */
export const fill = (e, ...children) => e.replaceChildren(...children.flat(3).filter((c) => c !== null && c !== undefined && c !== false));

const PATHS = {
  play: 'M7 4.5v15l12-7.5z', pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z', start: 'M6 5h2.4v14H6zM19 5v14L9.6 12z', stop: 'M6 6h12v12H6z',
  close: 'M5.6 7 7 5.6l5 5 5-5L18.4 7l-5 5 5 5-1.4 1.4-5-5-5 5L5.6 17l5-5z', plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z', minus: 'M5 11h14v2H5z',
  undo: 'M9.5 5 4 10l5.5 5v-3.5H14a3.5 3.5 0 0 1 0 7h-3V21h3a6 6 0 0 0 0-12H9.5z', redo: 'M14.5 5 20 10l-5.5 5v-3.5H10a3.5 3.5 0 0 0 0 7h3V21h-3a6 6 0 0 1 0-12h4.5z',
  all: 'M4 5h2v14H4zM18 5h2v14h-2zM10 8l-3 4 3 4v-3h4v3l3-4-3-4v3h-4z', gear: 'M10.6 3h2.8l.5 2.4 1.7.7 2-1.3 2 2-1.3 2 .7 1.7 2.4.5v2.8l-2.4.5-.7 1.7 1.3 2-2 2-2-1.3-1.7.7-.5 2.4h-2.8l-.5-2.4-1.7-.7-2 1.3-2-2 1.3-2-.7-1.7L2.6 13.8V11l2.4-.5.7-1.7-1.3-2 2-2 2 1.3 1.7-.7zM12 9a3.2 3.2 0 1 0 0 6.4A3.2 3.2 0 0 0 12 9z',
  copy: 'M8 3h11v13h-3v5H5V8h3zm2 5h6v6h1V5h-7zM7 10v9h7v-9z', paste: 'M9 3h6v2h4v16H5V5h4zM7 7v12h10V7h-2v2H9V7z', trash: 'M9 3h6v2h5v2H4V5h5zM6 8h12l-1 13H7zm3.5 2.5.4 8h1.4l-.3-8zm3.8 0-.3 8h1.4l.4-8z',
  mirror: 'M11 3h2v18h-2zM9 7v10H3zM15 7l6 10h-6z', twice: 'M4 4h10v10H4zm2 2v6h6V6zM16 9h4v11H9v-4h2v2h7v-7h-2z', flag: 'M6 3h2v1h11l-3 4 3 4H8v9H6z',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('icon', name); p.setAttribute('d', PATHS[name]); p.setAttribute('fill-rule', 'evenodd'); s.append(p);
  return s;
}
export const iconButton = (name, label, onclick, extra = {}) => h('button', { type: 'button', class: 'ico', title: label, 'aria-label': label, onclick, ...extra }, icon(name));
/** A second click while the first one is still being worked on does nothing */
const once = (fn) => { let busy = false; return async (e) => { if (busy) return; busy = true; try { await fn(e); } finally { busy = false; } }; };
export const button = (label, onclick, kind = '', extra = {}) => h('button', { type: 'button', class: `btn ${kind}`, onclick: once(onclick), ...extra }, label);

/** One of several choices, usable with the arrow keys. options = [[value, label], ...] */
export function choice(label, options, value, onpick) {
  const box = h('div', { class: 'choice', role: 'radiogroup', 'aria-label': label });
  const draw = (v) => { for (const b of box.children) { const on = b.dataset.value === String(v); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } };
  const pick = (b) => { draw(b.dataset.value); b.focus(); onpick(options.find(([v]) => String(v) === b.dataset.value)[0]); };
  for (const [v, text] of options) box.append(h('button', { type: 'button', role: 'radio', 'data-value': v, onclick: (e) => pick(e.currentTarget) }, text));
  box.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault(); e.stopPropagation();
    const all = [...box.children], turn = document.documentElement.dir === 'rtl' && e.key.match(/Left|Right/) ? -1 : 1;
    pick(all[(all.indexOf(document.activeElement) + step * turn + all.length) % all.length]);
  });
  draw(value); box.set = draw;
  return box;
}
export const field = (label, control, hint) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), control, hint && h('span', { class: 'hint' }, hint));
export const group = (label, control, hint) => h('div', { class: 'field' }, h('span', { class: 'label' }, label), control, hint && h('span', { class: 'hint' }, hint));
export const select = (options, value, onchange, extra = {}) => h('select', { ...extra, onchange: (e) => onchange?.(e.target.value) }, options.map(([v, text]) => h('option', { value: v, selected: v === value }, text)));

let layer;
const openDialogs = [];
export const closeDialogs = () => { for (const close of [...openDialogs]) close(); };
export const dialogOpen = () => openDialogs.length > 0;
// A key that is held down repeats itself. It must not press the button of the dialog that its first press has just opened.
window.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter' && e.target.closest?.('button')) e.preventDefault(); }, true);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openDialogs.length) { e.preventDefault(); if (!e.repeat) openDialogs.at(-1)(); } });
/** Everything in a box that the Tab key stops at, in order */
export const focusable = (box) => [...box.querySelectorAll('button, input, select, textarea, [tabindex="0"]')].filter((x) => !x.disabled && x.tabIndex >= 0 && x.offsetParent);

/** build(close) returns the content. Resolves with what close(...) was given, or undefined. */
export function dialog(title, build, kind = '') {
  layer ??= document.querySelector('#dialogs');
  return new Promise((done) => {
    const before = document.activeElement;
    const close = (value) => { if (!openDialogs.includes(close)) return; openDialogs.splice(openDialogs.indexOf(close), 1); back.remove(); before?.isConnected && before.focus(); done(value); };
    const box = h('div', { class: `dialog ${kind}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', null, h('h2', null, title), iconButton('close', t('close'), () => close())));
    box.append(h('div', { class: 'dialog-body' }, build(close)));
    const born = performance.now(); // the second press of a double-click must not close what the first one has opened
    const back = h('div', { class: 'back', onpointerdown: (e) => { if (e.target === back && performance.now() - born > 400) close(); } }, box);
    back.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) close(); }
      if (e.key !== 'Tab') return;
      const all = focusable(box), i = all.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
    });
    layer.append(back); openDialogs.push(close);
    (box.querySelector('[autofocus]') ?? box.querySelector('.dialog-body button, .dialog-body input, .dialog-body select, .dialog-body textarea') ?? box.querySelector('button')).focus();
  });
}
export const confirm = (title, text, yes, kind = 'danger') => dialog(title, (close) => [h('p', null, text), h('footer', null, button(t('cancel'), () => close(false)), button(yes, () => close(true), kind))], 'small');

let timer;
/** A short message at the bottom of the screen */
export function notice(text, bad = false) {
  const box = document.querySelector('#notice');
  box.textContent = text; box.className = bad ? 'bad on' : 'on';
  clearTimeout(timer); timer = setTimeout(() => box.classList.remove('on'), Math.max(3200, text.length * 70));
}
