// The designer: shows on one side, the sky in the middle, the chosen effect on the other side, the timeline below.
import { backend, post, request } from './backend.js';
import { EFFECTS, NAMES } from './effects.js';
import { ANGLE, COLOUR, EFFECT, HEIGHT, SIZE, T, TRACK, begins, clean, fromText, isAir, lengthOf, load, row, toText, tracksOf, yearOf } from './show.js';
import { Editor, PATTERNS, newCue } from './editor.js';
import { Sky } from './sky.js';
import { Timeline } from './timeline.js';
import { figure } from './figures.js';
import { play as sound } from './audio.js';
import { clock, error, exact, poster, t } from './i18n.js';
import { dateFields, decimal, evening, inWords, wall, withSeconds } from './dates.js';
import { button, choice, closeDialogs, confirm, dialog, dialogOpen, field, fill, focusable, group, h, icon, iconButton, notice, select } from './ui.js';
import { settingsForm } from './settings.js';
import { shared } from './shared.js';

const COLOURS = ['ffc94d', 'ff9d3c', 'e2492f', 'ff8ad1', 'b79bff', '6db7ff', '58d6b0', '4fae78', 'fff0d2', 'ffffff'];
const COUNTDOWNS = [0, 10, 30, 60, 300, 600, 1800];
const root = document.querySelector('#designer');
const editor = new Editor();
export { editor };

let state = null, received = 0;                     // what the server last said
let time = 0, playing = null, heard = 0;            // playhead in ms
let brush = { effect: 'peony', colour: COLOURS[0], pattern: 'one' };
let view = 'design', placeAsked = null;
let el = {}, sky, timeline, built = '';
export const isOpen = () => !root.hidden;
const fail = (r) => notice(error(r.err), true);
const minutes = (s) => (s === 0 ? t('no_countdown') : s < 60 ? t('seconds_short', { n: s }) : t('minutes_short', { n: decimal(s / 60) }));
const nameOf = (list, id) => list.find((x) => x.id === id)?.name ?? id;

// playing ----------------------------------------------------------------------------
function seek(ms) { time = Math.max(0, ms); heard = time; if (playing) playing = { at: performance.now(), from: time }; paint(); }
function toggle() {
  if (playing) { playing = null; return paint(); }
  if (!editor.show.cues.length) return;
  if (time >= lengthOf(editor.show) - 200) time = 0;
  heard = time - 1; playing = { at: performance.now(), from: time };
  requestAnimationFrame(tick); paint();
}
function tick(now) {
  if (!playing || root.hidden) { playing = null; return; }
  time = playing.from + Math.max(0, now - playing.at);
  const end = lengthOf(editor.show), volume = shared.settings.sound / 100;
  if (volume) for (const c of editor.show.cues) {
    const from = begins(c), burst = c[T] + (EFFECTS[c[EFFECT]].burst ?? 0);
    if (isAir(c) && from > heard && from <= time) sound({ kind: 'launch', volume: volume * 0.25, far: 0.35 });
    if (burst > heard && burst <= time) sound({ kind: c[EFFECT], volume: volume * Math.min(0.85, 0.3 + c[SIZE] * 0.22), far: 0.3 });
  }
  heard = time; sky.pace(now);
  if (time >= end) { time = end; playing = null; }
  timeline.follow(time); paint();
  if (playing) requestAnimationFrame(tick);
}
let painting = false;
function paint() {
  if (painting || root.hidden) return;
  painting = true;
  requestAnimationFrame(() => {
    painting = false;
    if (root.hidden || !sky) return;
    if (view === 'design') { sky.flashes = { full: 1, soft: 0.35, off: 0 }[shared.settings.flashes]; sky.draw(editor.show, editor.show.cues.length ? time : null, row(Math.max(3, tracksOf(editor.show.cues)))); timeline.draw(); }
    el.time.textContent = exact(time);
    if (el.play.dataset.on !== String(!!playing)) { el.play.dataset.on = !!playing; el.play.replaceChildren(icon(playing ? 'pause' : 'play')); el.play.title = t(playing ? 'pause' : 'play'); el.play.setAttribute('aria-label', el.play.title); }
  });
}

