/* Xenopeats ordering and tracking.
   Every order is saved to our Google Sheet (through the Apps Script in order-sheet/Code.gs) and
   gets an order code. Customers then either chat with us on WhatsApp, or hold their Xeno with a
   ৳500 bKash advance. With the code and their phone number they can track the order here. */

(() => {
  "use strict";

  /* ---------- fill these in ---------- */
  const SHOP = {
    whatsapp: "8801580849902",   // WhatsApp, country code first, digits only
    bkash: "01580849902",       // bKash Send Money
    nagad: "01580849902",       // Nagad Send Money (same number); leave empty to hide Nagad
    advance: 500,
    api: "https://script.google.com/macros/s/AKfycbzL7jtgywnnVPLKaOTsTPOz_ai65sQ5IxZF6fCwE-QZsQkcEpDQcSidDFJaXbDoCFzj1Q/exec", // Apps Script web app (order-sheet/Code.gs)
  };

  const MODELS = [
    { key: "xeno", name: "Xeno", price: 3500, img: "img/xeno_dark.webp" },
    { key: "halum", name: "Halum", price: 3500, img: "img/halum_dark.webp?v=3" },
    { key: "moo", name: "Moo", price: 3000, img: "img/moo_dark.webp" },
    { key: "noodle", name: "Noodle", price: 3000, img: "img/noodle_dark.webp?v=3" },
  ];
  const STEPS = ["New", "Payment confirmed", "Packed", "Shipped", "Delivered"];
  const STEP_TEXT = {
    "New": ["Order received", "We have your order and will reply on WhatsApp soon."],
    "Payment confirmed": ["Confirmed", "Your order is confirmed and waiting to be packed."],
    "Packed": ["Packed", "Your Xeno is packed and ready to leave."],
    "Shipped": ["On the way", "Your Xeno is travelling to you."],
    "Delivered": ["Delivered", "Your Xeno has arrived. Say hello!"],
    "Cancelled": ["Cancelled", "This order was cancelled. Message us on WhatsApp if that is a surprise."],
  };

  const $ = (id) => document.getElementById(id);
  const sheet = $("orderSheet"), form = $("orderForm"), done = $("orderDone");
  const track = $("trackSheet"), tform = $("trackForm");
  if (!sheet) return;

  const tk = (n) => "৳" + Number(n).toLocaleString("en-IN");
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const phoneOk = (v) => /^(?:\+?88)?01[3-9]\d{8}$/.test(String(v).replace(/[\s-]/g, ""));
  const wayName = { whatsapp: "WhatsApp", bkash: "bKash", nagad: "Nagad" };
  const newRef = () => {
    const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(6));
    return "XN-" + [...r].map((b) => abc[b % abc.length]).join("");
  };

  // only offer the wallets we have a number for
  for (const w of ["bkash", "nagad"]) if (!SHOP[w]) form.querySelector(`.way--${w}`)?.remove();
  form.querySelector(".ways").style.setProperty("--n", form.querySelectorAll(".way").length);

  let model = MODELS[0], qty = 1;

  /* ---------- stock, from the "Stock" tab of the sheet ---------- */
  // name -> how many are left; null or missing means not counted (always orderable)
  let stock = {};
  const left = (m) => (typeof stock[m.name] === "number" ? stock[m.name] : Infinity);
  const firstFree = () => MODELS.find((m) => left(m) > 0);

  async function loadStock() {
    if (!SHOP.api) return;
    try {
      const j = await (await fetch(`${SHOP.api}?stock=1`)).json();
      if (j && j.ok) { stock = j.stock || {}; applyStock(); }
    } catch (_) {} // if the sheet can't be reached, everything stays orderable
  }

  function applyStock() {
    for (const m of MODELS) {
      const n = left(m), out = n < 1;
      const card = document.querySelector(`.product[data-model="${m.key}"]`);
      if (card) {
        card.classList.toggle("is-sold", out);
        const btn = card.querySelector("[data-order]");
        btn.disabled = out;
        btn.textContent = out ? "Sold out" : `Order ${m.name}`;
        let tag = card.querySelector(".product__sold");
        if (!tag) { tag = document.createElement("span"); tag.className = "product__sold mono"; card.prepend(tag); }
        tag.textContent = out ? "Sold out" : n <= 3 ? `Only ${n} left` : "";
        tag.hidden = !tag.textContent;
        tag.classList.toggle("is-low", !out);
      }
      const opt = pick.querySelector(`input[value="${m.key}"]`);
      if (opt) {
        opt.disabled = out;
        const label = opt.closest(".model");
        label.classList.toggle("is-sold", out);
        label.querySelector(".model__price").textContent = out ? "Sold out" : n <= 3 ? `${tk(m.price)} · ${n} left` : tk(m.price);
      }
    }
    if (left(model) < 1 && firstFree()) { model = firstFree(); form.elements.model.value = model.key; }
    qty = Math.max(1, Math.min(qty, left(model)));
    if (sheet.open) update();
  }

  /* ---------- order sheet ---------- */

  const pick = $("modelPick");
  pick.innerHTML = MODELS.map((m) => `
    <label class="model">
      <input type="radio" name="model" value="${m.key}">
      <img src="${m.img}" alt="" width="120" height="130" loading="lazy">
      <span class="model__name">${m.name}</span>
      <span class="model__price mono">${tk(m.price)}</span>
    </label>`).join("");
  pick.addEventListener("change", (e) => {
    model = MODELS.find((m) => m.key === e.target.value);
    qty = Math.max(1, Math.min(qty, left(model)));
    update();
  });

  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-qty]");
    if (!b) return;
    qty = Math.min(10, left(model), Math.max(1, qty + +b.dataset.qty));
    update();
  });

  const way = () => form.elements.way.value;

  function update() {
    const w = way(), paid = w !== "whatsapp", total = model.price * qty;
    $("qty").textContent = qty;
    $("sheetTitle").textContent = "Your " + model.name;
    $("sumItem").textContent = `${model.name} × ${qty}`;
    $("sumTotal").textContent = tk(total);
    $("sumSub").textContent = paid
      ? `${tk(SHOP.advance)} now by ${wayName[w]} · ${tk(total - SHOP.advance)} when it arrives · free delivery`
      : "No payment now. Free delivery in 3–5 days, confirmed on WhatsApp.";
    $("payBox").hidden = !paid;
    if (paid) {
      form.querySelector("[data-way-name]").textContent = wayName[w];
      $("payNum").firstElementChild.textContent = SHOP[w];
    }
    const none = left(model) < 1;
    $("orderSubmit").textContent = none ? "Sold out" : paid ? "Confirm order" : "Continue on WhatsApp";
    $("orderSubmit").disabled = none;
    $("orderError").textContent = none ? "Every coat is sold out right now. Message us on WhatsApp and we will tell you when the next ones are ready." : "";
    form.querySelector('[data-qty="1"]').disabled = qty >= Math.min(10, left(model));
  }
  form.addEventListener("change", (e) => { if (e.target.name === "way") update(); });

  async function copy(btn, text) {
    try { await navigator.clipboard.writeText(text); } catch (_) { return; }
    const label = btn.querySelector("em");
    label.textContent = "Copied";
    setTimeout(() => (label.textContent = "Copy"), 1600);
  }
  $("payNum").addEventListener("click", () => copy($("payNum"), $("payNum").firstElementChild.textContent));
  $("doneRef").addEventListener("click", () => copy($("doneRef"), $("doneRef").firstElementChild.textContent));

  function lock(on) { document.documentElement.classList.toggle("is-locked", on); }
  function openOrder(key) {
    model = MODELS.find((m) => m.key === key) || model;
    if (left(model) < 1) model = firstFree() || model;
    form.elements.model.value = model.key;
    form.hidden = false; done.hidden = true;
    update();
    if (track.open) track.close();
    sheet.showModal(); lock(true);
    loadStock(); // fresh numbers every time the sheet opens
  }
  for (const d of [sheet, track]) {
    d.addEventListener("close", () => lock(sheet.open || track.open));
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
  }
  document.addEventListener("click", (e) => {
    const o = e.target.closest("[data-order]");
    if (o && !sheet.contains(o)) { e.preventDefault(); openOrder(o.dataset.order); return; }
    const t = e.target.closest("[data-track]");
    if (t) { e.preventDefault(); openTrack(t.dataset.track); }
  });

  function fail(msg, field, box = $("orderError")) {
    box.textContent = msg;
    if (field) { field.focus(); field.closest(".input")?.classList.add("is-bad"); }
    return false;
  }
  for (const f of [form, tform]) f.addEventListener("input", (e) => e.target.closest(".input")?.classList.remove("is-bad"));

  function valid() {
    const f = form.elements;
    for (const el of form.querySelectorAll(".is-bad")) el.classList.remove("is-bad");
    if (f.name.value.trim().length < 2) return fail("Please write your name.", f.name);
    if (!phoneOk(f.phone.value)) return fail("Please check the phone number, like 01712345678.", f.phone);
    if (f.address.value.trim().length < 8) return fail("Please write the full delivery address.", f.address);
    if (way() !== "whatsapp") {
      if (!phoneOk(f.sender.value)) return fail(`Which number did you send the ${tk(SHOP.advance)} from?`, f.sender);
      if (!/^[A-Za-z0-9]{6,12}$/.test(f.trxid.value.trim())) return fail("The transaction ID looks wrong. It is in the payment SMS.", f.trxid);
    }
    return true;
  }

  function order() {
    const f = form.elements, w = way();
    return {
      ref: newRef(), model: model.name, qty, total: model.price * qty,
      name: f.name.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim().replace(/\s+/g, " "),
      method: wayName[w],
      sender: w === "whatsapp" ? "" : f.sender.value.trim(),
      trxid: w === "whatsapp" ? "" : f.trxid.value.trim().toUpperCase(),
      website: f.website.value,
    };
  }

  function waLink(o) {
    const lines = [
      `Hi Xenopeats! I want to order:`,
      ``,
      `${o.model} × ${o.qty} — ${tk(o.total)}`,
      `Name: ${o.name}`,
      `Phone: ${o.phone}`,
      `Address: ${o.address}`,
    ];
    if (o.trxid) lines.push(``, `Advance ${tk(SHOP.advance)} sent by ${o.method}`, `From: ${o.sender}`, `TrxID: ${o.trxid}`);
    lines.push(``, `Order code: ${o.ref}`);
    return `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  // Save to the sheet. Resolves to the sheet's answer ({ ok, error, stock }), or null.
  async function save(o) {
    if (!SHOP.api) return null;
    const body = new URLSearchParams(o);
    try {
      const r = await fetch(SHOP.api, { method: "POST", body, keepalive: true });
      return await r.json();
    } catch (_) {
      // some browsers refuse to read the answer; send once more without reading it
      try { await fetch(SHOP.api, { method: "POST", body, mode: "no-cors", keepalive: true }); } catch (_) {}
      return null;
    }
  }
  function soldOut(res) {
    if (!res || res.error !== "sold out") return false;
    stock = res.stock || stock; applyStock();
    const n = left(model);
    fail(n > 0 ? `Sorry, only ${n} ${model.name} left. Change the quantity and try again.`
      : `Sorry, ${model.name} just sold out. Please pick another coat.`);
    return true;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!valid()) return;
    const o = order(), btn = $("orderSubmit");
    try { localStorage.setItem("xenoOrder", JSON.stringify({ ref: o.ref, phone: o.phone })); } catch (_) {}

    if (o.method === "WhatsApp") {
      // open the chat straight away (a click is needed for that), save in the background
      window.open(waLink(o), "_blank", "noopener");
      save(o);
      showDone(o, true);
      return;
    }

    btn.disabled = true; btn.textContent = "Sending…";
    const res = await save(o);
    btn.disabled = false; update();
    if (soldOut(res)) return;
    showDone(o, !!(res && res.ok));
  });

  function showDone(o, saved) {
    form.hidden = true; done.hidden = false;
    $("doneWa").href = waLink(o);
    $("doneRef").firstElementChild.textContent = o.ref;
    $("doneTrack").dataset.track = o.ref;
    if (o.method === "WhatsApp") {
      $("doneText").textContent = "WhatsApp opened with your order written out. Press send and we will reply soon.";
      $("doneWa").textContent = "Open WhatsApp again";
    } else {
      $("doneText").textContent = saved
        ? `We have your ${o.method} transaction ID and will check the ${tk(SHOP.advance)} shortly. Send the order on WhatsApp too, so we can reach you faster.`
        : `Please send this order to us on WhatsApp so we can check your ${o.method} payment.`;
      $("doneWa").textContent = "Send order on WhatsApp";
    }
  }

  loadStock();

  /* ---------- tracking ---------- */

  function openTrack(ref) {
    let last = {};
    try { last = JSON.parse(localStorage.getItem("xenoOrder")) || {}; } catch (_) {}
    const f = tform.elements;
    f.ref.value = ref || f.ref.value || last.ref || "";
    if (!f.phone.value && (!ref || ref === last.ref)) f.phone.value = last.phone || "";
    $("trackResult").hidden = true; $("trackError").textContent = "";
    if (sheet.open) sheet.close();
    track.showModal(); lock(true);
    if (f.ref.value && f.phone.value) tform.requestSubmit();
    else (f.ref.value ? f.phone : f.ref).focus();
  }

  tform.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = tform.elements, err = $("trackError");
    const ref = f.ref.value.trim().toUpperCase().replace(/^XN-?/, "XN-");
    for (const el of tform.querySelectorAll(".is-bad")) el.classList.remove("is-bad");
    if (!/^XN-[A-Z0-9]{6}$/.test(ref)) return fail("The order code looks like XN-AB12CD.", f.ref, err);
    if (digits(f.phone.value).length < 10) return fail("Use the phone number you ordered with.", f.phone, err);
    f.ref.value = ref; err.textContent = "";
    if (!SHOP.api) return fail("Tracking is not switched on yet. Please ask us on WhatsApp.", null, err);

    const btn = $("trackSubmit");
    btn.disabled = true; btn.textContent = "Looking…";
    let res;
    try {
      const r = await fetch(`${SHOP.api}?ref=${encodeURIComponent(ref)}&phone=${encodeURIComponent(digits(f.phone.value))}`);
      res = await r.json();
    } catch (_) { res = null; }
    btn.disabled = false; btn.textContent = "Track";
    if (!res) return fail("Could not reach the order list. Check your internet and try again.", null, err);
    if (!res.ok) return fail(res.error === "slow down" ? "Too many tries. Please wait a little, or ask us on WhatsApp." : "No order with that code and phone number.", null, err);
    showStatus(res);
  });

  function showStatus(o) {
    const box = $("trackResult"), cancelled = o.status === "Cancelled";
    const at = Math.max(0, STEPS.indexOf(o.status));
    const [title, line] = STEP_TEXT[o.status] || STEP_TEXT.New;
    const when = (iso) => iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    box.classList.toggle("is-cancelled", cancelled);
    $("trackTitle").textContent = title;
    $("trackLine").textContent = line;
    $("trackItem").textContent = `${o.model} × ${o.qty} · ${tk(o.total)} · ${o.ref}`;
    $("trackNote").textContent = o.note || "";
    if (window.hangQuotes) window.hangQuotes($("trackNote"));
    $("trackSteps").innerHTML = STEPS.map((s, i) => `
      <li class="${cancelled ? "" : i < at ? "is-done" : i === at ? "is-now" : ""}">
        <span class="steps__dot"></span>
        <span class="steps__name">${STEP_TEXT[s][0]}</span>
        <span class="steps__when mono">${i === 0 ? when(o.placed) : i === at && !cancelled ? when(o.changed) : ""}</span>
      </li>`).join("");
    $("trackWa").href = `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(`Hi Xenopeats! About my order ${o.ref}:`)}`;
    box.hidden = false;
  }

  // a shared link like …#track=XN-AB12CD opens the tracker
  const m = location.hash.match(/^#track(?:=(XN-[A-Z0-9]{6}))?$/i);
  if (m) openTrack(m[1] ? m[1].toUpperCase() : "");
})();
