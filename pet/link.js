/* The link to the real Xeno over Bluetooth (Xeno firmware 3.0 and later). Runs in the screen bot's window, so the
   screen Xeno can show what the real one shows. The computer says hello with its own ID; the first time, Xeno asks
   for a tap on its head. Then Xeno sends what it shows, friends' messages, the song, and its screen itself. */
(function () {
  const SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  const TO_XENO = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
  const FROM_XENO = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';

  let device = null, toXeno = null, wanted = false, retry = null, deskId = '', failures = 0;
  let state = 'off';
  const pieces = new Map();   // frame number -> pieces so far
  const listeners = [];

  function setState(s, detail) {
    console.log('[link] ' + s + (detail ? ' ' + detail : ''));
    state = s;
    window.xeno.linkState(s, detail || '');
    for (const fn of listeners) fn({ type: 'state', state: s, detail });
  }

  function emit(e) {
    for (const fn of listeners) fn(e);
    if (window.xeno.event) window.xeno.event(e);   // the home window shows it too
  }

  // ---------- Packets: AB, length, FE, then the body ----------

  function packet(body) {
    const len = body.length + 1;
    return new Uint8Array([0xab, len >> 8, len & 255, 0xfe, ...body]);
  }

  function textPacket(type, sub, text) {
    const bytes = new TextEncoder().encode(text);
    return packet([type, sub, 0, ...bytes, 0]);
  }

  let writing = Promise.resolve();
  function write(bytes) {
    if (!toXeno) return Promise.resolve();
    writing = writing.then(() => toXeno.writeValueWithResponse(bytes)).catch((e) => console.warn('write', e));
    return writing;
  }

  function command(text) { return write(textPacket(0xdb, 0x80, text.slice(0, 80))); }

  // ---------- Finding and connecting ----------

  async function link() {
    wanted = true;
    clearTimeout(retry);
    if (!deskId) deskId = await window.xeno.deskId();
    try {
      if (!device) {
        setState('searching');
        device = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'Xeno' }], optionalServices: [SERVICE] });
        device.addEventListener('gattserverdisconnected', gone);
        window.xeno.linkDevice(device.id);
      }
      await connect();
    } catch (e) {
      console.warn('link ' + (e && e.name) + ': ' + (e && e.message));
      if (!device) { setState('notfound'); wanted = false; return; }
      setState('lost');
      // The Xeno may come back under another Bluetooth name: after a few tries, look for it again
      if (++failures >= 3) {
        failures = 0;
        device = null;
        retry = setTimeout(() => window.xeno.linkXeno(), 3000);   // a new search needs the app's go-ahead
        return;
      }
      retry = setTimeout(link, 6000);
    }
  }

  async function connect() {
    setState('connecting', device.name + ' ' + device.id);
    const server = await device.gatt.connect();
    console.log('[link] gatt connected');
    const service = await server.getPrimaryService(SERVICE);
    toXeno = await service.getCharacteristic(TO_XENO);
    const fromXeno = await service.getCharacteristic(FROM_XENO);
    fromXeno.addEventListener('characteristicvaluechanged', (e) => heard(new Uint8Array(e.target.value.buffer)));
    await fromXeno.startNotifications();
    await write(textPacket(0xdb, 0x90, deskId));
    setState('hello');
    // A Xeno before 3.0 does not answer
    clearTimeout(retry);
    retry = setTimeout(() => { if (state === 'hello') setState('old'); }, 5000);
  }

  function gone() {
    toXeno = null;
    pieces.clear();
    emit({ type: 'gone' });
    if (!wanted) { setState('off'); return; }
    setState('lost');
    clearTimeout(retry);
    retry = setTimeout(link, 4000);
  }

  // Let go of Xeno without making it forget this computer: the website does this when the app takes over
  function release() {
    wanted = false;
    clearTimeout(retry);
    if (device && device.gatt.connected) device.gatt.disconnect();
    toXeno = null;
    setState('off');
  }

  async function unlink() {
    wanted = false;
    clearTimeout(retry);
    if (toXeno) { await write(textPacket(0xdb, 0x90, '')); }
    if (device && device.gatt.connected) device.gatt.disconnect();
    device = null; toXeno = null;
    setState('off');
  }

  // ---------- What Xeno says ----------

  function heard(d) {
    if (d.length < 6 || d[0] !== 0xab || d[3] !== 0xff || d[4] !== 0xdb) return;
    const type = d[5];
    const text = () => new TextDecoder().decode(d.slice(6));
    if (type === 0x91) {
      clearTimeout(retry);
      const a = d[6];
      if (a === 1) { failures = 0; setState('linked'); }
      else if (a === 2) setState('tap');
      else { setState('refused'); wanted = false; if (device && device.gatt.connected) device.gatt.disconnect(); device = null; }
    } else if (type === 0x92) {
      const [scene, mood, on, look, body, speech, caller] = text().split('|');
      emit({ type: 'show', scene, mood, on: on === '1', look, body, speech: speech || '', caller: caller || '' });
    } else if (type === 0x93) {
      const t = text(), bar = t.indexOf('|');
      emit({ type: 'mail', from: t.slice(0, bar), text: t.slice(bar + 1) });
    } else if (type === 0x94) {
      const [title, artist, playing] = text().split('|');
      emit({ type: 'song', title, artist, playing: playing === '1' });
    } else if (type === 0x95 && d.length >= 9) {
      frame(d[6], d[7], d[8], d.slice(9));
    }
  }

  function frame(no, k, count, data) {
    let f = pieces.get(no);
    if (!f) {
      f = { count, got: 0, parts: [] };
      pieces.set(no, f);
      for (const key of pieces.keys()) if (key !== no && pieces.size > 3) pieces.delete(key);
    }
    if (!f.parts[k]) { f.parts[k] = data; f.got++; }
    if (f.got < f.count) return;
    pieces.delete(no);
    // unpack: a zero byte and a count stand for that many zero bytes
    const all = new Uint8Array(f.parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const part of f.parts) { all.set(part, o); o += part.length; }
    const out = new Uint8Array(1024);
    let at = 0;
    for (let i = 0; i < all.length && at < 1024; i++) {
      if (all[i] === 0) at += all[++i] || 0; else out[at++] = all[i];
    }
    emit({ type: 'frame', bytes: out });
  }

  window.xenoLink = {
    link, unlink, release, command,
    on: (fn) => listeners.push(fn),
    get state() { return state; },
  };
})();
