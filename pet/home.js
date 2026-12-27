/* xenoPet's window: the real Xeno's live screen, its faces, character, alarms and sleep (the same commands the
   Android app sends), the screen bot, and the link. The same page runs in the Mac and Windows app and in the
   browser (www.xenopeats.com/pet, see web/web.js). */
(async function () {
  const $ = (id) => document.getElementById(id);
  const web = window.xeno.platform === 'web';
  if (window.xeno.platform === 'win32') document.body.classList.add('win');
  // the Microsoft Store build: updates come from the Store, and start-at-login is Windows' own setting
  if (window.xeno.store) {
    document.body.classList.add('store');
    const upd = document.getElementById('updBtn');
    if (upd) upd.href = 'ms-windows-store://downloadsandupdates';
  }
  if (web) document.body.classList.add('web');
  let settings = await window.xeno.settings();
  $('ver').textContent = 'Version ' + (await window.xeno.version());
  let linked = false;
  const real = { scene: '', mood: '', on: true, look: '', body: '', frameAt: 0 };
  const now = () => performance.now();

  // ---------- Theme: dark, light, or as the computer is (the phone app's two looks) ----------

  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    const pick = settings.theme || 'system';
    document.documentElement.dataset.theme = pick === 'system' ? (darkMQ.matches ? 'dark' : 'light') : pick;
    for (const b of document.querySelectorAll('#themeSeg button')) b.classList.toggle('on', b.dataset.theme === pick);
  }
  darkMQ.addEventListener('change', applyTheme);
  $('themeSeg').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    settings = await window.xeno.set({ theme: b.dataset.theme });
    applyTheme();
  });
  applyTheme();

  // ---------- Talking to the real Xeno ----------

  function send(cmd, done) {
    if (!linked) { toast('Link your Xeno first'); go('settings'); return false; }
    window.xeno.command(cmd);
    if (done) toast(done);
    return true;
  }

  let toastTimer = null;
  function toast(text, ms) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2400);
  }

  // a soft ripple where a button is pressed
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn, .q, .tile, .ico-btn, .ccard');
    if (!b) return;
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'rip';
    s.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + (e.clientX - r.left - size / 2) + 'px;top:' + (e.clientY - r.top - size / 2) + 'px';
    b.appendChild(s);
    setTimeout(() => s.remove(), 650);
  });

  // ---------- Pages ----------

  let page = 'home';
  function placePill(animate) {
    const on = document.querySelector('.tab.on'), pill = $('navPill');
    if (!on) return;
    if (!animate) pill.style.transition = 'none';
    pill.style.transform = 'translate(' + on.offsetLeft + 'px,' + on.offsetTop + 'px)';
    pill.style.width = on.offsetWidth + 'px';
    if (!animate) { void pill.offsetWidth; pill.style.transition = ''; }
  }
  function go(to) {
    page = to;
    for (const b of document.querySelectorAll('.tab')) b.classList.toggle('on', b.dataset.page === to);
    for (const p of document.querySelectorAll('.page')) {
      const show = p.id === 'page-' + to;
      p.classList.toggle('on', show);
      if (show) [...p.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 10)));
    }
    placePill(true);
    $('main').scrollTop = 0;
    if (innerWidth <= 760) scrollTo(0, 0);
  }
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) go(b.dataset.page); });
  addEventListener('resize', () => placePill(false));
  $('conn').onclick = $('conn2').onclick = () => go('settings');
  document.addEventListener('click', (e) => { if (e.target.closest('[data-link]')) { go('settings'); startLink(); } });
  requestAnimationFrame(() => placePill(false));
  window.xeno.onOpenPage && window.xeno.onOpenPage((p) => go(p || 'home'));

  const h = new Date().getHours();
  $('hello').textContent = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';

  // ---------- Small drawings: the logo, the badge ----------

  function drawBotInto(canvas, x, y, s, look, face) {
    const c = canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
    c.translate(x, y); c.scale(s, s);
    XenoDraw.bot(c, { look, t: now(), face });
  }
  function drawLogos() {
    drawBotInto($('logo'), 36, 66, 0.44, settings.look, { mood: 'happy', open: 1 });
    drawBotInto($('logo2'), 32, 59, 0.39, settings.look, { mood: 'happy', open: 1 });
    drawBotInto($('badge'), 68, 124, 0.85, settings.look, { mood: linked ? 'happy' : 'sleepy', open: linked ? 1 : 0 });
  }

  // ---------- The big screen: the real Xeno's screen when linked, the screen bot when not ----------

  const screen = $('screen'), oled = $('oled'), oledCtx = oled.getContext('2d'), petView = $('petView'), petCtx = petView.getContext('2d');
  const pixels = document.createElement('canvas');
  const view = { lookX: 0, lookY: 0, blinkAt: 0, blinkStart: -1e9, mood: 'neutral', moodUntil: 0, hop: 0 };
  let mx = null, my = null, lookSent = 0;

  screen.addEventListener('mousemove', (e) => {
    const r = screen.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top;
    // Xeno 2.7 and later look where the pointer is on its picture
    if (linked && showingReal() && now() - lookSent > 90) {
      lookSent = now();
      const x = Math.round(((mx / r.width) * 2 - 1) * 100), y = Math.round(((my / r.height) * 2 - 1) * 100);
      window.xeno.command('look ' + x + ' ' + y);
    }
  });
  screen.addEventListener('mouseleave', () => { mx = my = null; });
  screen.addEventListener('click', () => {
    if (linked) send('tap');
    else { view.mood = 'love'; view.moodUntil = now() + 1500; view.hop = now(); }
  });

  function showingReal() { return linked && now() - real.frameAt < 4000; }

  function blinkOpen(state, t) {
    if (t > state.blinkAt) { state.blinkStart = t; state.blinkAt = t + 2400 + Math.random() * 3200; }
    const since = t - state.blinkStart;
    return since < 220 ? Math.abs(Math.cos((since / 220) * Math.PI)) : 1;
  }

  function drawHero(t) {
    const live = showingReal();
    oled.hidden = !live; petView.hidden = live;
    screen.classList.toggle('live', live);
    $('screenHint').textContent = live ? 'Move the pointer here and Xeno looks' : linked ? 'Waiting for Xeno’s screen…' : 'Link your Xeno to see its screen here, live';
    if (live) {
      oledCtx.imageSmoothingEnabled = false;
      oledCtx.clearRect(0, 0, 128, 64);
      oledCtx.drawImage(pixels, 0, 0);
      return;
    }
    const dpr = devicePixelRatio || 1, w = petView.clientWidth, hh = petView.clientHeight;
    if (!w) return;
    if (petView.width !== Math.round(w * dpr)) { petView.width = Math.round(w * dpr); petView.height = Math.round(hh * dpr); }
    petCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    petCtx.clearRect(0, 0, w, hh);
    const g = petCtx.createRadialGradient(w / 2, hh * 0.92, 10, w / 2, hh * 0.7, w * 0.6);
    g.addColorStop(0, 'rgba(90,110,125,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    petCtx.fillStyle = g; petCtx.fillRect(0, 0, w, hh);
    if (view.moodUntil && t > view.moodUntil) { view.mood = 'neutral'; view.moodUntil = 0; }
    const open = blinkOpen(view, t);
    const s = hh / 175, cx = w / 2, floor = hh * 0.9;
    const hopT = (t - view.hop) / 420, lift = hopT < 1 ? Math.sin(hopT * Math.PI) * 26 * s : 0;
    let gx = Math.sin(t * 0.0007) * 4, gy = Math.cos(t * 0.0009) * 2;
    if (mx != null) { gx = Math.max(-1, Math.min(1, (mx - cx) / 160)) * 8; gy = Math.max(-1, Math.min(1, (my - (floor - 80 * s)) / 120)) * 6; }
    view.lookX += (gx - view.lookX) * 0.15; view.lookY += (gy - view.lookY) * 0.15;
    petCtx.fillStyle = 'rgba(0,0,0,.4)';
    petCtx.beginPath(); petCtx.ellipse(cx, floor, (52 - lift / s * 0.4) * s, 8 * s, 0, 0, Math.PI * 2); petCtx.fill();
    petCtx.save(); petCtx.translate(cx, floor - lift); petCtx.scale(s, s);
    XenoDraw.bot(petCtx, { look: settings.look, t, squash: 1 + Math.sin(t * 0.0025) * 0.015, lean: Math.sin(t * 0.0011) * 0.03,
      armR: view.mood === 'love' ? 0.6 : 0, armL: view.mood === 'love' ? 0.6 : 0, face: { mood: view.mood, open, lookX: view.lookX, lookY: view.lookY } });
    petCtx.restore();
  }

  // ---------- Faces drawn like Xeno's own screen (mood tiles, the quick moods, the eye cards) ----------

  const faceCanvases = [];   // { cv, page, mood | eyes, state }
  function faceCanvas(w, h, pageName, extra) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    faceCanvases.push({ cv, page: pageName, state: { blinkAt: Math.random() * 3000, blinkStart: -1e9 }, ...extra });
    return cv;
  }
  // Xeno's four eye styles, as the firmware draws them (see the phone app's character cards)
  function drawEyes(c, kind, open, t, lookX) {
    c.fillStyle = '#e9f1ff'; c.strokeStyle = '#e9f1ff';
    c.shadowColor = 'rgba(190,215,255,.9)'; c.shadowBlur = 6;
    const dx = lookX * 5;
    if (kind === 'xeno') {
      for (const x of [40, 88]) { const hh = Math.max(3, 30 * open); XenoDraw.roundRect(c, x - 14 + dx, 32 - hh / 2, 28, hh, 5); c.fill(); }
    } else if (kind === 'dash') {
      c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(42 + dx, 32); c.lineTo(86 + dx, 32); c.stroke();
    } else if (kind === 'mochi') {
      for (const x of [42, 86]) { c.beginPath(); c.ellipse(x + dx, 32, 13, Math.max(2, 13 * open), 0, 0, Math.PI * 2); c.fill(); }
    } else {   // luna: proud cat eyes with a slit
      for (const [x, dir] of [[40, -1], [88, 1]]) {
        c.save(); c.translate(x + dx, 33); c.scale(1, Math.max(0.12, open));
        c.fillStyle = '#e9f1ff';
        c.beginPath(); c.moveTo(-17, 0); c.quadraticCurveTo(0, -17, 17, 0); c.quadraticCurveTo(0, 13, -17, 0); c.fill();
        c.shadowBlur = 0; c.fillStyle = '#05070a';
        c.beginPath(); c.ellipse(dir * 1.5, -1, 2.6, 7.5, 0, 0, Math.PI * 2); c.fill();
        c.restore();
      }
    }
    c.shadowBlur = 0;
  }
  function drawFaces(t) {
    for (const f of faceCanvases) {
      if (f.page !== page || !f.cv.isConnected) continue;
      const c = f.cv.getContext('2d'), k = f.cv.width / 128;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.clearRect(0, 0, 128, 64);
      const open = blinkOpen(f.state, t), lookX = Math.sin(t * 0.0009 + f.cv.width) * 0.6;
      if (f.eyes) drawEyes(c, f.eyes, open, t, f.cv.parentElement.classList.contains('on') ? lookX : 0);
      else XenoDraw.face(c, { mood: f.mood, open, lookX: lookX * 4, lookY: 0 }, t);
    }
  }

  // ---------- The screen bot preview (its own page) ----------

  const stage = $('stage'), stageCtx = stage.getContext('2d');
  const bot = { act: 'idle', since: 0, mood: 'happy', blinkAt: 0, blinkStart: -1e9, hearts: [] };
  function stageDo(what) { bot.act = what; bot.since = now(); if (what === 'love') for (let i = 0; i < 8; i++) bot.hearts.push({ x: (Math.random() - 0.5) * 70, born: now() + i * 90 }); }
  function drawStage(t) {
    const dpr = devicePixelRatio || 1, w = stage.clientWidth, hh = stage.clientHeight;
    if (!w) return;
    if (stage.width !== Math.round(w * dpr)) { stage.width = Math.round(w * dpr); stage.height = Math.round(hh * dpr); }
    const c = stageCtx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, hh);
    const a = (t - bot.since) / 1000, s = 0.95 * settings.size * (hh / 210), floor = hh - 22;
    let x = w / 2, y = floor, lean = 0, squash = 1 + Math.sin(t * 0.003) * 0.015, rot = 0, armL = 0, armR = 0, mood = 'neutral';
    if (bot.act === 'dance' && a < 6) { lean = Math.sin(a * 9) * 0.16; y -= Math.abs(Math.sin(a * 9)) * 10; armL = armR = 0.5 + Math.sin(a * 9) * 0.4; mood = 'groove'; }
    else if (bot.act === 'jump' && a < 1.2) { y -= Math.sin(Math.min(1, a / 0.7) * Math.PI) * 70; squash = a < 0.1 ? 0.85 : 1.05; mood = 'wow'; }
    else if (bot.act === 'wave' && a < 2.5) { armR = 0.7 + Math.sin(a * 14) * 0.25; mood = 'happy'; }
    else if (bot.act === 'love' && a < 2.4) { mood = 'love'; armL = armR = 0.6; }
    else if (bot.act === 'spin' && a < 1.4) { rot = a / 1.4 * Math.PI * 2; mood = 'dizzy'; }
    else if (bot.act === 'sleep' && a < 8) { mood = 'sleepy'; squash = 0.97 + Math.sin(t * 0.002) * 0.02; }
    else if (bot.act === 'drop' && a < 1.6) { const k = Math.min(1, a / 0.55); y = -40 + (floor + 40) * k * k; if (a > 0.55) { const b = (a - 0.55) / 0.5; y = floor - Math.max(0, Math.sin(Math.min(1, b) * Math.PI)) * 26; } mood = 'wow'; }
    else x += Math.sin(t * 0.0004) * Math.min(120, w / 4);
    c.fillStyle = 'rgba(0,0,0,.28)';
    c.beginPath(); c.ellipse(x, floor, 54 * s * Math.max(0.5, 1 - (floor - y) / 160), 7 * s, 0, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    XenoDraw.bot(c, { look: settings.look, t, squash, lean, armL, armR, face: { mood, open: blinkOpen(bot, t), lookX: Math.sin(t * 0.0008) * 5 } });
    c.restore();
    bot.hearts = bot.hearts.filter((p) => t - p.born < 1400);
    for (const p of bot.hearts) {
      const k = (t - p.born) / 1400;
      if (k < 0) continue;
      c.globalAlpha = 1 - k; c.fillStyle = '#ff4d6d';
      XenoDraw.heart(c, x + p.x, y - 120 * s - k * 70, 7);
      c.globalAlpha = 1;
    }
  }

  function frame(t) {
    if (page === 'home') drawHero(t);
    if (page === 'pet') drawStage(t);
    drawFaces(t);
    if (!drawLogos.at || t - drawLogos.at > 1000) { drawLogos.at = t; drawLogos(); }
    requestAnimationFrame(frame);
  }

  // ---------- What Xeno says ----------

  const SCENES = { face: 'Face', clock: 'Clock', pomo: 'Pomodoro', music: 'Music', game: 'Jump game', pong: 'Pong', invaders: 'Space game', stars: 'Stars',
    message: 'Message', menu: 'Menu', settime: 'Setting time', friends: 'Friends', party: 'Party', getapp: 'Get the app', updating: 'Updating',
    alarm: 'Alarm', findme: 'Finding', findphone: 'Finding phone', call: 'Call', mail: 'Mail', web: 'Wi-Fi page' };
  function sceneName(s) { return SCENES[s] || (s ? s[0].toUpperCase() + s.slice(1) : '—'); }

  const song = { title: '', artist: '', playing: false };
  function showSong() {
    document.body.classList.toggle('has-song', !!song.title);
    document.body.classList.toggle('playing', !!song.title && song.playing);
    $('songTitle').textContent = song.title || 'Nothing playing';
    $('songArtist').textContent = song.title ? (song.artist || 'Unknown artist') + (song.playing ? '' : ' · paused') : 'Music from your phone shows here';
  }

  function heard(e) {
    if (!e) return;
    if (e.type === 'frame' && e.bytes) {
      XenoDraw.pixels(e.bytes instanceof Uint8Array ? e.bytes : new Uint8Array(Object.values(e.bytes)), pixels);
      real.frameAt = now();
    } else if (e.type === 'show') {
      Object.assign(real, { scene: e.scene, mood: e.mood, on: e.on, look: e.look, body: e.body });
      showReal();
    } else if (e.type === 'song') {
      Object.assign(song, { title: e.title || '', artist: e.artist || '', playing: !!e.playing });
      showSong();
    } else if (e.type === 'mail') {
      toast('💌 ' + e.from + ': ' + e.text, 6000);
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
  // Music: Xeno is the remote for the phone it is linked to. It passes Play and Next to the phone's player.
  const MUSIC = { play: 'Play / pause', next: 'Next song', previous: 'Previous song' };
  for (const b of document.querySelectorAll('[data-cmd]:not([data-hold])')) {
    b.addEventListener('click', () => {
      const cmd = b.dataset.cmd;
      if (cmd === 'intro') return send('intro', 'Playing the intro');
      if (cmd === 'music') return send('music', song.title ? 'The song is on Xeno' : 'Xeno shows the music screen');
      if (!MUSIC[cmd]) return;
      if (!linked) return send(cmd);
      if (!song.title) {
        window.xeno.command(cmd);   // the phone may still be playing; Xeno passes it on
        toast('Xeno is the remote for your phone’s music: start a song on the phone linked to Xeno', 5200);
        return;
      }
      window.xeno.command(cmd);
      if (cmd === 'play') { song.playing = !song.playing; showSong(); toast(song.playing ? 'Playing' : 'Paused'); }
      else toast(MUSIC[cmd]);
    });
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
    ['happy', 'Happy'], ['love', 'Love'], ['wink', 'Wink'], ['wow', 'Wow'], ['sleepy', 'Sleepy'], ['sad', 'Sad'], ['angry', 'Angry'],
    ['dizzy', 'Dizzy'], ['glitch', 'Glitch'], ['cool', 'Cool'], ['star', 'Star'], ['shy', 'Shy'], ['bored', 'Bored'],
    ['suspicious', 'Suspicious'], ['groove', 'Singing'], ['electric', 'Electric'], ['dollar', 'Dollar'], ['neutral', 'Normal'],
  ];
  const MOOD_TITLE = Object.fromEntries(MOODS);
  const ICON = (d) => '<span class="ic"><svg viewBox="0 0 20 20"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  const SCREENS = [
    ['auto', 'Face', 'Moods by itself', 'M3 5.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM7.5 8.5v1M12.5 8.5v1M7.5 12.5c1.4.9 3.6.9 5 0'],
    ['clock', 'Clock', 'The time, big', 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM10 6.5V10l2.5 1.5'],
    ['pomo', 'Pomodoro', '25 minutes of focus', 'M10 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12ZM8 2.5h4M10 8v3'],
    ['music', 'Music', 'The song playing', 'M8 15.5V4.5l9-2v11M8 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM17 13.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z'],
    ['game', 'Jump game', 'Tap to jump', 'M4 15h12M7 15V9l3-3 3 3v6'],
    ['pong', 'Pong', 'Xeno plays itself', 'M4 6v8M16 6v8M10 9.5a.5.5 0 1 1 0 1 .5.5 0 0 1 0-1Z'],
  ];
  for (const [cmd, name] of MOODS) {
    const b = document.createElement('button');
    b.className = 'tile'; b.dataset.cmd = cmd;
    b.appendChild(faceCanvas(256, 128, 'faces', { mood: cmd }));
    b.insertAdjacentHTML('beforeend', '<b>' + name + '</b>');
    b.onclick = () => { if (send(cmd, 'Xeno feels ' + name.toLowerCase())) { b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash'); } };
    $('moods').appendChild(b);
  }
  for (const [cmd, name] of MOODS.filter(([k]) => ['happy', 'love', 'wink', 'wow', 'cool', 'groove', 'sleepy', 'angry'].includes(k))) {
    const b = document.createElement('button');
    b.className = 'mm';
    b.appendChild(faceCanvas(104, 52, 'home', { mood: cmd }));
    b.insertAdjacentHTML('beforeend', name);
    b.onclick = () => send(cmd, 'Xeno feels ' + name.toLowerCase());
    $('miniMoods').appendChild(b);
  }
  for (const [cmd, name, sub, d] of SCREENS) {
    const b = document.createElement('button');
    b.className = 'tile'; b.dataset.cmd = cmd;
    b.innerHTML = ICON(d) + '<b>' + name + '</b><small>' + sub + '</small>';
    b.onclick = () => send(cmd, name + ' on Xeno');
    $('screens').appendChild(b);
  }

  // ---------- Character: the eyes on the real Xeno, and the coat ----------

  const FACE_LOOKS = [['xeno', 'Xeno', 'The classic'], ['dash', 'Dash', 'Quick and calm'], ['mochi', 'Mochi', 'Soft and sweet'], ['luna', 'Luna', 'A cat, a little proud']];
  for (const [key, name, sub] of FACE_LOOKS) {
    const c = document.createElement('button');
    c.className = 'ccard'; c.dataset.key = key;
    const cv = faceCanvas(256, 128, 'character', { eyes: key });
    cv.className = 'oled';
    c.appendChild(cv);
    c.insertAdjacentHTML('beforeend', '<b>' + name + '</b><small>' + sub + '</small>');
    c.onclick = () => { if (send('character ' + key, 'Xeno is now ' + name)) { real.look = key; showReal(); } };
    $('faceLooks').appendChild(c);
  }
  const coats = [];
  for (const key of Object.keys(XenoDraw.LOOKS)) {
    const c = document.createElement('button');
    c.className = 'ccard'; c.dataset.key = key;
    c.innerHTML = '<canvas class="coat" width="220" height="220"></canvas><b>' + XenoDraw.LOOKS[key].name + '</b>';
    c.onclick = async () => {
      settings = await window.xeno.set({ look: key });
      if (linked) window.xeno.command('body ' + key);
      toast(XenoDraw.LOOKS[key].name + ' coat on');
      show();
    };
    $('coats').appendChild(c);
    coats.push({ key, c, cv: c.querySelector('canvas') });
  }
  function drawCoats() {
    for (const m of coats) {
      const on = settings.look === m.key;
      drawBotInto(m.cv, 110, 200, 1.45, m.key, { mood: on ? 'happy' : 'neutral', open: 1 });
      m.c.classList.toggle('on', on);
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
    if (!alarms.length) {
      box.innerHTML = '<div class="empty"><canvas width="168" height="168"></canvas>No alarms yet. Add one and Xeno wakes you with a little song.</div>';
      drawBotInto(box.querySelector('canvas'), 84, 160, 1.0, settings.look, { mood: 'sleepy', open: 0 });
    }
    alarms.forEach((a, i) => {
      const row = document.createElement('div');
      row.className = 'alarm' + (a.on ? '' : ' off');
      row.innerHTML = '<input type="time" value="' + (/^\d\d:\d\d$/.test(a.time) ? a.time : '07:00') + '"><div class="days">' +
        DAY.map((d, k) => '<button title="' + DAY_NAME[k] + '" class="' + (a.days[k] === '1' ? 'on' : '') + '">' + d + '</button>').join('') +
        '</div><label class="switch"><input type="checkbox"' + (a.on ? ' checked' : '') + '><i></i></label>' +
        '<button class="ico-btn" title="Delete"><svg viewBox="0 0 20 20"><path d="M5 6h10l-.8 10H5.8ZM3.5 6h13M8 6V4h4v2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>';
      const time = row.querySelector('input[type=time]'), sw = row.querySelector('.switch input'), del = row.querySelector('.ico-btn');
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

  // ---------- Screen bot ----------

  const PET_DO = [['dance', 'Dance', '💃'], ['jump', 'Jump', '🦘'], ['wave', 'Wave', '👋'], ['love', 'Send love', '💗'], ['spin', 'Spin', '🌀'], ['sleep', 'Nap', '😴'], ['drop', 'Drop in', '🪂']];
  for (const [what, name, glyph] of PET_DO) {
    const b = document.createElement('button');
    b.className = 'tile';
    b.innerHTML = '<span class="glyph">' + glyph + '</span><b>' + name + '</b>';
    b.onclick = () => {
      stageDo(what);
      if (!settings.petOn) { window.xeno.set({ petOn: true }); }
      window.xeno.doThis(what);
    };
    $('petDo').appendChild(b);
  }
  for (const input of document.querySelectorAll('input[data-key]')) {
    input.addEventListener('change', async () => { settings = await window.xeno.set({ [input.dataset.key]: input.checked }); show(); });
  }
  $('size').addEventListener('input', () => { settings.size = parseFloat($('size').value); window.xeno.set({ size: settings.size }); });

  // In the browser: the screen bot can float in its own little always-on-top window (Chrome and Edge)
  if (web) {
    const canFloat = !!window.xeno.canFloat && window.xeno.canFloat();
    $('floatBtn').hidden = !canFloat;
    $('floatNote').textContent = canFloat
      ? 'Floating keeps Xeno in a small window on top of your other apps while this tab stays open.'
      : 'Floating over other windows needs Chrome or Edge on a computer. For Xeno over every app all the time, get the Mac or Windows app.';
    $('floatBtn').onclick = () => window.xeno.floatPet();
    window.xeno.onFloat && window.xeno.onFloat((on) => { $('floatText').textContent = on ? 'Back into this page' : 'Float over other windows'; });
  }

  function show() {
    for (const input of document.querySelectorAll('input[data-key]')) input.checked = !!settings[input.dataset.key];
    $('size').value = settings.size;
    $('xName').textContent = XenoDraw.LOOKS[settings.look] ? XenoDraw.LOOKS[settings.look].name : 'Xeno';
    drawCoats();
    drawSleep();
    drawLogos();
    if (!alarms.length) drawAlarms();
  }

  // ---------- From the browser to the whole screen: the xenoPet app takes Xeno over ----------
  // A web page can only draw inside its own tab. The app answers xenopet:// links (main.js openUrl): the page lets go
  // of the real Xeno (Xeno takes one computer at a time), opens xenopet://screen and the app links instead.
  if (web) {
    const desktopOs = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    document.body.classList.toggle('desktop-os', desktopOs);
    let handing = null;
    const sheet = $('getApp');
    function closeSheet() { sheet.classList.remove('show'); }
    function handedOver() {
      if (!handing) return;
      clearTimeout(handing.timer);
      handing = null;
      closeSheet();
      window.xeno.set({ petOn: false });             // one Xeno on screen: the app's
      toast('Xeno is on your whole screen now', 4000);
    }
    function wholeScreen() {
      const wasLinked = linked;
      if (wasLinked) window.xeno.releaseXeno();
      handing = { wasLinked, timer: null };
      setTimeout(() => { location.href = 'xenopet://screen' + (wasLinked ? '?link=1' : ''); }, wasLinked ? 400 : 0);
      // No answer means the app is not there, or the browser is still asking "Open xenoPet?"
      handing.timer = setTimeout(() => {
        if (!handing) return;
        drawBotInto($('getAppBot'), 96, 180, 1.1, settings.look, { mood: 'wow', open: 1 });
        sheet.classList.add('show');
      }, 3500);
    }
    addEventListener('blur', () => { if (handing) setTimeout(handedOver, 300); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && handing) handedOver(); });
    document.addEventListener('click', (e) => { if (e.target.closest('[data-whole]')) wholeScreen(); });
    $('getAppTry').onclick = () => { closeSheet(); wholeScreen(); };
    $('getAppStay').onclick = () => {
      const relink = handing && handing.wasLinked;
      handing = null; closeSheet();
      if (relink) window.xeno.linkXeno();           // Xeno is still known to this page: it links again by itself
    };
    sheet.addEventListener('click', (e) => { if (e.target === sheet) $('getAppStay').click(); });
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
    nobt: ['Linking needs Chrome or Edge', 'Safari and Firefox can’t use Bluetooth. Open this page in Chrome or Edge, or get the Mac or Windows app. Everything else here works in any browser.', 'Try again', ''],
  };
  const SHORT = { off: ['Not linked', 'Link your real Xeno'], linked: ['Xeno linked', 'All controls ready'], lost: ['Out of reach', 'Reconnecting…'],
    searching: ['Looking…', 'Keep Xeno close'], connecting: ['Connecting…', ''], hello: ['Connecting…', ''], tap: ['Tap Xeno', 'On its head, now'],
    notfound: ['Not found', 'Try again'], refused: ['Not linked', 'Try again'], old: ['Update Xeno', 'Firmware 3.0 needed'], nobt: ['Can’t link here', 'Use Chrome or Edge'] };
  let linkNow = 'off';
  const IDLE = ['off', 'notfound', 'refused', 'old', 'nobt'];
  function startLink() { if (IDLE.includes(linkNow)) window.xeno.linkXeno(); }
  function showLink(state) {
    linkNow = state;
    const [t, p, b, dot] = LINK[state] || LINK.off;
    $('linkTitle').textContent = t; $('linkText').textContent = p; $('linkBtn').textContent = b;
    $('linkBtn').classList.toggle('ghost', !IDLE.includes(state));
    $('linkSteps').hidden = state === 'linked';
    $('connDot').className = $('connDot2').className = 'dot ' + dot;
    const [st, ss] = SHORT[state] || SHORT.off;
    $('connTitle').textContent = $('connTitle2').textContent = st; $('connSub').textContent = ss;
    linked = state === 'linked';
    document.body.classList.toggle('linked', linked);
    $('homeLede').textContent = linked ? 'Your Xeno is linked. Everything here works on it.' : 'Link your real Xeno to control it from this computer.';
    if (linked) showReal(); else { $('xState').textContent = state === 'lost' ? 'Out of reach' : 'Not linked yet'; $('xScene').textContent = web ? 'Browser' : 'Desktop'; }
    if (state === 'tap') toast('Tap your Xeno on its head');
    if (state === 'linked') toast('Linked to your Xeno');
    drawLogos();
  }
  $('linkBtn').onclick = () => {
    if (IDLE.includes(linkNow)) window.xeno.linkXeno();
    else window.xeno.unlinkXeno();
  };
  window.xeno.onLinkState((state) => showLink(state));
  showLink((await window.xeno.linkNow()).state);

  window.xeno.onSettings((s) => { settings = s; applyTheme(); show(); });
  show();
  showSong();
  drawAlarms();
  go('home');
  requestAnimationFrame(frame);
})();