// adding -----------------------------------------------------------------------------
const step = () => (timeline.snap || 0.1) * 1000;
function add(ms, track) {
  const n = Math.max(3, tracksOf(editor.show.cues));
  if (!editor.add(PATTERNS[brush.pattern](newCue(ms, track, brush.effect, brush.colour), n))) notice(error('too_many_cues'), true);
}
function paletteCard(name) {
  const card = h('button', { type: 'button', class: 'shell', 'data-effect': name, title: t(`fx_${name}`), 'aria-pressed': 'false' }, h('span', { class: 'print' }), h('span', { class: 'caption' }, t(`fx_${name}`)));
  let from = null, ghost = null;
  const drop = () => { ghost?.remove(); ghost = null; from = null; timeline.aim(0, 0, null); };
  card.addEventListener('pointerdown', (e) => { if (!e.button) { from = { x: e.clientX, y: e.clientY }; card.setPointerCapture(e.pointerId); setBrush({ effect: name }); } });
  card.addEventListener('pointermove', (e) => {
    if (!from || (e.pointerType === 'touch' && !ghost && Math.abs(e.clientY - from.y) < Math.abs(e.clientX - from.x))) return;
    if (!ghost) { if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 7) return; ghost = h('div', { class: 'carried' }, figure(name, brush.colour, 34)); document.body.append(ghost); }
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    timeline.aim(e.clientX, e.clientY, name, brush.colour);
  });
  card.addEventListener('pointerup', (e) => { const to = ghost && timeline.aim(e.clientX, e.clientY, name, brush.colour); drop(); if (to) { add(to.ms, to.track); timeline.canvas.focus(); } });
  card.addEventListener('pointercancel', drop);
  card.addEventListener('click', () => setBrush({ effect: name }));
  card.addEventListener('dblclick', () => add(timeline.snapped(time), editor.selection[0]?.[TRACK] ?? 3));
  card.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; setBrush({ effect: name }); add(timeline.snapped(time), editor.selection[0]?.[TRACK] ?? 3); } });
  return card;
}
function setBrush(next) {
  const colour = brush.colour; brush = { ...brush, ...next };
  for (const c of el.palette.querySelectorAll('.shell')) {
    const name = c.dataset.effect; c.setAttribute('aria-pressed', name === brush.effect);
    if (!c.firstChild.firstChild || (EFFECTS[name].tint && colour !== brush.colour)) c.firstChild.replaceChildren(figure(name, brush.colour, 40));
  }
}

// the chosen effect, or the show when nothing is chosen ----------------------------------
let refresh = [];
const live = (input, get) => { refresh.push(() => { if (document.activeElement !== input) input.value = get(); }); return input; };
function slider(label, i, min, max, stepBy, show) {
  const out = h('output'), key = `slide${i}`;
  const input = h('input', { type: 'range', min, max, step: stepBy, 'aria-label': label, oninput: (e) => { const v = Number(e.target.value); editor.edit((c) => { if (i === SIZE || isAir(c)) c[i] = v; return c; }, key); }, onchange: () => editor.settle() });
  refresh.push(() => { const v = (i === SIZE ? editor.selection : editor.selection.filter(isAir))[0]?.[i]; if (v === undefined) return; input.value = v; input.style.setProperty('--at', `${((v - min) / (max - min)) * 100}%`); out.textContent = show(v); });
  return h('label', { class: 'field slide' }, h('span', { class: 'label' }, label), out, input);
}
function swatches(value, pick) {
  const own = h('input', { type: 'color', title: t('own_colour'), 'aria-label': t('own_colour'), oninput: (e) => pick(e.target.value.slice(1), 'colour') });
  const box = h('div', { class: 'swatches', role: 'group', 'aria-label': t('colour') }, COLOURS.map((c) => h('button', { type: 'button', 'data-colour': c, '--c': `#${c}`, 'aria-label': `#${c}`, title: `#${c}`, onclick: () => pick(c) })), own);
  refresh.push(() => { const v = value(); if (!v) return; for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.colour === v); own.value = `#${v}`; });
  return box;
}
const readTime = (v) => { const p = v.trim().replace(',', '.').split(':').map(Number); return p.length <= 2 && p.every((n) => n >= 0) && v.trim() ? Math.round((p.length === 2 ? p[0] * 60 + p[1] : p[0]) * 1000) : null; };
function timeInput(label, get, set) {
  const input = h('input', { type: 'text', inputmode: 'decimal', class: 'num', 'aria-label': label, dir: 'ltr' });
  input.addEventListener('change', () => { const ms = readTime(input.value); if (ms !== null) set(ms); input.value = exact(get() ?? 0); });
  return live(input, () => exact(get() ?? 0));
}
function inspector() {
  const s = editor.selection, tint = s.some((c) => EFFECTS[c[EFFECT]].tint), air = s.some(isAir), kinds = [...new Set(s.map((c) => c[EFFECT]))];
  const now = s.length ? `${s.length}|${kinds}|${tint && [...new Set(s.map((c) => c[COLOUR]))]}` : `show|${editor.id}`;
  if (now !== built) {
    built = now; refresh = [];
    if (s.length) {
      const one = s.length === 1, name = kinds.length === 1 ? t(`fx_${kinds[0]}`) : t('selected_n', { n: s.length });
      fill(el.inspector, 
        h('div', { class: 'plate' }, kinds.slice(0, 3).map((k) => figure(k, s.find((c) => c[EFFECT] === k)[COLOUR], kinds.length === 1 ? 74 : 40))),
        h('h2', null, name), !one && kinds.length === 1 && h('p', { class: 'hint' }, t('selected_n', { n: s.length })),
        h('div', { class: 'pair' },
          field(t('time'), timeInput(t('time'), () => editor.selection[0]?.[T], (ms) => editor.move(ms - editor.selection[0][T], 0))),
          field(t('track'), live(h('input', { type: 'number', min: 1, max: 8, class: 'num', onchange: (e) => { editor.move(0, Math.round(Number(e.target.value) || 1) - editor.selection[0][TRACK]); inspector(); } }), () => editor.selection[0]?.[TRACK] ?? 1))),
        air && slider(t('height'), HEIGHT, 20, 200, 1, (v) => t('metres', { n: v })),
        slider(t('size'), SIZE, 0.3, 4, 0.1, (v) => decimal(v, 1)),
        air && slider(t('lean'), ANGLE, -45, 45, 1, (v) => `${v}°`),
        tint ? group(t('colour'), swatches(() => editor.selection.find((c) => EFFECTS[c[EFFECT]].tint)?.[COLOUR], (c, key) => { editor.set(COLOUR, c, key); setBrush({ colour: c }); })) : h('p', { class: 'hint' }, t('fixed_colours')),
        h('div', { class: 'row tools' }, iconButton('twice', t('duplicate'), duplicate), iconButton('copy', t('copy'), () => editor.copy()), !one && iconButton('mirror', t('mirror'), () => editor.mirror()), iconButton('trash', t('delete'), () => editor.remove())),
      );
    } else {
      const stats = h('dl', { class: 'facts' }), warn = h('p', { class: 'hint warn', hidden: true });
      const zeroField = timeInput(t('zero'), () => editor.show.zero, (ms) => editor.commit({ zero: Math.min(ms, editor.limits.length * 1000) }));
      refresh.push(() => {
        const { cues } = editor.show, most = Math.max(0, ...load(cues));
        stats.replaceChildren(...[[t('length'), clock(cues.length ? lengthOf(editor.show) / 1000 : 0)], [t('effects'), `${cues.length}`], [t('most_at_once'), `${most}`]].flatMap(([a, b]) => [h('dt', null, a), h('dd', null, b)]));
        warn.hidden = most <= editor.limits.effects; warn.textContent = t('over_limit', { n: editor.limits.effects });
      });
      fill(el.inspector, 
        field(t('show_name'), live(h('input', { type: 'text', maxlength: 40, oninput: (e) => editor.commit({ name: e.target.value }, 'name'), onblur: () => editor.settle() }), () => editor.show.name)),
        field(t('message'), live(h('input', { type: 'text', maxlength: 60, dir: 'auto', oninput: (e) => editor.commit({ message: e.target.value }, 'message'), onblur: () => editor.settle() }), () => editor.show.message), t('message_hint')),
        field(t('zero'), zeroField), button(t('set_to_playhead'), () => editor.commit({ zero: timeline.snapped(time) }), 'quiet'),
        stats, warn);
    }
  }
  for (const fn of refresh) fn();
}
const duplicate = () => { if (!editor.duplicate(step())) notice(error('too_many_cues'), true); };

