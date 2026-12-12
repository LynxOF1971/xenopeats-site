/* xenoPet's window: the real Xeno's live screen, its faces, character, alarms and sleep (the same commands the
   Android app sends), the desktop pet, and the link. */
(async function () {
  const $ = (id) => document.getElementById(id);
  if (window.xeno.platform === 'win32') document.body.classList.add('win');
  if (window.xeno.platform === 'web') document.body.classList.add('web');
  let settings = await window.xeno.settings();
  $('ver').textContent = 'Version ' + (await window.xeno.version());
  let linked = false;
  const real = { scene: '', mood: '', on: true, look: '', body: '', frameAt: 0 };

  // ---------- Talking to the real Xeno ----------

  function send(cmd, done) {
    if (!linked) { toast('Link your Xeno first'); go('settings'); return false; }
    window.xeno.command(cmd);
    if (done) toast(done);
    return true;
  }

  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // ---------- Pages ----------

  function go(page) {
    for (const b of document.querySelectorAll('.tab')) b.classList.toggle('on', b.dataset.page === page);
    for (const p of document.querySelectorAll('.page')) p.classList.toggle('on', p.id === 'page-' + page);
    $('main').scrollTop = 0;
  }
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) go(b.dataset.page); });
  $('conn').onclick = () => go('settings');
  document.addEventListener('click', (e) => { if (e.target.closest('[data-link]')) { go('settings'); startLink(); } });

  const h = new Date().getHours();
  $('hello').textContent = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';

  // ---------- The logo and badge ----------

  const logo = $('logo').getContext('2d');
  logo.translate(34, 62); logo.scale(0.42, 0.42);
  XenoDraw.bot(logo, { look: 'xeno', t: 0, face: { mood: 'happy', open: 1 } });
  const badge = $('badge').getContext('2d');
  badge.translate(64, 116); badge.scale(0.8, 0.8);
  XenoDraw.bot(badge, { look: 'xeno', t: 0, face: { mood: 'sleepy', open: 0 } });

  // ---------- The big screen: the real Xeno's screen when linked, the desktop pet when not ----------

  const screen = $('screen'), oled = $('oled'), oledCtx = oled.getContext('2d'), petView = $('petView'), petCtx = petView.getContext('2d');
  const pixels = document.createElement('canvas');
  const view = { lookX: 0, lookY: 0, blinkAt: 0, blinkStart: -1e9, mood: 'neutral', moodUntil: 0 };
  let mx = null, my = null, lookSent = 0;

  screen.addEventListener('mousemove', (e) => {
    const r = screen.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top;
    // Xeno 2.7 and later look where the pointer is on its picture
    if (linked && showingReal() && performance.now() - lookSent > 90) {
      lookSent = performance.now();
      const x = Math.round(((mx / r.width) * 2 - 1) * 100), y = Math.round(((my / r.height) * 2 - 1) * 100);
      window.xeno.command('look ' + x + ' ' + y);
    }
  });
  screen.addEventListener('mouseleave', () => { mx = my = null; });
  screen.addEventListener('click', () => {
    if (linked) send('tap');
    else { view.mood = 'love'; view.moodUntil = performance.now() + 1500; }
  });

  function showingReal() { return linked && performance.now() - real.frameAt < 4000; }

  function draw(t) {
    const live = showingReal();
    oled.hidden = !live; petView.hidden = live;
    $('screenHint').textContent = live ? 'Live from your Xeno · move the pointer, Xeno looks' : linked ? 'Waiting for Xeno’s screen…' : 'Link your Xeno to see its screen here, live';
    if (live) {
      oledCtx.imageSmoothingEnabled = false;
      oledCtx.clearRect(0, 0, 128, 64);
      oledCtx.drawImage(pixels, 0, 0);
    } else {
      const dpr = devicePixelRatio || 1, w = petView.clientWidth, hh = petView.clientHeight;
      if (petView.width !== Math.round(w * dpr)) { petView.width = Math.round(w * dpr); petView.height = Math.round(hh * dpr); }
      petCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      petCtx.clearRect(0, 0, w, hh);
      const g = petCtx.createRadialGradient(w / 2, hh * 0.9, 10, w / 2, hh * 0.7, w * 0.6);
      g.addColorStop(0, 'rgba(60,80,90,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      petCtx.fillStyle = g; petCtx.fillRect(0, 0, w, hh);
      if (view.moodUntil && t > view.moodUntil) { view.mood = 'neutral'; view.moodUntil = 0; }
      if (t > view.blinkAt) { view.blinkStart = t; view.blinkAt = t + 2400 + Math.random() * 3000; }
      const since = t - view.blinkStart, open = since < 220 ? Math.abs(Math.cos((since / 220) * Math.PI)) : 1;
      const s = hh / 175, cx = w / 2, floor = hh * 0.9;
      let gx = Math.sin(t * 0.0007) * 4, gy = Math.cos(t * 0.0009) * 2;
      if (mx != null) { gx = Math.max(-1, Math.min(1, (mx - cx) / 160)) * 8; gy = Math.max(-1, Math.min(1, (my - (floor - 80 * s)) / 120)) * 6; }
      view.lookX += (gx - view.lookX) * 0.15; view.lookY += (gy - view.lookY) * 0.15;
      petCtx.fillStyle = 'rgba(0,0,0,.35)';
      petCtx.beginPath(); petCtx.ellipse(cx, floor, 52 * s, 8 * s, 0, 0, Math.PI * 2); petCtx.fill();
      petCtx.save(); petCtx.translate(cx, floor); petCtx.scale(s, s);
      XenoDraw.bot(petCtx, { look: settings.look, t, squash: 1 + Math.sin(t * 0.0025) * 0.015, lean: Math.sin(t * 0.0011) * 0.03,
        armR: view.mood === 'love' ? 0.6 : 0, face: { mood: view.mood, open, lookX: view.lookX, lookY: view.lookY } });
      petCtx.restore();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  // ---------- What Xeno says ----------

  const SCENES = { face: 'Face', clock: 'Clock', pomo: 'Pomodoro', music: 'Music', game: 'Jump game', pong: 'Pong', invaders: 'Space game', stars: 'Stars',
    message: 'Message', menu: 'Menu', settime: 'Setting time', friends: 'Friends', party: 'Party', getapp: 'Get the app', updating: 'Updating',
    alarm: 'Alarm', findme: 'Finding', findphone: 'Finding phone', call: 'Call', mail: 'Mail', web: 'Wi-Fi page' };
  function sceneName(s) { return SCENES[s] || (s ? s[0].toUpperCase() + s.slice(1) : '—'); }

  function heard(e) {
    if (!e) return;
    if (e.type === 'frame' && e.bytes) {
      XenoDraw.pixels(e.bytes instanceof Uint8Array ? e.bytes : new Uint8Array(Object.values(e.bytes)), pixels);
      real.frameAt = performance.now();
    } else if (e.type === 'show') {
      Object.assign(real, { scene: e.scene, mood: e.mood, on: e.on, look: e.look, body: e.body });
      showReal();
    } else if (e.type === 'song') {
      $('songTitle').textContent = e.title || 'Nothing playing';
      $('songArtist').textContent = e.title ? (e.artist || '') + (e.playing ? '' : ' · paused') : 'Songs from your phone show here';
    } else if (e.type === 'mail') {
      toast('💬 ' + e.from + ': ' + e.text);
    } else if (e.type === 'gone') {
      real.frameAt = 0;
    }
  }
  window.xeno.onEvent(heard);
  const last = await window.xeno.last();
  heard(last.show); heard(last.song); heard(last.frame);

  function showReal() {
    if (!linked) return;
    $('xState').textContent = !real.on ? 'Screen asleep' : 'Feeling ' + (MOOD_TITLE[real.mood] || real.mood || '…').toLowerCase();
    $('xScene').textContent = real.on ? sceneName(real.scene) : 'Asleep';
    for (const c of document.querySelectorAll('#faceLooks .ccard')) c.classList.toggle('on', c.dataset.key === real.look);
    for (const t of document.querySelectorAll('#screens .tile')) t.classList.toggle('on', t.dataset.cmd === real.scene || (t.dataset.cmd === 'auto' && real.scene === 'face'));
    if (real.scene === 'findme') setFinding(true);
    else if (finding && real.scene && real.scene !== 'findme') setFinding(false);
  }

  // ---------- Home: quick actions ----------

  let finding = false, findTimer = null;
  function setFinding(on) {
    finding = on;
    $('findBtn').classList.toggle('live', on);
    $('findTitle').textContent = on ? 'Stop finding' : 'Find my Xeno';
    $('findSub').textContent = on ? 'Xeno is chirping… touch it to stop' : 'It chirps and flashes';
    clearTimeout(findTimer);
    if (on) findTimer = setTimeout(() => setFinding(false), 60000);
  }
  $('findBtn').onclick = () => {
    if (finding) { send('find stop', 'Stopped'); setFinding(false); }
    else if (send('find', 'Xeno is chirping and flashing')) setFinding(true);
  };

  // tap / hold: a short click is a tap, holding half a second is a hold
  for (const b of document.querySelectorAll('[data-hold]')) {
    let timer = null, held = false;
    b.addEventListener('pointerdown', () => { held = false; timer = setTimeout(() => { held = true; send(b.dataset.hold, 'Held'); }, 500); });
    b.addEventListener('pointerup', () => { clearTimeout(timer); if (!held) send(b.dataset.cmd, b.dataset.cmd === 'tap' ? 'Pat!' : 'Pressed'); });
    b.addEventListener('pointerleave', () => clearTimeout(timer));
  }
  for (const b of document.querySelectorAll('[data-cmd]:not([data-hold])')) {
    b.addEventListener('click', () => send(b.dataset.cmd, { intro: 'Playing the intro', play: 'Play / pause', next: 'Next song', previous: 'Previous song' }[b.dataset.cmd]));
  }

  const sayText = $('sayText'), sayBtn = $('sayBtn');
  sayText.addEventListener('input', () => { sayBtn.disabled = !sayText.value.trim(); });
  $('sayForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = sayText.value.trim();
    if (!text) return;
    if (send('say ' + text, 'Xeno says it')) { sayText.value = ''; sayBtn.disabled = true; }
  });

  // ---------- Faces and screens ----------

  const MOODS = [
    ['happy', 'Happy', '^‿^'], ['love', 'Love', '♥‿♥'], ['wink', 'Wink', '^‿~'], ['wow', 'Wow', 'O_O'], ['sleepy', 'Sleepy', '-_-'],
    ['sad', 'Sad', 'ಥ_ಥ'], ['angry', 'Angry', '`皿´'], ['dizzy', 'Dizzy', '@_@'], ['glitch', 'Glitch', '▚▞▚'], ['cool', 'Cool', '■‿■'],
    ['star', 'Star', '★‿★'], ['shy', 'Shy', '◕//◕'], ['bored', 'Bored', '¬_¬'], ['suspicious', 'Suspicious', '¬‿¬'],
    ['groove', 'Singing', '♪‿♪'], ['electric', 'Electric', 'ϟ_ϟ'], ['dollar', 'Dollar', '$‿$'], ['neutral', 'Normal', '•‿•'],
  ];
  const MOOD_TITLE = Object.fromEntries(MOODS.map(([k, n]) => [k, n]));
  const ICON = (d) => '<svg viewBox="0 0 20 20"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SCREENS = [
    ['auto', 'Face', 'Moods by itself', 'M3 5.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM7.5 8.5v1M12.5 8.5v1M7.5 12.5c1.4.9 3.6.9 5 0'],
    ['clock', 'Clock', 'The time, big', 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM10 6.5V10l2.5 1.5'],
    ['pomo', 'Pomodoro', '25 minutes of focus', 'M10 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12ZM8 2.5h4M10 8v3'],
    ['music', 'Music', 'The song playing', 'M8 15.5V4.5l9-2v11M8 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM17 13.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z'],
    ['game', 'Jump game', 'Tap to jump', 'M4 15h12M7 15V9l3-3 3 3v6'],
    ['pong', 'Pong', 'Xeno plays itself', 'M4 6v8M16 6v8M10 9.5a.5.5 0 1 1 0 1 .5.5 0 0 1 0-1Z'],
  ];
  const moodsBox = $('moods');
  for (const [cmd, name, face] of MOODS) {
    const b = document.createElement('button');
    b.className = 'tile'; b.dataset.cmd = cmd;
    b.innerHTML = '<span class="face mono">' + face + '</span><b>' + name + '</b>';
    b.onclick = () => { if (send(cmd, 'Xeno feels ' + name.toLowerCase())) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); } };
    moodsBox.appendChild(b);
  }
  for (const [cmd, name, face] of MOODS.filter(([k]) => ['happy', 'love', 'wink', 'wow', 'cool', 'groove', 'sleepy', 'angry'].includes(k))) {
    const b = document.createElement('button');
    b.className = 'mm';
    b.innerHTML = '<span class="mono">' + face + '</span>' + name;
    b.onclick = () => send(cmd, 'Xeno feels ' + name.toLowerCase());
    $('miniMoods').appendChild(b);
  }
  const screensBox = $('screens');
  for (const [cmd, name, sub, d] of SCREENS) {
    const b = document.createElement('button');
    b.className = 'tile'; b.dataset.cmd = cmd === 'auto' ? 'auto' : cmd;
    b.innerHTML = ICON(d) + '<b>' + name + '</b><small>' + sub + '</small>';
    b.onclick = () => send(cmd, name + ' on Xeno');
    screensBox.appendChild(b);
  }

  // ---------- Character: the face on the real Xeno, and the coat ----------

  const FACE_LOOKS = [['xeno', 'Xeno', '▪ ▪', 'The classic'], ['dash', 'Dash', '◣ ◢', 'Quick and sporty'], ['mochi', 'Mochi', '◕ ◕', 'Soft and sweet'], ['luna', 'Luna', '☾ ★', 'Dreamy']];
  const faceBox = $('faceLooks');
  for (const [key, name, face, sub] of FACE_LOOKS) {
    const c = document.createElement('button');
    c.className = 'ccard'; c.dataset.key = key;
    c.innerHTML = '<span class="oled mono">' + face + '</span><b>' + name + '</b><small>' + sub + '</small>';
    c.onclick = () => { if (send('character ' + key, 'Xeno is now ' + name)) { real.look = key; showReal(); } };
    faceBox.appendChild(c);
  }
  const coatBox = $('coats'), coats = [];
  for (const key of Object.keys(XenoDraw.LOOKS)) {
    const c = document.createElement('button');
    c.className = 'ccard'; c.dataset.key = key;
    c.innerHTML = '<canvas width="200" height="200"></canvas><b>' + XenoDraw.LOOKS[key].name + '</b>';
    c.onclick = async () => {
      settings = await window.xeno.set({ look: key });
      if (linked) window.xeno.command('body ' + key);
      toast(XenoDraw.LOOKS[key].name + ' coat on');
      show();
    };
    coatBox.appendChild(c);
    coats.push({ key, c, cv: c.querySelector('canvas') });
  }
  function drawCoats() {
    for (const m of coats) {
      const x = m.cv.getContext('2d');
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 200, 200);
      x.translate(100, 182); x.scale(1.35, 1.35);
      XenoDraw.bot(x, { look: m.key, t: 0, face: { mood: settings.look === m.key ? 'happy' : 'neutral', open: 1 } });
      m.c.classList.toggle('on', settings.look === m.key);
    }
  }

  // ---------- Alarms and sleep ----------

  const DAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const DAY_NAME = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  let alarms = (settings.alarms || []).map((a) => ({ ...a }));

  function alarmCmd(i) {
    const a = alarms[i];
    return 'alarm ' + (i + 1) + ' ' + (a.on ? a.time + ' ' + a.days : 'off');
  }
  async function saveAlarms() { settings = await window.xeno.set({ alarms }); }

  function drawAlarms() {
    const box = $('alarmList');
    box.innerHTML = '';
    if (!alarms.length) box.innerHTML = '<div class="empty">No alarms yet. Add one and Xeno wakes you with a little song.</div>';
    alarms.forEach((a, i) => {
      const row = document.createElement('div');
      row.className = 'alarm' + (a.on ? '' : ' off');
      row.innerHTML = '<input type="time" value="' + a.time + '"><div class="days">' +
        DAY.map((d, k) => '<button title="' + DAY_NAME[k] + '" class="' + (a.days[k] === '1' ? 'on' : '') + '">' + d + '</button>').join('') +
        '</div><label class="switch"><input type="checkbox"' + (a.on ? ' checked' : '') + '><i></i></label>' +
        '<button class="ico-btn" title="Delete"><svg viewBox="0 0 20 20"><path d="M5 6h10l-.8 10H5.8ZM3.5 6h13M8 6V4h4v2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>';
      const [time, , sw, del] = [row.querySelector('input[type=time]'), 0, row.querySelector('.switch input'), row.querySelector('.ico-btn')];
      time.onchange = () => { if (!time.value) return; a.time = time.value; a.on = true; if (send(alarmCmd(i), 'Alarm set for ' + a.time)) { saveAlarms(); drawAlarms(); } };
      row.querySelectorAll('.days button').forEach((b, k) => {
        b.onclick = () => {
          const d = a.days.split(''); d[k] = d[k] === '1' ? '0' : '1';
          if (!d.includes('1')) return toast('An alarm needs at least one day');
          a.days = d.join('');
          if (send(alarmCmd(i))) { saveAlarms(); drawAlarms(); }
        };
      });
      sw.onchange = () => { a.on = sw.checked; if (send(alarmCmd(i), a.on ? 'Alarm on' : 'Alarm off')) { saveAlarms(); drawAlarms(); } };
      del.onclick = () => { if (send('alarm ' + (i + 1) + ' delete', 'Alarm deleted')) { alarms.splice(i, 1); saveAlarms(); drawAlarms(); } };
      box.appendChild(row);
    });
    $('addAlarm').disabled = alarms.length >= 5;
    $('addAlarm').style.opacity = alarms.length >= 5 ? 0.4 : 1;
  }
  $('addAlarm').onclick = () => {
    if (alarms.length >= 5) return toast('Xeno keeps up to five alarms');
    alarms.push({ on: true, time: '07:30', days: '1111111' });
    if (send(alarmCmd(alarms.length - 1), 'Alarm set for 07:30')) { saveAlarms(); drawAlarms(); }
    else alarms.pop();
  };

  function drawSleep() {
    const m = settings.xenoSleep;
    for (const b of document.querySelectorAll('#sleepSeg button')) b.classList.toggle('on', m != null && Number(b.dataset.min) === m);
    $('sleepNote').textContent = m == null ? 'How long the screen stays on without a touch' : m === 0 ? 'The screen stays on' : 'Screen off after ' + m + ' minutes without a touch';
  }
  $('sleepSeg').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const m = Number(b.dataset.min);
    if (!send(m === 0 ? 'sleep never' : 'sleep ' + m, m === 0 ? 'Screen stays on' : 'Sleeps after ' + m + ' minutes')) return;
    settings = await window.xeno.set({ xenoSleep: m });
    drawSleep();
  });

  // ---------- Desktop pet ----------

  const PET_DO = [['dance', 'Dance', '♪'], ['jump', 'Jump', '⤒'], ['wave', 'Wave', '👋'], ['love', 'Send love', '♥'], ['spin', 'Spin', '↻'], ['sleep', 'Nap', 'z'], ['drop', 'Drop in', '↓']];
  const petBox = $('petDo');
  for (const [what, name, glyph] of PET_DO) {
    const b = document.createElement('button');
    b.className = 'tile';
    b.innerHTML = '<span class="face">' + glyph + '</span><b>' + name + '</b>';
    b.onclick = () => window.xeno.doThis(what);
    petBox.appendChild(b);
  }
  for (const input of document.querySelectorAll('input[data-key]')) {
    input.addEventListener('change', async () => { settings = await window.xeno.set({ [input.dataset.key]: input.checked }); show(); });
  }
  $('size').addEventListener('input', () => window.xeno.set({ size: parseFloat($('size').value) }));

  function show() {
    for (const input of document.querySelectorAll('input[data-key]')) input.checked = !!settings[input.dataset.key];
    $('size').value = settings.size;
    $('xName').textContent = XenoDraw.LOOKS[settings.look] ? XenoDraw.LOOKS[settings.look].name : 'Xeno';
    drawCoats();
    drawSleep();
  }

  // ---------- The link ----------

  const LINK = {
    off: ['Link your real Xeno', 'Control your Xeno from this computer: faces, character, alarms, find it, and see its screen live. Needs Xeno firmware 3.0 or newer.', 'Link Xeno', ''],
    searching: ['Looking for your Xeno…', 'Keep Xeno close to the computer, switched on.', 'Stop', 'wait'],
    connecting: ['Connecting…', 'Found a Xeno nearby.', 'Stop', 'wait'],
    hello: ['Saying hello…', 'One moment.', 'Stop', 'wait'],
    tap: ['Tap your Xeno on its head', 'Xeno asks before it links to a new computer. Tap the top of its head now.', 'Stop', 'wait'],
    linked: ['Linked to your Xeno', 'Everything in xenoPet now works on your real Xeno.', 'Unlink', 'ok'],
    lost: ['Xeno is out of reach', 'xenoPet reconnects by itself when Xeno is close again.', 'Unlink', 'wait'],
    notfound: ['No Xeno found', 'Is Xeno switched on and nearby? Bluetooth must be on on this computer.', 'Try again', ''],
    refused: ['Xeno said no', "It wasn't tapped in time. Try again and tap Xeno's head when it asks.", 'Try again', ''],
    old: ['Xeno needs an update', 'Update Xeno to firmware 3.0 or newer from the Xenopeats phone app, then link again.', 'Try again', ''],
    nobt: ['Open this page in Chrome or Edge', 'This browser can’t use Bluetooth. Chrome and Edge can, on Windows, Mac, Android and ChromeOS.', 'Try again', ''],
  };
  const SHORT = { off: ['Not linked', 'Link your real Xeno'], linked: ['Xeno linked', 'All controls ready'], lost: ['Out of reach', 'Reconnecting…'],
    searching: ['Looking…', 'Keep Xeno close'], connecting: ['Connecting…', ''], hello: ['Connecting…', ''], tap: ['Tap Xeno', 'On its head, now'],
    notfound: ['Not found', 'Try again'], refused: ['Not linked', 'Try again'], old: ['Update Xeno', 'Firmware 3.0 needed'], nobt: ['No Bluetooth', 'Use Chrome or Edge'] };
  let linkNow = 'off';
  function startLink() { if (['off', 'notfound', 'refused', 'old', 'nobt'].includes(linkNow)) window.xeno.linkXeno(); }
  function showLink(state) {
    linkNow = state;
    const [t, p, b, dot] = LINK[state] || LINK.off;
    $('linkTitle').textContent = t; $('linkText').textContent = p; $('linkBtn').textContent = b;
    $('linkBtn').classList.toggle('ghost', ['linked', 'lost', 'searching', 'connecting', 'hello', 'tap'].includes(state));
    $('linkSteps').hidden = state === 'linked';
    $('connDot').className = 'dot ' + dot;
    const [st, ss] = SHORT[state] || SHORT.off;
    $('connTitle').textContent = st; $('connSub').textContent = ss;
    linked = state === 'linked';
    document.body.classList.toggle('linked', linked);
    $('homeLede').textContent = linked ? 'Your Xeno is linked. Everything here works on it.' : 'Link your real Xeno to control it from this computer.';
    if (linked) showReal(); else { $('xState').textContent = state === 'lost' ? 'Out of reach' : 'Not linked yet'; $('xScene').textContent = 'Desktop'; }
    if (state === 'tap') toast('Tap your Xeno on its head');
    if (state === 'linked') toast('Linked to your Xeno');
  }
  $('linkBtn').onclick = () => {
    if (['off', 'notfound', 'refused', 'old', 'nobt'].includes(linkNow)) window.xeno.linkXeno();
    else window.xeno.unlinkXeno();
  };
  window.xeno.onLinkState((state) => showLink(state));
  showLink((await window.xeno.linkNow()).state);

  window.xeno.onSettings((s) => { settings = s; show(); });
  show();
  drawAlarms();
})();
