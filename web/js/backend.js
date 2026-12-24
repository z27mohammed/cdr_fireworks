// The only door to the outside. In the game that is the client script. A web page that wants to show the
// designer without a game sets window.cdrBackend before this file is loaded:
//   { call(name, data) -> Promise, listen(fn), canPlace: false }
const nui = {
  canPlace: true,
  async call(name, data = {}) {
    const res = await fetch(`https://${window.GetParentResourceName?.() ?? 'cdr_fireworks'}/${name}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    return res.json();
  },
  listen(fn) { window.addEventListener('message', (e) => { if (e.data && typeof e.data.action === 'string') fn(e.data.action, e.data.data); }); },
};
export const backend = window.cdrBackend ?? nui;

/** Asks the client script. A call that fails comes back as { err }. */
export const post = (name, data) => backend.call(name, data).catch(() => ({ err: 'failed' }));
/** Asks the server: { result } or { err } */
export const request = (action, data) => post('request', { action, data });