// shows ------------------------------------------------------------------------------------
function listShows() {
  el.shows.replaceChildren(...state.shows.map((s) => {
    const on = s.id === editor.id;
    return h('li', null, h('button', { type: 'button', class: 'show', 'aria-current': on ? 'true' : null, onclick: () => openShow(s.id) },
      h('span', { class: 'prints' }, s.top.map(([e, c]) => figure(e, c, 24))),
      h('span', { class: 'name' }, s.name),
      h('span', { class: 'meta' }, h('span', null, clock(s.length / 1000)), h('span', null, t('cue_count', { n: s.count })), (s.changed || !s.included) && h('span', { class: s.changed ? 'tag changed' : 'tag' }, t(s.changed ? 'changed' : 'own')))));
  }));
  const own = state.shows.find((s) => s.id === editor.id);
  el.remove.hidden = !own || (own.included && !own.changed);
  el.remove.title = t(own?.changed ? 'restore' : 'delete'); el.remove.setAttribute('aria-label', el.remove.title);
  el.remove.replaceChildren(icon(own?.changed ? 'undo' : 'trash'));
}
/** Asks what to do with unsaved changes. Resolves true when it is fine to go on. */
async function leave() {
  if (!editor.dirty || !editor.show.cues.length) return true;
  const what = await dialog(t('leave_title', { show: editor.show.name || t('untitled') }), (close) => h('footer', null, button(t('cancel'), () => close()), button(t('discard'), () => close('discard'), 'danger'), button(t('save'), () => close('save'), 'primary', { autofocus: true })), 'small');
  return what === 'discard' || (what === 'save' && save());
}
async function openShow(id, ask = true) {
  if (ask && !(await leave())) return;
  const r = await request('load', { id });
  if (!r.result) return fail(r);
  adopt(r.result, { id, rev: r.result.rev, included: state.shows.find((s) => s.id === id)?.included });
}
function adopt(show, meta) { playing = null; time = 0; heard = 0; editor.reset(show, meta); timeline.showAll(); if (state) listShows(); }
async function newShow() { if (await leave()) { adopt({ name: t('untitled'), message: '', zero: 0, cues: [] }, {}); timeline.canvas.focus(); } }

