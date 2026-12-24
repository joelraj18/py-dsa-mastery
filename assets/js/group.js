/* =========================================================================
   Group: your unique ID, a private access code, an optional name, and a
   board with everyone's progress.

   - Your access code (PYDS-XXXX-XXXX-XXXX) is private. Your public ID is
     derived from it (first 8 hex chars of its SHA-256), so the same code
     gives the same ID on any device.
   - Without a backend, progress is shared with a link / code that holds your
     ID, name and the set of solved problems.
   - With Supabase configured (config.js or the form on the Group page),
     progress syncs automatically and the board lists everyone who joined the
     same group name.
   ========================================================================= */
(function () {
  "use strict";

  /* ---------------- SHA-256 (small, synchronous) ---------------- */
  function sha256hex(str) {
    const bytes = new TextEncoder().encode(str);
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
      0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
      0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
      0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const l = bytes.length, nblk = ((l + 9 + 63) >> 6);
    const m = new Uint8Array(nblk * 64); m.set(bytes); m[l] = 0x80;
    const bits = l * 8; const dv = new DataView(m.buffer);
    dv.setUint32(m.length - 4, bits >>> 0); dv.setUint32(m.length - 8, Math.floor(bits / 2 ** 32));
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let b = 0; b < nblk; b++) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(b * 64 + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b2, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25), ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22), mj = (a & b2) ^ (a & c) ^ (b2 & c);
        const t2 = (S0 + mj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b2; b2 = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b2) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map((x) => x.toString(16).padStart(8, "0")).join("");
  }

  /* ---------------- identity ---------------- */
  const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford: no I L O U
  function newCode() {
    const r = new Uint8Array(12); crypto.getRandomValues(r);
    const s = Array.from(r, (x) => B32[x & 31]).join("");
    return `PYDS-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
  }
  const normCode = (c) => String(c || "").trim().toUpperCase();
  const validCode = (c) => /^PYDS(-[0-9A-Z]{4}){3}$/.test(normCode(c));
  const idOf = (code) => sha256hex(normCode(code)).slice(0, 8).toUpperCase();
  const fmtId = (id) => id.slice(0, 4) + "-" + id.slice(4);
  const hue = (id) => parseInt(id.slice(0, 4), 16) % 360;
  const avatar = (m, size = 30) => {
    const ini = (m.name || "").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || m.id.slice(0, 2);
    return `<span class="avatar" style="--h:${hue(m.id)};width:${size}px;height:${size}px">${esc(ini)}</span>`;
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const { shared, plain } = window.PYDSA_STORE;
  const text = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
  const isId = (v) => typeof v === "string" && /^[0-9A-F]{8}$/.test(v);
  const when = (t) => Math.min(+t || 0, Date.now());              // a time from someone else's clock is never in the future
  const cleanProf = (d) => ({
    code: validCode(d.code) ? normCode(d.code) : "", name: text(d.name, 40),
    group: typeof d.group === "string" ? text(d.group, 40) : null,     // null: never chosen. "": left on purpose
    members: (Array.isArray(d.members) ? d.members : []).filter((m) => plain(m) && isId(m.id)).map((m) => ({ id: m.id, name: text(m.name, 40), bits: text(m.bits, 200), t: when(m.t) })),
    cloud: plain(d.cloud) && d.cloud.url && d.cloud.key ? { url: String(d.cloud.url), key: String(d.cloud.key) } : null,
    sharePage: d.sharePage !== false,
    sent: plain(d.sent) ? { name: text(d.sent.name, 40), group: text(d.sent.group, 40), bits: text(d.sent.bits, 200) } : null,      // the online copy as this device last knew it
  });
  const cfg = window.PYDSA_CONFIG || {}, sameGroup = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
  let myId = "";
  const prof = {}, saved = shared("pydsa.profile", prof, cleanProf, () => { settle(); paintChip(); repaint(); });
  function settle() {
    if (!prof.code) prof.code = newCode();
    if (prof.group === null) prof.group = cfg.defaultGroup || "";
    myId = idOf(prof.code);
  }
  settle();
  Object.defineProperty(prof, "id", { get: () => myId });         // follows from the code, so it isn't saved
  const saveProf = () => saved.save();
  saveProf();

  /* ---------------- progress <-> bits ---------------- */
  const app = () => window.PYDSA_APP;
  const b64u = {
    enc: (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
    dec: (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)),
  };
  // one bit per problem. Its place never changes, also when a problem moves on the roadmap (content/places.txt)
  const places = () => window.PLACES || app().ALL.map((p) => p.id);
  function toBits(has) {
    const all = places(), bytes = new Uint8Array(Math.ceil(all.length / 8));
    all.forEach((id, i) => { if (has(id)) bytes[i >> 3] |= 1 << (i & 7); });
    return b64u.enc(bytes);
  }
  const myBits = () => toBits((id) => app().state.done[id]);
  function bitsToSet(bits) {
    const known = app().BY_ID, out = new Set();
    try { const bytes = b64u.dec(bits || ""); places().forEach((id, i) => { if (bytes[i >> 3] & (1 << (i & 7)) && known[id]) out.add(id); }); } catch (e) { /* bad bits */ }
    return out;
  }
  const meMember = () => { const ls = lastSolved(); return { id: prof.id, name: prof.name, bits: myBits(), t: Date.now(), me: true, seen: Date.now(), last: ls.id, lastAt: ls.at }; };

  /* share payload: base64url(JSON) */
  function payload() {
    const json = JSON.stringify({ v: 1, id: prof.id, n: prof.name, b: myBits(), t: Date.now() });
    return b64u.enc(new TextEncoder().encode(json));
  }
  function parsePayload(pasted) {
    let s = String(pasted || "").trim();
    const m = /#join\/([A-Za-z0-9_-]+)/.exec(s); if (m) s = m[1];
    s = s.replace(/^PYDSP-/, "");
    try {
      const o = JSON.parse(new TextDecoder().decode(b64u.dec(s)));
      if (o && o.v === 1 && isId(o.id)) return { id: o.id, name: text(o.n, 40), bits: text(o.b, 200), t: when(o.t) };
    } catch (e) { /* not a payload */ }
    return null;
  }
  const shareLink = () => `${location.origin}${location.pathname}#join/${payload()}`;

  /* ---------------- cloud (Supabase RPC over fetch) ---------------- */
  // seen: whose online copy this page has looked at. saved: what that copy holds, as far as this page knows.
  // sending: what is on its way. n: how many saves this page has started
  const sync = { status: "", last: 0, cloudMembers: [], off: false, lastPing: 0, lastGroup: 0, lastTry: 0, seen: "", saved: "", sending: "", n: 0 };
  const cloudCfg = () => {
    if (sync.off) return null;
    const c = prof.cloud && prof.cloud.url ? prof.cloud : { url: cfg.supabaseUrl, key: cfg.supabaseAnonKey };
    return c.url && c.key ? { url: c.url.replace(/\/+$/, ""), key: c.key } : null;
  };
  async function rpc(fn, args) {
    const c = cloudCfg(); if (!c) throw new Error("not configured");
    let r, txt;
    try {
      r = await fetch(`${c.url}/rest/v1/rpc/${fn}`, {
        method: "POST",
        // legacy anon keys are JWTs (eyJ…) and also go in Authorization; new sb_publishable_… keys only in apikey
        headers: Object.assign({ apikey: c.key, "Content-Type": "application/json", Accept: "application/json" },
          /^eyJ/.test(c.key) ? { Authorization: `Bearer ${c.key}` } : {}),
        body: JSON.stringify(args), keepalive: fn === "pydsa_save",                  // still sent when you close the page right after a change
        signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined,
      });
      txt = await r.text();
    } catch (e) { throw Object.assign(new Error("no answer"), { offline: true }); }
    if (!r.ok) { let m = txt || r.status; try { m = JSON.parse(txt).message || m; } catch (e) { /* keep text */ } throw new Error(String(m).slice(0, 200)); }
    return txt ? JSON.parse(txt) : null;
  }
  // schema.sql was never run in that database: keep to sharing by link, and say so on the Group page
  const isMissingFn = (e) => /could not find the function/i.test(e && e.message);
  const failed = (e) => {
    if (isMissingFn(e)) { sync.off = true; sync.status = ""; paintFoot(); return; }
    sync.status = e.offline ? "No connection to the group right now. Your progress is saved in this browser and is sent later." : "Sync failed: " + e.message;
  };
  function lastSolved() {
    let id = "", at = 0;
    Object.entries(app().state.done).forEach(([k, v]) => { if (typeof v === "number" && v > 1e12 && v > at) { id = k; at = v; } });
    return { id, at };
  }
  const solvedCount = () => app().ALL.filter((p) => app().state.done[p.id]).length;
  const who = () => { const c = cloudCfg(); return c ? c.url + " " + prof.code : ""; };          // which database, which person
  const mine = () => ({ name: prof.name, group: prof.group, bits: myBits() }), mark = (m) => JSON.stringify([who(), m.name.trim(), m.group, m.bits]);
  // Visitors who only look around (no name, nothing solved, no group of their own choosing) get no row,
  // so they don't fill the board of the default group
  const worthSaving = () => !!(prof.name || prof.sent || solvedCount() || (prof.group && !sameGroup(prof.group, cfg.defaultGroup)));
  const unsaved = () => { const m = mark(mine()); return worthSaving() && m !== sync.saved && m !== sync.sending; };

  /* The online copy changes while this device is away: by your other devices, or by a save whose answer never
     arrived here. So we look at it before we save. What differs from prof.sent was changed on this device and wins;
     everything else comes from there. A problem you un-ticked without a connection stays un-ticked, and one you
     solved on your phone arrives. Sync itself never un-ticks anything on a device.
     The answer: was there an online copy? */
  async function cloudLoadMine() {
    const me = who(), n = sync.n, rows = await rpc("pydsa_load", { p_code: prof.code }), row = Array.isArray(rows) ? rows[0] : rows;
    if (me !== who()) return false;                                // signed in with another code meanwhile
    if (n !== sync.n) return cloudLoadMine();                      // a save overtook this answer: it may be old
    sync.seen = me;
    if (!plain(row)) { sync.saved = ""; return false; }
    const was = prof.sent, there = { name: text(row.name, 40), group: text(row.grp, 40), bits: text(row.bits, 200) }, news = bitsToSet(there.bits), old = JSON.stringify([prof.name, prof.group]);
    if (was ? prof.name === was.name : there.name) prof.name = there.name;
    if (!was || prof.group === was.group) prof.group = there.group;
    if (was) bitsToSet(was.bits).forEach((id) => { if (!app().state.done[id]) news.delete(id); });
    prof.sent = there; sync.saved = mark(there); saveProf();
    mergeDone(news, { [text(row.last_done, 20)]: when(Date.parse(row.last_done_at)) });
    if (old !== JSON.stringify([prof.name, prof.group])) { sync.cloudMembers = []; sync.lastGroup = 0; paintChip(); repaint(); }
    return true;
  }
  async function cloudSave() {
    const me = who(), now = mine(), n = ++sync.n, ls = lastSolved(), was = prof.sent, before = was && bitsToSet(was.bits), m = sync.sending = mark(now);
    // until the answer is here, the online copy may hold the problems from before or the ones of now
    prof.sent = was ? { ...was, bits: toBits((id) => before.has(id) || app().state.done[id]) } : now; saveProf();
    try {
      await rpc("pydsa_save", { p_code: prof.code, p_name: now.name, p_grp: now.group, p_bits: now.bits, p_solved: solvedCount(), p_last: ls.id || null, p_last_at: ls.at ? new Date(ls.at).toISOString() : null });
      if (n === sync.n && me === who()) { prof.sent = now; sync.saved = m; saveProf(); }
    } finally { if (n === sync.n) sync.sending = ""; }
  }
  async function syncStep(leaving) {
    if (!cloudCfg()) return false;
    let found = false; sync.lastTry = Date.now();
    try {
      if (!leaving) found = await cloudLoadMine();
      if (sync.seen !== who()) return false;                       // closing before we know what is there (the next visit sends it), or signed in as someone else
      if (unsaved()) await cloudSave();
      sync.status = "ok"; sync.last = Date.now();
    } catch (e) { failed(e); }
    paintSync();
    return found;
  }
  // One after the other, so an old answer never undoes something newer. leaving: the page is being closed or hidden,
  // so there is no time to wait or to look at the online copy first
  let turn = Promise.resolve();
  const cloudSync = (leaving) => (turn = leaving ? Promise.all([turn, syncStep(true)]) : turn.then(() => syncStep(false)));
  async function cloudGroup() {
    if (!cloudCfg() || !prof.group) { sync.cloudMembers = []; return; }
    const g = prof.group, rows = await rpc("pydsa_group", { p_grp: g }); if (g !== prof.group) return;      // joined another group meanwhile
    sync.cloudMembers = (rows || []).filter((r) => r && isId(r.id)).map((r) => ({ id: r.id, name: text(r.name, 40), bits: text(r.bits, 200), t: when(Date.parse(r.updated_at)), cloud: true,
      seen: when(Date.parse(r.last_seen)), page: text(r.page, 80), last: text(r.last_done, 20), lastAt: when(Date.parse(r.last_done_at)) }));
    sync.lastGroup = Date.now();
  }

  /* ---------------- online status ---------------- */
  const ONLINE_MS = 150 * 1000;   // seen in the last 2.5 minutes = online (the site checks in every minute)
  const PING_MS = 60 * 1000;
  const isOnline = (m) => m.me ? !!cloudCfg() && sync.status === "ok" : !!m.seen && Date.now() - m.seen < ONLINE_MS;
  // where you are, as a short route like "p/lc3" (never the #join/... payload)
  function pageToken() {
    let h = location.hash.replace(/^#/, "") || "roadmap";
    try { h = decodeURIComponent(h); } catch (e) { /* a broken link: use it as it is */ }
    if (/^join\b/.test(h)) return "group";
    return h.replace(/[^A-Za-z0-9/_-]/g, "").slice(0, 80);
  }
  function describePage(tok) {
    const [h, a] = String(tok || "").split("/");
    if (h === "p") { const p = app().BY_ID[a]; return p ? `W${p.week} · ${p.title}` : ""; }
    if (h === "patterns") { const pt = a && (window.PATTERNS || []).find((x) => "pat-" + x.id === a); return "Code to Remember" + (pt ? " · " + pt.title : ""); }
    if (h === "visuals") { const v = a && (window.VISUALS || []).find((x) => x.id === a); return "Visualizations" + (v ? " · " + v.title : ""); }
    return h === "roadmap" ? "Roadmap" : h === "review" ? "Review" : h === "group" ? "Group page" : "";
  }
  async function ping() {
    if (!cloudCfg() || document.hidden) return;
    sync.lastPing = Date.now();
    try { await rpc("pydsa_ping", { p_code: prof.code, p_page: prof.sharePage === false ? "" : pageToken() }); }
    catch (e) { if (isMissingFn(e)) { failed(e); paintLive(); } }
  }
  const groupVisible = () => { const v = document.getElementById("view-group"); return !!v && !v.hidden; };
  async function tick(force) {
    if (!cloudCfg() || document.hidden) return;
    const now = Date.now(), due = (t) => now - t >= PING_MS - 2000;
    if (force || due(sync.lastPing)) ping();
    // something isn't saved yet, or you come back and may have solved more on another device
    if (due(sync.lastTry) && (force || sync.seen !== who() || unsaved())) cloudSync();
    // the board refreshes every 20 s while you look at it, every minute otherwise (for the tab badge)
    const every = groupVisible() ? 20000 : PING_MS;
    if (prof.group && (force || now - sync.lastGroup >= every - 2000)) {
      try { await cloudGroup(); } catch (e) { return; }
      paintLive();
    }
  }
  function paintBadge() {
    const tab = document.querySelector('.tabs a[data-tab="group"]'); if (!tab) return;
    let b = tab.querySelector(".tab-badge");
    if (!b) { b = document.createElement("span"); b.className = "tab-badge"; tab.appendChild(b); }
    const n = cloudCfg() && prof.group ? sync.cloudMembers.filter((m) => m.id !== prof.id && isOnline(m)).length : 0;
    b.textContent = n; b.hidden = !n;
    b.title = n ? `${n} other ${n === 1 ? "person" : "people"} in ${prof.group} online now` : "";
  }
  // repaint only the live parts, so typing in the inputs isn't interrupted
  function paintLive() {
    paintBadge();
    if (!groupVisible()) return;
    const b = document.getElementById("grp-board"), f = document.getElementById("grp-feed"), n = document.getElementById("me-solved");
    if (!b) { render(); return; }
    const members = boardMembers(), put = (el, html) => { if (el && el._html !== html) { el.innerHTML = html; el._html = html; } };
    keepFocus(() => { put(b, boardHTML(members)); put(f, feedHTML(members)); });
    if (n) n.textContent = solvedCount();
    paintSync();
  }
  // a keyboard user stays on the same button when the part around it is painted again
  function keepFocus(paint) {
    const v = document.getElementById("view-group"), at = document.activeElement, d = at && at !== document.body && v.contains(at) ? at.dataset : null, href = d && at.getAttribute("href");
    const same = !d ? "" : at.id ? "#" + at.id : d.g ? `[data-g="${d.g}"]${d.id ? `[data-id="${d.id}"]` : ""}` : href ? `a[href="${href}"]` : "";
    paint();
    const again = same && !v.contains(document.activeElement) && v.querySelector(same); if (again) again.focus({ preventScroll: true });
  }
  // answers came in while the page is open: show them, but leave alone what is being typed
  function repaint() {
    if (!groupVisible()) return;
    if (/^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName)) { paintLive(); return; }
    const typed = [...document.querySelectorAll("#view-group .code-row input, #view-group .cloud-setup input")].filter((i) => i.value !== i.defaultValue).map((i) => [i.id, i.value]);
    const open = !!document.querySelector("#view-group .cloud-setup[open]"), code = document.getElementById("me-code"), shown = !!code && !code.classList.contains("secret");
    render();
    typed.forEach(([id, v]) => { const i = document.getElementById(id); if (i) i.value = v; });
    if (open) document.querySelector("#view-group .cloud-setup").open = true;
    if (shown) document.querySelector('[data-g="toggle-code"]').click();
  }
  let saveTimer = null;
  function onProgress() {
    paintChip();
    if (!cloudCfg()) return;
    clearTimeout(saveTimer); saveTimer = setTimeout(() => { if (unsaved()) cloudSync(); }, 1500);
  }
  function leave() { if (cloudCfg() && unsaved()) cloudSync(true); }
  function mergeDone(set, dates = {}) {
    const st = app().state; let added = 0;
    set.forEach((id) => { if (!st.done[id]) { st.done[id] = dates[id] || 1; added++; } });     // 1 = solved, but we don't know when
    if (added) { app().save(); app().refresh(); }
    return added;
  }

  /* ---------------- top-bar chip ---------------- */
  function paintChip() {
    const el = document.getElementById("me-chip"); if (!el) return;
    el.innerHTML = `${avatar(prof, 24)}<span class="me-name">${esc(prof.name || fmtId(prof.id))}</span>`;
    el.title = `You: ${prof.name ? prof.name + " · " : ""}ID ${fmtId(prof.id)}. Open the Group page.`;
  }
  // the line at the bottom of the site that says where your progress is kept
  function paintFoot() {
    const el = document.getElementById("foot-sync"); if (el) el.textContent = cloudCfg() ? " What you solved is also saved online, for your group and your other devices (see the Group page)." : "";
  }

  /* ---------------- Group page ---------------- */
  let pending = null; // a payload from #join/... waiting for confirmation
  function boardMembers() {
    const map = new Map();
    const put = (m) => { const old = map.get(m.id); if (!old || (m.t || 0) > (old.t || 0)) map.set(m.id, Object.assign({}, old || {}, m)); };
    sync.cloudMembers.forEach(put);
    prof.members.forEach(put);
    const me = meMember(); map.set(me.id, me);
    const all = app().ALL;
    return [...map.values()].map((m) => {
      const set = m.me ? new Set(Object.keys(app().state.done)) : bitsToSet(m.bits);
      const weeks = app().WEEKS.map((w) => w.problems.filter((p) => set.has(p.id)).length / w.problems.length);
      return Object.assign(m, { solved: all.filter((p) => set.has(p.id)).length, weeks, set });
    }).sort((a, b) => b.solved - a.solved || (a.me ? -1 : 1));
  }
  const ago = (t) => {
    if (!t) return "";
    const s = (Date.now() - t) / 1000;
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400 * 2) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " days ago";
  };
  function paintSync() {
    const el = document.getElementById("sync-status"); if (!el) return;
    if (!cloudCfg()) { el.innerHTML = ""; return; }
    el.innerHTML = sync.status === "ok" ? `<span class="ok">● Synced ${ago(sync.last)}</span>` : sync.status ? `<span class="err">${esc(sync.status)}</span>` : `<span class="muted">● Connecting…</span>`;
  }

  function statusHTML(m) {
    if (m.me) return `<span class="muted">${fmtId(m.id)}</span>${isOnline(m) ? ` · <span class="st-on">● online</span>` : ""}`;
    if (isOnline(m)) {
      const where = describePage(m.page);
      return `<span class="st-on" title="ID ${fmtId(m.id)}">● Online${where ? ` · <span class="where">${esc(where)}</span>` : ""}</span>`;
    }
    if (m.seen) return `<span class="muted">${fmtId(m.id)} · last seen ${ago(m.seen)}</span>`;
    return `<span class="muted">${fmtId(m.id)}${m.t ? " · updated " + ago(m.t) : ""}</span>`;
  }
  function boardHTML(members) {
    const total = app().ALL.length, W = app().WEEKS, cloud = !!cloudCfg();
    const online = members.filter((m) => !m.me && isOnline(m)).length;
    return `
        <div class="board-head"><h2>Progress board</h2><span class="muted">${members.length} ${members.length === 1 ? "person" : "people"}</span>
          ${online ? `<span class="online-pill" title="Seen in the last 2–3 minutes">● ${online} online now</span>` : ""}
          ${cloud && prof.group ? `<button class="btn small ghost" data-g="refresh" title="Also refreshes by itself every 20 seconds">↻ Refresh</button>` : ""}</div>
        <div class="board-legend"><span class="muted">Weeks</span>${W.map((w) => `<span class="wk-h" title="Week ${w.n}: ${esc(w.title)}">${w.n}</span>`).join("")}</div>
        ${members.map((m, i) => `
          <div class="brow ${m.me ? "me" : ""}">
            <span class="rank">${i + 1}</span><span class="av-wrap ${isOnline(m) ? "on" : ""}">${avatar(m)}</span>
            <div class="who"><b>${esc(m.name || "Anonymous")}${m.me ? " (you)" : ""}</b><span class="st">${statusHTML(m)}</span></div>
            <div class="bwrap"><div class="bbar"><i style="width:${(100 * m.solved / total).toFixed(1)}%"></i></div><span class="bnum">${m.solved}/${total}</span></div>
            <div class="wcells">${m.weeks.map((f, wi) => `<span class="wcell" style="--f:${f.toFixed(2)}" title="Week ${wi + 1}: ${Math.round(f * 100)}%"></span>`).join("")}</div>
            ${m.me || m.cloud ? `<span></span>` : `<button class="icon-btn small" data-g="remove" data-id="${m.id}" title="Remove from my board" aria-label="Remove">✕</button>`}
          </div>`).join("")}
        ${members.length < 2 ? `<p class="hint">Only you so far. ${!cloud || !prof.group ? "Send your progress link to a friend and ask for theirs." : sameGroup(prof.group, cfg.defaultGroup) ? "Send friends the link to this site. They show up here once they solve a problem or enter a name." : `Send friends the link to this site and the group name <b>${esc(prof.group)}</b>. They type it in on this page.`}</p>` : ""}`;
  }
  // most recent solve of each person (last 14 days)
  function feedHTML(members) {
    const byId = app().BY_ID;
    const since = Date.now() - 14 * 86400 * 1000;
    const rows = members.filter((m) => m.last && byId[m.last] && m.lastAt > since).sort((a, b) => b.lastAt - a.lastAt).slice(0, 8);
    return `<h2>Recent activity</h2>
      ${rows.length ? rows.map((m) => `<div class="feed-row">${avatar(m, 24)}
        <span><b>${m.me ? "You" : esc(m.name || "Anonymous")}</b> solved <a href="#p/${m.last}">${esc(byId[m.last].title)}</a> <span class="muted">W${byId[m.last].week}</span></span>
        <span class="muted">${ago(m.lastAt)}</span></div>`).join("")
        : `<p class="hint">Nothing solved in the last two weeks yet. Each person's latest solve shows up here.</p>`}`;
  }

  function render() {
    const el = document.getElementById("view-group"); if (!el) return;
    const total = app().ALL.length, cloud = !!cloudCfg();
    const members = boardMembers(), html = `
      <div class="view-head">
        <h1>Study group</h1>
        <p>Everyone gets a unique ID. Add your name if you want, share your progress, and see how the group is doing.
        ${cloud ? "Live sync is on: your ID, your name and which problems you solved are saved online, and everyone in your group sees them. Notes and code stay in this browser." : "Share your link with friends; open theirs to add them to your board."}</p>
      </div>
      ${pending ? pendingHTML(pending) : ""}
      <div class="grp-grid">
        <section class="card me-card">
          <div class="me-top">${avatar(prof, 48)}
            <div><div class="mini-label">Your public ID</div><div class="big-id">${fmtId(prof.id)}</div></div>
          </div>
          <label class="field"><span>Name (optional, shown to your group)</span>
            <input id="me-name" maxlength="40" placeholder="your first name" value="${esc(prof.name)}"></label>
          ${cloud ? `<label class="share-toggle"><input type="checkbox" id="me-share-page" ${prof.sharePage === false ? "" : "checked"}> Show my group which problem I'm on</label>` : ""}
          <div class="field"><span>Private access code: use it to sign in on another device. Don't share it.</span>
            <div class="code-row"><code id="me-code" class="secret">${esc(prof.code)}</code>
              <button class="btn small" data-g="toggle-code">Show</button><button class="btn small" data-g="copy-code">Copy</button></div></div>
          <div class="me-actions">
            <button class="btn primary" data-g="copy-link">🔗 Copy my progress link</button>
            <button class="btn" data-g="copy-payload">Copy progress code</button>
          </div>
          <p class="hint">Solved <b><span id="me-solved">${solvedCount()}</span>/${total}</b>. Your link holds your ID, name and which problems you solved (no notes).</p>
        </section>
        <section class="card">
          <h2>Join or add people</h2>
          ${cloud ? `<label class="field"><span>Group name (everyone who uses the same name sees each other)</span>
            <div class="code-row"><input id="grp-name" maxlength="40" placeholder="e.g. dsa-squad-2026" value="${esc(prof.group)}"><button class="btn primary small" data-g="join-group">Join</button>${prof.group ? `<button class="btn small" data-g="leave-group">Leave</button>` : ""}</div></label>
            <div id="sync-status" class="sync"></div>` : ""}
          <label class="field"><span>Paste a friend's progress link or code</span>
            <div class="code-row"><input id="add-payload" placeholder="https://…#join/…  or  PYDSP-…"><button class="btn small" data-g="add-payload">Add</button></div></label>
          <label class="field"><span>Use your access code from another device</span>
            <div class="code-row"><input id="use-code" placeholder="PYDS-XXXX-XXXX-XXXX"><button class="btn small" data-g="use-code">Sign in</button></div></label>
          ${sync.off ? `<p class="hint warn">Live sync is switched on in the settings, but the database isn't ready: run <code>supabase/schema.sql</code> in its SQL editor and reload. Until then, share your link.</p>` : ""}
          <details class="cloud-setup"><summary id="cl-sum">${cloud ? "Live sync settings" : "Turn on live sync (optional, free)"}</summary>
            <p class="hint">Live sync needs a free <a href="https://supabase.com" target="_blank" rel="noopener">Supabase</a> project. Run <code>supabase/schema.sql</code> from this repo in its SQL editor, then paste the project URL and publishable key here, or put them in <code>assets/js/config.js</code> so every visitor gets them.</p>
            <label class="field"><span>Project URL</span><input id="cl-url" placeholder="https://xxxx.supabase.co" value="${esc((prof.cloud && prof.cloud.url) || "")}"></label>
            <label class="field"><span>Publishable key (sb_publishable_…) or legacy anon key (eyJ…)</span><input id="cl-key" placeholder="sb_publishable_…" value="${esc((prof.cloud && prof.cloud.key) || "")}"></label>
            <button class="btn small" data-g="save-cloud">Save</button> ${prof.cloud ? `<button class="btn small ghost" data-g="clear-cloud">Remove</button>` : ""}
          </details>
        </section>
      </div>
      <section class="card board" id="grp-board">${boardHTML(members)}</section>
      ${cloud && prof.group ? `<section class="card feed" id="grp-feed">${feedHTML(members)}</section>` : ""}`;
    keepFocus(() => { el.innerHTML = html; });
    paintSync();
  }
  function pendingHTML(m) {
    if (m.id === prof.id) return `<div class="card pending"><b>This is your own progress link</b> (${m.set.size} solved).
      <button class="btn primary small" data-g="restore">Merge into this device</button> <button class="btn small ghost" data-g="dismiss">Dismiss</button></div>`;
    return `<div class="card pending">${avatar(m)} Add <b>${esc(m.name || "Anonymous")}</b> (ID ${fmtId(m.id)}, ${m.set.size} solved) to your board?
      <button class="btn primary small" data-g="accept">Add</button> <button class="btn small ghost" data-g="dismiss">Dismiss</button></div>`;
  }

  function addMember(m) {
    if (m.id === prof.id) return false;
    const i = prof.members.findIndex((x) => x.id === m.id);
    const rec = { id: m.id, name: m.name, bits: m.bits, t: m.t };
    if (i >= 0) prof.members[i] = (prof.members[i].t || 0) > m.t ? prof.members[i] : rec; else prof.members.push(rec);
    saveProf();
    return true;
  }
  const toast = (s) => (window.PYDSA_toast ? window.PYDSA_toast(s) : null);
  const copy = (txt, msg) => app().copyText(txt).then(() => toast(msg), () => { prompt("Copy this:", txt); });

  async function refreshCloud() {
    if (!cloudCfg()) return false;
    sync.status = ""; paintSync();
    const found = await cloudSync();
    try { await cloudGroup(); } catch (e) { failed(e); }
    repaint(); paintBadge();
    return found;
  }
  // forget what we knew about the online copy: another code, or another database
  const newStart = () => { prof.sent = null; sync.seen = sync.saved = ""; sync.cloudMembers = []; };
  async function signIn(code) {
    // one person, one line on the board: the ID this device had so far leaves its group
    const old = cloudCfg() && prof.sent ? { p_code: prof.code, p_name: prof.name, p_grp: "", p_bits: myBits(), p_solved: solvedCount() } : null;
    prof.code = code; myId = idOf(code); newStart(); saveProf(); paintChip(); render();
    toast(`Signed in as ${fmtId(prof.id)}`);
    if (!cloudCfg()) return;
    if (old) turn = turn.then(() => rpc("pydsa_save", old)).catch(() => { /* then the old line stays */ });
    if (!(await refreshCloud()) && sync.status === "ok") toast("There is no saved progress for this code yet. If you expected some, check the code.", { label: "OK", fn() {}, ms: 15000 });
  }
  // a code typed by hand: small letters, missing dashes, O for 0 and I or L for 1 (real codes have no I, L, O or U)
  const typedCode = (s) => { const t = String(s).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/^PYDS/, "").replace(/O/g, "0").replace(/[IL]/g, "1"); return `PYDS-${t.slice(0, 4)}-${t.slice(4, 8)}-${t.slice(8)}`; };

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-g]"); if (!b) return;
    const a = b.dataset.g;
    if (a === "toggle-code") { const c = document.getElementById("me-code"); c.classList.toggle("secret"); b.textContent = c.classList.contains("secret") ? "Show" : "Hide"; }
    if (a === "copy-code") copy(prof.code, "Access code copied. Keep it private.");
    if (a === "copy-link") copy(shareLink(), "Progress link copied");
    if (a === "copy-payload") copy("PYDSP-" + payload(), "Progress code copied");
    if (a === "add-payload") {
      const m = parsePayload(document.getElementById("add-payload").value);
      if (!m) { toast("That doesn't look like a progress link or code"); return; }
      if (m.id === prof.id) { m.set = bitsToSet(m.bits); pending = m; render(); return; }
      addMember(m); toast(`Added ${m.name || fmtId(m.id)}`); render();
    }
    if (a === "use-code") {
      const c = typedCode(document.getElementById("use-code").value);
      if (!validCode(c)) { toast("Access codes look like PYDS-XXXX-XXXX-XXXX"); return; }
      if (c === prof.code) { toast("That's already your code"); return; }
      if (!confirm(`Switch this device to ID ${fmtId(idOf(c))}? Progress already on this device is kept and merged.${cloudCfg() && prof.sent ? ` Your ID so far, ${fmtId(prof.id)}, leaves the board.` : ""}`)) return;
      signIn(c);
    }
    if (a === "join-group" || a === "leave-group") {
      prof.group = a === "leave-group" ? "" : document.getElementById("grp-name").value.trim().toLowerCase(); saveProf();
      sync.cloudMembers = []; render(); refreshCloud(); toast(prof.group ? `Joined group “${prof.group}”` : "Left the group");
    }
    if (a === "refresh") refreshCloud();
    if (a === "remove") { prof.members = prof.members.filter((m) => m.id !== b.dataset.id); sync.cloudMembers = sync.cloudMembers.filter((m) => m.id !== b.dataset.id); saveProf(); render(); }
    if (a === "accept" && pending) { addMember(pending); toast(`Added ${pending.name || fmtId(pending.id)}`); pending = null; render(); }
    if (a === "restore" && pending) { const n = mergeDone(pending.set); toast(`Merged: ${n} problem(s) added`); pending = null; render(); }
    if (a === "dismiss") { pending = null; render(); }
    if (a === "save-cloud") {
      const url = document.getElementById("cl-url").value.trim(), key = document.getElementById("cl-key").value.trim();
      if (!/^https:\/\/.+/.test(url) || key.length < 20) { toast("Enter the https URL and the publishable / anon key"); return; }
      prof.cloud = { url, key }; sync.off = false; newStart(); saveProf(); paintFoot(); render(); refreshCloud();
    }
    if (a === "clear-cloud") { prof.cloud = null; sync.off = false; newStart(); saveProf(); paintFoot(); render(); refreshCloud(); }
  });
  // Enter in a field does what the button next to it does
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing && e.target.matches && e.target.matches("#view-group .code-row input")) e.target.parentElement.querySelector("button").click();
  });
  document.addEventListener("change", (e) => {
    if (e.target.id === "me-share-page") { prof.sharePage = e.target.checked; saveProf(); ping(); }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "me-name") {
      prof.name = e.target.value.slice(0, 40); saveProf(); paintChip(); onProgress();
    }
  });

  /* #join/<payload> */
  function handleJoin(arg) {
    const m = parsePayload("#join/" + arg);
    if (!m) { toast("That progress link is broken"); return; }
    m.set = bitsToSet(m.bits);
    if (m.id !== prof.id && prof.members.some((x) => x.id === m.id)) { addMember(m); pending = null; toast(`Updated ${m.name || fmtId(m.id)}`); }
    else pending = m;
  }

  let pageTimer = null;
  // tell the group where you went, once you've stayed on a page for a few seconds
  function moved() { clearTimeout(pageTimer); pageTimer = setTimeout(ping, 4000); }
  function boot() {
    paintChip(); paintFoot();
    if (cloudCfg()) refreshCloud().then(() => ping());
    setInterval(() => tick(false), 10000);
    document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); else tick(true); });
    window.addEventListener("pagehide", leave);
    window.addEventListener("online", () => { sync.lastTry = 0; tick(true); });
    window.addEventListener("hashchange", moved);
  }

  window.PYDSA_GROUP = { render, onProgress, handleJoin, boot, moved, profile: () => prof, _tick: tick, _sha256: sha256hex, _idOf: idOf, _parse: parsePayload };
})();
