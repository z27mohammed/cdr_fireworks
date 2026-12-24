import { backend, post } from './backend.js';
import { setLanguage, error, t } from './i18n.js';
import { shared } from './shared.js';
import { button, dialog, notice } from './ui.js';
import { count, placing } from './hud.js';
import { play } from './audio.js';
import { settingsForm } from './settings.js';
import * as designer from './designer.js';

function init(d) { setLanguage(d.lang, d.strings); shared.settings = { ...shared.settings, ...d.settings }; designer.build(); }
const actions = {
  open(d) { designer.open(d); },
  state(d) { designer.update(d); },
  placing(d) { placing(d); },
  placed(d) { designer.placed(d); },
  count(d) { count(d); },
  sound(d) { play(d); },
  notice(d) { if (d.key.startsWith('ok_')) notice(t(d.key, d.vars)); else notice(error(d.key, d.vars), true); },
  async openSettings() { await dialog(t('my_settings'), (close) => [settingsForm(), button(t('done'), () => close(), 'primary')], 'small'); post('close'); },
};
backend.listen((action, data) => { if (action === 'init') init(data); else actions[action]?.(data); });
/** The page may be faster than the scripts, so it asks until somebody answers */
async function ready() { const r = await post('ready'); if (r?.err) setTimeout(ready, 500); }
document.fonts.ready.then(ready);
