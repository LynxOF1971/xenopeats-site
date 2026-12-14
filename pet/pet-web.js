/* The screen bot (src/pet.js) in the browser: it runs in a frame over the page, or in the floating window, and
   reaches the page's link and settings through window.parent.xenoHost (web/web.js) instead of the app. */
(function () {
  if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) console.log = console.debug = () => {};
  const host = window.parent.xenoHost;
  const me = window;
  window.xenoLink = host.link(me);
  window.xeno = {
    platform: 'web',
    hit: (on) => host.hit(me, on),
    menu: () => host.openHome(),
    onMouse: (f) => {
      host.listen(me, 'mouse', f);   // the page's mouse, while Xeno lets clicks through
      // and its own, once Xeno is under the mouse or held: dragging and throwing need every point
      addEventListener('mousemove', (e) => f({ x: e.clientX, y: e.clientY }));
    },
    onIdle: (f) => host.listen(me, 'idle', f),
    onDo: (f) => host.listen(me, 'do', f),
    onSettings: (f) => host.listen(me, 'settings', f),
    openHome: () => host.openHome(),
    settings: () => host.xeno.settings(),
    set: (changes) => host.xeno.set(changes),
    doThis: (what, text) => host.xeno.doThis(what, text),
  };
})();