let saving = null;
/** One save at a time: whoever asks while one is running gets its result. A copy waits for it and is made then. */
async function save(copy = false) { if (copy) await saving; return (saving ??= store(copy).finally(() => { saving = null; })); }
async function store(copy) {
  const version = editor.show;
  let show;
  try { show = clean({ ...editor.show, name: editor.show.name.trim() || t('untitled') }, editor.limits); } catch (e) { return void notice(error(e.key), true); }
  const r = await request('saveShow', { id: copy ? null : editor.id, rev: copy ? null : editor.rev, show });
  if (!r.result) return void fail(r);
  editor.markSaved({ id: r.result.id, rev: r.result.rev }, version);
  listShows();
  notice(t('ok_saved'));
  return true;
}
async function removeShow() {
  const s = state.shows.find((x) => x.id === editor.id), back = s.changed;
  if (!(await confirm(t(back ? 'restore_title' : 'delete_title', { show: s.name, name: s.name }), t(back ? 'restore_text' : 'delete_text'), t(back ? 'restore' : 'delete')))) return;
  const r = await request('deleteShow', { id: s.id });
  if (!r.result) return fail(r);
  notice(t(back ? 'ok_restored' : 'ok_deleted'));
  openShow(back ? s.id : state.shows.find((x) => x.id !== s.id).id, false);
}
async function importShow() {
  if (!(await leave())) return;
  const show = await dialog(t('import_title'), (close) => {
    const area = h('textarea', { rows: 9, dir: 'ltr', spellcheck: 'false', 'aria-label': t('import_text'), autofocus: true }), warn = h('p', { class: 'hint warn', role: 'alert' });
    return [h('p', null, t('import_text')), area, warn, h('footer', null, button(t('cancel'), () => close()), button(t('import'), () => { try { close(fromText(area.value, editor.limits)); } catch (e) { warn.textContent = error(e.key); } }, 'primary'))];
  });
  if (show) { adopt(show, { dirty: true }); notice(t('ok_imported')); }
}
function exportShow() {
  let text;
  try { text = toText(clean(editor.show, editor.limits)); } catch (e) { return notice(error(e.key), true); }
  dialog(t('export_title'), () => {
    const area = h('textarea', { rows: 9, readonly: true, dir: 'ltr', value: text, 'aria-label': t('export_title') });
    // the clipboard of the browser is closed inside the game, the old way works in both
    return [h('p', null, t('export_text')), area, h('footer', null, button(t('copy_text'), () => { area.focus(); area.select(); document.execCommand('copy'); notice(t('ok_copied')); }, 'primary', { autofocus: true }))];
  });
}

// starting -----------------------------------------------------------------------------------
async function startDialog() {
  if (!editor.show.cues.length) return notice(error('empty_show'), true);
  const unsaved = editor.dirty || !editor.id, tracks = tracksOf(editor.show.cues);
  const places = [...state.places.map((p) => [p.id, p.name]), ...(backend.canPlace ? [['', t('here')]] : [])];
  const choose = { place: places[0]?.[0] ?? '', countdown: 0, near: false };
  const go = await dialog(t('start_show'), (close) => {
    const note = h('p', { class: 'hint' });
    const wrap = () => { const n = choose.place ? state.places.find((p) => p.id === choose.place).points.length : tracks; note.textContent = tracks > n ? t('tracks_wrap', { tracks, points: n }) : t('points_n', { n }); };
    wrap();
    return [
      h('p', { class: `poster ${poster(editor.show.name)}` }, editor.show.name || t('untitled')),
      field(t('where'), select(places, choose.place, (v) => { choose.place = v; wrap(); }, { autofocus: true })), note,
      group(t('countdown'), choice(t('countdown'), COUNTDOWNS.slice(0, 6).map((n) => [n, minutes(n)]), 0, (v) => { choose.countdown = v; })),
      h('label', { class: 'tick' }, h('input', { type: 'checkbox', onchange: (e) => { choose.near = e.target.checked; } }), t('only_near')),
      h('footer', null, backend.canPlace && button(t('try_out'), () => close('try'), 'quiet'), button(t(unsaved ? 'save_and_start' : 'start_show'), () => close('go'), 'primary')),
    ];
  });
  if (!go) return;
  if (go === 'try') {
    const { name, message } = editor.show;
    const r = await post('tryOut', { show: { ...editor.show, name: name || t('untitled'), message: message.replaceAll('{year}', yearOf(editor.id, state.time)) } });
    if (r.result) hide(); else fail(r);
    return;
  }
  if (unsaved && !(await save())) return;
  playing = null; paint();
  const r = await request('start', { show: editor.id, countdown: choose.countdown, near: choose.near, ...(choose.place ? { place: choose.place } : { here: Math.min(8, tracks) }) });
  if (r.result) notice(t('ok_started')); else fail(r);
}
async function stop(run) {
  const entry = run.start > serverNow() && state.schedule.find((e) => e.id === run.entry && e.next); // announced by the schedule, not begun yet
  if (entry && !(await confirm(t('stop_title', { show: run.name }), t('stop_text', { time: inWords(entry.next) }), t('stop')))) return;
  const r = await request('stop', { id: run.id });
  if (r.err) fail(r); else notice(t('ok_stopped'));
}
const serverNow = () => state.now + performance.now() - received;
const lines = new Map(); // run id -> its line in the header. The line stays, only its words change: so the button keeps the focus and every click
function listRunning() {
  if (!state || root.hidden) return;
  for (const [id, line] of lines) if (!state.running.some((r) => r.id === id)) { line.remove(); lines.delete(id); }
  const now = serverNow();
  for (const r of state.running) {
    if (!lines.has(r.id)) {
      const line = h('span', { class: 'live' }, h('span'), h('button', { type: 'button', class: 'btn small', 'aria-label': `${t('stop')}: ${r.name}`, onclick: () => { const run = state.running.find((x) => x.id === r.id); if (run) stop(run); } }, t('stop')));
      lines.set(r.id, line); el.running.append(line);
    }
    const place = r.place && nameOf(state.places, r.place), show = `\u2068${r.name}${place ? ` (${place})` : ''}\u2069`, left = (r.zero - now) / 1000;
    const words = left > 0 && now < r.start ? t('starts_in', { show, time: clock(left) }) : t('playing_at', { show }), text = lines.get(r.id).firstChild;
    if (text.textContent !== words) text.textContent = words;
  }
  el.running.hidden = !lines.size;
}

