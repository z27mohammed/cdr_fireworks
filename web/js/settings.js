// Settings of one player: also reachable without the designer, with /fireworksettings
import { post } from './backend.js';
import { t } from './i18n.js';
import { choice, group, h } from './ui.js';
import { play } from './audio.js';
import { shared } from './shared.js';

export function settingsForm() {
  const set = (key, value) => { shared.settings = { ...shared.settings, [key]: value }; post('settings', shared.settings); };
  const pick = (key, values) => choice(t(key), values.map((v) => [v, t(`${key}_${v}`)]), shared.settings[key], (v) => set(key, v));
  const out = h('output', null, `${shared.settings.sound} %`);
  const sound = h('input', { type: 'range', min: 0, max: 100, step: 5, value: shared.settings.sound, '--at': `${shared.settings.sound}%`, 'aria-label': t('sound'), oninput: (e) => { out.textContent = `${e.target.value} %`; e.target.style.setProperty('--at', `${e.target.value}%`); }, onchange: (e) => { set('sound', Number(e.target.value)); play({ kind: 'peony', volume: (e.target.value / 100) * 0.7, far: 0.3 }); } });
  return h('div', { class: 'settings' },
    group(t('detail'), pick('detail', ['high', 'low']), t('detail_hint')),
    group(t('flashes'), pick('flashes', ['full', 'soft', 'off']), t('flashes_hint')),
    group(t('countdown'), pick('countdown', ['large', 'small', 'off'])),
    h('label', { class: 'field slide' }, h('span', { class: 'label' }, t('sound')), out, sound));
}
