/* =========================================================================
   Step-through player: draws what a Python solution does, line by line.
   A trace (made by assets/py/harness.py) is a list of steps. Each step says
   which line ran, which variables changed, which cells it looked at, and has
   a note in plain words. This file replays the steps and draws the arrays,
   maps, stacks, linked lists, trees, grids, graphs… at every point.
   ========================================================================= */
(function (root) {
  "use strict";

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const md = (s) => esc(s).replace(/`([^`]+)`/g, (m, c) => `<code>${c.replace(/\*/g, "&#42;")}</code>`).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  const J = JSON.stringify;
  const isNode = (v) => !!v && v.$ === "n";
  const isNum = (v) => typeof v === "number";
  const items = (v) => (Array.isArray(v) ? v : v && (v.$ === "q" || v.$ === "t" || v.$ === "s") ? v.v : typeof v === "string" ? Array.from(v) : null);

  /* ---------------- values as text ---------------- */
  function txt(v, H, d = 0) {
    if (v === null || v === undefined) return "None";
    if (v === true) return "True";
    if (v === false) return "False";
    if (isNum(v)) return String(v);
    if (typeof v === "string") return `"${v}"`;
    if (d > 4) return "…";
    const list = (xs) => xs.map((x) => txt(x, H, d + 1)).join(", ");
    if (Array.isArray(v)) return `[${list(v)}]`;
    switch (v.$) {
      case "r": return v.r;
      case "t": return `(${list(v.v)}${v.v.length === 1 ? "," : ""})`;
      case "s": return v.v.length ? `{${list(v.v)}}` : "set()";
      case "q": return `[${list(v.v)}]`;
      case "d": return `{${v.v.map(([k, x]) => `${txt(k, H, d + 1)}: ${txt(x, H, d + 1)}`).join(", ")}}`;
      case "n": return H && H[v.id] ? txt(H[v.id][1], H, d + 1) : "node";
      case "o": return `${v.t}(…)`;
      default: return "…";
    }
  }
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  // inside a cell: no quotes around text, visible spaces
  function cellText(v, H, n = 14) {
    if (typeof v === "string") return v === "" ? '""' : v === " " ? "␣" : cut(v, n);
    return cut(txt(v, H), n);
  }

  /* ---------------- replay: the full state after every step ---------------- */
  function replay(tr) {
    if (tr._states) return tr._states;
    const out = [], calls = tr.calls || [];
    let frames = {}, heap = {}, text = "", f0 = 0, seq = 1, keys = {}, vals = {};
    const stackOf = (f) => { const s = []; let g = f; while (g != null && g >= 0) { s.unshift(g); g = calls[g] ? calls[g][0] : -1; } return s.length ? s : [f]; };
    tr.steps.forEach((s, i) => {
      const f = s.f == null ? f0 : s.f; f0 = f;
      const cur = Object.assign({}, frames[f]);
      (s.x || []).forEach((k) => delete cur[k]);
      Object.assign(cur, s.v || {});
      frames = Object.assign({}, frames, { [f]: cur });
      if (s.h) heap = Object.assign({}, heap, s.h);
      if (s.o) text += s.o;
      // give every list item an identity, so a swap or a pop can be animated
      Object.keys(s.v || {}).forEach((name) => {
        const xs = name[0] === "#" || name[0] === "@" ? null : items(cur[name]);
        if (!xs || xs.length > 400) return;
        const now = xs.map((x) => J(x));
        const r = track(vals[name] || [], keys[name] || [], now, () => seq++);
        if (r !== keys[name]) keys = Object.assign({}, keys, { [name]: r });
        vals = Object.assign({}, vals, { [name]: now });
      });
      out.push({ i, s, f, frames, heap, keys, stack: stackOf(f), text, op: s.op });
    });
    tr._states = out;
    return out;
  }
  function track(a, ka, b, fresh) {
    const n = b.length, o = a.length;
    if (n === o) {
      const d = [];
      for (let i = 0; i < n; i++) if (a[i] !== b[i]) d.push(i);
      if (!d.length) return ka;
      if (d.length === 2 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]) { const k = ka.slice(); k[d[0]] = ka[d[1]]; k[d[1]] = ka[d[0]]; return k; }
      const sa = a.slice().sort(), sb = b.slice().sort();
      if (d.length > 2 && sa.every((x, i) => x === sb[i])) {          // sorted or reversed in one go
        const pool = {}; a.forEach((x, i) => (pool[x] = pool[x] || []).push(ka[i]));
        return b.map((x) => pool[x].shift());
      }
      const k = ka.slice(); d.forEach((i) => (k[i] = fresh())); return k;
    }
    let p = 0; while (p < n && p < o && a[p] === b[p]) p++;
    let q = 0; while (q < n - p && q < o - p && a[o - 1 - q] === b[n - 1 - q]) q++;
    const k = ka.slice(0, p);
    for (let i = p; i < n - q; i++) k.push(fresh());
    return k.concat(ka.slice(o - q));
  }

  /* ---------------- looking things up in a state ---------------- */
  function get(S, name) {
    for (let k = S.stack.length - 1; k >= 0; k--) { const fr = S.frames[S.stack[k]]; if (fr && name in fr) return fr[name]; }
    return undefined;
  }
  function group(list) { const m = {}; (list || []).forEach(([n, ...ix]) => (m[n] = m[n] || []).push(ix)); return m; }

  /* ---------------- which structure gets which picture ---------------- */
  const GRIDISH = /^(grid|board|matrix|image|dp|memo|isConnected|table|dist2|seen2|visited2)$/;
  function survey(tr) {
    if (tr._survey) return tr._survey;
    const info = {}, order = [];
    replay(tr).forEach((S) => {
      const fr = S.frames[S.f];
      Object.keys(S.s.v || {}).forEach((n) => {
        if (n[0] === "#" || n[0] === "@") return;
        if (!info[n]) { info[n] = { t: new Set(), max: 0, first: S.i, sample: null }; order.push(n); }
        const v = fr[n], r = info[n];
        const note = (k) => r.t.add(k);
        if (v === null) note("null");
        else if (typeof v === "boolean" || isNum(v) || v.$ === "r") note("num");
        else if (typeof v === "string") { note("str"); r.max = Math.max(r.max, v.length); }
        else if (isNode(v)) note("node" + (S.heap[v.id] || ["?"])[0]);
        else if (v.$ === "d") note("dict");
        else if (v.$ === "s") note("set");
        else if (v.$ === "q") note("queue");
        else if (v.$ === "t") note("tuple");
        else if (v.$ === "o") note("obj");
        else if (Array.isArray(v)) {
          note("list");
          if (v.length && v.every((x) => Array.isArray(x))) { note("list2"); const w = v[0].length; if (w && v.length > 1 && v.every((x) => x.length === w)) note("rect"); }
          if (v.some(isNode)) note("refs");
          if (v.length >= r.max) r.sample = v;
          r.max = Math.max(r.max, v.length);
        }
      });
    });
    return (tr._survey = { info, order });
  }
  function kindFor(tr, name, forced) {
    if (forced) return forced;
    const { info } = survey(tr), r = info[name];
    if (!r) return "chip";
    const k = new Set(tr.kinds[name] || []), p = tr._ptr[name] || {};
    const has = (x) => r.t.has(x);
    if (has("nodeL")) return "llist";
    if (has("nodeT")) return "tree";
    if (has("nodeG")) return "gnodes";
    if (k.has("heap")) return "heap";
    if (has("queue")) return "queue";
    if (has("dict")) return "map";
    if (has("set")) return "set";
    if (has("rect") && (Object.values(p).includes(1) || GRIDISH.test(name.replace(/^self\./, "")))) return "grid";
    if (has("list")) {
      if ((k.has(".pop()") || /stack$/i.test(name)) && k.has(".append") && !Object.keys(p).length) return "stack";
      if (k.has(".pop") && k.has(".append") && !Object.keys(p).length) return "queue";
      return "arr";
    }
    if (has("str")) return Object.keys(p).length || tr._iter.has(name) ? "arr" : "chip";
    return "chip";
  }

  /* The list of things to draw: the author's view first, then everything else. */
  function planView(tr) {
    if (tr._plan) return tr._plan;
    tr._ptr = {};
    Object.entries(tr.ptrs || {}).forEach(([a, ps]) => (tr._ptr[a] = Object.fromEntries(ps)));
    tr._iter = new Set();
    replay(tr).forEach((S) => Object.entries(S.s.v || {}).forEach(([k, v]) => { if (k[0] === "@" && v) tr._iter.add(v[0]); }));
    const { info, order } = survey(tr);
    const out = [], used = new Set(), groups = {};
    let only = false;
    const push = (name, it, k) => {
      const kind = kindFor(tr, name, it.as === "list" ? "llist" : it.as === "row" ? "arr" : it.as);
      used.add(name);
      if (it.hide) return;
      if (kind === "chip") return;
      if (kind === "llist" || kind === "tree" || kind === "gnodes") {     // one shared picture for all of them
        if (!groups[kind]) { groups[kind] = { kind, name, names: [], it, k }; out.push(groups[kind]); }
        groups[kind].names.push(name);
        return;
      }
      out.push({ kind, name, it, k });
    };
    (tr.view || []).forEach((it, k) => {
      if (it.only) { only = true; return; }
      if (it.calls) { out.push({ kind: "calls", it, k }); return; }
      if (it.calc) { out.push({ kind: "calc", name: it.calc, it, k }); return; }
      if (it.range) { out.push({ kind: "range", name: it.range, it, k }); return; }
      if (info[it.var]) push(it.var, it, k);
    });
    const rank = { arr: 0, grid: 0, llist: 0, tree: 0, gnodes: 0, map: 1, set: 1, stack: 1, queue: 1, heap: 1 };
    if (!only) order.filter((n) => !used.has(n)).map((n, i) => [n, rank[kindFor(tr, n)] || 0, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).forEach(([n]) => push(n, {}, -1));
    // node variables always share the picture of their structure
    order.forEach((n) => { const k = kindFor(tr, n); if (groups[k] && !groups[k].names.includes(n)) groups[k].names.push(n); });
    tr._plan = { list: out, only, used };
    return tr._plan;
  }

  /* ---------------- pointers: which variables point into this array ---------------- */
  function pointers(tr, S, it, name, dim = 0) {
    const out = [];
    const dyn = it && it.ptr === true ? get(S, `#${it._k}.ptr`) : null;
    if (dyn && dyn.$ === "d") { dyn.v.forEach(([n, v]) => { if (isNum(v)) out.push([n, v]); }); }
    else {
      const names = it && Array.isArray(it.ptr) ? it.ptr : Object.entries(tr._ptr[name] || {}).filter(([, d]) => d === dim).map(([n]) => n);
      const fr = S.frames[S.f] || {};
      names.forEach((n) => { const v = n in fr ? fr[n] : get(S, n); if (isNum(v)) out.push([n, v]); });
    }
    if (dim === 0) {
      const fr = S.frames[S.f] || {};
      Object.entries(fr).forEach(([k, v]) => { if (k[0] === "@" && v && v[0] === name) out.push([k.slice(1), v[1]]); });
    }
    return out;
  }
  function range(S, it, key, n) {
    if (!it || !it[key]) return null;
    const v = get(S, `#${it._k}.${key}`);
    if (!v || !Array.isArray(v)) return null;
    let [a, b] = v;
    if (b === null) b = n;
    if (!isNum(a) || !isNum(b)) return null;
    return [Math.max(0, a), Math.min(n, b)];
  }
  function touchedSet(list, n) {
    const s = new Set();
    (list || []).forEach((ix) => { const a = ix[0]; if (a && a.$ === "sl") for (let i = a.v[0]; i < a.v[1]; i++) s.add(i); else if (isNum(a)) s.add(a); });
    return s;
  }

  /* =====================================================================
     Pictures. Each returns HTML for one structure.
     ===================================================================== */
  const card = (title, body, opts = {}) => `<figure class="dv ${opts.cls || ""}"><figcaption>${title}${opts.sub ? ` <span>${opts.sub}</span>` : ""}</figcaption><div class="dv-scroll" data-s="${esc(opts.s || title)}">${body}</div></figure>`;
  // a picture that is wider than its place: reachable with Tab, and then the arrow keys scroll it
  const reach = (root) => root.querySelectorAll(".dv-scroll, .vt-wrap").forEach((x) => {
    if (x.scrollWidth > x.clientWidth + 4) { x.tabIndex = 0; x.setAttribute("role", "group"); x.setAttribute("aria-label", "Wide picture, scrolls sideways"); }
    else if (x.tabIndex === 0) ["tabindex", "role", "aria-label"].forEach((a) => x.removeAttribute(a));
  });
  const cap = (name, it) => `<code>${esc((it && it.label) || name)}</code>`;

  function drawArr(C, e) {
    const { S, P, tr } = C, { name, it } = e;
    const v = get(S, name);
    if (v === undefined || v === null) return "";
    const xs = items(v);
    if (!xs) return "";
    const n = xs.length, str = typeof v === "string";
    const old = P ? items(get(P, name)) : null;
    const keys = S.keys[name] || [];
    const rd = touchedSet(C.R[name], n), wr = touchedSet(C.W[name], n);
    const win = range(S, it, "win", n), done = range(S, it, "done", n);
    const pts = {}; let lo = 0, hi = n - 1;
    const g = (tr._ghost = tr._ghost || {})[name] || (tr._ghost[name] = ghosts(tr, e));
    if (g.start) lo = -1;
    if (g.end) hi = n;
    pointers(tr, S, it, name).forEach(([p, i]) => { if (i >= lo && i <= hi) (pts[i] = pts[i] || []).push(p); });
    const bars = it.as === "bars";
    const max = bars ? Math.max(1, ...xs.filter(isNum)) : 0;
    const level = bars && it.level ? get(S, `#${it._k}.level`) : null;
    const hot = it.hot ? get(S, `#${it._k}.hot`) : null;
    const hots = new Set(isNum(hot) ? [hot] : items(hot) || []);
    const cols = [];
    for (let i = lo; i <= hi; i++) {
      const tags = (pts[i] || []).map((p) => `<span class="dv-p" data-k="p:${esc(name)}:${esc(p)}">${esc(p)}</span>`).join("");
      if (i < 0 || i >= n) { cols.push(`<div class="dv-col ghost"><span class="dv-ix">${i < 0 ? "-1" : i}</span><span class="dv-c">&nbsp;</span><span class="dv-ps">${tags}</span></div>`); continue; }
      const x = xs[i], ch = old && P && (old.length <= i || J(old[i]) !== J(x)) && (old.length !== n || J(old[i]) !== J(x));
      const cls = ["dv-c", rd.has(i) && "rd", (wr.has(i) || (ch && C.changed(name))) && "wr", tags && "at", hots.has(i) && "hot", x === null && "nul"].filter(Boolean).join(" ");
      const col = ["dv-col", win && level === null && i >= win[0] && i < win[1] && "in", win && i === win[0] && "in0", win && i === win[1] - 1 && "in1", done && i >= done[0] && i < done[1] && "dn"].filter(Boolean).join(" ");
      const body = bars
        ? `<span class="dv-barbox">${level !== null && isNum(level) && win && i >= win[0] && i < win[1] ? `<i class="dv-fill" style="height:${Math.max(0, 100 * level / max)}%"></i>` : ""}<span class="${cls} dv-bar" data-k="${esc(name)}:${keys[i] || i}" style="height:${isNum(x) ? Math.max(3, 100 * x / max) : 3}%"></span></span><span class="dv-bv">${esc(cellText(x, S.heap))}</span>`
        : `<span class="${cls}" data-k="${esc(name)}:${keys[i] || i}">${it.as === "sieve" ? i : esc(cellText(x, S.heap, 18))}</span>`;
      cols.push(`<div class="${col}">${it.noidx ? "" : `<span class="dv-ix">${it.labels === "az" ? String.fromCharCode(97 + i) : i}</span>`}${body}<span class="dv-ps">${tags}</span></div>`);
    }
    const sub = str ? "" : n ? "" : "empty";
    return card(cap(name, it), `<div class="dv-arr ${bars ? "bars" : ""} ${str ? "chars" : ""} ${g.any ? "" : "noptr"}">${cols.join("") || '<span class="dv-empty">[ ]</span>'}</div>`, { sub, s: name, cls: it.wrap || n > 26 ? "wrap" : "" });
  }
  // does any pointer ever run off either end? (keeps the layout from jumping)
  function ghosts(tr, e) {
    const g = { start: false, end: false, any: false };
    replay(tr).forEach((S) => {
      const xs = items(get(S, e.name)); if (!xs) return;
      pointers(tr, S, e.it, e.name).forEach(([, i]) => { g.any = true; if (i === -1) g.start = true; if (i === xs.length) g.end = true; });
    });
    return g;
  }

  // a row of possible answers (binary search on the answer)
  function drawRange(C, e) {
    const { S, tr } = C, { it, name } = e, k = "#" + e.k + ".";
    const a = get(S, k + "from"), b = get(S, k + "to");
    if (!isNum(a) || !isNum(b) || b < a) return "";
    const pts = {}; pointers(tr, S, it, "").forEach(([p, i]) => (pts[i] = pts[i] || []).push(p));
    const w = get(S, k + "win"), inn = (i) => Array.isArray(w) && i >= w[0] && i < w[1];
    const list = []; for (let i = a; i <= Math.min(b, a + 59); i++) list.push(i);
    const cols = list.map((i) => `<div class="dv-col ${inn(i) ? "in" : ""} ${inn(i) && !inn(i - 1) ? "in0" : ""} ${inn(i) && !inn(i + 1) ? "in1" : ""}"><span class="dv-c ${pts[i] ? "at" : ""} ${Array.isArray(w) && !inn(i) ? "nul" : ""}">${i}</span><span class="dv-ps">${(pts[i] || []).map((p) => `<span class="dv-p" data-k="r:${esc(p)}">${esc(p)}</span>`).join("")}</span></div>`);
    return card(esc(name), `<div class="dv-arr">${cols.join("")}</div>`, { s: name, cls: list.length > 26 ? "wrap" : "" });
  }

  function drawSieve(C, e) {
    const { S, P } = C, v = get(S, e.name);
    if (!Array.isArray(v)) return "";
    const old = P ? get(P, e.name) : null;
    const pts = {}; pointers(C.tr, S, e.it, e.name).forEach(([p, i]) => (pts[i] = pts[i] || []).push(p));
    const rd = touchedSet(C.R[e.name], v.length), wr = touchedSet(C.W[e.name], v.length);
    const cells = v.map((x, i) => `<span class="dv-sv ${x ? "yes" : "no"} ${rd.has(i) ? "rd" : ""} ${wr.has(i) || (Array.isArray(old) && old[i] !== x) ? "wr" : ""}">${i}${pts[i] ? `<em>${esc(pts[i].join(" "))}</em>` : ""}</span>`).join("");
    return card(cap(e.name, e.it), `<div class="dv-sieve ${e.it.yes ? "plain" : ""}">${cells}</div>`, { s: e.name, sub: `green = ${esc((e.it.yes || "still thought prime").replace(/_/g, " "))}` });
  }

  const PAL = {};
  function drawGrid(C, e) {
    const { S, P, tr } = C, { name, it } = e;
    const v = get(S, name);
    if (!Array.isArray(v) || !v.length) return Array.isArray(v) ? card(cap(name, it), '<span class="dv-empty">[ ]</span>', { s: name }) : "";
    if (!Array.isArray(items(v[0]))) return drawArr(C, e);
    const old = P ? get(P, name) : null;
    const pal = {}; (it.pal || "").split(",").filter(Boolean).forEach((x) => { const [k, c] = x.split(":"); pal[k] = c; });
    const lab = (src, i) => { const s = src && get(S, src); if (typeof s !== "string" && !Array.isArray(s)) return null; const xs = items(s); return i === 0 ? (it.first || "∅") : xs[i - 1] === undefined ? "" : cellText(xs[i - 1], S.heap, 6); };
    const W = Math.max(...v.map((r) => (items(r) || []).length));
    const rp = pointers(tr, S, it, name, 0), cp = pointers(tr, S, it, name, 1);
    const pairs = rp.map((r, i) => (cp[i] ? [r[1], cp[i][1]] : null)).filter(Boolean);
    const rd = C.R[name] || [], wr = C.W[name] || [];
    const hit = (list, r, c) => list.some((ix) => (ix.length === 1 && ix[0] === r) || (ix[0] === r && (ix[1] === c || (ix[1] && ix[1].$ === "sl" && c >= ix[1].v[0] && c < ix[1].v[1]))));
    const setOf = (nm) => { const s = new Set(); (items(get(S, nm)) || []).forEach((x) => { const a = items(x); if (a && a.length >= 2) s.add(a[0] + "," + a[1]); }); return s; };
    const vis = it.vis ? setOf(it.vis) : null, q = it.q ? setOf(it.q) : null;
    const hdr = it.rows || it.cols || it.as === "dp" || it.idx;
    const rl = (r) => (it.rows ? lab(it.rows, r) : null);
    const cl = (c) => (it.cols ? lab(it.cols, c) : null);
    const inR = new Set(rp.map((x) => x[1])), inC = new Set(cp.map((x) => x[1]));
    let html = `<div class="dv-grid ${it.as === "dp" ? "dp" : ""}" style="grid-template-columns:${hdr ? "auto " : ""}repeat(${W}, minmax(var(--gc, 32px), auto))">`;
    if (hdr) html += `<span class="dv-gh"></span>` + Array.from({ length: W }, (_, c) => `<span class="dv-gh ${inC.has(c) ? "on" : ""}">${cl(c) !== null ? `<b>${esc(cl(c))}</b>` : ""}<small>${c}</small></span>`).join("");
    v.forEach((row, r) => {
      const xs = items(row) || [];
      if (hdr) html += `<span class="dv-gh ${inR.has(r) ? "on" : ""}">${rl(r) !== null ? `<b>${esc(rl(r))}</b>` : ""}<small>${r}</small></span>`;
      for (let c = 0; c < W; c++) {
        const x = xs[c], o = old && old[r] && items(old[r]) ? items(old[r])[c] : undefined;
        const k = r + "," + c;
        const cls = ["dv-g", pal[String(x)] && "gv-" + pal[String(x)], hit(rd, r, c) && "rd", (hit(wr, r, c) || (old && J(o) !== J(x) && C.changed(name))) && "wr",
          pairs[0] && pairs[0][0] === r && pairs[0][1] === c && "cur", pairs[1] && pairs[1][0] === r && pairs[1][1] === c && "nb",
          vis && vis.has(k) && "vis", q && q.has(k) && "inq", (x === null || x === undefined) && "nul"].filter(Boolean).join(" ");
        html += `<span class="${cls}">${x === undefined ? "" : esc(cellText(x, S.heap, 8))}</span>`;
      }
    });
    return card(cap(name, it), html + "</div>", { s: name });
  }

  function drawMap(C, e) {
    const { S, P } = C, { name, it } = e;
    const v = get(S, name);
    if (!v || v.$ !== "d") return "";
    const old = P ? get(P, name) : null, was = new Map(old && old.$ === "d" ? old.v.map(([k, x]) => [J(k), J(x)]) : []);
    const rd = new Set((C.R[name] || []).map((ix) => J(ix[0]))), wr = new Set((C.W[name] || []).map((ix) => J(ix[0])));
    const look = new Map(C.Q.filter((q) => q[0] === name).map((q) => [J(q[1]), q[2]]));
    const has = new Set(v.v.map(([k]) => J(k)));
    let cells = v.v.map(([k, x]) => {
      const jk = J(k), ch = !!P && C.changed(name) && was.get(jk) !== J(x);
      const cls = ["dv-kv", rd.has(jk) && "rd", look.has(jk) && "hit", (wr.has(jk) || ch) && "wr"].filter(Boolean).join(" ");
      return `<span class="${cls}" data-k="${esc(name + ":" + jk)}"><b>${esc(cellText(k, S.heap, 18))}</b><i>${esc(cellText(x, S.heap, 34))}</i></span>`;
    }).join("");
    look.forEach((_, jk) => { if (!has.has(jk)) cells += `<span class="dv-kv miss"><b>${esc(cellText(JSON.parse(jk), S.heap, 18))}</b><i>not here</i></span>`; });
    return card(cap(name, it), `<div class="dv-map">${cells || '<span class="dv-empty">{ } empty</span>'}</div>`, { s: name, sub: "key → value", cls: "wrap" });
  }

  function drawSet(C, e) {
    const { S, P } = C, { name, it } = e;
    const v = get(S, name);
    if (!v || v.$ !== "s") return "";
    const was = new Set((P && items(get(P, name)) ? items(get(P, name)) : []).map((x) => J(x)));
    const look = new Map(C.Q.filter((q) => q[0] === name).map((q) => [J(q[1]), q[2]]));
    let cells = v.v.map((x) => { const j = J(x); return `<span class="dv-tag ${look.has(j) ? "hit" : ""} ${P && C.changed(name) && !was.has(j) ? "wr" : ""}" data-k="${esc(name + ":" + j)}">${esc(cellText(x, S.heap, 16))}</span>`; }).join("");
    look.forEach((ok, j) => { if (!ok) cells += `<span class="dv-tag miss">${esc(cellText(JSON.parse(j), S.heap, 16))} not here</span>`; });
    return card(cap(name, it), `<div class="dv-map">${cells || '<span class="dv-empty">{ } empty</span>'}</div>`, { s: name, sub: "set", cls: "wrap" });
  }

  // stack / queue items: with of=nums an index also shows the value it stands for
  function itemText(C, it, x) {
    const s = cellText(x, C.S.heap, 22);
    if (!it.of || !isNum(x)) return esc(s);
    const xs = items(get(C.S, it.of));
    return xs && xs[x] !== undefined ? `<small>${x}:</small> ${esc(cellText(xs[x], C.S.heap))}` : esc(s);
  }
  function drawStack(C, e) {
    const { S, P } = C, { name, it } = e;
    const v = get(S, name); const xs = items(v);
    if (!xs) return "";
    const old = P ? items(get(P, name)) : null, keys = S.keys[name] || [];
    const popped = old && C.changed(name) && old.length > xs.length ? old.slice(xs.length) : [];
    const rd = touchedSet(C.R[name], xs.length);
    const rows = xs.map((x, i) => `<span class="dv-s ${i === xs.length - 1 ? "top" : ""} ${rd.has(i) ? "rd" : ""} ${old && C.changed(name) && (old.length <= i || J(old[i]) !== J(x)) ? "wr" : ""}" data-k="${esc(name)}:${keys[i] || i}">${itemText(C, it, x)}</span>`).reverse();
    popped.slice(0, 2).forEach((x) => rows.unshift(`<span class="dv-s gone">${itemText(C, it, x)}</span>`));
    return card(cap(name, it), `<div class="dv-stack">${rows.join("") || '<span class="dv-empty">empty</span>'}</div>`, { s: name, sub: xs.length ? "top first" : "stack" });
  }
  function drawQueue(C, e) {
    const { S, P } = C, { name, it } = e;
    const xs = items(get(S, name));
    if (!xs) return "";
    const old = P ? items(get(P, name)) : null, keys = S.keys[name] || [];
    const oldK = P ? P.keys[name] || [] : [];
    const rd = touchedSet(C.R[name], xs.length);
    const cells = xs.map((x, i) => `<span class="dv-q ${rd.has(i) ? "rd" : ""} ${old && C.changed(name) && !oldK.includes(keys[i]) ? "wr" : ""}" data-k="${esc(name)}:${keys[i] || i}">${itemText(C, it, x)}</span>`);
    return card(cap(name, it), `<div class="dv-queue"><small>front</small>${cells.join("") || '<span class="dv-empty">empty</span>'}<small>back</small></div>`, { s: name });
  }

  /* ---- words under each other, with one column highlighted ---- */
  function drawWords(C, e) {
    const { S } = C, xs = items(get(S, e.name));
    if (!xs) return "";
    const col = e.it.col ? get(S, e.it.col) : undefined, at = {};
    pointers(C.tr, S, e.it, e.name).forEach(([p, i]) => (at[i] = at[i] || []).push(p));
    const rows = xs.map((w, i) => {
      const cs = Array.from(typeof w === "string" ? w : cellText(w, S.heap));
      return `<div class="dv-word">${cs.map((c, k) => `<span class="dv-c ${isNum(col) && k < col ? "ok" : ""} ${k === col ? (at[i] || i === 0 ? "rd" : "hot") : ""}">${esc(c)}</span>`).join("")}${isNum(col) && col >= cs.length ? `<span class="dv-c nul ${at[i] ? "rd" : ""}">&nbsp;</span>` : ""}${!cs.length && !isNum(col) ? '<span class="dv-empty">""</span>' : ""}${(at[i] || []).map((p) => `<span class="dv-p">${esc(p)}</span>`).join("")}</div>`;
    }).join("");
    return card(cap(e.name, e.it), `<div class="dv-words">${rows}</div>`, { s: e.name });
  }

  /* ---- intervals on a number line ---- */
  function drawLines(C, e) {
    const { S, P, tr } = C, { name, it } = e;
    const v = get(S, name);
    if (!Array.isArray(v)) return "";
    const rows = v.length && !Array.isArray(items(v[0])) ? [v] : v;
    // one scale for every interval picture in this trace
    if (!tr._scale) {
      let lo = Infinity, hi = -Infinity;
      replay(tr).forEach((X) => planView(tr).list.filter((x) => x.kind === "lines").forEach((x) => { const w = get(X, x.name); (Array.isArray(w) ? (Array.isArray(w[0]) ? w : [w]) : []).forEach((r) => (items(r) || []).forEach((n) => { if (isNum(n)) { lo = Math.min(lo, n); hi = Math.max(hi, n); } })); }));
      tr._scale = [lo, Math.max(hi, lo + 1)];
    }
    const [lo, hi] = tr._scale, X = (x) => 3 + 82 * (x - lo) / (hi - lo);
    const old = P ? get(P, name) : null;
    const pts = {}; pointers(tr, S, it, name).forEach(([p, i]) => (pts[i] = pts[i] || []).push(p));
    const rd = touchedSet(C.R[name], rows.length);
    const html = rows.map((r, i) => {
      const [a, b] = items(r) || [];
      if (!isNum(a) || !isNum(b)) return "";
      const ch = P && C.changed(name) && J((old || [])[i]) !== J(r);
      return `<div class="dv-iv"><span class="bar ${pts[i] ? "at" : ""} ${rd.has(i) ? "rd" : ""} ${ch ? "wr" : ""}" style="left:${X(a)}%;width:${Math.max(1.5, X(b) - X(a))}%"><em>${a}–${b}</em></span>${pts[i] ? `<span class="dv-ivp">${esc(pts[i].join(" "))}</span>` : ""}</div>`;
    }).join("");
    const ticks = []; const step = Math.max(1, Math.ceil((hi - lo) / 12));
    for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(`<span style="left:${X(t)}%">${t}</span>`);
    return card(cap(name, it), `<div class="dv-lines">${html || '<span class="dv-empty">[ ]</span>'}<div class="dv-ticks">${ticks.join("")}</div></div>`, { s: name, cls: "wide" });
  }

  /* ---- bits ---- */
  function drawBits(C, e) {
    const { S, P } = C, names = [e.name].concat((e.it.also || "").split(",").filter(Boolean));
    const w = +(e.it.width || 6);
    const rows = names.map((n) => {
      const x = get(S, n), o = P ? get(P, n) : undefined;
      if (!isNum(x)) return "";
      const bit = (v, i) => (isNum(v) ? Math.floor((v < 0 ? v + 2 ** 32 : v) / 2 ** i) % 2 : null);
      const cells = Array.from({ length: w }, (_, k) => { const i = w - 1 - k, b = bit(x, i); return `<span class="dv-b ${b ? "one" : ""} ${isNum(o) && bit(o, i) !== b ? "wr" : ""}">${b}</span>`; }).join("");
      return `<div class="dv-bits"><code>${esc(n)}</code><b>${x}</b>${cells}</div>`;
    }).join("");
    return rows ? card("in binary", rows, { s: "bits" }) : "";
  }

  /* =====================================================================
     SVG pictures: linked lists, trees, graphs, heaps, recursion trees
     ===================================================================== */
  const wOf = (s, px = 7.4, pad = 16) => Math.max(px < 6.5 ? 20 : 30, s.length * px + pad);
  // `words`: what the picture shows, for screen readers
  const svg = (w, h, body, C, words) => {
    if (C) C.add(0, 0, w, h);
    const b = (C && C.room) || [0, 0, w, h], x = Math.floor(b[0]), y = Math.floor(b[1]), W = Math.ceil(b[2]) - x, H = Math.ceil(b[3]) - y;
    return `<svg class="dv-svg" viewBox="${x} ${y} ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(cut(words || "Picture", 600))}">${body}</svg>`;
  };
  const listed = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const tagWords = (at, S) => Object.keys(at).filter((id) => S.heap[id]).map((id) => ` ${listed(at[id])} at ${cellText(S.heap[id][1], S.heap)}.`).join("");
  /* Long names, return values and the ∅ of a missing child can stick out of a picture. So the first time something
     is drawn, every step of the run is tried to see how much room it takes: C.add(x, y, w, h) reports a part.
     Nothing gets cut off, and the picture keeps its size from step to step. */
  const fitted = (fn) => (C, e) => {
    const F = (C.tr._room = C.tr._room || {}), key = `${e.kind} ${e.name} ${e.names || ""}`;
    if (!F[key]) {
      const b = F[key] = [0, 0, 0, 0];
      const add = (x, y, w, h) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x + w); b[3] = Math.max(b[3], y + h); };
      replay(C.tr).forEach((S, i) => { try { fn(Object.assign(stepOf(C.tr, i), { add }), e); } catch (err) { if (root.PYDSA_DEBUG) throw err; } });
    }
    return fn(Object.assign({}, C, { add() {}, room: F[key] }), e);
  };
  // the blue name tags above a node with its centre at (x, y)
  const nameTags = (C, names, x, y, up, gap = 16, most = 16) => (names || []).map((n, i) => {
    const t = cut(n, most), w = wOf(t, 6.6, 10); C.add(x - w / 2 - 2, y - up - gap * i - 2, w + 4, 19);
    return `<g transform="translate(${-w / 2},${-up - gap * i})"><g class="dv-tagg" data-k="v:${esc(n)}">${t === n ? "" : `<title>${esc(n)}</title>`}<rect width="${w}" height="15" rx="4"/><text x="${w / 2}" y="11.5">${esc(t)}</text></g></g>`;
  }).join("");
  const arrowDefs = `<defs><marker id="dvA" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" class="ah"/></marker><marker id="dvB" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" class="ah new"/></marker></defs>`;

  function nodeTags(S, names) {       // node id -> variable names pointing at it
    const at = {}, none = [];
    const fr = S.frames[S.f] || {};
    names.forEach((n) => {
      const v = n in fr ? fr[n] : S.stack.length > 1 && n.startsWith("self.") ? undefined : undefined;
      if (v === undefined) return;
      if (isNode(v)) (at[v.id] = at[v.id] || []).push(n);
      else if (v === null) none.push(n);
    });
    return { at, none };
  }

  /* ---- linked lists: every node keeps its place, only the arrows move ---- */
  function listSlots(tr) {
    if (tr._slots) return tr._slots;
    const at = {}, used = {}, SS = replay(tr);
    let rows = 0;
    const free = (r, c) => !used[r + "," + c];
    const put = (id, r, c) => { at[id] = [r, c]; used[r + "," + c] = id; };
    const laterParent = (id, i) => {
      for (let k = i; k < SS.length; k++) { const h = SS[k].s.h; if (h) for (const j in h) if (h[j][0] === "L" && h[j][2] === id && at[j]) return at[j]; }
      return null;
    };
    const laterChild = (id, i) => {      // a dummy node goes to the left of the node it will point at
      for (let k = i; k < SS.length; k++) { const h = SS[k].s.h; if (h && h[id] && h[id][2] !== null) return at[h[id][2]] || null; }
      return null;
    };
    SS.forEach((S, i) => {
      const seen = [];
      const visit = (v) => { if (isNode(v)) seen.push(v.id); else { const xs = v && typeof v === "object" ? items(v) : null; if (xs) xs.forEach(visit); } };
      if (!S.s.v && !S.s.h) return;
      Object.entries(S.frames[S.f]).forEach(([k, v]) => { if (k[0] !== "#") visit(v); });
      seen.forEach((id) => {
        let cur = id, prev = null;
        const guard = new Set();
        while (cur !== null && cur !== undefined && !guard.has(cur)) {
          guard.add(cur);
          const rec = S.heap[cur];
          if (!rec || rec[0] !== "L") break;
          if (!at[cur]) {
            const nx = rec[2] !== null ? at[rec[2]] : laterChild(cur, i), par = prev !== null ? at[prev] : laterParent(cur, i);
            if (par && free(par[0], par[1] + 1)) put(cur, par[0], par[1] + 1);
            else if (nx && free(nx[0], nx[1] - 1)) put(cur, nx[0], nx[1] - 1);
            else put(cur, rows, 0);
            rows = Math.max(rows, at[cur][0] + 1);
          }
          prev = cur; cur = rec[2];
        }
      });
    });
    const cs = Object.values(at).map((x) => x[1]), c0 = Math.min(0, ...cs);
    Object.values(at).forEach((x) => (x[1] -= c0));
    let tags = 1;
    SS.forEach((S) => { const t = nodeTags(S, Object.keys(S.frames[S.f]).filter((k) => k[0] !== "#" && k[0] !== "@")).at; Object.values(t).forEach((x) => (tags = Math.max(tags, x.length))); });
    return (tr._slots = { at, rows, cols: Math.max(1, ...Object.values(at).map((x) => x[1] + 1)), tags });
  }
  function drawLists(C, e) {
    const { S, tr } = C, L = listSlots(tr);
    const { at, none } = nodeTags(S, e.names);
    const W = 58, G = 34, HH = 32, top = 8 + L.tags * 17, rowH = top + HH + 26;
    const pos = (id) => { const p = L.at[id]; return p ? [6 + p[1] * (W + G), p[0] * rowH + top] : null; };
    const ids = Object.keys(L.at).filter((id) => S.heap[id]);
    if (!ids.length) return none.length ? "" : "";
    const reach = new Set();
    Object.values(S.frames).forEach((fr, k) => { void k; Object.entries(fr).forEach(([n, v]) => { if (n[0] === "#") return; const go = (x, d) => { if (!isNode(x)) { if (x && typeof x === "object" && d < 3) (items(x) || []).forEach((y) => go(y, d + 1)); return; } let c = x.id; while (c !== null && c !== undefined && !reach.has(+c)) { reach.add(+c); c = S.heap[c] ? S.heap[c][2] : null; } }; go(v, 0); }); });
    const ret = S.s.k === "r" && S.i === replay(tr).length - 1 ? S.s.rv : null;
    const chain = new Set(); { let c = isNode(ret) ? ret.id : null; while (c !== null && c !== undefined && !chain.has(+c)) { chain.add(+c); c = S.heap[c] ? S.heap[c][2] : null; } }
    const newH = S.i > 0 ? S.s.h || {} : {};
    let lines = "", nodes = "";
    ids.forEach((id) => {
      const rec = S.heap[id], [x, y] = pos(id), nx = rec[2];
      const fresh = newH[id] ? " new" : "";
      const dim = !reach.has(+id) ? " dim" : "";
      if (nx !== null && L.at[nx]) {
        const [x2, y2] = pos(nx), sx = x + W - 9, sy = y + HH / 2;
        let d;
        if (y2 === y && x2 > x && x2 - x < W + G + 1) d = `M${sx} ${sy}L${x2 - 1} ${sy}`;
        else if (y2 === y && x2 < x && x - x2 < W + G + 1) d = `M${sx} ${sy + 6}C${sx} ${y + HH + 16} ${x2 + W / 2} ${y + HH + 16} ${x2 + W / 2 - 4} ${y + HH + 1}`;
        else if (y2 === y) { const k = y + HH + 20; d = `M${sx} ${sy + 6}C${sx} ${k + 4} ${x2 + W / 2} ${k + 4} ${x2 + W / 2 - 4} ${y + HH + 1}`; }
        else if (y2 > y) d = `M${sx} ${sy}C${sx + 26} ${sy + 20} ${x2 + 6} ${y2 - 40} ${x2 + 6} ${y2 - 1}`;
        else d = `M${sx} ${sy}C${sx + 26} ${sy - 20} ${x2 + W / 2} ${y2 + HH + 34} ${x2 + W / 2} ${y2 + HH + 1}`;
        lines += `<path d="${d}" class="ln${fresh}${dim}" marker-end="url(#${fresh ? "dvB" : "dvA"})"/>`;
      }
      const tags = at[id] ? `<g transform="translate(${W / 2},0)">${nameTags(C, at[id], x + W / 2, y, 19, 17, 12)}</g>` : "";
      nodes += `<g transform="translate(${x},${y})"><g class="nd${at[id] ? " at" : ""}${dim}${chain.has(+id) ? " done" : ""}${newH[id] ? " new" : ""}" data-k="n:${id}"><rect width="${W}" height="${HH}" rx="7"/><path d="M${W - 19} 0V${HH}" class="sep"/><text x="${(W - 19) / 2}" y="${HH / 2 + 4.5}">${esc(cellText(rec[1], S.heap, 5))}</text>${nx === null ? `<text class="nil" x="${W - 9.5}" y="${HH / 2 + 4.5}">∅</text>` : `<circle cx="${W - 9.5}" cy="${HH / 2}" r="2.6" class="dot"/>`}</g>${tags}</g>`;
    });
    const w = L.cols * (W + G) - G + 14, h = L.rows * rowH + 4;
    const led = new Set(ids.map((id) => String(S.heap[id][2]))), read = new Set(), val = (id) => cellText(S.heap[id][1], S.heap, 12);
    const chains = ids.filter((id) => !led.has(id)).concat(ids).map((id) => {
      const xs = []; let c = id;
      while (c !== null && S.heap[c] && !read.has(String(c))) { read.add(String(c)); xs.push(val(c)); c = S.heap[c][2]; }
      return xs.length ? xs.join(" → ") + (c === null ? " → None" : S.heap[c] ? ` → back to ${val(c)}` : "") : "";
    }).filter(Boolean);
    const nul = none.length ? `<div class="dv-none">${none.map((n) => `<span><code>${esc(n)}</code> = None</span>`).join("")}</div>` : "";
    return card("linked list", svg(w, h, arrowDefs + lines + nodes, C, `${chains.length > 1 ? "Linked lists" : "Linked list"}: ${chains.join("; ")}.${tagWords(at, S)}`) + nul, { s: "llist", sub: "∅ = next is None", cls: "wide" });
  }

  /* ---- binary trees ---- */
  function treeLayout(heap, roots) {
    const at = {}; let x = 0, depth = 0;
    roots.forEach((r, k) => {
      if (k) x += 0.9;
      const go = (id, d) => {
        if (id === null || id === undefined || at[id] || !heap[id]) return;
        at[id] = [0, d];
        depth = Math.max(depth, d);
        go(heap[id][2], d + 1); at[id][0] = x++; go(heap[id][3], d + 1);
      };
      go(r, 0);
    });
    return { at, w: x, d: depth };
  }
  function drawTree(C, e) {
    const { S, tr } = C, SS = replay(tr);
    const ids = Object.keys(S.heap).filter((id) => S.heap[id][0] === "T");
    const { at: tags, none } = nodeTags(S, e.names);
    if (!ids.length) return none.length ? card("tree", `<span class="dv-empty">${none.map((n) => `${esc(n)} = None`).join(", ")}</span>`, { s: "tree" }) : "";
    const kids = new Set(); ids.forEach((id) => { const r = S.heap[id]; if (r[2] !== null) kids.add(String(r[2])); if (r[3] !== null) kids.add(String(r[3])); });
    const roots = ids.filter((id) => !kids.has(id));
    const T = treeLayout(S.heap, roots);
    const DX = Math.max(34, Math.min(46, 520 / Math.max(8, T.w))), DY = 56, R = 17, X = (id) => 24 + T.at[id][0] * DX, Y = (id) => 38 + T.at[id][1] * DY;
    // who is on the call stack, what each finished call returned
    const calls = tr.calls || [], first = (f) => { const c = calls[f]; if (!c) return undefined; const st = SS[c[3]]; const fr = st && st.frames[f]; if (!fr) return undefined; return Object.entries(fr).filter(([k]) => e.names.includes(k)).map(([, v]) => v).find((v) => v === null || isNode(v)); };
    const path = new Set(), ret = {};
    let ghost = null;
    if (calls.length) {
      S.stack.forEach((f) => { const v = first(f); if (isNode(v)) path.add(String(v.id)); });
      calls.forEach((c, f) => { const v = first(f); if (isNode(v) && c[4] !== null && c[4] <= S.i && c[5] !== null && !isNode(c[5])) ret[v.id] = c[5]; });
      const f = S.f, v = first(f), par = calls[f] && calls[f][0] >= 0 ? first(calls[f][0]) : null;
      if (v === null && isNode(par) && calls[f][7]) ghost = [par.id, calls[f][7]];
    }
    const seen = new Set();
    for (let i = 0; i <= S.i; i++) { const fr = SS[i].frames[SS[i].f]; for (const n of e.names) if (isNode(fr[n]) && !(i === 0 && calls.length < 2)) seen.add(String(fr[n].id)); }
    const waiting = new Set();
    ["queue", "stack", "q", "level", "todo", "nodes", "heap"].concat(e.it.q ? [e.it.q] : []).forEach((n) => (items(get(S, n)) || []).forEach((x) => { const go = (y) => { if (isNode(y)) waiting.add(String(y.id)); else if (y && typeof y === "object") (items(y) || []).forEach(go); }; go(x); }));
    const newH = S.i > 0 ? S.s.h || {} : {};
    let lines = "", nodes = "";
    ids.forEach((id) => {
      if (!T.at[id]) return;
      const rec = S.heap[id], x = X(id), y = Y(id);
      [rec[2], rec[3]].forEach((k) => { if (k === null || !T.at[k]) return; const on = path.has(id) && path.has(String(k)); lines += `<path d="M${x} ${y}L${X(k)} ${Y(k)}" class="ln tr${on ? " on" : ""}${newH[id] ? " new" : ""}"/>`; });
      const tg = nameTags(C, tags[id], x, y, R + 17), rt = ret[id] !== undefined ? "↩ " + cut(txt(ret[id], S.heap), 9) : "";
      if (rt) C.add(x + R + 3, y + R - 4, rt.length * 6.8 + 6, 16);
      const rv = rt ? `<text class="rv" x="${R + 3}" y="${R + 8}">${esc(rt)}</text>` : "";
      nodes += `<g transform="translate(${x},${y})"><g class="nd c${tags[id] ? " at" : ""}${path.has(id) ? " path" : ""}${waiting.has(id) ? " wait" : ""}${seen.has(id) ? " seen" : ""}${newH[id] ? " new" : ""}" data-k="n:${id}"><circle r="${R}"/><text y="4.5">${esc(cellText(rec[1], S.heap, 4))}</text></g>${tg}${rv}</g>`;
    });
    if (ghost && T.at[ghost[0]]) {
      const gx = X(ghost[0]) + (ghost[1] === "left" ? -DX * 0.8 : DX * 0.8), gy = Y(ghost[0]) + DY * 0.72;
      C.add(gx - 14, gy - 14, 28, 28);
      lines += `<path d="M${X(ghost[0])} ${Y(ghost[0])}L${gx} ${gy}" class="ln tr ghost"/>`;
      nodes += `<g transform="translate(${gx},${gy})"><g class="nd c at none"><circle r="11"/><text y="4">∅</text></g></g>`;
    }
    const w = Math.max(120, 48 + Math.max(0, T.w - 1) * DX + 30), h = 38 + T.d * DY + 42;
    const nul = none.length && !ghost ? `<div class="dv-none">${none.map((n) => `<span><code>${esc(n)}</code> = None</span>`).join("")}</div>` : "";
    const val = (id) => cellText(S.heap[id][1], S.heap, 6), kid = (id, k, side) => (S.heap[id][k] !== null && S.heap[S.heap[id][k]] ? `${side} ${val(S.heap[id][k])}` : "");
    const words = `${roots.length > 1 ? "Trees" : "Tree"} with the root ${listed(roots.map(val))}.` + ids.filter((id) => T.at[id]).map((id) => { const k = [kid(id, 2, "left"), kid(id, 3, "right")].filter(Boolean); return k.length ? ` Under ${val(id)}: ${k.join(", ")}.` : ""; }).join("") + tagWords(tags, S);
    return card("tree", svg(w, h, lines + nodes, C, words) + nul, { s: "tree", sub: calls.length ? "↩ = what the call returned" : "" });
  }

  /* ---- graphs from an adjacency list / matrix / edges ---- */
  function adjacency(v, kind) {
    const E = [], N = [];
    const add = (a) => { if (!N.some((x) => J(x) === J(a))) N.push(a); };
    if (kind === "matrix" && Array.isArray(v)) { v.forEach((r, i) => { add(i); (items(r) || []).forEach((x, j) => { if (x && i !== j) E.push([i, j]); }); }); return { N, E }; }
    if (kind === "edges" && Array.isArray(v)) { v.forEach((r) => { const [a, b, w] = items(r) || []; add(a); add(b); E.push([a, b, w]); }); return { N, E }; }
    const rows = Array.isArray(v) ? v.map((r, i) => [i, r]) : v && v.$ === "d" ? v.v : [];
    rows.forEach(([a, near]) => { add(a); (items(near) || []).forEach((x) => { const t = items(x); if (t && typeof x !== "string") { const [p, q] = t; E.push([a, p, q]); add(p); } else { E.push([a, x]); add(x); } }); });
    return { N, E };
  }
  function graphSpots(tr, e) {
    const key = "_g" + e.name;
    if (tr[key]) return tr[key];
    let best = { N: [], E: [] };
    replay(tr).forEach((S) => { const v = get(S, e.name); if (v === undefined || v === null) return; const g = adjacency(v, e.it.from); if (g.N.length + g.E.length > best.N.length + best.E.length) best = g; });
    const N = best.N.slice();
    if (e.it.n) { const m = +e.it.n || Math.max(0, ...replay(tr).map((S) => (isNum(get(S, e.it.n)) ? get(S, e.it.n) : 0))); const base = +(e.it.base || 0); for (let i = base; i < m + base; i++) if (!N.some((x) => x === i)) N.push(i); }
    N.sort((a, b) => (isNum(a) && isNum(b) ? a - b : String(a) < String(b) ? -1 : 1));
    const pos = {};
    const level = {};
    if (e.it.dir) {            // layered, left to right, when there is no cycle
      let ok = true;
      const go = (a, trail) => { const k = J(a); if (trail.includes(k)) { ok = false; return 0; } if (level[k] !== undefined) return level[k]; const ins = best.E.filter((x) => J(x[1]) === k).map((x) => go(x[0], trail.concat(k)) + 1); return (level[k] = Math.max(0, ...ins)); };
      N.forEach((a) => go(a, []));
      if (ok) {
        const cols = {}; N.forEach((a) => (cols[level[J(a)]] = cols[level[J(a)]] || []).push(a));
        const H = Math.max(...Object.values(cols).map((c) => c.length)), gap = e.it.badge ? 86 : 62;
        Object.entries(cols).forEach(([l, c]) => c.forEach((a, i) => (pos[J(a)] = [34 + l * 96, 34 + (i + (H - c.length) / 2) * gap + (l % 2 ? 6 : 0)])));
        const bend = bends(best.E, N, pos), up = Object.keys(bend).length ? 30 : 0;
        if (up) Object.values(pos).forEach((q) => { q[1] += up; });
        return (tr[key] = { N, pos, off: {}, bend, w: 68 + (Object.keys(cols).length - 1) * 96, h: 68 + (H - 1) * gap + 14 + (e.it.badge ? 10 : 0) + up });
      }
    }
    const R = Math.max(54, N.length * 15), c = R + 34, off = {}, bx = e.it.badge ? 14 : 0;
    N.forEach((a, i) => {
      const t = -Math.PI / 2 + 2 * Math.PI * i / N.length, x = Math.cos(t), y = Math.sin(t);
      pos[J(a)] = [c + R * x * 1.25 + R * 0.25 + bx, c + R * y];
      off[J(a)] = y < -0.8 ? [28, -6] : [Math.abs(x) < 0.3 ? 0 : 30 * Math.sign(x), Math.abs(x) < 0.3 ? 26 : 6 * y];
    });
    return (tr[key] = { N, pos, off, bend: {}, w: 2 * c + R * 0.5 + 2 * bx, h: 2 * c + (bx ? 6 : 0) });
  }
  // which edges would run through a third node?
  function bends(E, N, pos) {
    const out = {};
    E.forEach(([a, b]) => {
      const p = pos[J(a)], q = pos[J(b)]; if (!p || !q) return;
      const dx = q[0] - p[0], dy = q[1] - p[1], L2 = dx * dx + dy * dy || 1;
      if (N.some((c) => { if (J(c) === J(a) || J(c) === J(b)) return false; const o = pos[J(c)], t = ((o[0] - p[0]) * dx + (o[1] - p[1]) * dy) / L2; return t > 0.05 && t < 0.95 && Math.hypot(o[0] - p[0] - t * dx, o[1] - p[1] - t * dy) < 24; })) out[J([a, b])] = 1;
    });
    return out;
  }
  function drawGraph(C, e) {
    const { S, P, tr } = C, { it } = e, G = graphSpots(tr, e);
    const v = get(S, e.name); if (v === undefined || v === null) return "";
    const { E } = adjacency(v, it.from), was = P && get(P, e.name) !== undefined ? new Set(adjacency(get(P, e.name), it.from).E.map(J)) : new Set(E.map(J));
    const setOf = (nm) => { const x = nm && get(S, nm); const s = new Set(); if (!x) return s; if (x.$ === "d") x.v.forEach(([k, y]) => { if (y !== false) s.add(J(k)); }); else if (Array.isArray(x) && x.length && x.every((b) => typeof b === "boolean" || b === 0 || b === 1) && it.flag !== "0") x.forEach((b, i) => { if (b) s.add(J(i)); }); else (items(x) || []).forEach((y) => { const t = typeof y !== "string" && items(y); s.add(J(t ? t[t.length - 1] : y)); }); return s; };
    const vis = setOf(it.vis), q = setOf(it.q);
    const cur = new Set(), curs = {};
    pointers(tr, S, it.ptr ? it : { ptr: Object.keys(tr._ptr[e.name] || {}) }, e.name).forEach(([n, x]) => { cur.add(J(x)); (curs[J(x)] = curs[J(x)] || []).push(n); });
    const badge = it.badge ? get(S, it.badge) : null;
    const bOf = (a) => { if (!badge) return null; if (badge.$ === "d") { const r = badge.v.find(([k]) => J(k) === J(a)); return r ? r[1] : null; } return Array.isArray(badge) ? badge[a] : null; };
    let lines = "", nodes = "";
    const seenE = new Set();
    E.forEach(([a, b, w]) => {
      const pa = G.pos[J(a)], pb = G.pos[J(b)]; if (!pa || !pb) return;
      const id = it.dir ? J([a, b]) : J([a, b].map(J).sort()); if (seenE.has(id)) return; seenE.add(id);
      const dx = pb[0] - pa[0], dy = pb[1] - pa[1], L = Math.hypot(dx, dy) || 1, r = 18;
      const back = it.dir && E.some((x) => J(x[0]) === J(b) && J(x[1]) === J(a));
      const ox = back ? -dy / L * 7 : 0, oy = back ? dx / L * 7 : 0;
      const fresh = !was.has(J(w === undefined ? [a, b] : [a, b, w]));
      if (G.bend[J([a, b])]) {
        const mx = (pa[0] + pb[0]) / 2, my = Math.min(pa[1], pb[1]) - 62, u = Math.hypot(mx - pa[0], my - pa[1]), z = Math.hypot(mx - pb[0], my - pb[1]);
        lines += `<path d="M${pa[0] + (mx - pa[0]) / u * r} ${pa[1] + (my - pa[1]) / u * r}Q${mx} ${my} ${pb[0] + (mx - pb[0]) / z * r} ${pb[1] + (my - pb[1]) / z * r}" class="ln${fresh ? " new" : ""}${cur.has(J(a)) ? " on" : ""}" ${it.dir ? `marker-end="url(#${fresh ? "dvB" : "dvA"})"` : ""}/>`;
        if (w !== undefined) lines += `<text class="ew" x="${mx}" y="${(pa[1] + 2 * my + pb[1]) / 4 - 5}">${esc(txt(w))}</text>`;
        return;
      }
      const x1 = pa[0] + dx / L * r + ox, y1 = pa[1] + dy / L * r + oy, x2 = pb[0] - dx / L * r + ox, y2 = pb[1] - dy / L * r + oy;
      lines += `<path d="M${x1} ${y1}L${x2} ${y2}" class="ln${fresh ? " new" : ""}${cur.has(J(a)) ? " on" : ""}" ${it.dir ? `marker-end="url(#${fresh ? "dvB" : "dvA"})"` : ""}/>`;
      if (w !== undefined) lines += `<text class="ew" x="${(x1 + x2) / 2 - dy / L * 10}" y="${(y1 + y2) / 2 + dx / L * 10 + 4}">${esc(txt(w))}</text>`;
    });
    G.N.forEach((a) => {
      const k = J(a), [x, y] = G.pos[k], b = bOf(a);
      const tg = nameTags(C, curs[k], x, y, 34), has = b !== null && b !== undefined, [ox, oy] = G.off[k] || [0, 26], bw = has ? wOf(txt(b), 6.4, 8) : 0;
      if (has) C.add(x + ox - bw / 2 - 2, y + oy - 10, bw + 4, 20);
      nodes += `<g transform="translate(${x},${y})"><g class="nd c${cur.has(k) ? " at" : ""}${vis.has(k) ? " seen" : ""}${q.has(k) ? " wait" : ""}" data-k="g:${esc(k)}"><circle r="17"/><text y="4.5">${esc(cellText(a, S.heap, 5))}</text></g>${tg}${has ? `<g class="bd" transform="translate(${ox},${oy})"><rect x="${-bw / 2}" y="-8" width="${bw}" height="16" rx="8"/><text y="4">${esc(txt(b))}</text></g>` : ""}</g>`;
    });
    const nm = (a) => cellText(a, S.heap, 8), own = (set) => G.N.filter((a) => set.has(J(a))).map(nm), said = new Set();
    const ways = E.filter(([a, b]) => { const id = it.dir ? J([a, b]) : J([a, b].map(J).sort()); return said.has(id) ? false : said.add(id); }).map(([a, b, w]) => `${nm(a)} ${it.dir ? "→" : "–"} ${nm(b)}${w === undefined ? "" : ` (${txt(w)})`}`);
    const words = `Graph with the nodes ${listed(G.N.map(nm))}. Edges: ${ways.join(", ") || "none"}.` + Object.keys(curs).map((k) => ` ${listed(curs[k])} at ${nm(JSON.parse(k))}.`).join("")
      + (vis.size ? ` In ${it.vis}: ${listed(own(vis))}.` : "") + (q.size ? ` In ${it.q}: ${listed(own(q))}.` : "") + (badge ? ` ${it.badge}: ${G.N.filter((a) => bOf(a) !== null && bOf(a) !== undefined).map((a) => `${nm(a)} = ${txt(bOf(a))}`).join(", ")}.` : "");
    const leg = [it.badge && `badge = ${it.badge}`, it.vis && `filled = in ${it.vis}`, it.q && `dashed = in ${it.q}`].filter(Boolean).join(" · ");
    return card(it.label ? esc(it.label) : "graph", svg(G.w, G.h, arrowDefs + lines + nodes, C, words), { s: "graph" + e.name, sub: esc(leg) });
  }

  /* ---- graph made of Node objects (Clone Graph): originals left, copies right ---- */
  function drawGNodes(C, e) {
    const { S, tr } = C, SS = replay(tr), ids = Object.keys(S.heap).filter((id) => S.heap[id][0] === "G");
    if (!ids.length) return "";
    const orig = new Set(Object.keys(SS[0].heap)), all = Object.keys(SS[SS.length - 1].heap).filter((id) => SS[SS.length - 1].heap[id][0] === "G");
    const A = all.filter((i) => orig.has(i)), B = all.filter((i) => !orig.has(i));
    const pos = {}, R = 58, spot = (list, cx, ref) => list.forEach((id) => { const val = SS[SS.length - 1].heap[id][1]; const i = ref.findIndex((x) => J(SS[SS.length - 1].heap[x][1]) === J(val)); const t = -Math.PI * 3 / 4 + 2 * Math.PI * i / Math.max(1, ref.length); pos[id] = [cx + R * Math.cos(t), 96 + R * Math.sin(t)]; });
    spot(A, 100, A); spot(B, 310, A);
    const { at: tags } = nodeTags(S, e.names), newH = S.i > 0 ? S.s.h || {} : {};
    let lines = "", nodes = "";
    const done = new Set();
    ids.forEach((id) => { if (!pos[id]) return; S.heap[id][2].forEach((k) => {
      if (!pos[k]) return; const pr = [+id, +k].sort().join("-"); const both = S.heap[k] && S.heap[k][2].includes(+id);
      if (both && done.has(pr)) return; done.add(pr);
      const [x1, y1] = pos[id], [x2, y2] = pos[k], L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L * 17, uy = (y2 - y1) / L * 17;
      lines += `<path d="M${x1 + ux} ${y1 + uy}L${x2 - ux} ${y2 - uy}" class="ln${newH[id] || newH[k] ? " new" : ""}" ${both ? "" : `marker-end="url(#dvA)"`}/>`; }); });
    ids.forEach((id) => { if (!pos[id]) return; const [x, y] = pos[id];
      const tg = nameTags(C, tags[id], x, y, 34);
      nodes += `<g transform="translate(${x},${y})"><g class="nd c${tags[id] ? " at" : ""}${orig.has(id) ? "" : " copy"}${newH[id] ? " new" : ""}" data-k="n:${id}"><circle r="17"/><text y="4.5">${esc(cellText(S.heap[id][1], S.heap, 4))}</text></g>${tg}</g>`; });
    const near = (list) => list.filter((id) => S.heap[id]).map((id) => `${cellText(S.heap[id][1], S.heap, 4)} next to ${listed(S.heap[id][2].filter((k) => S.heap[k]).map((k) => cellText(S.heap[k][1], S.heap, 4))) || "nothing"}`).join("; ");
    const words = `Original graph: ${near(A)}. Copy: ${near(B) || "nothing yet"}.${tagWords(tags, S)}`;
    return card("graph", svg(410, 192, `${arrowDefs}<text class="sub" x="100" y="188">original</text><text class="sub" x="310" y="188">copy</text>` + lines + nodes, C, words), { s: "gnodes" });
  }

  /* ---- a heap: the list and the tree it stands for ---- */
  function drawHeap(C, e) {
    const { S, P } = C, xs = items(get(S, e.name));
    if (!xs) return "";
    const n = Math.min(xs.length, 15), keys = S.keys[e.name] || [], oldK = P ? P.keys[e.name] || [] : [];
    if (!n) return card(cap(e.name, e.it), '<span class="dv-empty">empty heap</span>', { s: e.name });
    const lab = xs.slice(0, n).map((x) => itemPlain(C, e.it, x)), bw = Math.max(...lab.map((s) => wOf(s, 7, 14)));
    const D = Math.floor(Math.log2(n)), leaves = 2 ** D, W = leaves * (bw + 10) + 10;
    const spot = (i) => { const d = Math.floor(Math.log2(i + 1)), k = i + 1 - 2 ** d; return [5 + (k + 0.5) * (W - 10) / 2 ** d, 18 + d * 48]; };
    let lines = "", nodes = "";
    for (let i = 0; i < n; i++) {
      const [x, y] = spot(i);
      if (i) { const [px, py] = spot((i - 1) >> 1); lines += `<path d="M${px} ${py}L${x} ${y}" class="ln tr"/>`; }
      nodes += `<g transform="translate(${x - bw / 2},${y - 13})"><g class="nd${i ? "" : " at"}${oldK.length && !oldK.includes(keys[i]) ? " new" : ""}" data-k="${esc(e.name)}:${keys[i] || i}"><rect width="${bw}" height="26" rx="13"/><text x="${bw / 2}" y="17.5">${esc(lab[i])}</text></g></g>`;
    }
    return card(cap(e.name, e.it), svg(W, 36 + D * 48 + 2, lines + nodes, null, `Heap, smallest first: ${lab.join(", ")}.`), { s: e.name, sub: "heap: smallest on top" });
  }
  const itemPlain = (C, it, x) => { if (it.of && isNum(x)) { const xs = items(get(C.S, it.of)); if (xs) return `${x}: ${cellText(xs[x], C.S.heap)}`; } return cellText(x, C.S.heap, 20); };

  /* ---- the recursion tree ---- */
  function callLayout(tr) {
    if (tr._calls) return tr._calls;
    const kids = {}, at = {}; let x = 0, depth = 0;
    const show = (tr.calls || []).map((c, i) => i).filter((i) => tr.calls.length < 2 || tr.calls[i][0] >= 0 || !tr.calls.some((c) => c[0] === i) || tr.calls.filter((c) => c[1] === tr.calls[i][1]).length > 1);
    const ok = new Set(show);
    show.forEach((i) => { const p = tr.calls[i][0]; if (ok.has(p)) (kids[p] = kids[p] || []).push(i); });
    const w = (i) => wOf(tr.calls[i][2] || "( )", 6.7, 14);
    const go = (i, d) => {
      depth = Math.max(depth, d);
      const k = kids[i] || [], x0 = x;
      k.forEach((c) => go(c, d + 1));
      const mid = k.length ? (at[k[0]][0] + at[k[k.length - 1]][0]) / 2 : x + w(i) / 2;
      let cx = mid;
      if (k.length && x - x0 < w(i)) { const shift = (w(i) - (x - x0)) / 2; const mv = (c) => { at[c][0] += shift; (kids[c] || []).forEach(mv); }; k.forEach(mv); cx = mid + shift; x = x0 + w(i); }
      at[i] = [cx, d];
      if (!k.length) x += w(i) + 8;
      else x = Math.max(x, cx + w(i) / 2 + 8);
    };
    show.filter((i) => !ok.has(tr.calls[i][0])).forEach((i) => { go(i, 0); x += 10; });
    return (tr._calls = { at, kids, show, w: x + 6, d: depth, wOf: w });
  }
  function drawCalls(C) {
    const { S, tr } = C;
    if (!tr.calls || tr.calls.length < 2) return "";
    const L = callLayout(tr), on = new Set(S.stack), DY = 52;
    let lines = "", nodes = "";
    L.show.forEach((i) => {
      const c = tr.calls[i]; if (c[3] > S.i) return;
      const [x, d] = L.at[i], y = 16 + d * DY, w = L.wOf(i), fin = c[4] !== null && c[4] <= S.i;
      const rv = fin && c[5] !== null ? "↩ " + cut(txt(c[5], S.heap), 14) : "", half = Math.max(w, rv.length * 6.8) / 2 + 2;
      C.add(x - half, y - 13, 2 * half, 44);
      if (L.at[c[0]]) { const [px, pd] = L.at[c[0]]; lines += `<path d="M${px} ${16 + pd * DY + 11}L${x} ${y - 11}" class="ln tr${on.has(i) ? " on" : ""}"/>`; }
      nodes += `<g transform="translate(${x - w / 2},${y - 11})"><g class="nd call${i === S.f ? " at" : on.has(i) ? " path" : fin ? " fin" : ""}${c[3] === S.i ? " new" : ""}" data-k="c:${i}" ${i === S.f ? 'data-here="1"' : ""}><rect width="${w}" height="22" rx="6"/><text x="${w / 2}" y="15">${esc(c[2] || "( )")}</text></g>${rv ? `<text class="rv" x="${w / 2}" y="34">${esc(rv)}</text>` : ""}</g>`;
    });
    const fn = tr.calls[L.show[L.show.length - 1]][1], arg = (f) => `(${(tr.calls[f][2] || "").replace(/^\(|\)$/g, "").trim()})`, wait = S.stack.filter((f) => f !== S.f && L.at[f]);
    const words = `Recursion tree, ${L.show.filter((i) => tr.calls[i][3] <= S.i).length} calls so far.${L.at[S.f] ? ` Now in ${fn}${arg(S.f)}.` : ""}${wait.length ? ` Waiting: ${listed(wait.map((f) => fn + arg(f)))}.` : ""}`;
    return card(`calls to <code>${esc(fn)}</code>`, svg(Math.max(140, L.w), 16 + L.d * DY + 34, lines + nodes, C, words), { s: "calls", sub: "recursion tree", cls: "wide" });
  }

  /* ---- plain variables ---- */
  function drawChips(C, plan) {
    const { S, P, tr } = C, fr = S.frames[S.f] || {}, old = P ? P.frames[S.f] || {} : {};
    const out = [];
    plan.list.filter((e) => e.kind === "calc").forEach((e) => {
      const v = get(S, `#${e.k}.calc`); if (v === undefined || v === null) return;
      const o = P ? get(P, `#${e.k}.calc`) : undefined;
      out.push(`<span class="dv-chip calc ${o !== undefined && J(o) !== J(v) ? "wr" : ""}"><code>${esc(e.name)}</code>${esc(cut(txt(v, S.heap), 40))}</span>`);
    });
    if (!plan.only) Object.keys(fr).forEach((n) => {
      if (n[0] === "#" || n[0] === "@" || kindFor(tr, n) !== "chip" || (plan.used.has(n) && plan.hidden.has(n))) return;
      const v = fr[n], ch = S.i > 0 && S.s.v && n in S.s.v;
      const o = ch && n in old && J(old[n]) !== J(v) && isNum(v) && isNum(old[n]) ? `<s>${esc(txt(old[n], S.heap))}</s>` : "";
      out.push(`<span class="dv-chip ${ch ? "wr" : ""} ${v === null ? "nul" : ""}" data-k="chip:${esc(n)}"><code>${esc(n)}</code>${o}${esc(cut(txt(v, S.heap), 44))}</span>`);
    });
    return out.length ? `<div class="dv-chips">${out.join("")}</div>` : "";
  }
  function drawStackBar(C) {
    const { S, tr } = C, calls = tr.calls || [];
    if (calls.length < 2 || S.stack.length < 2 || planView(tr).list.some((e) => e.kind === "calls")) return "";
    const list = S.stack.slice(-6);
    return `<div class="dv-frames"><small>call stack</small>${S.stack.length > 6 ? "<span>…</span>" : ""}${list.map((f) => `<span class="${f === S.f ? "on" : ""}">${esc(calls[f][1])}(${esc(calls[f][0] < 0 && calls[f][2].length > 18 ? "…" : cut(calls[f][2], 22))})</span>`).join("<i>›</i>")}</div>`;
  }

  const DRAW = { arr: drawArr, bars: drawArr, cells: drawArr, range: drawRange, sieve: drawSieve, grid: drawGrid, dp: drawGrid, map: drawMap, set: drawSet, stack: drawStack, queue: drawQueue, heap: drawHeap, words: drawWords, lines: drawLines, bits: drawBits, llist: fitted(drawLists), tree: fitted(drawTree), gnodes: fitted(drawGNodes), graph: fitted(drawGraph), calls: fitted(drawCalls), text: () => "" };

  // everything a drawing needs to know about step i
  function stepOf(tr, i) {
    const SS = replay(tr), S = SS[i];
    return { tr, S, P: i ? SS[i - 1] : null, R: group(S.s.r), W: group(S.s.w), Q: S.s.q || [], changed: (n) => !!(S.s.v && n in S.s.v) && i > 0 };
  }
  function draw(tr, i) {
    const plan = planView(tr);
    if (!plan.hidden) plan.hidden = new Set((tr.view || []).filter((x) => x.hide).map((x) => x.var));
    const C = stepOf(tr, i), { S } = C;
    const body = plan.list.filter((e) => e.kind !== "calc").map((e) => {
      e.it._k = e.k;
      try { return (DRAW[e.kind] || drawArr)(C, e); } catch (err) { if (root.PYDSA_DEBUG) throw err; return ""; }
    }).join("");
    return drawStackBar(C) + drawChips(C, plan) + `<div class="dv-all">${body}</div>` + (S.text ? `<div class="dv-out"><small>printed</small><pre>${esc(S.text.slice(-1200))}</pre></div>` : "");
  }

  /* =====================================================================
     Player
     ===================================================================== */
  const reduced = () => root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hl = (s) => (root.PYDSA_highlight ? root.PYDSA_highlight(s) : esc(s));

  // slide things from where they were to where they are now
  function rects(box) { const m = new Map(); box.querySelectorAll("[data-k]").forEach((x) => m.set(x.dataset.k, x.getBoundingClientRect())); return m; }
  function flip(box, was, ms) {
    box.querySelectorAll("[data-k]").forEach((x) => {
      if (!x.animate) return;
      const o = was.get(x.dataset.k), n = x.getBoundingClientRect();
      if (!o) { if (was.size) x.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], { duration: ms * 0.8, easing: "ease-out" }); return; }
      let dx = o.left - n.left, dy = o.top - n.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      const s = x.ownerSVGElement; if (s) { const m = s.getScreenCTM(); if (m && m.a) { dx /= m.a; dy /= m.d; } }
      x.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "translate(0,0)" }], { duration: ms, easing: "cubic-bezier(.3,.8,.3,1)" });
    });
  }

  /* mountPlayer(el, {code, trace, want, note}) -> {destroy, go} */
  function mountPlayer(el, o) {
    const tr = o.trace, n = tr.steps.length, marks = tr.marks || [];
    if (!n) { el.innerHTML = `<div class="lab-note">Nothing to step through.</div>`; return { destroy() {} }; }
    const lines = o.code.replace(/\s+$/, "").split("\n"), ran = new Set(tr.steps.map((s) => s.l));
    const html = hl(lines.join("\n")).split("\n");
    let cur = 0, timer = null, speed = 1;
    try { speed = +localStorage.getItem("pydsa.speed") || 1; } catch (e) { /* storage is blocked */ }
    el.innerHTML = `
      ${marks.length > 1 ? `<div class="sx-pipe dv-marks" role="group" aria-label="Jump to a part of the run">${marks.map((m, k) => `<button class="lab-chip" data-mark="${k}" title="Step ${m[0] + 1}">${esc(m[1])}</button>`).join("")}</div>` : ""}
      <div class="lab-stage dv-stage">
        <div class="lab-head">
          <span class="lab-step"></span>
          <span class="lab-nav">
            <button class="btn small" data-go="first" title="Back to the start (Home)" aria-label="First step">⏮</button>
            <button class="btn small" data-go="-1" title="Previous step (←)">◀ Prev</button>
            <button class="btn small primary" data-go="play" title="Play / pause (space)">▶ Play all</button>
            <button class="btn small" data-go="1" title="Next step (→)">Next ▶</button>
            <select class="dv-speed" aria-label="Speed">${[0.5, 1, 2, 4].map((x) => `<option value="${x}" ${x === speed ? "selected" : ""}>${x}×</option>`).join("")}</select>
          </span>
        </div>
        <input type="range" class="dv-scrub" min="0" max="${n - 1}" value="0" aria-label="Step">
        <p class="dv-note" aria-live="polite"></p>
        <div class="dv-body">
          <div class="dv-code" tabindex="0" aria-label="Code, current line highlighted"><pre class="py">${html.map((h, i) => `<span class="cl ${ran.has(i + 1) ? "" : "never"}" data-l="${i + 1}"><i>${i + 1}</i>${h || " "}</span>`).join("")}</pre></div>
          <div class="dv-pic"></div>
        </div>
        <div class="dv-legend"><span class="k rd">looked at</span><span class="k wr">changed</span><span class="k at">pointer here</span>${/"win"/.test(J(tr.view || [])) ? '<span class="k in">window</span>' : ""}</div>
      </div>`;
    const pic = el.querySelector(".dv-pic"), note = el.querySelector(".dv-note"), scrub = el.querySelector(".dv-scrub"), code = el.querySelector(".dv-code"), bPlay = el.querySelector('[data-go="play"]');
    const cls = Array.from(el.querySelectorAll(".cl")), chips = Array.from(el.querySelectorAll("[data-mark]"));

    function show(i, animate) {
      i = Math.max(0, Math.min(n - 1, i));
      const was = animate && !reduced() && Math.abs(i - cur) <= 1 && i !== cur ? rects(pic) : null;
      const sc = {}; pic.querySelectorAll("[data-s]").forEach((x) => (sc[x.dataset.s] = x.scrollLeft));
      cur = i;
      const S = replay(tr)[i], st = tr.steps[i];
      pic.innerHTML = draw(tr, i);
      pic.querySelectorAll("[data-s]").forEach((x) => {
        if (sc[x.dataset.s]) x.scrollLeft = sc[x.dataset.s];
        const at = x.querySelector('[data-here="1"]') || x.querySelector(".dv-p");
        if (at && x.scrollWidth > x.clientWidth + 4) { const a = at.getBoundingClientRect(), b = x.getBoundingClientRect(); if (a.left < b.left + 20 || a.right > b.right - 20) x.scrollLeft += a.left - b.left - b.width / 2; }
      });
      reach(pic);
      if (was) flip(pic, was, Math.min(420, 420 / speed));
      let end = "";
      const say = (x) => esc(cut(o.show ? o.show(x) : J(x).replace(/,/g, ", ").replace(/null/g, "None").replace(/true/g, "True").replace(/false/g, "False"), 160));
      if (i === n - 1) end = tr.error ? "" : tr.truncated ? ` <span class="dv-res">Stopped after ${tr.truncated} steps. Try a smaller input to see the end.</span>`
        : tr.out !== undefined ? ` <span class="dv-res ${o.want === undefined ? "" : o.good === false ? "bad" : "ok"}">Answer: <b>${say(tr.out)}</b>${o.want !== undefined ? (o.good === false ? " ✗" : " ✓") : ""}</span>${o.want !== undefined && o.good === false ? ` <span class="dv-res">Expected: <b>${say(o.want)}</b></span>` : ""}` : "";
      note.innerHTML = `${st.c === undefined ? "" : `<span class="dv-tf ${st.c ? "t" : "f"}">${st.c ? "yes" : "no"}</span>`}${md(st.n || "")}${end}`;
      note.classList.toggle("err", st.k === "e");
      el.querySelector(".lab-step").textContent = `Step ${i + 1} of ${n}`;
      scrub.value = i; scrub.setAttribute("aria-valuetext", `Step ${i + 1} of ${n}`);
      const waiting = new Set((tr.calls && tr.calls.length ? S.stack.slice(1) : []).map((f) => tr.calls[f][6]).filter(Boolean));
      cls.forEach((c, k) => { c.classList.toggle("on", k + 1 === st.l); c.classList.toggle("wait", k + 1 !== st.l && waiting.has(k + 1)); });
      const on = cls[st.l - 1];
      if (on && code.scrollHeight > code.clientHeight + 4) { const y = on.offsetTop - code.offsetTop; if (y < code.scrollTop + 10 || y > code.scrollTop + code.clientHeight - 40) code.scrollTop = y - code.clientHeight / 2; }
      let m = -1; marks.forEach((x, k) => { if (x[0] <= i) m = k; });
      chips.forEach((c, k) => { const isOn = k === m; if (isOn && !c.classList.contains("on")) { const box = c.parentElement; if (c.offsetLeft < box.scrollLeft || c.offsetLeft + c.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = c.offsetLeft - box.clientWidth / 2; } c.classList.toggle("on", isOn); });
      el.querySelector('[data-go="-1"]').disabled = el.querySelector('[data-go="first"]').disabled = i === 0;
      el.querySelector('[data-go="1"]').disabled = i === n - 1;
      if (o.onStep) o.onStep(i, st);
    }
    const stop = () => { clearTimeout(timer); timer = null; bPlay.textContent = "▶ Play all"; bPlay.classList.add("primary"); };
    const beat = () => { const len = (tr.steps[cur].n || "").length; return (700 + Math.min(1500, len * 14)) / speed; };
    const tick = () => { if (!el.isConnected || cur >= n - 1) { stop(); return; } show(cur + 1, true); timer = setTimeout(tick, beat()); };
    const play = () => { if (timer) { stop(); return; } if (cur >= n - 1) show(0); bPlay.textContent = "⏸ Pause"; bPlay.classList.remove("primary"); timer = setTimeout(tick, 350); };
    const onClick = (e) => {
      const b = e.target.closest("[data-go],[data-mark],.cl"); if (!b || !el.contains(b)) return;
      if (b.dataset.mark) { stop(); show(marks[+b.dataset.mark][0]); return; }
      if (b.classList.contains("cl")) {     // click a line: jump to the next time it runs
        if (root.getSelection && String(root.getSelection())) return;
        const l = +b.dataset.l; let k = tr.steps.findIndex((s, i) => i > cur && s.l === l); if (k < 0) k = tr.steps.findIndex((s) => s.l === l);
        if (k >= 0) { stop(); show(k); }
        return;
      }
      const g = b.dataset.go;
      if (g === "play") play();
      else if (g === "first") { stop(); show(0); }
      else { stop(); show(cur + +g, true); }
    };
    let wide = false;          // you went to a wide picture with Tab (not with a click)
    const onFocus = (e) => { wide = e.target.matches(".dv-scroll:focus-visible"); };
    const onKey = (e) => {
      if (wide) return;
      if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target !== scrub) return;
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (e.target === scrub && k) return;
      if (k) { e.preventDefault(); stop(); show(cur + k, true); }
      else if (e.key === "Home") { e.preventDefault(); stop(); show(0); }
      else if (e.key === "End") { e.preventDefault(); stop(); show(n - 1); }
      else if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); play(); }
    };
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    el.addEventListener("focusin", onFocus);
    scrub.addEventListener("input", () => { stop(); show(+scrub.value, true); });
    el.querySelector(".dv-speed").addEventListener("change", (e) => { speed = +e.target.value; try { localStorage.setItem("pydsa.speed", speed); } catch (x) { /* private mode */ } });
    show(o.start || 0);
    if (root.ResizeObserver) new ResizeObserver(() => reach(pic)).observe(pic);      // the chat opened next to it, the phone was turned, …
    return { go: show, stop, destroy() { stop(); el.removeEventListener("click", onClick); el.removeEventListener("keydown", onKey); el.removeEventListener("focusin", onFocus); el.innerHTML = ""; } };
  }

  root.PYDSA_VIZ = { mountPlayer, reach, draw, replay, txt, cellText, md, esc };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PYDSA_VIZ;
})(typeof window !== "undefined" ? window : globalThis);
