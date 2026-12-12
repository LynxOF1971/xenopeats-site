/* xenoPet in the browser (xenopeats.com/pet): the same window as the Mac and Windows app, with the link to Xeno
   running right here through Web Bluetooth (Chrome and Edge). Nothing to install, so Windows' Smart App Control
   and the Mac's "could not verify" never come up. Settings stay in this browser. */
(function () {
  const KEY = 'xenopet';
  const DEFAULTS = { look: 'xeno', size: 1, alarms: [], xenoSleep: null };
  let settings = { ...DEFAULTS };
  try { settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (_) {} };

  const hub = { settings: [], state: [], event: [] };
  let state = 'off';

  window.xeno = {
    platform: 'web',
    settings: async () => settings,
    set: async (changes) => { settings = { ...settings, ...(changes || {}) }; save(); hub.settings.forEach((f) => f(settings)); return settings; },
    onSettings: (f) => hub.settings.push(f),
    version: async () => '1.1.0 (web)',
    doThis: () => {},                                  // no desktop pet on the web

    linkXeno: () => {
      if (!navigator.bluetooth) { window.xeno.linkState('nobt'); return; }
      window.xenoLink.link();                          // straight from the click, as the browser needs
    },
    unlinkXeno: () => window.xenoLink.unlink(),
    linkState: (s, detail) => { state = s; hub.state.forEach((f) => f(s, detail)); },
    linkDevice: () => {},
    deskId: async () => {
      let id = localStorage.getItem(KEY + '-id');
      if (!id || id.length !== 16) {
        id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(KEY + '-id', id);
      }
      return id;
    },
    linkNow: async () => ({ state }),
    onLinkState: (f) => hub.state.push(f),
    onLinkDo: () => {},

    command: (text) => window.xenoLink.command(text),
    event: (e) => hub.event.forEach((f) => f(e)),
    onEvent: (f) => hub.event.push(f),
    last: async () => ({}),
  };
})();