// places --------------------------------------------------------------------------------------
/** Launch points seen from above, north is up */
function plan(points) {
  const c = h('canvas', { width: 880, height: 560, class: 'plan', 'aria-hidden': 'true' }), x = c.getContext('2d'); // drawn large, shown at any size
  x.scale(4, 4);
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const span = Math.max(20, (Math.max(...xs) - Math.min(...xs)) / 1.5, Math.max(...ys) - Math.min(...ys)), k = 96 / span;
  x.strokeStyle = '#2b5878'; for (let i = -6; i <= 6; i++) { x.beginPath(); x.moveTo(110 + i * 20, 0); x.lineTo(110 + i * 20, 140); x.moveTo(0, 70 + i * 20); x.lineTo(220, 70 + i * 20); x.stroke(); }
  x.font = '600 11px "Familjen Grotesk"'; x.textAlign = 'center'; x.textBaseline = 'middle';
  points.forEach((p, i) => { const px = 110 + (p.x - cx) * k, py = 70 - (p.y - cy) * k; x.fillStyle = '#c93a22'; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillText(i + 1, px, py + 0.5); });
  return c;
}
async function askName(title, value = '') {
  return dialog(title, (close) => { const i = h('input', { type: 'text', maxlength: 40, value, autofocus: true, onkeydown: (e) => { if (e.key === 'Enter' && i.value.trim()) close(i.value.trim()); } }); return [field(t('place_name'), i), h('footer', null, button(t('cancel'), () => close()), button(t('done'), () => i.value.trim() && close(i.value.trim()), 'primary'))]; }, 'small');
}
async function setPoints(place) { placeAsked = place; const r = await post('place', { points: [] }); if (r.result) hide(); else { placeAsked = null; fail(r); } }
/** back from walking around in the game */
export async function placed(points) {
  const place = placeAsked; placeAsked = null;
  reveal();
  if (points && place) await savePlace(place.id, place.name, points);
}
async function savePlace(id, name, points) { const r = await request('savePlace', { id, name, points }); if (r.result) notice(t('ok_saved')); else fail(r); }
function listPlaces() {
  fill(el.places, 
    h('div', { class: 'intro' }, h('h1', null, t('tab_places')), h('p', null, t('places_text')), backend.canPlace ? button(t('new_place'), async () => { const name = await askName(t('new_place')); if (name) setPoints({ id: null, name }); }, 'primary') : h('p', { class: 'hint' }, t('places_demo'))),
    h('ul', { class: 'cards' }, state.places.map((p) => {
      const far = h('span');
      if (backend.canPlace) post('distance', { point: p.points[0] }).then((r) => { if (Number.isFinite(r.result)) far.textContent = t('metres', { n: r.result }); });
      return h('li', { class: 'card' }, plan(p.points), h('h3', null, p.name), h('p', { class: 'meta' }, h('span', null, t('points_n', { n: p.points.length })), far),
        p.fixed ? h('p', { class: 'hint' }, t('from_config')) : h('div', { class: 'row' },
          button(t('rename'), async () => { const name = await askName(t('rename'), p.name); if (name) savePlace(p.id, name, p.points); }, 'small'),
          backend.canPlace && button(t('set_again'), () => setPoints({ id: p.id, name: p.name }), 'small'),
          button(t('delete'), async () => { if (await confirm(t('delete_title', { name: p.name }), t('delete_text'), t('delete'))) { const r = await request('deletePlace', { id: p.id }); if (r.result) notice(t('ok_deleted')); else fail(r); } }, 'small')));
    })));
}

