/* Draws Xeno and its characters, and the faces on its 128 x 64 screen, the way the real bot and the phone app show
   them (Oled.java). Used by the screen bot and by the home window's preview. Everything is in "units": the body is
   100 units wide and the feet stand on y = 0, so the caller only scales and moves the canvas. */
(function () {
  const GLOW = '#f4f8ff', DARK = '#07090b';

  const LOOKS = {
    xeno:   { name: 'Xeno',   body: '#f5f7fb', shade: '#c9d1de', fur: true,  horns: '#eef1f7', legs: '#e8ecf3' },
    moo:    { name: 'Moo',    body: '#eaf0f0', shade: '#b9c4c6', spots: '#7f878c', horns: '#e2a72a', legs: '#dfe6e6' },
    halum:  { name: 'Halum',  body: '#ef7b2d', shade: '#c55716', stripes: '#1d1b1a', belly: '#f4ebdd', ears: true, legs: '#f4ebdd' },
    noodle: { name: 'Noodle', body: '#f0b64b', shade: '#c98b26', spots: '#8b3e1f', knobs: true, legs: '#e9ab40' },
  };

  // ---------- The body ----------

  /** A soft squircle: Xeno's round-cornered body. Fur makes the edge fluffy. */
  function bodyPath(ctx, cx, cy, a, b, fur, t) {
    ctx.beginPath();
    const n = 2.7, steps = fur ? 360 : 90;
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th);
      let x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * a;
      let y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * b;
      if (s > 0) x *= 1 - 0.08 * s;                 // a little narrower at the bottom, like a gumdrop
      if (fur) {
        const k = 1 + 0.011 * Math.sin(th * 46 + t * 0.002) + 0.007 * Math.sin(th * 23 + 1.3) + 0.006 * Math.sin(th * 9);
        x *= k; y *= k;
      }
      if (i === 0) ctx.moveTo(cx + x, cy + y); else ctx.lineTo(cx + x, cy + y);
    }
    ctx.closePath();
  }

  function blob(ctx, x, y, r, seed, color) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const th = (i / 24) * Math.PI * 2;
      const k = 1 + 0.22 * Math.sin(th * 3 + seed) + 0.12 * Math.cos(th * 5 + seed * 2);
      const px = x + Math.cos(th) * r * k * 1.25, py = y + Math.sin(th) * r * k * 0.85;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function horn(ctx, x, y, dir, color, len) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.beginPath();
    ctx.moveTo(-7, 4);
    ctx.quadraticCurveTo(-4, -len * 0.7, 10, -len);
    ctx.quadraticCurveTo(4, -len * 0.45, 8, 4);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws the whole bot. p: { look, facing, squash, lean, walk, armL, armR, face, t, sitting }
   * squash below 1 makes it short and wide (landing), above 1 tall and thin (jumping).
   */
  function bot(ctx, p) {
    const L = LOOKS[p.look] || LOOKS.xeno;
    const t = p.t || 0, sq = p.squash || 1, walk = p.walk || 0;
    const legH = p.sitting ? 6 : 16;
    const bodyH = 92, bodyW = 100;

    ctx.save();
    // Legs first, behind the body
    const lift = Math.sin(walk) * 5, lift2 = Math.sin(walk + Math.PI) * 5;
    ctx.fillStyle = L.legs;
    roundRect(ctx, -30, -legH - 6 - Math.max(0, lift), 20, legH + 6, 8);
    ctx.fill();
    roundRect(ctx, 10, -legH - 6 - Math.max(0, lift2), 20, legH + 6, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    roundRect(ctx, -30, -6 - Math.max(0, lift), 20, 6, 3); ctx.fill();
    roundRect(ctx, 10, -6 - Math.max(0, lift2), 20, 6, 3); ctx.fill();

    // The body squashes from the feet up and leans with motion
    ctx.translate(0, -legH + 2);
    ctx.rotate((p.lean || 0) * 0.35);
    ctx.scale(1 / Math.sqrt(sq), sq);
    const cy = -bodyH / 2, a = bodyW / 2, b = bodyH / 2;

    // Arms, behind the body edges
    arm(ctx, -a + 3, cy + 10, -1, p.armL || 0, L);
    arm(ctx, a - 3, cy + 10, 1, p.armR || 0, L);

    // Horns, ears and knobs
    if (L.horns && p.look === 'moo') { horn(ctx, -a * 0.62, cy - b * 0.72, -1, L.horns, 34); horn(ctx, a * 0.62, cy - b * 0.72, 1, L.horns, 34); }
    if (L.horns && p.look === 'xeno') { horn(ctx, -a * 0.6, cy - b * 0.78, -1, L.horns, 18); horn(ctx, a * 0.6, cy - b * 0.78, 1, L.horns, 18); }
    if (L.ears) {
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.arc(d * a * 0.62, cy - b * 0.8, 15, 0, Math.PI * 2); ctx.fillStyle = L.body; ctx.fill();
        ctx.beginPath(); ctx.arc(d * a * 0.62, cy - b * 0.8, 8.5, 0, Math.PI * 2); ctx.fillStyle = L.belly; ctx.fill();
      }
    }
    if (L.knobs) {
      for (const d of [-1, 1]) {
        ctx.fillStyle = L.body; roundRect(ctx, d * a * 0.42 - 4, cy - b - 12, 8, 16, 4); ctx.fill();
        ctx.beginPath(); ctx.arc(d * a * 0.42, cy - b - 13, 6, 0, Math.PI * 2); ctx.fillStyle = L.spots; ctx.fill();
      }
    }

    // Body with soft light from the top left
    bodyPath(ctx, 0, cy, a, b, L.fur, t);
    const g = ctx.createRadialGradient(-a * 0.35, cy - b * 0.45, 4, 0, cy, a * 1.35);
    g.addColorStop(0, lighten(L.body, 0.35));
    g.addColorStop(0.55, L.body);
    g.addColorStop(1, L.shade);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(20,24,32,0.16)';
    ctx.stroke();

    // Patterns, kept inside the body
    ctx.save();
    bodyPath(ctx, 0, cy, a, b, L.fur, t);
    ctx.clip();
    if (p.look === 'moo') {
      blob(ctx, -36, cy - 28, 8, 1, L.spots); blob(ctx, 34, cy - 22, 9, 2, L.spots);
      blob(ctx, -40, cy + 22, 7, 3, L.spots); blob(ctx, 26, cy + 34, 10, 4, L.spots); blob(ctx, -14, cy + 40, 6, 5, L.spots);
    }
    if (p.look === 'noodle') {
      blob(ctx, -38, cy - 24, 7, 6, L.spots); blob(ctx, 36, cy - 30, 8, 7, L.spots); blob(ctx, 40, cy + 14, 7, 8, L.spots);
      blob(ctx, -36, cy + 26, 8, 9, L.spots); blob(ctx, 10, cy + 38, 7, 1, L.spots); blob(ctx, -6, cy - 44, 5, 2, L.spots);
    }
    if (p.look === 'halum') {
      ctx.beginPath(); ctx.ellipse(0, cy + b * 0.95, a * 0.62, b * 0.42, 0, 0, Math.PI * 2); ctx.fillStyle = L.belly; ctx.fill();
      ctx.strokeStyle = L.stripes; ctx.lineCap = 'round'; ctx.lineWidth = 5;
      for (const d of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const y = cy - 26 + i * 15;
          ctx.beginPath(); ctx.moveTo(d * (a + 4), y); ctx.quadraticCurveTo(d * (a - 10), y + 3, d * (a - 20 + i), y - 4); ctx.stroke();
        }
      }
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-8, cy - b + 8); ctx.lineTo(8, cy - b + 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-11, cy - b + 15); ctx.lineTo(11, cy - b + 15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, cy - b + 4); ctx.lineTo(0, cy - b + 18); ctx.stroke();
    }
    ctx.restore();

    // The screen: a black bezel and Xeno's 128 x 64 display inside
    const bw = 66, bh = 46, bx = -bw / 2, by = cy - bh / 2 - 2;
    ctx.fillStyle = '#0d0f12';
    roundRect(ctx, bx, by, bw, bh, 13); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, bx + 2, by + 2, bw - 4, 6, 4); ctx.fill();
    const sw = 54, sh = 31, sx = -sw / 2, sy = by + (bh - sh) / 2;
    ctx.fillStyle = DARK;
    roundRect(ctx, sx, sy, sw, sh, 4); ctx.fill();
    ctx.save();
    roundRect(ctx, sx, sy, sw, sh, 4); ctx.clip();
    ctx.translate(sx, sy);
    ctx.scale(sw / 128, sh / 64);
    face(ctx, p.face || {}, t);
    ctx.restore();
    // a soft reflection on the glass
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.moveTo(sx + 4, sy + 2); ctx.lineTo(sx + 20, sy + 2); ctx.lineTo(sx + 8, sy + sh - 2); ctx.lineTo(sx + 2, sy + sh - 2); ctx.closePath(); ctx.fill();

    ctx.restore();
  }

  function arm(ctx, x, y, side, raise, L) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * (0.25 - raise * 2.4));
    ctx.beginPath();
    ctx.ellipse(side * 3, 10, 8, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = L.shade;
    ctx.fill();
    ctx.restore();
  }

  // ---------- The face, in the screen's own 128 x 64 dots ----------

  const LEFT = 35.5, RIGHT = 92.5, MIDDLE = 31;

  function face(ctx, f, t) {
    const mood = f.mood || 'neutral';
    const open = f.open == null ? 1 : f.open;
    const dx = (f.lookX || 0) * 0.9, dy = (f.lookY || 0) * 0.5;
    ctx.fillStyle = GLOW;
    ctx.strokeStyle = GLOW;
    ctx.shadowColor = 'rgba(190,215,255,0.9)';
    ctx.shadowBlur = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    switch (mood) {
      case 'pixels':                   // the real Xeno's own screen, dot for dot
        if (f.pixels) {
          ctx.imageSmoothingEnabled = false;
          ctx.shadowBlur = 4;
          ctx.drawImage(f.pixels, 0, 0, 128, 64);
        }
        break;
      case 'off':                      // its screen is dark
        break;
      case 'happy':
        ctx.lineWidth = 7;
        for (const x of [LEFT, RIGHT]) {
          ctx.beginPath(); ctx.arc(x + dx, MIDDLE + dy + 12, 14, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        }
        break;
      case 'sleepy':
        for (const x of [LEFT, RIGHT]) { ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 13, MIDDLE + 6); ctx.quadraticCurveTo(x, MIDDLE + 12, x + 13, MIDDLE + 6); ctx.stroke(); }
        zees(ctx, t);
        break;
      case 'wink':
        block(ctx, LEFT + dx, MIDDLE + dy, 31, 34, open);
        ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(RIGHT - 13 + dx, MIDDLE + 4); ctx.quadraticCurveTo(RIGHT + dx, MIDDLE - 6, RIGHT + 13 + dx, MIDDLE + 4); ctx.stroke();
        break;
      case 'love': {
        const beat = 1 + 0.12 * Math.max(0, Math.sin(t * 0.012));
        heart(ctx, LEFT, MIDDLE, 15 * beat); heart(ctx, RIGHT, MIDDLE, 15 * beat);
        break;
      }
      case 'wow':
        for (const x of [LEFT, RIGHT]) { ctx.beginPath(); ctx.ellipse(x + dx, MIDDLE + dy, 14, 18 * Math.max(0.2, open), 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = DARK; ctx.shadowBlur = 0;
        for (const x of [LEFT, RIGHT]) { ctx.beginPath(); ctx.arc(x + dx + 4, MIDDLE + dy - 6, 3.5, 0, Math.PI * 2); ctx.fill(); }
        break;
      case 'angry':
        for (const [x, left] of [[LEFT, true], [RIGHT, false]]) lidded(ctx, x + dx, MIDDLE + 2, 31, 30, open, left, 13);
        break;
      case 'sad':
        for (const [x, left] of [[LEFT, true], [RIGHT, false]]) lidded(ctx, x + dx, MIDDLE + 2, 31, 30, open, !left, 12);
        ctx.beginPath(); ctx.arc(26, 52 + (t * 0.02) % 8, 2.6, 0, Math.PI * 2); ctx.fill();
        break;
      case 'dizzy':
        ctx.lineWidth = 2.6;
        for (const x of [LEFT, RIGHT]) {
          ctx.beginPath();
          for (let a = 0; a < 13; a += 0.25) {
            const r = 1.5 + a * 1.05, ang = a + t * 0.008;
            const px = x + r * Math.cos(ang), py = MIDDLE + r * Math.sin(ang);
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        break;
      case 'cool':
        ctx.beginPath();
        ctx.moveTo(14, 20); ctx.lineTo(114, 20); ctx.lineTo(112, 28);
        ctx.quadraticCurveTo(100, 50, 80, 42); ctx.lineTo(72, 30); ctx.lineTo(56, 30); ctx.lineTo(48, 42);
        ctx.quadraticCurveTo(28, 50, 16, 28); ctx.closePath(); ctx.fill();
        ctx.fillStyle = DARK; ctx.shadowBlur = 0;
        ctx.fillRect(22, 24, 14, 3); ctx.fillRect(82, 24, 14, 3);
        break;
      case 'groove':
        note(ctx, LEFT - 4, MIDDLE + 10 + Math.sin(t * 0.01) * 3, 1.6);
        note(ctx, RIGHT - 4, MIDDLE + 10 + Math.cos(t * 0.01) * 3, 1.6);
        break;
      case 'star':
        star(ctx, LEFT, MIDDLE, 16 + Math.sin(t * 0.01) * 2); star(ctx, RIGHT, MIDDLE, 16 + Math.cos(t * 0.01) * 2);
        break;
      case 'shy':
        for (const x of [LEFT, RIGHT]) { ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 13, MIDDLE + 2); ctx.quadraticCurveTo(x, MIDDLE - 8, x + 13, MIDDLE + 2); ctx.stroke(); }
        ctx.globalAlpha = 0.55;
        for (const x of [LEFT - 4, RIGHT + 4]) { ctx.beginPath(); ctx.ellipse(x, MIDDLE + 16, 8, 3, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
        break;
      case 'bored':                    // flat, half shut, looking away
        for (const x of [LEFT, RIGHT]) {
          block(ctx, x + dx - 3, MIDDLE + 5, 31, 34, Math.min(open, 0.38));
          ctx.fillRect(x + dx - 18, MIDDLE - 2, 30, 2.5);
        }
        break;
      case 'suspicious':               // one eye squints, both look sideways
        block(ctx, LEFT + 6, MIDDLE + 4, 31, 34, Math.min(open, 0.3));
        block(ctx, RIGHT + 6, MIDDLE, 31, 34, Math.min(open, 0.75));
        break;
      case 'glitch': {                 // the blocks tear sideways now and then
        const tear = Math.floor(t / 90) % 7 === 0;
        for (const x of [LEFT, RIGHT]) {
          for (let row = 0; row < 5; row++) {
            const shift = tear ? ((row * 37 + Math.floor(t / 90)) % 11) - 5 : (row === 2 ? Math.sin(t * 0.02) * 2 : 0);
            ctx.fillRect(x - 15 + shift, MIDDLE - 17 + row * 7, 30, 5);
          }
        }
        break;
      }
      case 'electric':                 // a bolt in each eye, flickering
        ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.04);
        for (const x of [LEFT, RIGHT]) {
          ctx.beginPath();
          ctx.moveTo(x + 4, MIDDLE - 18); ctx.lineTo(x - 9, MIDDLE + 3); ctx.lineTo(x - 1, MIDDLE + 3);
          ctx.lineTo(x - 5, MIDDLE + 18); ctx.lineTo(x + 10, MIDDLE - 3); ctx.lineTo(x + 2, MIDDLE - 3); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      case 'dollar':                   // $ $
        ctx.font = '800 38px ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const x of [LEFT, RIGHT]) ctx.fillText('$', x + dx, MIDDLE + 2 + Math.sin(t * 0.006 + x) * 1.5);
        break;
      case 'say':
        words(ctx, f.text || '', t - (f.since || 0));
        break;
      case 'clock': {
        const d = new Date();
        const hh = d.getHours() % 12 || 12, mm = String(d.getMinutes()).padStart(2, '0');
        ctx.font = '700 34px ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(hh + (d.getSeconds() % 2 ? ':' : ' ') + mm, 64, 34);
        break;
      }
      default:
        block(ctx, LEFT + dx, MIDDLE + dy, 31, 34, open);
        block(ctx, RIGHT + dx, MIDDLE + dy, 31, 34, open);
    }
    ctx.shadowBlur = 0;
  }

  /** Xeno's rounded block eye; open 0 is a thin line, 1 wide open. */
  function block(ctx, cx, cy, w, h, open) {
    const tall = Math.max(3.5, h * open), wide = w + (1 - open) * 3, top = cy - tall / 2;
    const r = Math.max(1, Math.min(7, 1 + (tall - 6) * 0.5));
    roundRect(ctx, cx - wide / 2, top, wide, tall, r);
    ctx.fill();
  }

  function lidded(ctx, cx, cy, w, h, open, left, drop) {
    block(ctx, cx, cy, w, h, open);
    const tall = Math.max(3.5, h * open), top = cy - tall / 2;
    ctx.fillStyle = DARK; ctx.shadowBlur = 0;
    ctx.beginPath();
    const outer = left ? cx - w / 2 - 2 : cx + w / 2 + 2, inner = left ? cx + w / 2 + 2 : cx - w / 2 - 2;
    ctx.moveTo(outer, top - 2); ctx.lineTo(inner, top - 2); ctx.lineTo(inner, top + drop * open); ctx.lineTo(outer, top - 1);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = GLOW; ctx.shadowBlur = 6;
  }

  function heart(ctx, cx, cy, r) {
    const s = r / 9.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 12 * s);
    ctx.bezierCurveTo(cx - 25 * s, cy - 4 * s, cx - 15 * s, cy - 22 * s, cx, cy - 11 * s);
    ctx.bezierCurveTo(cx + 15 * s, cy - 22 * s, cx + 25 * s, cy - 4 * s, cx, cy + 12 * s);
    ctx.fill();
  }

  function star(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const x = cx + r * c * c * c, y = cy + r * s * s * s;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.fill();
  }

  function note(ctx, x, y, s) {
    ctx.beginPath(); ctx.ellipse(x, y, 4.2 * s, 3.2 * s, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + 3 * s, y - 14 * s, 1.8 * s, 14 * s);
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath(); ctx.moveTo(x + 4 * s, y - 13.5 * s); ctx.quadraticCurveTo(x + 10 * s, y - 11 * s, x + 9 * s, y - 6 * s); ctx.stroke();
  }

  function zees(ctx, t) {
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const k = ((t * 0.0006) + i / 3) % 1;
      ctx.globalAlpha = Math.sin(k * Math.PI);
      ctx.font = '700 ' + (8 + k * 8) + 'px system-ui, sans-serif';
      ctx.fillText('z', 100 + k * 18, 22 - k * 18);
    }
    ctx.globalAlpha = 1;
  }

  /** Words typed out on the screen, like "say ..." on the real Xeno. */
  function words(ctx, text, ms) {
    const shown = text.slice(0, Math.max(0, Math.floor(ms / 45)));
    ctx.font = '600 15px ui-rounded, "SF Pro Rounded", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = wrap(ctx, shown, 118).slice(0, 3);
    const top = 32 - (lines.length - 1) * 9;
    lines.forEach((ln, i) => ctx.fillText(ln, 64, top + i * 18));
  }

  function wrap(ctx, text, width) {
    const out = [];
    let line = '';
    for (const w of text.split(' ')) {
      const next = line ? line + ' ' + w : w;
      if (ctx.measureText(next).width > width && line) { out.push(line); line = w; } else line = next;
    }
    if (line) out.push(line);
    return out;
  }

  // ---------- Helpers ----------

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function lighten(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const m = (c) => Math.round(c + (255 - c) * k);
    return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
  }

  /** Turns Xeno's 1024 screen bytes (eight rows of dots per byte, as the display takes them) into a picture. */
  function pixels(bytes, into) {
    const c = into || document.createElement('canvas');
    c.width = 128; c.height = 64;
    const x = c.getContext('2d');
    const img = x.createImageData(128, 64);
    for (let i = 0; i < 1024; i++) {
      const v = bytes[i];
      if (!v) continue;
      const col = i & 127, page = i >> 7;
      for (let b = 0; b < 8; b++) {
        if (!(v & (1 << b))) continue;
        const o = ((page * 8 + b) * 128 + col) * 4;
        img.data[o] = 244; img.data[o + 1] = 248; img.data[o + 2] = 255; img.data[o + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  window.XenoDraw = { bot, face, heart, note, star, roundRect, pixels, LOOKS, GLOW };
})();
