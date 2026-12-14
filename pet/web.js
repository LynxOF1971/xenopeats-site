/* xenoPet in the browser (xenopeats.com/pet): the same window as the Mac and Windows app, with the link to Xeno
   running right here through Web Bluetooth (Chrome and Edge), and the screen bot walking along the bottom of the
   page. In Chrome and Edge the screen bot can also float in a small always-on-top window (Document
   Picture-in-Picture). Nothing to install. Settings stay in this browser. */
(function () {
  // no debug messages for visitors; they still show when the page runs from this computer
  if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) console.log = console.debug = () => {};
  const KEY = 'xenopet';
  const DEFAULTS = { look: 'xeno', size: 1, alarms: [], xenoSleep: null, theme: 'system', petOn: true, walk: true, chatty: true, sleepIdle: true };
  let settings = { ...DEFAULTS };
  try { settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (_) {} };

  const hub = { settings: [], state: [], event: [], float: [], page: [] };
  let state = 'off';
  const safe = (f, ...a) => { try { f(...a); } catch (_) {} };

  window.xeno = {
    platform: 'web',
    settings: async () => settings,
    set: async (changes) => {
      const before = settings.petOn;
      settings = { ...settings, ...(changes || {}) };
      save();
      hub.settings.forEach((f) => safe(f, settings));
      tellPets('settings', settings);
      if (before !== settings.petOn) placePet();
      return settings;
    },
    onSettings: (f) => hub.settings.push(f),
    version: async () => '1.2.1 (browser)',
    doThis: (what, text) => tellPets('do', what, text, true),

    linkXeno: () => {
      if (!navigator.bluetooth) { window.xeno.linkState('nobt'); return; }
      window.xenoLink.link();                          // straight from the click, as the browser needs
    },
    unlinkXeno: () => window.xenoLink.unlink(),
    releaseXeno: () => window.xenoLink.release(),
    linkState: (s, detail) => { state = s; hub.state.forEach((f) => safe(f, s, detail)); },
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
    event: (e) => hub.event.forEach((f) => safe(f, e)),
    onEvent: (f) => hub.event.push(f),
    last: async () => ({}),

    canFloat: () => 'documentPictureInPicture' in window,
    floatPet: () => floatPet(),
    onFloat: (f) => hub.float.push(f),
    onOpenPage: (f) => hub.page.push(f),
  };

  // ---------- The screen bot: src/pet.js in a frame, talking to this page through xenoHost (web/pet-web.js) ----------

  const pets = new Map();   // the frame's window → its handlers
  const linkFns = [];       // { win, f }
  let overlay = null, pipWin = null, linkHooked = false;

  function petOf(win) {
    if (!pets.has(win)) pets.set(win, { mouse: [], idle: [], do: [], settings: [] });
    return pets.get(win);
  }
  function tellPets(kind, ...args) {
    for (const p of pets.values()) for (const f of p[kind]) safe(f, ...args);
  }
  function drop(win) {
    pets.delete(win);
    for (let i = linkFns.length - 1; i >= 0; i--) if (linkFns[i].win === win) linkFns.splice(i, 1);
  }
  function hookLink() {
    if (linkHooked || !window.xenoLink) return;
    linkHooked = true;
    window.xenoLink.on((e) => { for (const l of linkFns.slice()) safe(l.f, e); });
  }

  window.xenoHost = {
    link: (win) => ({
      command: (t) => window.xenoLink.command(t),
      on: (f) => {
        hookLink();
        linkFns.push({ win, f });
        setTimeout(() => safe(f, { type: 'state', state }), 0);    // a bot that comes later still knows it is linked
      },
    }),
    listen: (win, kind, f) => {
      petOf(win)[kind].push(f);
      if (kind === 'settings') setTimeout(() => safe(f, settings), 0);
    },
    hit: (win, on) => { if (overlay && overlay.contentWindow === win) overlay.style.pointerEvents = on ? 'auto' : 'none'; },
    openHome: () => {
      try { window.focus(); } catch (_) {}
      hub.page.forEach((f) => safe(f, 'home'));
    },
    xeno: window.xeno,
  };

  function makeFrame(doc) {
    const f = doc.createElement('iframe');
    f.src = new URL('pet.html?v=1.2.1', location.href).href;
    f.title = 'Xeno';
    f.setAttribute('allowtransparency', 'true');
    return f;
  }

  function placePet() {
    const want = settings.petOn && !pipWin;
    if (want && !overlay) {
      overlay = makeFrame(document);
      overlay.id = 'petLayer';
      document.body.appendChild(overlay);
    } else if (!want && overlay) {
      drop(overlay.contentWindow);
      overlay.remove();
      overlay = null;
    }
  }

  async function floatPet() {
    if (pipWin) { pipWin.close(); return; }
    if (!('documentPictureInPicture' in window)) return;
    const dark = document.documentElement.dataset.theme !== 'light';
    pipWin = await window.documentPictureInPicture.requestWindow({ width: 380, height: 300 });
    pipWin.xenoHost = window.xenoHost;
    const d = pipWin.document;
    d.title = 'xenoPet';
    const css = d.createElement('style');
    css.textContent = 'html,body{margin:0;height:100%;overflow:hidden;background:' +
      (dark ? 'radial-gradient(120% 90% at 50% 120%,#3a1020,#101417 60%)' : 'radial-gradient(120% 90% at 50% 120%,#f6d7df,#ecebf0 60%)') +
      '}iframe{border:0;width:100%;height:100%;display:block;color-scheme:normal}';
    d.head.appendChild(css);
    if (overlay) { drop(overlay.contentWindow); overlay.remove(); overlay = null; }
    const f = makeFrame(d);
    d.body.appendChild(f);
    hub.float.forEach((fn) => safe(fn, true));
    pipWin.addEventListener('pagehide', () => {
      if (f.contentWindow) drop(f.contentWindow);
      for (const w of [...pets.keys()]) { try { if (w.closed || !w.frameElement) drop(w); } catch (_) { drop(w); } }
      pipWin = null;
      hub.float.forEach((fn) => safe(fn, false));
      placePet();
    });
  }

  // The mouse over this page goes to the bot in the page, as the app's main process does for the desktop
  let lastInput = performance.now();
  const touched = () => { lastInput = performance.now(); };
  addEventListener('mousemove', (e) => {
    touched();
    if (overlay && overlay.contentWindow) {
      const p = pets.get(overlay.contentWindow);
      if (p) for (const f of p.mouse) safe(f, { x: e.clientX, y: e.clientY });
    }
  }, true);
  addEventListener('keydown', touched, true);
  addEventListener('pointerdown', touched, true);
  addEventListener('scroll', touched, true);
  setInterval(() => tellPets('idle', Math.floor((performance.now() - lastInput) / 1000)), 1000);

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', placePet); else placePet();
})();