// schedule ---------------------------------------------------------------------------------------
/** The clock of the server with seconds, so it can be held against a watch */
const serverTime = () => withSeconds(wall(state.time) + (state.seconds ?? 0) * 1000 + performance.now() - received);
const every = () => ['once', 'day', 'week', 'year'].map((e) => [e, t(`every_${e}`)]);
function editEntry(e) {
  const ny = e.id === 'new_year', d = { ...e, at: e.at ?? evening(state.time) };
  dialog(ny ? nameOf(state.shows, 'new_year') : t('plan_show'), (close) => {
    return [
      ny ? h('p', null, t('new_year_text')) : [dateFields(d.at, state.time, (at) => { d.at = at; }), field(t('repeat'), select(every(), d.every, (v) => { d.every = v; }))],
      field(t('show'), select(state.shows.map((s) => [s.id, s.name]), d.show, (v) => { d.show = v; })),
      field(t('place'), select(state.places.map((p) => [p.id, p.name]), d.place, (v) => { d.place = v; })),
      group(t('countdown'), choice(t('countdown'), [...new Set([...COUNTDOWNS, d.countdown])].sort((a, b) => a - b).map((n) => [n, minutes(n)]), d.countdown, (v) => { d.countdown = v; })),
      h('footer', null, button(t('cancel'), () => close()), button(t('save'), async () => {
        const r = await request('saveEntry', { entry: { id: d.id, on: d.on, every: d.every, show: d.show, place: d.place, countdown: d.countdown, at: d.at } });
        if (r.result) { close(); notice(t('ok_saved')); } else fail(r);
      }, 'primary')),
    ];
  });
}
function listSchedule() {
  fill(el.schedule, 
    h('div', { class: 'intro' }, h('h1', null, t('tab_schedule')),
      h('p', null, `${t('server_time')}: `, el.clock = h('b', { class: 'num' }, serverTime()), ' (', state.zoneOk && state.zone !== 'server' ? h('bdi', { dir: 'ltr' }, state.zone) : t('zone_server'), ')'), !state.zoneOk && h('p', { class: 'hint warn' }, t('zone_unknown')),
      button(t('plan_show'), () => editEntry({ on: true, every: 'once', show: editor.id && state.shows.some((s) => s.id === editor.id) ? editor.id : state.shows[0].id, place: state.places[0]?.id, countdown: 60 }), 'primary')),
    h('ul', { class: 'entries' }, state.schedule.map((e) => h('li', { class: e.on ? 'entry' : 'entry off' },
      h('label', { class: 'switch' }, h('input', { type: 'checkbox', role: 'switch', checked: e.on, 'aria-label': t('on'), onchange: async (x) => { const r = await request('saveEntry', { entry: { ...e, on: x.target.checked } }); if (!r.result) { fail(r); listSchedule(); } } }), h('span')),
      h('span', { class: 'prints' }, state.shows.find((x) => x.id === e.show)?.top.map(([f, c]) => figure(f, c, 30))),
      h('div', { class: 'what' }, h('h3', { class: poster(nameOf(state.shows, e.show)) }, nameOf(state.shows, e.show)), e.id === 'new_year' && h('p', null, t('new_year_text')), h('p', { class: 'meta' }, h('span', null, nameOf(state.places, e.place)), h('span', null, t(`every_${e.every}`)), h('span', null, `${t('countdown')}: ${minutes(e.countdown)}`))),
      h('p', { class: e.missing ? 'next hint warn' : 'next' }, e.missing ? t(`missing_${e.missing}`) : e.next ? t('next_at', { time: inWords(e.next) }) : e.on ? t('no_next') : t('off')),
      h('div', { class: 'row' }, button(t('edit'), () => editEntry(e), 'small'), e.id !== 'new_year' && button(t('delete'), async () => { if (!(await confirm(t('delete_title', { name: nameOf(state.shows, e.show) }), t('delete_text'), t('delete')))) return; const r = await request('deleteEntry', { id: e.id }); if (r.result) notice(t('ok_deleted')); else fail(r); }, 'small'))))));
}

// page ----------------------------------------------------------------------------------------------
function show(next) {
  view = next; root.dataset.view = next; playing = null;
  for (const b of el.tabs.children) b.setAttribute('aria-current', b.dataset.view === next ? 'page' : 'false');
  if (state) render();
  if (next === 'design') { sky.resize(); timeline.resize(); paint(); }
}
/** Builds a list again without taking the keyboard focus away */
function rebuild(box, list) {
  const at = focusable(box).indexOf(document.activeElement);
  list();
  if (at >= 0) { const all = focusable(box); all[Math.min(at, all.length - 1)]?.focus({ preventScroll: true }); }
}
function render() { listRunning(); if (view === 'design') rebuild(el.shows, listShows); if (view === 'places') rebuild(el.places, listPlaces); if (view === 'schedule') rebuild(el.schedule, listSchedule); }

