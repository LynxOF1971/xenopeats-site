/* The screen bot: Xeno living along the bottom of the screen. It walks, hops, dances, naps when the computer is idle,
   watches the mouse, likes being clicked, and can be picked up and thrown. The window covers the whole work area,
   is see-through and lets clicks pass, except on Xeno itself. */
(function () {
  const canvas = document.getElementById('pet');
  const ctx = canvas.getContext('2d');
  const bubble = document.getElementById('bubble');

  let settings = { look: 'xeno', size: 1, walk: true, sleepIdle: true, chatty: true };
  let W = innerWidth, H = innerHeight, dpr = devicePixelRatio || 1;

  const pet = {
    x: W * 0.7, y: -160, vx: 0, vy: 0, ground: false, facing: -1,
    squash: 1, lean: 0, walkPhase: 0, armL: 0, armR: 0,
    action: 'drop', until: 0, goal: 0, mood: 'wow', moodUntil: 0,
    open: 1, blinkAt: 0, lookX: 0, lookY: 0, sayText: '', saySince: 0,
    grabbed: false, grabDX: 0, grabDY: 0, hover: false, clicks: [], asleep: false,
  };
  const particles = [];
  let mouse = { x: -9999, y: -9999, moved: 0 };
  let idleSeconds = 0;
  let last = performance.now();
  let hitNow = false;
  const history = [];   // recent drag points, for throwing
  const HOLD_MS = 3000; // holding Xeno still this long opens the app

  function scale() { return 0.9 * settings.size; }
  function floor() { return H - 1; }
  function now() { return performance.now(); }

  function resize() {
    W = innerWidth; H = innerHeight; dpr = devicePixelRatio || 1;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    pet.x = Math.max(60, Math.min(W - 60, pet.x));
  }
  addEventListener('resize', resize);
  resize();

  // ---------- Actions ----------

  function act(name, ms) {
    pet.action = name;
    pet.until = now() + (ms || 3000);
    pet.armL = pet.armR = 0;
    if (name !== 'sleep') pet.asleep = false;
  }

  function setMood(mood, ms) {
    pet.mood = mood;
    pet.moodUntil = ms ? now() + ms : 0;
  }

  function say(text, ms) {
    bubble.textContent = text;
    bubble.classList.add('show');
    placeBubble();
    clearTimeout(say.timer);
    say.timer = setTimeout(() => bubble.classList.remove('show'), ms || 4200);
  }

  function hop(power) {
    if (!pet.ground) return;
    pet.squash = 0.72;
    setTimeout(() => {
      pet.vy = -(power || 520) * Math.sqrt(scale());
      pet.ground = false;
      pet.squash = 1.25;
    }, 110);
  }

  /** Picks something to do next, now and then. */
  function choose() {
    const r = Math.random();
    const s = scale();
    if (pet.asleep) return;
    if (settings.walk && r < 0.42) {
      const margin = 70 * s;
      pet.goal = margin + Math.random() * (W - margin * 2);
      act('walk', 14000);
    } else if (r < 0.55) {
      act('idle', 2500 + Math.random() * 4000);
      setMood(Math.random() < 0.5 ? 'happy' : 'neutral', 2500);
    } else if (r < 0.64) {
      act('jump', 1400); hop();
    } else if (r < 0.72) {
      act('dance', 4200); setMood('groove', 4200);
    } else if (r < 0.79) {
      act('wave', 2200); setMood('happy', 2200);
      if (settings.chatty) say(pick(['Hi!', 'Hello there!', 'Hey you!', 'Boop!']));
    } else if (r < 0.84) {
      act('look', 3000); setMood('wow', 900);
    } else if (r < 0.88) {
      act('spin', 1200); setMood('dizzy', 1800);
    } else if (r < 0.92 && settings.chatty) {
      act('idle', 4500);
      setMood('say'); pet.sayText = pick(SCREEN_WORDS); pet.saySince = now(); pet.moodUntil = now() + 4500;
    } else if (r < 0.96) {
      act('idle', 3000); setMood('clock', 3000);
    } else {
      act('idle', 3000); setMood(pick(['cool', 'star', 'love', 'shy']), 3000);
    }
  }

  const SCREEN_WORDS = ['Hello!', 'You got this', 'Beep boop', 'I like it here', 'Take a break?', 'So cozy', 'Hehe'];

  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  // ---------- Things it says on its own ----------

  let lastTalk = Date.now(), lastHour = new Date().getHours();
  function chatter() {
    if (!settings.chatty || pet.asleep || pet.grabbed) return;
    const d = new Date(), h = d.getHours();
    if (h !== lastHour && d.getMinutes() === 0) {
      lastHour = h;
      act('idle', 3500); setMood('clock', 3500);
      say("It's " + (h % 12 || 12) + " o'clock" + (h === 12 ? '. Lunch?' : h >= 23 || h < 5 ? '. Sleep soon?' : '!'));
      lastTalk = Date.now();
      return;
    }
    if (Date.now() - lastTalk < 40 * 60 * 1000) return;
    lastTalk = Date.now();
    const day = d.getDay();
    const lines = ['Time to stretch!', 'Drink some water', 'Blink a few times. Rest your eyes.', 'Stand up for a minute?',
      'Doing great today', 'Posture check!'];
    if (day === 5) lines.push("It's Friday!");
    if (h < 11) lines.push('Good morning!');
    if (h >= 22) lines.push("It's late. Bed soon?");
    act('wave', 2600); setMood('happy', 2600);
    say(pick(lines), 5200);
  }
  setInterval(chatter, 20000);

  // ---------- Each frame ----------

  function step(dt, t) {
    const s = scale();
    const speed = 62 * s;

    // Napping when the computer is idle, waking when someone is back
    if (settings.sleepIdle && !real.linked && idleSeconds > 180 && !pet.asleep && pet.ground && !pet.grabbed) {
      act('sleep', 1e9); pet.asleep = true; setMood('sleepy');
    }
    if (pet.asleep && idleSeconds < 2 && !real.linked) {
      pet.asleep = false; act('stretch', 1600); setMood('wow', 1000);
      if (settings.chatty) say(pick(['Oh! You are back', 'Good to see you', '*yawn*']));
    }

    if (pet.grabbed && pet.wander < 12) {
      const held = now() - pet.downAt;
      if (held > HOLD_MS) {
        pet.grabbed = false;
        pet.x = pet.downX - pet.grabDX; pet.y = floor(); pet.ground = true; pet.lean = 0; pet.squash = 0.8;
        act('happy', 1600); setMood('love', 1600);
        for (let i = 0; i < 10; i++) emit(i % 2 ? 'spark' : 'heart');
        hit(overPet(mouse.x, mouse.y));
        window.xeno.openHome();
        return;
      }
      // still on the floor while the hold charges up
      pet.x = pet.downX - pet.grabDX; pet.y = floor();
      pet.squash += ((1 - 0.08 * Math.min(1, held / HOLD_MS)) - pet.squash) * Math.min(1, dt * 8);
      if (held > 350 && pet.mood !== 'wow') setMood('wow');
      return;
    }

    if (pet.grabbed) {
      if (pet.mood === 'wow' && !pet.moodUntil) setMood('wow', 900);
      // Dangling under the cursor, swinging with the drag
      const tx = mouse.x - pet.grabDX, ty = mouse.y - pet.grabDY;
      const vx = (tx - pet.x) / Math.max(dt, 0.001);
      pet.lean += ((-vx / 900) - pet.lean) * Math.min(1, dt * 10);
      pet.lean = Math.max(-1, Math.min(1, pet.lean));
      pet.x = tx; pet.y = ty;
      pet.walkPhase += dt * 14;
      pet.armL = pet.armR = 0.9;
      pet.squash += (1.08 - pet.squash) * Math.min(1, dt * 8);
      return;
    }

    if (!pet.ground) {
      pet.vy += 1800 * dt;
      pet.x += pet.vx * dt;
      pet.y += pet.vy * dt;
      pet.vx *= Math.pow(0.6, dt);
      const half = 52 * s;
      if (pet.x < half) { pet.x = half; pet.vx = Math.abs(pet.vx) * 0.6; }
      if (pet.x > W - half) { pet.x = W - half; pet.vx = -Math.abs(pet.vx) * 0.6; }
      if (pet.y < 120 * s) { pet.y = 120 * s; pet.vy = Math.abs(pet.vy) * 0.3; }
      pet.lean += ((pet.vx / 1400) - pet.lean) * Math.min(1, dt * 6);
      pet.squash += ((pet.vy < 0 ? 1.15 : 1.05) - pet.squash) * Math.min(1, dt * 8);
      pet.armL = pet.armR = pet.vy < 0 ? 0.6 : 0.85;
      if (pet.y >= floor()) {
        const hard = pet.vy;
        pet.y = floor();
        if (hard > 900) { pet.vy = -hard * 0.32; pet.squash = 0.62; }   // a bounce
        else {
          pet.vy = 0; pet.vx = 0; pet.ground = true; pet.squash = 0.7; pet.lean = 0; pet.armL = pet.armR = 0;
          if (pet.fell > 650) { act('dizzy', 2200); setMood('dizzy', 2200); }
          else if (pet.action === 'drop') { act('idle', 1500); setMood('happy', 1500); if (settings.chatty) say('Hello! I am ' + XenoDraw.LOOKS[settings.look].name); }
          else if (pet.action !== 'jump' && pet.action !== 'dance') act('idle', 1200);
          pet.fell = 0;
        }
      }
      pet.fell = Math.max(pet.fell || 0, floor() - pet.y);
      return;
    }

    pet.squash += (1 - pet.squash) * Math.min(1, dt * 9);
    pet.lean += (0 - pet.lean) * Math.min(1, dt * 6);

    switch (pet.action) {
      case 'walk': {
        const d = pet.goal - pet.x;
        if (Math.abs(d) < 4) { act('idle', 1500 + Math.random() * 2500); break; }
        pet.facing = Math.sign(d);
        pet.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
        pet.walkPhase += dt * 10;
        pet.lean = pet.facing * 0.06;
        pet.armL = Math.max(0, Math.sin(pet.walkPhase)) * 0.15;
        pet.armR = Math.max(0, -Math.sin(pet.walkPhase)) * 0.15;
        break;
      }
      case 'dance': {
        const b = Math.sin(t * 0.012);
        pet.squash = 1 + b * 0.08;
        pet.lean = Math.sin(t * 0.006) * 0.25;
        pet.armL = 0.5 + 0.5 * Math.max(0, b);
        pet.armR = 0.5 + 0.5 * Math.max(0, -b);
        if (Math.random() < dt * 2.2) emit('note');
        if (Math.random() < dt * 0.9) hop(360);
        break;
      }
      case 'wave':
        pet.armR = 0.75 + Math.sin(t * 0.02) * 0.25;
        break;
      case 'spin':
        pet.facing = Math.sin(t * 0.03) > 0 ? 1 : -1;
        pet.lean = Math.sin(t * 0.03) * 0.3;
        break;
      case 'sleep':
        pet.squash = 0.93 + Math.sin(t * 0.002) * 0.02;
        if (Math.random() < dt * 0.5) emit('z');
        break;
      case 'stretch': {
        const k = Math.sin(Math.min(1, (pet.until - now()) / 1600) * Math.PI);
        pet.squash = 1 + k * 0.12;
        pet.armL = pet.armR = k;
        break;
      }
      case 'dizzy':
        pet.lean = Math.sin(t * 0.01) * 0.15;
        if (Math.random() < dt * 3) emit('star');
        break;
      case 'happy':
        pet.armL = pet.armR = 0.6 + Math.sin(t * 0.02) * 0.3;
        break;
      case 'shake':
        pet.lean = Math.sin(t * 0.06) * 0.14;
        pet.armL = pet.armR = 0.3;
        break;
      case 'sad':
        pet.squash = 0.93;
        pet.armL = pet.armR = 0;
        break;
      case 'alarm':
        pet.armL = pet.armR = 0.7 + Math.sin(t * 0.03) * 0.3;
        if (pet.ground && Math.random() < dt * 2.5) hop(420);
        break;
    }

    // Shy of the edges: walk back in
    const s52 = 52 * s;
    if (pet.x < s52) pet.x = s52;
    if (pet.x > W - s52) pet.x = W - s52;

    if (now() > pet.until && !pet.asleep) choose();
  }

  // ---------- Eyes ----------

  function eyes(dt, t) {
    if (pet.moodUntil && now() > pet.moodUntil) { pet.moodUntil = 0; pet.mood = pet.asleep ? 'sleepy' : 'neutral'; }
    // blink
    if (t > pet.blinkAt && !pet.asleep) {
      pet.blinkStart = t;
      pet.blinkAt = t + 2200 + Math.random() * 3200;
    }
    const since = t - (pet.blinkStart || -1e9);
    pet.open = since < 220 ? Math.abs(Math.cos((since / 220) * Math.PI)) : 1;
    if (pet.asleep) pet.open = 0;

    // look at the mouse when it is near, otherwise wander
    const s = scale();
    const headY = pet.y - 80 * s;
    const dx = mouse.x - pet.x, dy = mouse.y - headY;
    const dist = Math.hypot(dx, dy);
    let gx, gy;
    if (dist < 700 || pet.action === 'look') {
      gx = Math.max(-1, Math.min(1, dx / 260)) * 8;
      gy = Math.max(-1, Math.min(1, dy / 200)) * 6;
      if (pet.action === 'idle' && dist < 260 && Math.random() < dt * 0.3 && !pet.moodUntil) setMood('happy', 1500);
    } else {
      if (!pet.wanderAt || t > pet.wanderAt) { pet.wanderX = Math.random() * 10 - 5; pet.wanderY = Math.random() * 6 - 3; pet.wanderAt = t + 1800 + Math.random() * 2500; }
      gx = pet.action === 'walk' ? pet.facing * 6 : pet.wanderX;
      gy = pet.wanderY;
    }
    pet.lookX += (gx - pet.lookX) * Math.min(1, dt * 10);
    pet.lookY += (gy - pet.lookY) * Math.min(1, dt * 10);
  }

  // ---------- Little things that float up ----------

  function emit(kind) {
    const s = scale();
    particles.push({
      kind, x: pet.x + (Math.random() - 0.5) * 60 * s, y: pet.y - 100 * s,
      vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 40, life: 0, max: 1.8 + Math.random(),
      rot: (Math.random() - 0.5) * 0.6, hue: Math.random(),
    });
  }

  function drawParticles(dt) {
    const s = scale();
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life > p.max) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt + Math.sin(p.life * 4 + p.hue * 6) * 0.4;
      p.y += p.vy * dt;
      const k = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 2) * Math.min(1, p.life * 6);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(s * (0.8 + k * 0.4), s * (0.8 + k * 0.4));
      if (p.kind === 'heart') { ctx.fillStyle = p.hue < 0.5 ? '#ff4d6d' : '#ff8fab'; XenoDraw.heart(ctx, 0, 0, 9); }
      else if (p.kind === 'note') { ctx.fillStyle = ctx.strokeStyle = p.hue < 0.5 ? '#7c5cff' : '#26c6da'; XenoDraw.note(ctx, 0, 0, 1.3); }
      else if (p.kind === 'star') { ctx.fillStyle = '#ffd23f'; XenoDraw.star(ctx, 0, 0, 9); }
      else if (p.kind === 'z') { ctx.fillStyle = '#8fa3ff'; ctx.font = '800 ' + (14 + k * 12) + 'px system-ui, sans-serif'; ctx.fillText('z', 0, 0); }
      else if (p.kind === 'spark') { ctx.fillStyle = '#ffffff'; XenoDraw.star(ctx, 0, 0, 6); }
      ctx.restore();
    }
  }

  // ---------- Drawing ----------

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    step(dt, t);
    eyes(dt, t);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const s = scale();

    // shadow on the ground, smaller when Xeno is up in the air
    const up = Math.max(0, floor() - pet.y);
    const k = Math.max(0.25, 1 - up / 500);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.18 * k) + ')';
    ctx.beginPath(); ctx.ellipse(pet.x, floor() - 2, 46 * s * k, 7 * s * k, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(pet.x, pet.y);
    ctx.scale(s, s);
    if (pet.grabbed) ctx.translate(0, 0);
    XenoDraw.bot(ctx, {
      look: settings.look, t, squash: pet.squash, lean: pet.lean, walk: pet.walkPhase,
      armL: pet.armL, armR: pet.armR, sitting: pet.asleep,
      face: realFace() || { mood: pet.mood, open: pet.open, lookX: pet.lookX, lookY: pet.lookY, text: pet.sayText, since: pet.saySince },
    });
    ctx.restore();

    // the ring that fills while Xeno is held still
    if (pet.grabbed && pet.wander < 12) {
      const k = Math.min(1, (now() - pet.downAt - 350) / (HOLD_MS - 350));
      if (k > 0) {
        const cx = pet.x, cy = pet.y - 150 * s, r = 15 * s;
        ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ff2e63';
        ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
      }
    }

    drawParticles(dt);
    if (bubble.classList.contains('show')) placeBubble();
    requestAnimationFrame(frame);
  }

  function placeBubble() {
    const s = scale();
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    let x = pet.x - bw / 2, y = pet.y - 128 * s - bh;
    x = Math.max(8, Math.min(W - bw - 8, x));
    y = Math.max(8, y);
    bubble.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    bubble.style.setProperty('--tail', Math.round(Math.max(14, Math.min(bw - 14, pet.x - x))) + 'px');
  }

  // ---------- The mouse ----------

  function overPet(x, y) {
    const s = scale();
    return x > pet.x - 58 * s && x < pet.x + 58 * s && y > pet.y - 125 * s && y < pet.y + 4;
  }

  function hit(on) {
    if (on === hitNow) return;
    hitNow = on;
    window.xeno.hit(on);
    document.body.style.cursor = on ? (pet.grabbed ? 'grabbing' : 'grab') : 'default';
  }

  // The main process tells where the mouse is, even when it is over other apps
  window.xeno.onMouse((p) => {
    if (Math.abs(p.x - mouse.x) + Math.abs(p.y - mouse.y) > 2) mouse.moved = now();
    mouse.x = p.x; mouse.y = p.y;
    if (pet.grabbed) {
      pet.wander = Math.max(pet.wander || 0, Math.hypot(p.x - pet.downX, p.y - pet.downY));
      history.push({ x: p.x, y: p.y, t: now() });
      while (history.length > 6) history.shift();
    }
    hit(pet.grabbed || overPet(p.x, p.y));
  });

  addEventListener('mousemove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    hit(pet.grabbed || overPet(e.clientX, e.clientY));
  });

  addEventListener('mousedown', (e) => {
    if (!overPet(e.clientX, e.clientY)) return;
    if (e.button === 2) return;
    pet.grabbed = true;
    pet.downAt = now();
    pet.downX = e.clientX; pet.downY = e.clientY;
    pet.grabDX = e.clientX - pet.x;
    pet.grabDY = e.clientY - pet.y;
    pet.wander = 0;
    pet.asleep = false;
    history.length = 0;
    document.body.style.cursor = 'grabbing';
  });

  addEventListener('mouseup', (e) => {
    if (!pet.grabbed) return;
    pet.grabbed = false;
    const moved = Math.hypot(e.clientX - pet.downX, e.clientY - pet.downY);
    if (moved < 6 && now() - pet.downAt < 350) {
      // a click: not picked up after all
      pet.x = pet.downX - pet.grabDX; pet.y = floor();
      pet.lean = 0; pet.squash = 0.85;
      poked();
      return;
    }
    // thrown: the speed of the last few drag points
    let vx = 0, vy = 0;
    if (history.length >= 2) {
      const a = history[0], b = history[history.length - 1];
      const dt = Math.max(16, b.t - a.t) / 1000;
      vx = (b.x - a.x) / dt; vy = (b.y - a.y) / dt;
    }
    pet.vx = Math.max(-2400, Math.min(2400, vx));
    pet.vy = Math.max(-1800, Math.min(1800, vy));
    pet.ground = false;
    pet.fell = 0;
    act(Math.hypot(vx, vy) > 900 ? 'thrown' : 'drop', 6000);
    setMood('wow', 1200);
    document.body.style.cursor = 'grab';
  });

  addEventListener('dblclick', (e) => { if (overPet(e.clientX, e.clientY)) window.xeno.openHome(); });

  addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (overPet(e.clientX, e.clientY)) window.xeno.menu();
  });

  /** A click: hearts, a hop, and after too many quick clicks a grumpy face. */
  function poked() {
    const t = now();
    pet.clicks = pet.clicks.filter((c) => t - c < 2500);
    pet.clicks.push(t);
    if (pet.clicks.length >= 6) {
      pet.clicks = [];
      act('idle', 2400); setMood('angry', 2400);
      if (settings.chatty) say(pick(['Hey! Stop that', 'Too many pokes!', 'Hmph.']));
      return;
    }
    if (pet.clicks.length >= 4) {
      act('spin', 1300); setMood('dizzy', 1600);
      return;
    }
    if (real.linked && real.scene === 'face') xenoLink.command('tap');
    act('happy', 1500);
    setMood(Math.random() < 0.5 ? 'love' : 'happy', 1600);
    for (let i = 0; i < 4; i++) setTimeout(() => emit('heart'), i * 90);
    hop(380);
  }

  // ---------- From the app ----------

  window.xeno.onSettings((s) => {
    const changedLook = s.look !== settings.look;
    settings = Object.assign(settings, s);
    if (changedLook && !pet.grabbed) {
      for (let i = 0; i < 8; i++) emit('spark');
      act('happy', 1800); setMood('star', 1500); hop(420);
      if (settings.chatty) say('Ta-da! I am ' + XenoDraw.LOOKS[settings.look].name);
    }
  });

  window.xeno.onIdle((sec) => { idleSeconds = sec; });

  window.xeno.onDo((what, text, fromApp) => {
    if (fromApp && real.linked) toReal(what, text);
    if (pet.grabbed) return;
    pet.asleep = false;
    switch (what) {
      case 'dance': act('dance', 6000); setMood('groove', 6000); break;
      case 'jump': act('jump', 1500); hop(640); break;
      case 'wave': act('wave', 2500); setMood('happy', 2500); say('Hi!'); break;
      case 'love': act('happy', 2200); setMood('love', 2200); for (let i = 0; i < 8; i++) setTimeout(() => emit('heart'), i * 110); break;
      case 'sleep': act('sleep', 30000); pet.asleep = true; setMood('sleepy'); break;
      case 'spin': act('spin', 1500); setMood('dizzy', 1800); break;
      case 'drop': pet.y = -150; pet.x = W / 2; pet.ground = false; pet.vy = 0; pet.vx = 0; act('drop', 6000); setMood('wow'); break;
      case 'say': act('idle', 5000); setMood('say'); pet.sayText = text || ''; pet.saySince = now(); pet.moodUntil = now() + 5000; say(text || '', 5000); break;
      default:
        if (what.startsWith('mood:')) { act('idle', 3500); setMood(what.slice(5), 3500); }
    }
  });

  // ---------- The real Xeno (firmware 3.0): what it shows, the screen Xeno shows ----------

  const real = { linked: false, frameAt: 0, on: true, scene: '', mood: '', speech: '', song: '', slept: false };
  const realPixels = document.createElement('canvas');

  function realFace() {
    if (!real.linked) return null;
    if (!real.on) return { mood: 'off' };
    if (now() - real.frameAt < 5000) return { mood: 'pixels', pixels: realPixels };
    return null;
  }

  function toReal(what, text) {
    const moods = { dance: 'groove', jump: 'wow', wave: 'happy', love: 'love', sleep: 'sleepy', spin: 'dizzy' };
    if (what === 'say') xenoLink.command('say ' + (text || ''));
    else if (what.startsWith('mood:')) xenoLink.command(what.slice(5));
    else if (moods[what]) xenoLink.command(moods[what]);
  }

  function reactMood(m) {
    if (pet.grabbed || !pet.ground) return;
    switch (m) {
      case 'love': act('happy', 2200); for (let i = 0; i < 6; i++) setTimeout(() => emit('heart'), i * 120); break;
      case 'happy': case 'wink': act('happy', 1600); hop(360); break;
      case 'angry': act('shake', 1800); break;
      case 'sad': act('sad', 3000); break;
      case 'dizzy': act('spin', 1600); break;
      case 'groove': act('dance', 4500); break;
      case 'wow': hop(320); act('look', 1500); break;
      case 'star': case 'electric': case 'dollar': case 'cool': act('wave', 1800); for (let i = 0; i < 6; i++) emit('spark'); break;
    }
  }

  function reactScene(scene, caller) {
    if (pet.grabbed) return;
    switch (scene) {
      case 'music': case 'party': act('dance', 6000); break;
      case 'alarm': act('alarm', 8000); say('Alarm!', 5000); break;
      case 'call': act('wave', 5000); say(caller ? 'Call from ' + caller : 'Your phone is ringing', 6000); break;
      case 'findme': act('alarm', 5000); say('Here I am!', 4000); break;
      case 'findphone': act('look', 4000); say('Finding your phone…', 4000); break;
      case 'pong': case 'invaders': case 'game': case 'stars': act('look', 5000); break;
      case 'updating': act('idle', 8000); say('Updating…', 4000); break;
    }
  }

  xenoLink.on((e) => {
    if (e.type === 'state') {
      const was = real.linked;
      real.linked = e.state === 'linked';
      if (real.linked && !was) {
        act('happy', 2200); setMood('love', 2200); hop(460);
        for (let i = 0; i < 8; i++) setTimeout(() => emit(i % 2 ? 'spark' : 'heart'), i * 100);
        say('Linked with your Xeno!', 4000);
      }
      if (e.state === 'tap') { act('look', 8000); say('Tap your Xeno on its head', 9000); }
      if (!real.linked) { real.frameAt = 0; if (real.slept) { real.slept = false; pet.asleep = false; act('idle', 1000); } }
      return;
    }
    if (!real.linked) return;
    if (e.type === 'frame') {
      XenoDraw.pixels(e.bytes, realPixels);
      real.frames = (real.frames || 0) + 1;
      if (!real.loggedAt || now() - real.loggedAt > 10000) { real.loggedAt = now(); console.log('[mirror] ' + real.frames + ' screens so far, lit dots ' + e.bytes.reduce((n, b) => n + (b ? 1 : 0), 0)); }
      real.frameAt = now();
    } else if (e.type === 'show') {
      console.log('[mirror] show ' + [e.scene, e.mood, e.on ? 'on' : 'off', e.look, e.body, e.speech].join(' | '));
      if (e.on !== real.on) {
        real.on = e.on;
        if (!e.on && !pet.grabbed) { act('sleep', 1e9); pet.asleep = true; real.slept = true; setMood('sleepy'); }
        if (e.on && real.slept) { real.slept = false; pet.asleep = false; act('stretch', 1600); }
      }
      if (e.scene !== real.scene) { real.scene = e.scene; reactScene(e.scene, e.caller); }
      if (e.scene === 'face' && e.mood !== real.mood) reactMood(e.mood);
      real.mood = e.mood;
      if (e.speech && e.speech !== real.speech) say(e.speech, 3500);
      real.speech = e.speech;
      if (e.body && XenoDraw.LOOKS[e.body] && e.body !== settings.look) window.xeno.set({ look: e.body });
    } else if (e.type === 'mail') {
      say('💌 ' + (e.from || 'A friend') + ': ' + e.text, 10000);
      if (!pet.grabbed) { act('happy', 3000); hop(420); for (let i = 0; i < 6; i++) setTimeout(() => emit('heart'), i * 140); }
    } else if (e.type === 'song') {
      if (e.playing && e.title && e.title !== real.song) {
        say('♪ ' + e.title + (e.artist ? ' · ' + e.artist : ''), 5000);
        if (!pet.asleep && !pet.grabbed) act('dance', 5000);
      }
      if (e.title) real.song = e.title;
    }
  });

  requestAnimationFrame(frame);
})();
