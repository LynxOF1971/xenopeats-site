/* Xenopeats website: live Xeno faces, drawn the way the firmware's Modern style draws them,
   on a 128 x 64 grid like Xeno's own screen. */
(() => {
  "use strict";

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  const EL = 43, ER = 85, CY = 32;            // eye centres on the 128 x 64 screen
  const INK = "#eef6ff";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------------- pointer ---------------- */

  const pointer = { x: innerWidth / 2, y: innerHeight * 0.4, active: false, last: 0 };
  addEventListener("pointermove", (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true; pointer.last = performance.now();
  }, { passive: true });

  /* ---------------- drawing helpers ---------------- */

  function rrect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function cut(c, fn) {
    c.save(); c.globalCompositeOperation = "destination-out"; c.shadowBlur = 0; fn(); c.restore();
  }
  function poly(c, pts) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
  }
  function heart(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.85);
    c.bezierCurveTo(x - s * 1.35, y + s * 0.05, x - s * 0.95, y - s * 1.05, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.95, y - s * 1.05, x + s * 1.35, y + s * 0.05, x, y + s * 0.85);
    c.fill();
  }
  function star(c, x, y, R, r, rot) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = rot - Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r : R;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath(); c.fill();
  }
  function bolt(c, x, y, s) {
    poly(c, [x + 0.25 * s, y - s, x - 0.55 * s, y + 0.12 * s, x - 0.02 * s, y + 0.12 * s,
      x - 0.25 * s, y + s, x + 0.58 * s, y - 0.16 * s, x + 0.06 * s, y - 0.16 * s]);
    c.fill();
  }
  function spiral(c, x, y, rot) {
    c.beginPath();
    for (let a = 0; a < 4.6 * Math.PI; a += 0.14) {
      const r = 0.8 + a * 0.82;
      c.lineTo(x + Math.cos(a + rot) * r, y + Math.sin(a + rot) * r);
    }
    c.lineWidth = 2.6; c.stroke();
  }
  function note(c, x, y, a) {
    c.save(); c.globalAlpha = a;
    c.beginPath(); c.ellipse(x, y, 3.3, 2.4, -0.45, 0, TAU); c.fill();
    c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(x + 2.9, y - 0.6); c.lineTo(x + 2.9, y - 12);
    c.quadraticCurveTo(x + 7.5, y - 10, x + 7, y - 6); c.stroke();
    c.restore();
  }
  function zees(c, t, x0, y0) {
    for (let i = 0; i < 3; i++) {
      const p = (t * 0.38 + i / 3) % 1;
      c.save();
      c.globalAlpha = Math.sin(p * Math.PI);
      c.font = `700 ${7 + p * 7}px "Source Sans 3", sans-serif`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("z", x0 + p * 20, y0 - p * 24);
      c.restore();
    }
  }
  function happyArc(c, x, y, r) {
    c.lineWidth = 5;
    c.beginPath(); c.arc(x, y + r * 0.62, r, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
  }
  function shades(c, x, y) {
    c.beginPath();
    c.moveTo(x - 17, y - 9); c.lineTo(x + 17, y - 9);
    c.quadraticCurveTo(x + 17, y + 9, x + 2, y + 10);
    c.quadraticCurveTo(x - 15, y + 10, x - 17, y - 9);
    c.fill();
    cut(c, () => { c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - 9, y + 4); c.lineTo(x - 2, y - 5); c.stroke(); });
  }
  function closedLines(c, t, w) {
    const b = Math.sin(t * 1.6) * 0.8;
    c.lineWidth = 4;
    for (const x of [EL, ER]) { c.beginPath(); c.moveTo(x - w, 37 + b); c.lineTo(x + w, 37 + b); c.stroke(); }
    zees(c, t, 104, 26);
  }

  /* moods every character shares: decorations replace the eyes */
  const SHARED = {
    love(c, s) {
      const k = 1 + Math.sin(s.t * 7) * 0.07;
      if (s.char === "dash") heart(c, 64, CY, 13 * k);
      else { heart(c, EL, CY, 11.5 * k); heart(c, ER, CY, 11.5 * k); }
    },
    cool(c, s) {
      const y = CY - 2 + Math.sin(s.t * 2) * 0.8;
      shades(c, EL, y); shades(c, ER, y);
      c.lineWidth = 3; c.beginPath(); c.moveTo(EL + 15, y - 7); c.lineTo(ER - 15, y - 7); c.stroke();
    },
    stars(c, s) { star(c, EL, CY, 13, 5.6, s.t * 1.4); star(c, ER, CY, 13, 5.6, -s.t * 1.4); },
    electric(c, s) {
      if (Math.sin(s.t * 23) > -0.55 || Math.sin(s.t * 3.1) > 0.4) { bolt(c, EL, CY, 13); bolt(c, ER, CY, 13); }
    },
    money(c, s) {
      const y = CY + 1 + Math.sin(s.t * 5) * 1;
      c.font = '700 33px "Source Sans 3", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("$", EL, y); c.fillText("$", ER, y);
    },
    dizzy(c, s) { spiral(c, EL, CY, s.t * 5); spiral(c, ER, CY, s.t * 5); },
    singing(c, s) {
      const b = Math.sin(s.t * 6) * 1.2;
      happyArc(c, EL, CY + b, 10); happyArc(c, ER, CY + b, 10);
      [10, 64, 117].forEach((x, i) => {
        const p = (s.t * 0.45 + i / 3) % 1;
        note(c, x + Math.sin(p * 7) * 3, 60 - p * 50, Math.sin(p * Math.PI));
      });
    },
    mail(c, s) {
      // an envelope, bobbing, with a tiny heart seal
      const y = CY + Math.sin(s.t * 3) * 1.5;
      c.lineWidth = 3.2;
      rrect(c, 40, y - 15, 48, 30, 4); c.stroke();
      c.beginPath(); c.moveTo(42, y - 13); c.lineTo(64, y + 3); c.lineTo(86, y - 13); c.stroke();
      heart(c, 64, y + 6, 4 + Math.sin(s.t * 6) * 0.4);
    },
    wow(c, s) {
      const ox = s.lx * 3, oy = s.ly * 2;
      c.lineWidth = 4;
      for (const x of [EL, ER]) {
        c.beginPath(); c.arc(x, CY, 12.5, 0, TAU); c.stroke();
        c.beginPath(); c.arc(x + ox, CY + oy, 4.5, 0, TAU); c.fill();
      }
    },
  };

  /* each character's own eyes */
  const CHARS = {
    xeno(c, s) {
      const ox = s.lx * 8, oy = s.ly * 5, t = s.t;
      switch (s.mood) {
        case "happy": {
          const b = Math.sin(t * 4) * 1.2;
          happyArc(c, EL, CY + b, 11); happyArc(c, ER, CY + b, 11); return;
        }
        case "angry": {
          const j = Math.sin(t * 45) * 0.35, top = CY - 11;
          for (const [x, inner] of [[EL, 1], [ER, -1]]) {
            rrect(c, x - 11 + j, top, 22, 24, 6); c.fill();
            cut(c, () => { poly(c, [x - 14 * inner, top - 2, x + 15 * inner, top - 2, x + 15 * inner, top + 13]); c.fill(); });
          }
          return;
        }
        case "sad": {
          const top = CY - 9;
          for (const [x, outer] of [[EL, -1], [ER, 1]]) {
            rrect(c, x - 11, top, 22, 24, 6); c.fill();
            cut(c, () => { poly(c, [x - 15 * outer, top - 2, x + 14 * outer, top - 2, x + 15 * outer, top + 12]); c.fill(); });
          }
          return;
        }
        case "bored": {
          const sx = Math.sin(t * 0.7) * 6;
          for (const x of [EL, ER]) {
            rrect(c, x - 12 + sx, CY - 12, 24, 26, 6); c.fill();
            cut(c, () => { c.fillRect(x - 16 + sx, CY - 14, 32, 15); });
          }
          return;
        }
        case "shy": {
          happyArc(c, EL - 2, CY - 2, 8); happyArc(c, ER + 2, CY - 2, 8);
          c.lineWidth = 2;
          for (const x of [EL - 2, ER + 2]) for (let k = 0; k < 3; k++) {
            c.beginPath(); c.moveTo(x - 7 + k * 6, 47); c.lineTo(x - 10 + k * 6, 52); c.stroke();
          }
          return;
        }
        case "suspicious": {
          // Narrowed eyes that glance to one side, hold, then glance to the other.
          const sx = 7 * Math.tanh(3 * Math.sin(t * 1.1));
          // left lid lower than the right, both slanting the same way: a sideways, doubtful look
          const lids = [[EL, CY + 1, CY - 2], [ER, CY - 3, CY - 6]];
          for (const [x, lo, hi] of lids) {
            const ex = x + sx;
            rrect(c, ex - 11, CY - 11, 22, 24, 6); c.fill();
            cut(c, () => { poly(c, [ex - 16, CY - 16, ex + 16, CY - 16, ex + 16, hi, ex - 16, lo]); c.fill(); });
          }
          return;
        }
        case "sleep": closedLines(c, t, 11); return;
      }
      const h = Math.max(3, 26 * (1 - s.blink));
      rrect(c, EL - 11 + ox, CY - h / 2 + oy, 22, h, Math.min(6, h / 2)); c.fill();
      rrect(c, ER - 11 + ox, CY - h / 2 + oy, 22, h, Math.min(6, h / 2)); c.fill();
    },

    dash(c, s) {
      const t = s.t;
      c.lineWidth = 4.5;
      switch (s.mood) {
        case "happy": case "singing": case "shy":
          c.beginPath(); c.arc(64, 14 + Math.sin(t * 4), 22, Math.PI * 0.24, Math.PI * 0.76); c.stroke();
          if (s.mood === "singing") [10, 117].forEach((x, i) => {
            const p = (t * 0.45 + i / 2) % 1; note(c, x, 60 - p * 50, Math.sin(p * Math.PI));
          });
          return;
        case "sad":
          c.beginPath(); c.arc(64, 52, 22, Math.PI * 1.24, Math.PI * 1.76); c.stroke(); return;
        case "angry":
          c.beginPath(); c.moveTo(44, 26); c.lineTo(64, 35); c.lineTo(84, 26); c.stroke(); return;
        case "sleep":
          c.beginPath(); c.moveTo(52, 38); c.lineTo(76, 38); c.stroke(); zees(c, t, 90, 28); return;
        case "bored": case "suspicious":
          c.beginPath(); c.moveTo(48 + Math.sin(t) * 6, 36); c.lineTo(80 + Math.sin(t) * 6, 36); c.stroke(); return;
      }
      const ox = s.lx * 9, oy = s.ly * 6, half = 20 * (1 - s.blink * 0.7);
      c.beginPath(); c.moveTo(64 - half + ox, CY + oy); c.lineTo(64 + half + ox, CY + oy); c.stroke();
    },

    mochi(c, s) {
      const t = s.t;
      switch (s.mood) {
        case "happy": case "shy": {
          const b = Math.sin(t * 4) * 1.2;
          for (const x of [EL, ER]) { c.beginPath(); c.arc(x, CY + 6 + b, 12, Math.PI, TAU); c.closePath(); c.fill(); }
          return;
        }
        case "sleep": closedLines(c, t, 10); return;
        case "sad": case "bored": {
          for (const x of [EL, ER]) {
            c.beginPath(); c.arc(x, CY + 4, 11, 0, TAU); c.fill();
            cut(c, () => c.fillRect(x - 14, CY - 12, 28, 12));
          }
          return;
        }
      }
      const ox = s.lx * 8, oy = s.ly * 5, sy = Math.max(0.12, 1 - s.blink);
      for (const x of [EL, ER]) { c.beginPath(); c.ellipse(x + ox, CY + oy, 11.5, 11.5 * sy, 0, 0, TAU); c.fill(); }
    },

    luna(c, s) {
      const t = s.t;
      const almond = (x, y, open, w = 15) => {
        c.beginPath(); c.moveTo(x - w, y);
        c.quadraticCurveTo(x, y - 18 * open, x + w, y);
        c.quadraticCurveTo(x, y + 18 * open, x - w, y);
        c.fill();
      };
      switch (s.mood) {
        case "happy": case "shy": case "singing":
          for (const x of [EL, ER]) {
            c.beginPath(); c.moveTo(x - 15, CY + 4); c.quadraticCurveTo(x, CY - 20, x + 15, CY + 4); c.closePath(); c.fill();
            cut(c, () => { c.beginPath(); c.ellipse(x, CY - 2, 2, 5, 0, 0, TAU); c.fill(); });
          }
          return;
        case "sleep": case "bored":
          for (const x of [EL, ER]) {
            c.beginPath(); c.moveTo(x - 15, CY + 2); c.quadraticCurveTo(x, CY - 2, x + 15, CY - 1);
            c.quadraticCurveTo(x, CY + 2.5, x - 15, CY + 2); c.fill();
          }
          if (s.mood === "sleep") zees(c, t, 104, 24);
          return;
        case "love":
          for (const x of [EL, ER]) {
            almond(x, CY, 1);
            cut(c, () => heart(c, x + s.lx * 4, CY, 5.5));
          }
          return;
      }
      const open = Math.max(0.08, 1 - s.blink);
      for (const x of [EL, ER]) {
        almond(x, CY + s.ly * 2, open);
        if (open > 0.3) cut(c, () => { c.beginPath(); c.ellipse(x + s.lx * 7, CY + s.ly * 2, 2.3, 8.8 * open, 0, 0, TAU); c.fill(); });
      }
    },
  };

  /* Draws one face into a canvas of any size, keeping the 2:1 screen centred. */
  function drawFace(c, W, H, s) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    const k = Math.min(W / 128, H / 64);
    c.setTransform(k, 0, 0, k, (W - 128 * k) / 2, (H - 64 * k) / 2);
    if (s.squash) { c.translate(0, CY); c.scale(1, s.squash); c.translate(0, -CY); }
    c.fillStyle = c.strokeStyle = INK;
    c.lineCap = c.lineJoin = "round";
    c.shadowColor = "rgba(190, 225, 255, 0.8)";
    c.shadowBlur = 2.4 * k;
    const own = CHARS[s.char] || CHARS.xeno;
    if (SHARED[s.mood] && !(s.char === "dash" && s.mood === "singing") && !(s.char === "luna" && /singing|love/.test(s.mood))) {
      SHARED[s.mood](c, s);
    } else own(c, s);
  }

  /* ---------------- face instances and the frame loop ---------------- */

  const faces = [];

  class Face {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.char = opts.char || "xeno";
      this.mood = opts.mood || "normal";
      this.track = opts.track !== false;
      this.fixed = opts.fixed;               // css size for stage canvases
      this.lx = 0; this.ly = 0;
      this.nextBlink = 1 + Math.random() * 3;
      this.blinkAt = -1;
      this.switchAt = -1;
      this.visible = true;
      this.seed = Math.random() * 10;
      this.size();
      faces.push(this);
      io.observe(canvas);
      if (!this.fixed) new ResizeObserver(() => this.size()).observe(canvas);
    }
    size() {
      const dpr = Math.min(devicePixelRatio || 1, 2.5);
      const w = this.fixed ? this.fixed[0] : this.canvas.clientWidth;
      const h = this.fixed ? this.fixed[1] : this.canvas.clientHeight;
      if (!w || !h) return;
      this.canvas.width = Math.round(w * dpr * (this.fixed ? 1.6 : 1));
      this.canvas.height = Math.round(h * dpr * (this.fixed ? 1.6 : 1));
    }
    set(mood) {
      if (mood === this.mood) return;
      this.pending = mood; this.switchAt = this.time ?? 0;
    }
    frame(t, dt) {
      this.time = t;
      // where to look
      let tx = Math.sin(t * 0.5 + this.seed) * 0.5, ty = Math.sin(t * 0.37 + this.seed) * 0.25;
      if (this.lookAt) [tx, ty] = this.lookAt;
      else if (this.track && pointer.active && performance.now() - pointer.last < 6000) {
        const r = this.canvas.getBoundingClientRect();
        tx = clamp((pointer.x - (r.left + r.width / 2)) / (innerWidth * 0.4), -1, 1);
        ty = clamp((pointer.y - (r.top + r.height / 2)) / (innerHeight * 0.45), -1, 1);
      }
      const e = 1 - Math.exp(-dt * 7);
      this.lx += (tx - this.lx) * e; this.ly += (ty - this.ly) * e;

      // blinking
      let blink = 0;
      if (t > this.nextBlink && this.blinkAt < 0) { this.blinkAt = t; }
      if (this.blinkAt >= 0) {
        const p = (t - this.blinkAt) / 0.17;
        if (p >= 1) {
          this.blinkAt = -1;
          this.nextBlink = t + (Math.random() < 0.18 ? 0.25 : 2.2 + Math.random() * 3.5);
        } else blink = Math.sin(p * Math.PI);
      }

      // mood change: a quick squash, like Xeno's own screen
      let squash = 0;
      if (this.switchAt >= 0) {
        const p = (t - this.switchAt) / 0.32;
        if (p >= 0.5 && this.pending) { this.mood = this.pending; this.pending = null; }
        if (p >= 1) this.switchAt = -1;
        else squash = Math.max(0.06, Math.abs(Math.cos(p * Math.PI)));
      }
      drawFace(this.ctx, this.canvas.width, this.canvas.height,
        { char: this.char, mood: this.mood, lx: this.lx, ly: this.ly, blink, t, squash });
    }
  }

  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const f = faces.find((x) => x.canvas === en.target) || minis.find((x) => x.canvas === en.target);
      if (f) f.visible = en.isIntersecting;
    }
  }, { rootMargin: "100px" });

  /* ---------------- small screens in the Everyday tiles ---------------- */

  const minis = [];
  // A classic phone handset on a 24 x 24 grid (Material "call" icon, Apache 2.0).
  const HANDSET = new Path2D("M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z");
  const MINI = {
    music(c, t) {
      // equaliser on the left, a scrolling title on the right
      for (let i = 0; i < 5; i++) {
        const h = 6 + Math.abs(Math.sin(t * (2.2 + i * 0.7) + i)) * 24;
        rrect(c, 12 + i * 7, 44 - h, 4.2, h, 1.6); c.fill();
      }
      c.save();
      c.font = '500 7px "JetBrains Mono", monospace'; c.globalAlpha = 0.55; c.textBaseline = "alphabetic";
      c.fillText("NOW PLAYING", 56, 22);
      c.restore();
      c.save();
      c.beginPath(); c.rect(56, 24, 64, 22); c.clip();
      c.font = '600 13px "Source Sans 3", sans-serif'; c.textBaseline = "middle";
      const title = "Desk Lights  ·  Paper Moons  ·  ";
      const w = c.measureText(title).width;
      const x = 56 - ((t * 16) % w);
      c.fillText(title, x, 35); c.fillText(title, x + w, 35);
      c.restore();
      c.save(); c.globalAlpha = 0.25; c.fillRect(56, 50, 60, 1.5); c.globalAlpha = 1;
      c.fillRect(56, 50, 60 * ((t * 0.04) % 1), 1.5); c.restore();
    },
    clock(c, t) {
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, "0"), mm = String(d.getMinutes()).padStart(2, "0");
      c.font = '600 34px "Source Sans 3", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      const colon = d.getMilliseconds() < 500 ? ":" : " ";
      c.fillText(hh, 44, 28); c.fillText(mm, 84, 28);
      c.fillText(colon, 64, 26);
      c.save(); c.globalAlpha = 0.55;
      c.font = '500 7.5px "JetBrains Mono", monospace';
      c.fillText(d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase(), 64, 52);
      c.restore();
    },
    call(c, t) {
      const cyc = t % 7, ringing = cyc < 3.5;
      c.save();
      c.translate(40, 32);
      if (ringing) c.rotate(Math.sin(t * 38) * 0.14 * (Math.sin(t * 3) > -0.2 ? 1 : 0));
      c.scale(1.25, 1.25); c.translate(-12, -12);
      c.fill(HANDSET);
      c.restore();
      c.textBaseline = "middle"; c.textAlign = "left";
      if (ringing) {
        c.lineWidth = 2;
        for (let i = 0; i < 2; i++) {
          c.save(); c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 6 + i));
          c.beginPath(); c.arc(40, 32, 21 + i * 6, -0.5, 0.5); c.stroke();
          c.beginPath(); c.arc(40, 32, 21 + i * 6, Math.PI - 0.5, Math.PI + 0.5); c.stroke();
          c.restore();
        }
        c.font = '600 11px "Source Sans 3", sans-serif'; c.fillText("Calling", 74, 32);
      } else {
        const s = Math.floor(cyc - 3.5) + 12;
        c.font = '600 18px "Source Sans 3", sans-serif'; c.fillText(`00:${String(s).padStart(2, "0")}`, 70, 33);
      }
    },
    alarm(c, t) {
      c.save();
      c.translate(34, 30); c.rotate(Math.sin(t * 22) * 0.18 * (Math.sin(t * 1.6) > 0 ? 1 : 0.15));
      c.beginPath(); c.moveTo(-12, 9); c.quadraticCurveTo(-12, -14, 0, -14); c.quadraticCurveTo(12, -14, 12, 9); c.closePath(); c.fill();
      rrect(c, -15, 8, 30, 4, 2); c.fill();
      c.beginPath(); c.arc(0, 15, 3.2, 0, TAU); c.fill();
      c.restore();
      c.font = '600 26px "Source Sans 3", sans-serif'; c.textAlign = "left"; c.textBaseline = "middle";
      c.fillText("7:30", 58, 30);
      c.save(); c.globalAlpha = 0.55; c.font = '500 7px "JetBrains Mono", monospace';
      c.fillText("MON – FRI", 60, 49); c.restore();
    },
    find(c, t) {
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.5 + i / 3) % 1;
        c.save(); c.globalAlpha = (1 - p) * 0.9; c.lineWidth = 2;
        c.beginPath(); c.ellipse(64, 32, 8 + p * 52, 6 + p * 26, 0, 0, TAU); c.stroke(); c.restore();
      }
      const bl = Math.sin(t * 3) > 0.92 ? 0.15 : 1;
      rrect(c, 55, 32 - 4.5 * bl, 7, 9 * bl, 2); c.fill();
      rrect(c, 66, 32 - 4.5 * bl, 7, 9 * bl, 2); c.fill();
    },
    sleep(c, t) {
      // awake for a moment, then the screen dims and Xeno dozes off
      const p = t % 8;
      if (p < 3) {
        const bl = (p % 1.5) > 1.38 ? 0.15 : 1;
        for (const x of [EL, ER]) { rrect(c, x - 10, CY - 12 * bl, 20, 24 * bl, 5); c.fill(); }
      } else {
        c.save(); c.globalAlpha = p > 7.4 ? (8 - p) / 0.6 : Math.min(1, (p - 3) / 0.5);
        closedLines(c, t, 10); c.restore();
      }
    },
    birthday(c, t) {
      for (let i = 0; i < 22; i++) {
        const sx = (i * 37.7) % 128, sp = 10 + (i % 5) * 4;
        const y = ((t * sp + i * 13) % 74) - 6;
        c.save(); c.translate(sx + Math.sin(t * 2 + i) * 3, y); c.rotate(t * 3 + i);
        c.globalAlpha = 0.85; c.fillRect(-1.3, -0.7, 2.6, 1.4); c.restore();
      }
      const b = Math.sin(t * 4) * 1;
      happyArc(c, EL, 26 + b, 9); happyArc(c, ER, 26 + b, 9);
      c.font = '600 10px "Source Sans 3", sans-serif'; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("Happy birthday, Sam", 64, 52);
    },
  };

  function addMini(canvas) {
    const m = { canvas, ctx: canvas.getContext("2d"), kind: canvas.dataset.mini, visible: true };
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    };
    size(); new ResizeObserver(size).observe(canvas);
    io.observe(canvas);
    m.frame = (t) => {
      const c = m.ctx, W = canvas.width, H = canvas.height;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
      const k = Math.min(W / 128, H / 64);
      c.setTransform(k, 0, 0, k, (W - 128 * k) / 2, (H - 64 * k) / 2);
      c.fillStyle = c.strokeStyle = INK; c.lineCap = c.lineJoin = "round";
      c.shadowColor = "rgba(190, 225, 255, 0.7)"; c.shadowBlur = 2 * k;
      MINI[m.kind](c, t);
    };
    minis.push(m);
  }

  /* ---------------- pictures with a face on their screen ---------------- */

  // Corners of the screen in each render, clockwise from top left (XenoView.DISPLAYS in the app).
  const DISPLAYS = [
    [0.34261, 0.39872, 0.54730, 0.41142, 0.54682, 0.50391, 0.34417, 0.49016],
    [0.34596, 0.36170, 0.57396, 0.38371, 0.57306, 0.48867, 0.34800, 0.46465],
    [0.34994, 0.35800, 0.56042, 0.38139, 0.55907, 0.49027, 0.35315, 0.46295],
    [0.34942, 0.35556, 0.56127, 0.37903, 0.55990, 0.48866, 0.35265, 0.46120],
  ];
  const COATS = [
    { src: "img/xeno_dark.webp?v=2", alt: "Xeno with white fur and ice-blue crystals", note: "White fur and ice-blue crystals. The one from the poster." },
    { src: "img/moo_dark.webp", alt: "Moo, a Xeno dressed as a spotted cow with golden horns", note: "A spotted cow with golden horns, grazing on little bushes." },
    { src: "img/halum_dark.webp?v=3", alt: "Halum, a Xeno dressed as an orange tiger with black stripes and round ears", note: "Halum the tiger: orange stripes, round ears, a little grass to prowl in." },
    { src: "img/noodle_dark.webp?v=3", alt: "Noodle, a Xeno dressed as a giraffe with golden fur, brown spots and little horns", note: "Noodle the giraffe: golden fur, brown spots and little horns." },
  ];

  // 3x3 helpers for a quad-to-quad transform (CSS matrix3d)
  const adj = (m) => [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]];
  const mm = (a, b) => { const c = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j]; c[3 * i + j] = s; } return c; };
  const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
  const basis = (p) => { const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1]; const v = mv(adj(m), [p[6], p[7], 1]); return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]); };
  function quadMatrix(w, h, q) {
    const t = mm(basis([q[0], q[1], q[2], q[3], q[6], q[7], q[4], q[5]]), adj(basis([0, 0, w, 0, 0, h, w, h])));
    for (let i = 0; i < 9; i++) t[i] /= t[8];
    return `matrix3d(${t[0]},${t[3]},0,${t[6]},${t[1]},${t[4]},0,${t[7]},0,0,1,0,${t[2]},${t[5]},0,${t[8]})`;
  }

  const FW = 256, FH = 128; // css size of a stage face before it is warped onto the screen
  function makeStage(fig) {
    const img = fig.querySelector("img"), canvas = fig.querySelector(".stage__face");
    // the photo and the face drawn on its screen sit in one box, so a coat change fades them as one piece
    const body = document.createElement("span");
    body.className = "stage__body";
    img.before(body); body.append(img, canvas);
    canvas.style.width = FW + "px"; canvas.style.height = FH + "px";
    const face = new Face(canvas, { fixed: [FW, FH] });
    const place = () => {
      const w = img.offsetWidth, h = img.offsetHeight, d = DISPLAYS[+fig.dataset.stage || 0];
      if (!w) return;
      const q = d.map((v, i) => v * (i % 2 ? h : w));
      canvas.style.transform = quadMatrix(FW, FH, q);
    };
    new ResizeObserver(place).observe(img);
    img.complete ? place() : img.addEventListener("load", place, { once: true });
    return { fig, img, face, place };
  }

  /* ---------------- page pieces ---------------- */

  // Pixel wordmark, as on the poster, run like a robot's LED matrix:
  // it boots row by row, a scanner beam steps across it, and a letter now and then reboots.
  function buildWordmark() {
    const svg = document.getElementById("wordmark");
    if (!svg) return;
    const L = {
      X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
      E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
      N: ["10001", "10001", "11001", "10101", "10011", "10001", "10001"],
      O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    };
    const NS = "http://www.w3.org/2000/svg";
    const ON = "#edf1f3", HOT = "#9fd0ff", OFF = "rgba(237,241,243,0.06)";
    const cells = [];
    let x0 = 0;
    [..."XENO"].forEach((ch, li) => {
      L[ch].forEach((row, y) => [...row].forEach((b, x) => {
        const r = document.createElementNS(NS, "rect");
        r.setAttribute("x", x0 + x + 0.04); r.setAttribute("y", y + 0.04);
        r.setAttribute("width", 0.92); r.setAttribute("height", 0.92); r.setAttribute("rx", 0.08);
        const lit = b === "1";
        r.setAttribute("fill", lit ? (reduce ? ON : OFF) : OFF);
        svg.appendChild(r);
        cells.push({ r, x: x0 + x, y, lit, li });
      }));
      x0 += 6;
    });
    const W = x0 - 1;
    svg.setAttribute("viewBox", `-0.2 -0.2 ${W + 0.4} 7.4`);
    // the scanner: a thin beam with a soft glow
    svg.insertAdjacentHTML("beforeend", `
      <defs><filter id="beamGlow" x="-200%" y="-20%" width="500%" height="140%"><feGaussianBlur stdDeviation="0.35"/></filter></defs>
      <g id="beam" opacity="0">
        <rect x="-0.25" y="-0.6" width="0.5" height="8.2" fill="${HOT}" opacity="0.5" filter="url(#beamGlow)"/>
        <rect x="-0.05" y="-0.6" width="0.1" height="8.2" fill="#fff"/>
      </g>
      <rect id="cursor" x="${W + 0.6}" y="6.04" width="0.92" height="0.92" rx="0.08" fill="var(--crimson-hi)" opacity="0"/>`);
    svg.style.overflow = "visible";
    if (reduce) return;
    const beam = svg.querySelector("#beam"), cursor = svg.querySelector("#cursor");
    const lit = cells.filter((c) => c.lit);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));

    // Boot: rows are written one at a time, each pixel snapping on.
    async function boot() {
      for (let y = 0; y < 7; y++) {
        for (const c of lit.filter((c) => c.y === y).sort((a, b) => a.x - b.x)) {
          c.r.setAttribute("fill", HOT);
          setTimeout(() => c.r.setAttribute("fill", ON), 140);
        }
        await wait(85);
      }
    }
    // Scan: the beam steps one column at a time; pixels under it flash.
    async function scan() {
      beam.setAttribute("opacity", "1");
      for (let x = -1; x <= W + 1; x++) {
        beam.setAttribute("transform", `translate(${x + 0.5} 0)`);
        for (const c of lit) if (c.x === x) {
          c.r.setAttribute("fill", HOT);
          setTimeout(() => c.r.setAttribute("fill", ON), 220);
        }
        await wait(42);
      }
      beam.setAttribute("opacity", "0");
    }
    // Reboot one letter: it switches off, then powers back on top to bottom.
    async function reboot() {
      const li = Math.floor(Math.random() * 4);
      const mine = lit.filter((c) => c.li === li);
      for (const c of mine) c.r.setAttribute("fill", OFF);
      await wait(260);
      for (let y = 0; y < 7; y++) {
        for (const c of mine) if (c.y === y) c.r.setAttribute("fill", y % 2 ? ON : HOT);
        await wait(55);
      }
      for (const c of mine) c.r.setAttribute("fill", ON);
    }
    // Glitch: rows tear sideways with a red/blue split, and pixels drop out for a frame or two.
    const RED = "#ff3d6e";
    async function glitch(strong) {
      const frames = strong ? 7 : 4;
      for (let f = 0; f < frames; f++) {
        const rows = new Set();
        const n = 1 + Math.floor(Math.random() * (strong ? 3 : 2));
        while (rows.size < n) rows.add(Math.floor(Math.random() * 7));
        for (const c of lit) {
          if (rows.has(c.y)) {
            const dx = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * (strong ? 1.4 : 0.8));
            c.r.setAttribute("transform", `translate(${dx.toFixed(2)} 0)`);
            c.r.setAttribute("fill", dx > 0 ? RED : HOT);
          } else {
            c.r.removeAttribute("transform");
            c.r.setAttribute("fill", Math.random() < (strong ? 0.08 : 0.04) ? OFF : ON);
          }
        }
        await wait(40 + Math.random() * 50);
      }
      for (const c of lit) { c.r.removeAttribute("transform"); c.r.setAttribute("fill", ON); }
    }
    // Small flickers in between: a few pixels blink out.
    setInterval(() => {
      if (document.hidden || Math.random() < 0.5) return;
      const few = lit.filter(() => Math.random() < 0.05);
      few.forEach((c) => c.r.setAttribute("fill", Math.random() < 0.5 ? OFF : HOT));
      setTimeout(() => few.forEach((c) => c.r.getAttribute("transform") || c.r.setAttribute("fill", ON)), 70);
    }, 400);

    // A blinking block cursor after the O, like a terminal waiting.
    let blink = true;
    setInterval(() => { cursor.setAttribute("opacity", blink ? "1" : "0"); blink = !blink; }, 530);

    (async () => {
      await wait(300);
      await boot();
      await glitch(true);
      await wait(700);
      while (true) {
        if (document.hidden || scrollY > innerHeight) { await wait(800); continue; }
        await glitch(true);
        await wait(900 + Math.random() * 900);
        await scan();
        await wait(1200 + Math.random() * 1000);
        await glitch(false);
        await wait(1400 + Math.random() * 1200);
        if (Math.random() < 0.6) { await reboot(); await wait(700); await glitch(false); }
        await wait(1500 + Math.random() * 1500);
      }
    })();
  }

  // Mood picker
  const MOODS = [
    ["happy", "Happy"], ["angry", "Angry"], ["sad", "Sad"], ["wow", "Wow"], ["bored", "Bored"],
    ["shy", "Shy"], ["suspicious", "Suspicious"], ["love", "In love"], ["cool", "Cool"], ["stars", "Starstruck"],
    ["singing", "Singing"], ["electric", "Electric"], ["money", "Rich"], ["dizzy", "Dizzy"], ["sleep", "Asleep"],
  ];
  function buildMoods() {
    const list = document.getElementById("moodList"), screen = document.getElementById("moodScreen");
    if (!list || !screen) return;
    const big = new Face(screen, { mood: "happy" });
    const name = document.getElementById("moodName"), idx = document.getElementById("moodIndex");
    const DWELL = 3.4;
    let current = 0, timer = null, resume = null;
    const buttons = MOODS.map(([key, label], i) => {
      const b = document.createElement("button");
      b.className = "mood"; b.setAttribute("role", "option"); b.type = "button";
      b.innerHTML = `<canvas aria-hidden="true"></canvas><span>${label}</span>`;
      b.addEventListener("click", () => { choose(i); hold(); });
      list.appendChild(b);
      new Face(b.querySelector("canvas"), { mood: key, track: false });
      return b;
    });
    function choose(i) {
      current = i;
      buttons.forEach((b, j) => b.setAttribute("aria-selected", j === i ? "true" : "false"));
      big.set(MOODS[i][0]);
      name.textContent = MOODS[i][1];
      idx.textContent = `${String(i + 1).padStart(2, "0")} / ${MOODS.length}`;
    }
    function play() {
      if (reduce) return;
      list.style.setProperty("--progress", `fill ${DWELL}s linear forwards`);
      clearInterval(timer);
      timer = setInterval(() => choose((current + 1) % MOODS.length), DWELL * 1000);
    }
    function hold() {
      clearInterval(timer); clearTimeout(resume);
      list.style.setProperty("--progress", "none");
      resume = setTimeout(play, 12000);
    }
    big.mood = "happy";
    choose(0); play();
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  const LIVELY = ["happy", "love", "wow", "singing", "stars", "cool", "shy"];
  const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

  // Swap the picture under a live face, with a soft blur in between.
  async function swapStage(s, i, alt = true) {
    s.fig.classList.add("is-swapping");
    await sleep(340);
    s.fig.dataset.stage = i; s.img.src = COATS[i].src;
    if (alt) s.img.alt = COATS[i].alt;
    try { await s.img.decode(); } catch (_) {}
    s.place();
    s.fig.classList.remove("is-swapping");
    s.face.set("happy");
    setTimeout(() => s.face.set("normal"), 1500);
  }

  // Now and then a face shows a mood by itself, so the page never sits still.
  function idleMoods(face, every, isBusy = () => false) {
    if (reduce) return;
    const go = () => {
      if (face.visible && !isBusy() && face.mood === "normal") {
        face.set(pickOne(LIVELY));
        setTimeout(() => face.set("normal"), 1800 + Math.random() * 900);
      }
      setTimeout(go, every * (0.7 + Math.random() * 0.6));
    };
    setTimeout(go, every * Math.random());
  }

  // Character cards: hover for happy, click through moods, tilt toward the pointer.
  function buildCards() {
    document.querySelectorAll(".card").forEach((card) => {
      const f = new Face(card.querySelector("canvas"), { char: card.dataset.char });
      const moods = ["happy", "love", "wow", "sleep", "cool"];
      let n = 0, over = false;
      card.addEventListener("pointerenter", () => { over = true; f.set("happy"); });
      card.addEventListener("pointerleave", () => { over = false; f.set("normal"); card.style.transform = ""; });
      card.addEventListener("click", () => { n = (n + 1) % moods.length; f.set(moods[n]); });
      idleMoods(f, 6500, () => over);
    });
    if (reduce || matchMedia("(hover: none)").matches) return;
    document.querySelectorAll(".card, .tile").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        const lift = el.classList.contains("card") ? -6 : -3;
        el.style.transform = `perspective(900px) translateY(${lift}px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  // Random next coat, never the same one twice in a row.
  function shuffleNext(cur) {
    let n = cur;
    while (n === cur) n = Math.floor(Math.random() * COATS.length);
    return n;
  }

  // Hero: Xeno, Moo, Halum and Noodle take turns.
  function buildHero(stages) {
    const hero = stages.find((s) => s.fig.classList.contains("stage--hero"));
    if (!hero) return;
    setTimeout(() => hero.face.set("happy"), 900);
    setTimeout(() => hero.face.set("normal"), 2600);
    idleMoods(hero.face, 5200);
    if (reduce) return;
    let i = 0;
    setInterval(() => {
      if (!hero.face.visible || document.hidden) return;
      i = shuffleNext(i);
      swapStage(hero, i);
    }, 7000);
  }

  // Coats switcher: plays through the coats by itself until someone picks one.
  // It also changes the picture in the phone, as the app does.
  function buildCoats(stages) {
    const seg = document.querySelector(".segmented");
    if (!seg) return;
    const thumb = seg.querySelector(".segmented__thumb");
    const tabs = [...seg.querySelectorAll("button")];
    const note = document.getElementById("coatNote");
    const coat = stages.find((s) => s.fig.id === "coatStage");
    const phone = stages.find((s) => s.fig.classList.contains("stage--phone"));
    const moveThumb = (b) => { thumb.style.width = b.offsetWidth + "px"; thumb.style.transform = `translateX(${b.offsetLeft - 5}px)`; };
    const CYCLE = 5000;
    const dots = document.createElement("div");
    dots.className = "coat-dots"; dots.setAttribute("aria-hidden", "true");
    dots.style.setProperty("--cycle", CYCLE / 1000 + "s");
    dots.innerHTML = COATS.map(() => "<span></span>").join("");
    note.after(dots);
    let busy = false, current = 0, auto = !reduce;
    const showDots = () => [...dots.children].forEach((d, j) => {
      d.classList.remove("on"); void d.offsetWidth; if (auto && j === current) d.classList.add("on");
    });
    async function pick(i) {
      if (busy) return; busy = true; current = i;
      tabs.forEach((t, j) => t.setAttribute("aria-selected", j === i ? "true" : "false"));
      moveThumb(tabs[i]);
      note.textContent = COATS[i].note;
      showDots();
      await Promise.all([swapStage(coat, i), phone && swapStage(phone, i, false)]);
      busy = false;
    }
    let resume = 0;
    const stop = () => {
      auto = false; showDots(); clearTimeout(resume);
      if (!reduce) resume = setTimeout(() => { auto = true; showDots(); }, 10000);
    };
    tabs.forEach((t, i) => t.addEventListener("click", () => { stop(); pick(i); }));
    seg.addEventListener("keydown", (e) => {
      const i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
      if (e.key === "ArrowRight") { stop(); pick((i + 1) % tabs.length); tabs[(i + 1) % tabs.length].focus(); }
      if (e.key === "ArrowLeft") { stop(); pick((i + tabs.length - 1) % tabs.length); tabs[(i + tabs.length - 1) % tabs.length].focus(); }
    });
    setInterval(() => { if (auto && coat.face.visible && !document.hidden) pick(shuffleNext(current)); }, CYCLE);
    const sync = () => moveThumb(tabs.find((t) => t.getAttribute("aria-selected") === "true"));
    addEventListener("resize", sync);
    document.fonts && document.fonts.ready.then(sync);
    sync(); showDots();
  }

  // Friends: two Xenos notice each other, link up, and pass a message along.
  function buildFriends(stages) {
    const pair = document.getElementById("pair");
    if (!pair) return;
    const A = stages.find((s) => s.fig.id === "friendA"), B = stages.find((s) => s.fig.id === "friendB");
    const mail = document.getElementById("pairMail");
    const status = document.getElementById("pairStatus").lastChild;
    const path = pair.querySelector(".pair__link path");
    let seen = false;
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.3 }).observe(pair);
    const say = (t) => { status.textContent = t; };
    const both = (m) => { A.face.set(m); B.face.set(m); };
    // where the envelope flies: along the dashed arc, in pair coordinates
    function flight(reverse) {
      const svg = path.ownerSVGElement, pr = pair.getBoundingClientRect(), sr = svg.getBoundingClientRect();
      const len = path.getTotalLength(), frames = [];
      for (let k = 0; k <= 24; k++) {
        const u = reverse ? 1 - k / 24 : k / 24, p = path.getPointAtLength(u * len);
        const x = sr.left - pr.left + (p.x / 400) * sr.width, y = sr.top - pr.top + (p.y / 100) * sr.height;
        const pop = Math.sin((k / 24) * Math.PI);
        frames.push({ transform: `translate(${x}px, ${y}px) scale(${0.6 + pop * 0.5}) rotate(${(k / 24 - 0.5) * (reverse ? 30 : -30)}deg)`, opacity: k === 0 || k === 24 ? 0 : 1 });
      }
      return mail.animate(frames, { duration: 1500, easing: "cubic-bezier(0.45, 0, 0.25, 1)" }).finished;
    }
    async function scene() {
      while (true) {
        if (!seen || document.hidden || reduce) { await sleep(600); if (reduce) { both("happy"); pair.classList.add("is-linked"); say("Friends"); return; } continue; }
        pair.classList.remove("is-linked");
        A.face.lookAt = null; B.face.lookAt = null; both("normal"); say("Nearby");
        await sleep(1600);
        A.face.lookAt = [1, -0.1]; B.face.lookAt = [-1, -0.1]; say("Noticed each other");
        await sleep(1400);
        both("wow"); await sleep(1100);
        pair.classList.add("is-linked"); say("Swapping friend codes");
        both("happy"); await sleep(1800);
        both("love"); say("Friends"); await sleep(2000);
        both("normal"); say("Sending a message");
        await flight(false);
        B.face.set("mail"); say("Message on Moo"); A.face.set("happy");
        await sleep(2200);
        B.face.set("happy"); A.face.set("normal"); say("Sending one back");
        await flight(true);
        A.face.set("mail"); say("Message on Xeno");
        await sleep(2200);
        both("singing"); say("Best friends"); await sleep(2600);
      }
    }
    scene();
  }

  // Reveal on scroll, with a small stagger between siblings
  function buildReveal() {
    const els = document.querySelectorAll("[data-reveal]");
    const ro = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); ro.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    els.forEach((el) => {
      const sibs = [...el.parentElement.children].filter((x) => x.hasAttribute("data-reveal"));
      el.style.setProperty("--d", Math.min(sibs.indexOf(el), 6) * 0.08 + "s");
      ro.observe(el);
    });
  }

  // Nav background, hero parallax and the phone's clock
  function buildScroll() {
    const nav = document.getElementById("nav");
    const par = document.querySelector("[data-parallax]");
    let ticking = false;
    const on = () => {
      ticking = false;
      const y = scrollY;
      nav.classList.toggle("is-scrolled", y > 8);
      if (par && !reduce && y < innerHeight * 1.2) par.style.transform = `translate3d(0, ${y * 0.12}px, 0)`;
    };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(on); } }, { passive: true });
    on();
    const pt = document.getElementById("phoneTime");
    const greet = document.getElementById("phoneGreet");
    const tick = () => {
      const d = new Date(), h = d.getHours();
      pt.textContent = `${h}:${String(d.getMinutes()).padStart(2, "0")}`;
      if (greet) greet.textContent = h < 5 ? "Up late?" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    };
    if (pt) { tick(); setInterval(tick, 15000); }
  }

  /* ---------------- start ---------------- */

  buildWordmark();
  const stages = [...document.querySelectorAll(".stage")].map(makeStage);
  buildMoods();
  buildCards();
  document.querySelectorAll("canvas[data-mini]").forEach(addMini);
  buildCoats(stages);
  buildHero(stages);
  buildFriends(stages);
  buildReveal();
  buildScroll();

  // On touch screens there is no pointer to follow.
  const hint = document.querySelector(".stage__hint");
  if (hint && matchMedia("(hover: none)").matches) hint.lastChild.textContent = "Live · Xeno is looking around";


  let last = performance.now() / 1000;
  function loop(now) {
    const t = now / 1000, dt = Math.min(0.05, t - last); last = t;
    for (const f of faces) if (f.visible) f.frame(reduce ? 0.5 : t, dt);
    for (const m of minis) if (m.visible) m.frame(reduce ? 2 : t);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

// Hang the quote marks: a text block that opens with a quote gets the mark moved just outside its edge,
// so the words, not the mark, line up with the text above and below. window.hangQuotes(el) does it for text added later.
window.hangQuotes = (root = document.body) => {
  const OPEN = /^[“‘"'«„]/;
  const blocks = root.matches && root.matches("p, h1, h2, h3, li, blockquote, figcaption") ? [root] : root.querySelectorAll("p, h1, h2, h3, li, blockquote, figcaption");
  for (const el of blocks) {
    if (el.querySelector(":scope > .hang-q")) continue;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n = walk.nextNode();
    while (n && !n.textContent.trim()) n = walk.nextNode();
    if (!n) continue;
    const lead = n.textContent.match(/^\s*/)[0].length;
    if (!OPEN.test(n.textContent.slice(lead))) continue;
    const mark = n.splitText(lead).splitText(1).previousSibling;
    const span = document.createElement("span");
    span.className = "hang-q";
    mark.replaceWith(span); span.append(mark);
  }
};
window.hangQuotes();

// downloads: put the visitor's own device first and mark it
(() => {
  const grid = document.querySelector(".apps__grid");
  if (!grid) return;
  const ua = navigator.userAgent, plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
  const touch = navigator.maxTouchPoints > 1;
  const os = /Android/i.test(ua) ? "android"
    : /iPhone|iPad|iPod/i.test(ua) || (/Mac/i.test(plat) && touch) ? "ios"
    : /Win/i.test(plat) ? "windows"
    : /Mac/i.test(plat) ? "mac" : "";
  const card = os && grid.querySelector(`[data-os="${os}"]`);
  if (card) { card.classList.add("is-yours"); grid.prepend(card); }
  if (os === "mac") {
    // Chrome and Firefox name the graphics chip; Intel Macs say Intel. Safari hides it, so Apple chip stays the pick.
    let gpu = "";
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "";
    } catch (_) {}
    if (/Intel/i.test(gpu)) {
      const arm = card.querySelector('[data-arch="arm"]'), intel = card.querySelector('[data-arch="intel"]');
      arm.classList.replace("btn--primary", "btn--ghost");
      intel.classList.replace("btn--ghost", "btn--primary");
      intel.parentNode.prepend(intel);
    }
  }
})();

// top bar: "Meet Xeno" dropdown, phone menu, and the link of the section you're in
(() => {
  const more = document.querySelector(".nav__more");
  if (more) {
    const btn = more.querySelector("button");
    const set = (on) => { on ? more.setAttribute("data-open", "") : more.removeAttribute("data-open"); btn.setAttribute("aria-expanded", on); };
    btn.addEventListener("click", () => set(!more.hasAttribute("data-open")));
    more.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    document.addEventListener("click", (e) => { if (!more.contains(e.target)) set(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  }

  const burger = document.querySelector(".nav__burger"), menu = document.getElementById("menu");
  if (burger && menu) {
    const open = (on) => {
      burger.setAttribute("aria-expanded", on);
      burger.setAttribute("aria-label", on ? "Close menu" : "Open menu");
      document.documentElement.classList.toggle("menu-open", on);
      if (on) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add("is-open")); }
      else { menu.classList.remove("is-open"); setTimeout(() => { if (!menu.classList.contains("is-open")) menu.hidden = true; }, 300); }
    };
    burger.addEventListener("click", () => open(menu.hidden));
    menu.addEventListener("click", (e) => { if (e.target.closest("a, button")) open(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { open(false); burger.focus(); } });
    matchMedia("(min-width: 1021px)").addEventListener("change", (m) => { if (m.matches && !menu.hidden) open(false); });
  }

  const links = [...document.querySelectorAll(".nav__link[data-spy]")];
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((l) => l.classList.toggle("is-here", l.dataset.spy === e.target.id));
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  for (const l of links) { const t = document.getElementById(l.dataset.spy); if (t) spy.observe(t); }
  // clear the highlight away from those sections
  const off = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) links.forEach((l) => l.classList.remove("is-here"));
  }, { rootMargin: "-45% 0px -50% 0px" });
  ["top", "faces", "characters", "friends", "coats", "everyday"].forEach((id) => { const t = document.getElementById(id); if (t) off.observe(t); });
})();

// downloads: after a Mac or Windows download starts, show how to open it the first time
(() => {
  const sheet = document.getElementById("guideSheet");
  if (!sheet || !sheet.showModal) return;
  const open = (os) => {
    sheet.querySelectorAll("[data-for]").forEach((el) => { el.hidden = el.dataset.for !== os; });
    sheet.querySelector(".kicker").textContent = "Opening xenoPet";
    sheet.showModal();
  };
  document.addEventListener("click", (e) => {
    const dl = e.target.closest("[data-guide]");
    if (dl) {
      setTimeout(() => { open(dl.dataset.guide); sheet.querySelector(".kicker").textContent = "Your download has started"; }, 400);
      return;
    }
    const how = e.target.closest("[data-guide-open]");
    if (how) open(how.dataset.guideOpen);
  });
  sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) sheet.close(); });
})();