export function build() {
  el = {}; built = ''; lines.clear();
  const snaps = [[0, t('snap_off')], ...[0.1, 0.25, 0.5, 1].map((n) => [n, t('seconds_short', { n: decimal(n) })])];
  const tab = (id) => h('button', { type: 'button', 'data-view': id, onclick: () => show(id) }, t(`tab_${id}`));
  const shells = (kind) => h('div', { class: 'shells', role: 'group', 'aria-label': t(kind === 'air' ? 'in_the_sky' : 'from_ground') }, h('span', { class: 'label' }, t(kind === 'air' ? 'in_the_sky' : 'from_ground')), h('div', { class: 'strip' }, NAMES.filter((n) => EFFECTS[n].kind === kind).map(paletteCard)));
  const canvas = h('canvas', { class: 'sky', role: 'img', 'aria-label': t('title') });
  root.replaceChildren(
    h('header', { class: 'top' }, h('span', { class: 'brand' }, figure('burst_rwb', '', 22), t('title')), el.tabs = h('nav', null, ['design', 'places', 'schedule'].map(tab)), el.running = h('div', { class: 'running', hidden: true }), h('span', { class: 'space' }),
      iconButton('gear', t('my_settings'), () => dialog(t('my_settings'), (close) => [settingsForm(), h('footer', null, button(t('done'), () => close(), 'primary'))])), iconButton('close', t('close'), askClose)),
    h('aside', { class: 'list design-only', 'aria-label': t('shows') }, h('div', { class: 'row head' }, h('h2', null, t('shows')), iconButton('plus', t('new_show'), newShow)), el.shows = h('ul'),
      h('div', { class: 'row foot' }, button(t('import'), importShow, 'small'), button(t('export'), exportShow, 'small'), el.remove = iconButton('trash', t('delete'), removeShow))),
    h('main', { class: 'stage design-only' }, canvas, h('div', { class: 'plaque' }, el.name = h('h1', { dir: 'auto' }), el.dirty = h('span', { class: 'dirty', hidden: true }, t('unsaved'))),
      h('div', { class: 'deeds' }, el.copy = button(t('save_copy'), () => save(true), 'dark'), el.save = button(t('save'), () => save(), 'dark'), button(t('start_show'), startDialog, 'primary')),
      el.empty = h('div', { class: 'empty', hidden: true }, h('h2', null, t('empty_title')), h('p', null, t('empty_text')))),
    el.inspector = h('aside', { class: 'inspector design-only', 'aria-label': t('edit') }),
    h('div', { class: 'transport design-only' },
      iconButton('start', t('to_start'), () => { seek(0); timeline.scrollTo(-0.6); }), el.play = h('button', { type: 'button', class: 'ico big', onclick: toggle }), el.time = h('output', { class: 'time', dir: 'ltr' }),
      h('span', { class: 'rule' }), el.undo = iconButton('undo', t('undo'), () => editor.undo()), el.redo = iconButton('redo', t('redo'), () => editor.redo()), el.paste = iconButton('paste', t('paste'), paste),
      h('span', { class: 'space' }), h('span', { class: 'label' }, t('insert_as')), el.pattern = choice(t('insert_as'), Object.keys(PATTERNS).map((p) => [p, t(`pat_${p}`)]), 'one', (p) => { brush.pattern = p; }),
      h('span', { class: 'rule' }), h('span', { class: 'label' }, t('snap')), choice(t('snap'), snaps, 0.25, (v) => { timeline.snap = v; }),
      h('span', { class: 'rule' }), iconButton('minus', t('zoom_out'), () => timeline.zoomAt(timeline.w / 2, 0.7)), iconButton('plus', t('zoom_in'), () => timeline.zoomAt(timeline.w / 2, 1.43)), iconButton('all', t('zoom_all'), () => timeline.showAll())),
    el.palette = h('div', { class: 'palette design-only' }, shells('ground'), shells('air')),
    el.timeline = h('div', { class: 'timeline design-only', dir: 'ltr' }),
    el.places = h('section', { class: 'page', 'data-page': 'places' }), el.schedule = h('section', { class: 'page', 'data-page': 'schedule' }),
    el.said = h('div', { class: 'unseen', role: 'status' }),
  );
  sky = new Sky(canvas, { maxWidth: 1400 });
  timeline = new Timeline(el.timeline, editor, { time: () => time, seek, add, changed: () => {} });
  new ResizeObserver(() => { if (!root.hidden && view === 'design' && canvas.clientWidth && sky.resize()) paint(); }).observe(canvas);
  setBrush({}); show('design');
}
function paste() { if (!editor.paste(timeline.snapped(time))) notice(error('too_many_cues'), true); }

editor.on((what) => {
  if (!sky) return;
  const { cues, name } = editor.show;
  el.name.textContent = name || t('untitled'); el.name.className = poster(name); el.dirty.hidden = !editor.dirty; el.empty.hidden = cues.length > 0;
  el.undo.disabled = !editor.past.length; el.redo.disabled = !editor.future.length; el.save.disabled = !editor.dirty; el.copy.hidden = !editor.id;
  inspector(); paint(); timeline.draw();
  if (what === 'selection' && editor.selected.size === 1) { const [c] = editor.selected; el.said.textContent = `${t(`fx_${c[EFFECT]}`)}, ${exact(c[T])}, ${t('track_n', { n: c[TRACK] })}`; }
});

export function open(next) {
  update(next); reveal(); render();
  editor.limits = state.limits;
  if (!editor.id && !editor.show.cues.length && state.shows.length) openShow(state.shows[0].id, false);
}
export function update(next) { state = next; received = performance.now(); if (!root.hidden) { render(); follow(); } }
/** Somebody else has saved the show that is open here and unchanged: the editor takes the new version and keeps the playhead */
async function follow() {
  const { id, rev } = editor, now = id && state.shows.find((s) => s.id === id);
  if (!now || now.rev === rev || editor.dirty || saving) return;
  const r = await request('load', { id });
  if (r.result && editor.id === id && !editor.dirty && !saving) { editor.reset(r.result, { id, rev: r.result.rev, included: now.included }); listShows(); }
}
function reveal() { root.hidden = false; document.body.classList.add('designing'); sky.resize(); timeline.resize(); render(); inspector(); paint(); timeline.canvas.focus({ preventScroll: true }); if (!el.fitted && editor.show.cues.length) { el.fitted = true; timeline.showAll(); } }
export function hide() { playing = null; root.hidden = true; document.body.classList.remove('designing'); closeDialogs(); }
/** Unsaved work stays in the page and is there again when the designer is opened next time */
function askClose() { hide(); post('close'); }
setInterval(() => { if (state?.running.length) listRunning(); if (view === 'schedule' && !root.hidden && el.clock) el.clock.textContent = serverTime(); }, 1000);

// keys --------------------------------------------------------------------------------------------------
// on the window, because the game may leave the page without a focused element
window.addEventListener('keydown', (e) => {
  if (root.hidden || dialogOpen() || e.defaultPrevented) return;
  const typing = e.target.closest('input:not([type=range]):not([type=checkbox]), textarea, select'), ctrl = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
  if (key === 'escape') { e.preventDefault(); if (e.repeat) return; if (typing) return e.target.blur(); if (view === 'design' && editor.selected.size) return editor.select([]); return askClose(); }
  if (key === 'tab' && backend.canPlace) { // in the game the next stop could belong to another script, so the last one leads to the first
    const all = focusable(root), i = all.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all.at(e.shiftKey ? -1 : 0).focus(); }
    return;
  }
  if (typing || view !== 'design') return;
  const onTimeline = e.target === timeline.canvas;
  // a key that is held down repeats itself: good for moving, zooming, undo and redo, not for the rest
  if (e.repeat && (ctrl ? 'sxcvda'.includes(key) : key === 'm' || (onTimeline && (key === ' ' || key === 'enter')))) return e.preventDefault();
  const ran = (() => {
    if (ctrl) {
      if (key === 's') { if (editor.dirty) save(); return true; }
      const fn = { z: () => (e.shiftKey ? editor.redo() : editor.undo()), y: () => editor.redo(), c: () => editor.copy(), x: () => editor.cut(), v: paste, d: duplicate, a: () => editor.selectAll() }[key];
      fn?.(); return !!fn;
    }
    if (key === ' ' && (onTimeline || e.target.tagName !== 'BUTTON')) { toggle(); return true; }
    if (key === 'delete' || key === 'backspace') { editor.remove(); return true; }
    if (!onTimeline) return false;
    if (key === 'home') { seek(0); timeline.scrollTo(-0.6); return true; }
    if (key === 'end') { seek(editor.show.cues.length ? editor.show.cues.at(-1)[T] : 0); timeline.follow(time); return true; }
    if (key === '+' || key === '=') { timeline.zoomAt(timeline.toX(time), 1.43); return true; }
    if (key === '-') { timeline.zoomAt(timeline.toX(time), 0.7); return true; }
    if (key === 'm') { editor.mirror(); return true; }
    if (key === 'enter') { add(timeline.snapped(time), editor.selection[0]?.[TRACK] ?? 3); return true; }
    if (key === ',' || key === '.') {
      const { cues } = editor.show; if (!cues.length) return true;
      const s = editor.selection, i = s.length ? cues.indexOf(key === '.' ? s.at(-1) : s[0]) + (key === '.' ? 1 : -1) : Math.max(0, cues.findIndex((c) => c[T] >= time));
      const c = cues[(i + cues.length) % cues.length]; editor.select([c]); timeline.reveal(c); seek(c[T]); return true;
    }
    const by = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key];
    if (!by) return false;
    if (editor.selected.size) { editor.move(by[0] * step() * (e.shiftKey ? 4 : 1), by[1], `keys${by}`); const c = editor.selection[0]; timeline.reveal(c); } else if (by[0]) { seek(timeline.snapped(time + by[0] * step() * (e.shiftKey ? 4 : 1))); timeline.follow(time); }
    return true;
  })();
  if (ran) e.preventDefault();
});
