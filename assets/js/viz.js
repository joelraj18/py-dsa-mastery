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
  const MOVE = root.PYDSA_MOVE || (typeof require === "function" ? require("./move.js") : null);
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
    const out = [], calls = tr.calls || [], vals = {}, last = {};
    let frames = {}, heap = {}, text = "", f0 = 0, seq = 1, keys = {};
    const stackOf = (f) => { const s = []; let g = f; while (g != null && g >= 0) { s.unshift(g); g = calls[g] ? calls[g][0] : -1; } return s.length ? s : [f]; };
    tr.steps.forEach((s, i) => {
      const f = s.f == null ? f0 : s.f, stack = stackOf(f); f0 = f;
      const cur = Object.assign({}, frames[f]);
      (s.x || []).forEach((k) => delete cur[k]);
      Object.assign(cur, s.v || {});
      frames = Object.assign({}, frames, { [f]: cur });
      if (s.h) heap = Object.assign({}, heap, s.h);
      if (s.o) text += s.o;
      // Give every list item an identity, so a swap or a pop can be animated. Every call has its own lists:
      // a new one starts with the items of the list with that name in the calling function (nums[:mid] is a part of nums).
      Object.keys(s.v || {}).forEach((name) => {
        const xs = name[0] === "#" || name[0] === "@" ? null : items(cur[name]);
        if (!xs || xs.length > 400) return;
        const id = f + "|" + name, now = xs.map((x) => J(x));
        let from = id;
        if (!vals[id]) { const g = stack.slice(0, -1).reverse().find((x) => vals[x + "|" + name]); from = g === undefined ? last[name] : g + "|" + name; }
        const ka = keys[from] || [], m = MOVE.match(vals[from] || [], now, cur[name].$ === "q");
        keys = Object.assign({}, keys, { [id]: m.map((j) => (j >= 0 ? ka[j] : seq++)) });
        vals[id] = now; last[name] = id;
      });
      out.push({ i, s, f, frames, heap, keys, stack, text, op: s.op });
    });
    tr._states = out;
    return out;
  }

  /* ---------------- looking things up in a state ---------------- */
  const holder = (S, name) => { for (let k = S.stack.length - 1; k >= 0; k--) { const fr = S.frames[S.stack[k]]; if (fr && name in fr) return S.stack[k]; } return undefined; };
  function get(S, name) { const f = holder(S, name); return f === undefined ? undefined : S.frames[f][name]; }
  const keysOf = (S, name) => (S && S.keys[holder(S, name) + "|" + name]) || [];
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
        if (!info[n]) { info[n] = { t: new Set(), max: 0, w: 0, first: S.i, sample: null }; order.push(n); }
        const v = fr[n], r = info[n];
        const note = (k) => r.t.add(k);
        if (v === null || typeof v !== "object" || v.$ === "r") r.w = Math.max(r.w, txt(v, S.heap).length);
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
  let room = null;           // while a step is drawn: how big each picture gets during this run (see roomFor)
  const card = (title, body, opts = {}) => {
    const id = opts.s || title, r = room && room[id];
    return `<figure class="dv ${opts.cls || ""}" data-k="card:${esc(id)}"${r ? ` style="min-width:${r[0]}px;min-height:${r[1]}px"` : ""}><figcaption>${title}${opts.sub ? ` <span>${opts.sub}</span>` : ""}</figcaption><div class="dv-scroll" data-s="${esc(id)}">${body}</div></figure>`;
  };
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
    const keys = keysOf(S, name), K = (i) => esc(`${name}:${keys[i] || "i" + i}`);
    const rd = touchedSet(C.R[name], n), wr = touchedSet(C.W[name], n);
    const win = range(S, it, "win", n), done = range(S, it, "done", n), mark = range(S, it, "mark", n);
    const pts = {}; let lo = 0, hi = n - 1;
    const g = ghosts(tr, e);
    if (g.start) lo = -1;
    if (g.end) hi = n;
    pointers(tr, S, it, name).forEach(([p, i]) => { if (i >= lo && i <= hi) (pts[i] = pts[i] || []).push(p); });
    const bars = it.as === "bars";
    const max = bars ? Math.max(1, ...xs.filter(isNum)) : 0;
    const level = bars && it.level ? get(S, `#${it._k}.level`) : null;
    const hot = it.hot ? get(S, `#${it._k}.hot`) : null;
    const hots = new Set(isNum(hot) ? [hot] : items(hot) || []);
    const inside = (r, i) => !!r && i >= r[0] && i < r[1];
    const cols = [];
    for (let i = lo; i <= hi; i++) {
      const tags = (pts[i] || []).map((p) => `<span class="dv-p" data-k="p:${esc(name)}:${esc(p)}">${esc(p)}</span>`).join("");
      if (i < 0 || i >= n) { cols.push(`<div class="dv-col ghost"><span class="dv-ix">${i < 0 ? "-1" : i}</span><span class="dv-c">&nbsp;</span><span class="dv-ps">${tags}</span></div>`); continue; }
      const x = xs[i], ch = old && P && (old.length <= i || J(old[i]) !== J(x)) && (old.length !== n || J(old[i]) !== J(x));
      const cls = ["dv-c", rd.has(i) && "rd", (wr.has(i) || (ch && C.changed(name))) && "wr", tags && "at", hots.has(i) && "hot", x === null && "nul"].filter(Boolean).join(" ");
      const col = ["dv-col", level === null && inside(win, i) && "in", win && i === win[0] && "in0", win && i === win[1] - 1 && "in1", inside(done, i) && "dn", inside(mark, i) && "mk"].filter(Boolean).join(" ");
      const body = bars
        ? `<span class="dv-barbox">${level !== null && isNum(level) && inside(win, i) ? `<i class="dv-fill" style="height:${Math.max(0, 100 * level / max)}%"></i>` : ""}<span class="${cls} dv-bar" data-k="${K(i)}" data-size="h" style="height:${isNum(x) ? Math.max(3, 100 * x / max) : 3}%"></span></span><span class="dv-bv" data-k="${K(i)}:v">${esc(cellText(x, S.heap))}</span>`
        : `<span class="${cls}" data-k="${K(i)}">${it.as === "sieve" ? i : esc(cellText(x, S.heap, 18))}</span>`;
      cols.push(`<div class="${col}">${it.noidx ? "" : `<span class="dv-ix">${it.labels === "az" ? String.fromCharCode(97 + i) : i}</span>`}${body}<span class="dv-ps">${tags}</span></div>`);
    }
    const sub = str ? "" : n ? "" : "empty";
    return card(cap(name, it), `<div class="dv-arr ${bars ? "bars" : ""} ${str ? "chars" : ""} ${g.any || it.mark ? "" : "noptr"}">${cols.join("") || '<span class="dv-empty">[ ]</span>'}</div>`, { sub, s: name, cls: it.wrap || n > 26 ? "wrap" : "" });
  }
  // Does any pointer ever run off either end (that keeps the layout from jumping)? And in which step do most of them meet?
  function ghosts(tr, e) {
    const all = tr._ghost = tr._ghost || {}; if (all[e.name]) return all[e.name];
    const g = all[e.name] = { start: false, end: false, any: false, most: 0, step: 0 };
    replay(tr).forEach((S) => {
      const xs = items(get(S, e.name)); if (!xs) return;
      const at = {};
      pointers(tr, S, e.it, e.name).forEach(([, i]) => { g.any = true; if (i === -1) g.start = true; if (i === xs.length) g.end = true; at[i] = (at[i] || 0) + 1; if (at[i] > g.most) { g.most = at[i]; g.step = S.i; } });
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
    const cells = v.map((x, i) => `<span class="dv-sv ${x ? "yes" : "no"} ${rd.has(i) ? "rd" : ""} ${wr.has(i) || (Array.isArray(old) && old[i] !== x) ? "wr" : ""}" data-c="${esc(e.name)}:${i}">${i}${pts[i] ? `<em>${pts[i].map((p) => `<b data-k="p:${esc(e.name)}:${esc(p)}">${esc(p)}</b>`).join("")}</em>` : ""}</span>`).join("");
    return card(cap(e.name, e.it), `<div class="dv-sieve ${e.it.yes ? "plain" : ""}">${cells}</div>`, { s: e.name, sub: `green = ${esc((e.it.yes || "still thought prime").replace(/_/g, " "))}` });
  }

  function drawGrid(C, e) {
    const { S, P, tr } = C, { name, it } = e;
    const v = get(S, name);
    if (!Array.isArray(v) || !v.length) return Array.isArray(v) ? card(cap(name, it), '<span class="dv-empty">[ ]</span>', { s: name }) : "";
    if (!Array.isArray(items(v[0]))) return drawArr(C, e);
    const old = P ? get(P, name) : null;
    const pal = {}; (it.pal || "").split(",").filter(Boolean).forEach((x) => { const [k, c] = x.split(":"); pal[k] = c; });
    const lab = (src, i) => { const s = src && get(S, src); if (typeof s !== "string" && !Array.isArray(s)) return null; const xs = items(s); return i === 0 ? (it.first || "∅") : xs[i - 1] === undefined ? "" : cellText(xs[i - 1], S.heap, 6); };
    const W = Math.max(...v.map((r) => (items(r) || []).length));
    // ptr=r,c,nr,nc: a row and a column belong together. The first pair is the cell itself, the second one a neighbour
    const own = Array.isArray(it.ptr) ? it.ptr : null, fr = S.frames[S.f] || {};
    const side = (d) => (own ? own.filter((_, i) => i % 2 === d).map((n) => { const x = n in fr ? fr[n] : get(S, n); return isNum(x) ? x : null; }) : pointers(tr, S, it, name, d).map((x) => x[1]));
    const rp = side(0), cp = side(1), pair = (k) => (isNum(rp[k]) && isNum(cp[k]) && v[rp[k]] && cp[k] >= 0 && cp[k] < W ? [rp[k], cp[k]] : null), cur = pair(0), nb = pair(1);
    const same = (p, r, c) => !!p && p[0] === r && p[1] === c;
    const rd = C.R[name] || [], wr = C.W[name] || [];
    const hit = (list, r, c) => list.some((ix) => (ix.length === 1 && ix[0] === r) || (ix[0] === r && (ix[1] === c || (ix[1] && ix[1].$ === "sl" && c >= ix[1].v[0] && c < ix[1].v[1]))));
    const setOf = (nm) => { const s = new Set(); (items(get(S, nm)) || []).forEach((x) => { const a = items(x); if (a && a.length >= 2) s.add(a[0] + "," + a[1]); }); return s; };
    const vis = it.vis ? setOf(it.vis) : null, q = it.q ? setOf(it.q) : null;
    const hdr = it.rows || it.cols || it.as === "dp" || it.idx;
    const rl = (r) => (it.rows ? lab(it.rows, r) : null);
    const cl = (c) => (it.cols ? lab(it.cols, c) : null);
    const inR = new Set(rp), inC = new Set(cp);
    let html = `<div class="dv-grid ${it.as === "dp" ? "dp" : ""}" style="grid-template-columns:${hdr ? "auto " : ""}repeat(${W}, minmax(var(--gc, 32px), auto))">`;
    if (hdr) html += `<span class="dv-gh"></span>` + Array.from({ length: W }, (_, c) => `<span class="dv-gh ${inC.has(c) ? "on" : ""}">${cl(c) !== null ? `<b>${esc(cl(c))}</b>` : ""}<small>${c}</small></span>`).join("");
    v.forEach((row, r) => {
      const xs = items(row) || [];
      if (hdr) html += `<span class="dv-gh ${inR.has(r) ? "on" : ""}">${rl(r) !== null ? `<b>${esc(rl(r))}</b>` : ""}<small>${r}</small></span>`;
      for (let c = 0; c < W; c++) {
        const x = xs[c], o = old && old[r] && items(old[r]) ? items(old[r])[c] : undefined;
        const k = r + "," + c;
        const cls = ["dv-g", pal[String(x)] && "gv-" + pal[String(x)], hit(rd, r, c) && "rd", (hit(wr, r, c) || (old && J(o) !== J(x) && C.changed(name))) && "wr",
          same(cur, r, c) && "cur", same(nb, r, c) && "nb", vis && vis.has(k) && "vis", q && q.has(k) && "inq", (x === null || x === undefined) && "nul"].filter(Boolean).join(" ");
        html += `<span class="${cls}" data-c="${esc(name)}:${k}">${x === undefined ? "" : esc(cellText(x, S.heap, 8))}</span>`;
      }
    });
    const h = hdr ? 2 : 1, ring = (p, k) => (p ? `<i class="dv-ring ${k}" data-k="ring:${esc(name)}:${k}" style="grid-area:${p[0] + h}/${p[1] + h}/${p[0] + h + 1}/${p[1] + h + 1}"></i>` : "");
    return card(cap(name, it), html + (nb && same(cur, nb[0], nb[1]) ? "" : ring(nb, "nb")) + ring(cur, "cur") + "</div>", { s: name });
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
    look.forEach((_, jk) => { if (!has.has(jk)) cells += `<span class="dv-kv miss" data-k="${esc(name + "?" + jk)}"><b>${esc(cellText(JSON.parse(jk), S.heap, 18))}</b><i>not here</i></span>`; });
    return card(cap(name, it), `<div class="dv-map">${cells || '<span class="dv-empty">{ } empty</span>'}</div>`, { s: name, sub: "key → value", cls: "wrap" });
  }

  function drawSet(C, e) {
    const { S, P } = C, { name, it } = e;
    const v = get(S, name);
    if (!v || v.$ !== "s") return "";
    const was = new Set((P && items(get(P, name)) ? items(get(P, name)) : []).map((x) => J(x)));
    const look = new Map(C.Q.filter((q) => q[0] === name).map((q) => [J(q[1]), q[2]]));
    let cells = v.v.map((x) => { const j = J(x); return `<span class="dv-tag ${look.has(j) ? "hit" : ""} ${P && C.changed(name) && !was.has(j) ? "wr" : ""}" data-k="${esc(name + ":" + j)}">${esc(cellText(x, S.heap, 16))}</span>`; }).join("");
    look.forEach((ok, j) => { if (!ok) cells += `<span class="dv-tag miss" data-k="${esc(name + "?" + j)}">${esc(cellText(JSON.parse(j), S.heap, 16))} not here</span>`; });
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
    const { S, P, tr } = C, { name, it } = e;
    const v = get(S, name); const xs = items(v);
    if (!xs) return "";
    const old = P ? items(get(P, name)) : null, keys = keysOf(S, name), K = (k, i) => esc(`${name}:${k || "i" + i}`);
    const popped = old && C.changed(name) && old.length > xs.length ? old.slice(xs.length) : [], oldK = keysOf(P, name).slice(xs.length);
    const rd = touchedSet(C.R[name], xs.length);
    const rows = xs.map((x, i) => `<span class="dv-s ${i === xs.length - 1 ? "top" : ""} ${rd.has(i) ? "rd" : ""} ${old && C.changed(name) && (old.length <= i || J(old[i]) !== J(x)) ? "wr" : ""}" data-k="${K(keys[i], i)}">${itemText(C, it, x)}</span>`).reverse();
    popped.slice(0, 2).forEach((x, i) => { if (!keys.includes(oldK[i])) rows.unshift(`<span class="dv-s gone" data-k="${K(oldK[i], xs.length + i)}">${itemText(C, it, x)}</span>`); });
    const most = Math.min(14, (survey(tr).info[name] || { max: 0 }).max);       // as high as it will get
    return card(cap(name, it), `<div class="dv-stack" style="--n:${most}">${rows.join("") || '<span class="dv-empty">empty</span>'}</div>`, { s: name, sub: xs.length ? "top first" : "stack" });
  }
  function drawQueue(C, e) {
    const { S, P } = C, { name, it } = e;
    const xs = items(get(S, name));
    if (!xs) return "";
    const keys = keysOf(S, name), oldK = keysOf(P, name), old = P ? items(get(P, name)) || [] : [];
    const rd = touchedSet(C.R[name], xs.length);
    const isNew = (i) => { const j = oldK.indexOf(keys[i]); return j < 0 || J(old[j]) !== J(xs[i]); };
    const cells = xs.map((x, i) => `<span class="dv-q ${rd.has(i) ? "rd" : ""} ${P && C.changed(name) && isNew(i) ? "wr" : ""}" data-k="${esc(`${name}:${keys[i] || "i" + i}`)}">${itemText(C, it, x)}</span>`);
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
      return `<div class="dv-word" data-c="${esc(e.name)}:${i}">${cs.map((c, k) => `<span class="dv-c ${isNum(col) && k < col ? "ok" : ""} ${k === col ? (at[i] || i === 0 ? "rd" : "hot") : ""}">${esc(c)}</span>`).join("")}${isNum(col) && col >= cs.length ? `<span class="dv-c nul ${at[i] ? "rd" : ""}">&nbsp;</span>` : ""}${!cs.length && !isNum(col) ? '<span class="dv-empty">""</span>' : ""}${(at[i] || []).map((p) => `<span class="dv-p" data-k="p:${esc(e.name)}:${esc(p)}">${esc(p)}</span>`).join("")}</div>`;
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
    const rd = touchedSet(C.R[name], rows.length), one = rows !== v, keys = keysOf(S, name);
    const html = rows.map((r, i) => {
      const [a, b] = items(r) || [];
      if (!isNum(a) || !isNum(b)) return "";
      const ch = P && C.changed(name) && J((old || [])[i]) !== J(r);
      return `<div class="dv-iv"><span class="bar ${pts[i] ? "at" : ""} ${rd.has(i) ? "rd" : ""} ${ch ? "wr" : ""}" data-k="${esc(name)}:${one ? "it" : keys[i] || "i" + i}" data-size="w" style="left:${X(a)}%;width:${Math.max(1.5, X(b) - X(a))}%"><em>${a}–${b}</em></span>${pts[i] ? `<span class="dv-ivp">${pts[i].map((p) => `<span class="dv-p" data-k="p:${esc(name)}:${esc(p)}">${esc(p)}</span>`).join("")}</span>` : ""}</div>`;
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
      return `<div class="dv-bits" data-c="bits:${esc(n)}"><code>${esc(n)}</code><b>${x}</b>${cells}</div>`;
    }).join("");
    return rows ? card("in binary", rows, { s: "bits:" + e.name }) : "";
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
  /* Arrow heads: one set for the whole page. (With a set in every picture, all arrows would lose their heads as soon as the first picture is hidden.) */
  const HEADS = { dvA: "", dvB: " new", dvC: " on", dvD: " dim", dvE: " bad" };
  const heads = () => {
    const doc = root.document; if (!doc || !doc.body || doc.getElementById("dvA")) return;
    const box = doc.createElement("div");
    box.innerHTML = `<svg class="dv-svg dv-heads" width="0" height="0" aria-hidden="true" focusable="false"><defs>${Object.keys(HEADS).map((id) => `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" class="ah${HEADS[id]}"/></marker>`).join("")}</defs></svg>`;
    doc.body.appendChild(box.firstChild);
  };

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
    if (!ids.length) return "";
    const reach = new Set();
    Object.values(S.frames).forEach((fr) => { Object.entries(fr).forEach(([n, v]) => { if (n[0] === "#") return; const go = (x, d) => { if (!isNode(x)) { if (x && typeof x === "object" && d < 3) (items(x) || []).forEach((y) => go(y, d + 1)); return; } let c = x.id; while (c !== null && c !== undefined && !reach.has(+c)) { reach.add(+c); c = S.heap[c] ? S.heap[c][2] : null; } }; go(v, 0); }); });
    const ret = S.s.k === "r" && S.i === replay(tr).length - 1 ? S.s.rv : null;
    const chain = new Set(); { let c = isNode(ret) ? ret.id : null; while (c !== null && c !== undefined && !chain.has(+c)) { chain.add(+c); c = S.heap[c] ? S.heap[c][2] : null; } }
    const newH = S.i > 0 ? S.s.h || {} : {};
    let lines = "", nodes = "";
    ids.forEach((id) => {
      const rec = S.heap[id], [x, y] = pos(id), nx = rec[2];
      const fresh = newH[id] ? " new" : "";
      const dim = !reach.has(+id) ? " dim" : "";
      if (nx !== null && L.at[nx]) {
        const [x2, y2] = pos(nx), sx = x + W - 9, sy = y + HH / 2, near = Math.abs(x2 - x) < W + G + 1, w3 = (x2 - 1 - sx) / 3, low = y + HH + (near ? 16 : 24);
        // always one curve with two bends, so an arrow can swing from one node to another
        const c = y2 === y && x2 > x && near ? [sx, sy, sx + w3, sy, sx + 2 * w3, sy, x2 - 1, sy]
          : y2 === y ? [sx, sy + 6, sx, low, x2 + W / 2, low, x2 + W / 2 - 4, y + HH + 1]
          : y2 > y ? [sx, sy, sx + 26, sy + 20, x2 + 6, y2 - 40, x2 + 6, y2 - 1]
          : [sx, sy, sx + 26, sy - 20, x2 + W / 2, y2 + HH + 34, x2 + W / 2, y2 + HH + 1];
        lines += `<path d="M${c[0]} ${c[1]}C${c.slice(2).map((q) => Math.round(q * 100) / 100).join(" ")}" class="ln${fresh}${dim}" data-k="l:${id}" marker-end="url(#${fresh ? "dvB" : "dvA"})"/>`;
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
    return card("linked list", svg(w, h, lines + nodes, C, `${chains.length > 1 ? "Linked lists" : "Linked list"}: ${chains.join("; ")}.${tagWords(at, S)}`) + noneLine(tr, e, none), { s: "llist", sub: "∅ = next is None", cls: "wide" });
  }
  // "cur = None" under a picture. The line keeps its room when no variable is None, if that happens at all in this run
  function noneLine(tr, e, none) {
    const all = tr._none = tr._none || {};
    if (all[e.kind] === undefined) all[e.kind] = replay(tr).some((S) => nodeTags(S, e.names).none.length > 0);
    return all[e.kind] ? `<div class="dv-none">${none.map((n) => `<span data-k="none:${esc(n)}"><code>${esc(n)}</code> = None</span>`).join("")}</div>` : "";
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
  // the node that a call works on: the first of these variables, as it was when the call began
  function nodeOf(tr, f, names) {
    const c = (tr.calls || [])[f], st = c && replay(tr)[c[3]], fr = st && st.frames[f];
    return fr ? Object.keys(fr).filter((k) => names.includes(k)).map((k) => fr[k]).find((v) => v === null || isNode(v)) : undefined;
  }
  function drawTree(C, e) {
    const { S, tr } = C, SS = replay(tr);
    const ids = Object.keys(S.heap).filter((id) => S.heap[id][0] === "T");
    const { at: tags, none } = nodeTags(S, e.names);
    if (!ids.length) return none.length ? card("tree", `<span class="dv-empty">${none.map((n) => `${esc(n)} = None`).join(", ")}</span>`, { s: "tree" }) : "";
    const kids = new Set(), par = {}; ids.forEach((id) => { [2, 3].forEach((k) => { const x = S.heap[id][k]; if (x !== null) { kids.add(String(x)); par[x] = id; } }); });
    const roots = ids.filter((id) => !kids.has(id));
    const T = treeLayout(S.heap, roots);
    const DX = Math.max(34, Math.min(46, 520 / Math.max(8, T.w))), DY = 56, R = 17, X = (id) => 24 + T.at[id][0] * DX, Y = (id) => 38 + T.at[id][1] * DY;
    // who is on the call stack, what each finished call returned
    const calls = tr.calls || [], first = (f) => nodeOf(tr, f, e.names);
    const path = new Set(), ret = {};
    let ghost = null;
    if (calls.length) {
      S.stack.forEach((f) => { const v = first(f); if (isNode(v)) path.add(String(v.id)); });
      calls.forEach((c, f) => { const v = first(f); if (isNode(v) && c[4] !== null && c[4] <= S.i && c[5] !== null && !isNode(c[5])) ret[v.id] = c[5]; });
      const f = S.f, v = first(f), up = calls[f] && calls[f][0] >= 0 ? first(calls[f][0]) : null;
      if (v === null && isNode(up) && calls[f][7]) ghost = [up.id, calls[f][7]];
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
      [rec[2], rec[3]].forEach((k) => { if (k === null || !T.at[k]) return; const on = path.has(id) && path.has(String(k)); lines += `<path d="M${x} ${y}L${X(k)} ${Y(k)}" class="ln tr${on ? " on" : ""}${newH[id] ? " new" : ""}" data-k="l:${k}"/>`; });
      const tg = nameTags(C, tags[id], x, y, R + 17), rt = ret[id] !== undefined ? "↩ " + cut(txt(ret[id], S.heap), 9) : "";
      if (rt) C.add(x + R + 3, y + R - 4, rt.length * 6.8 + 6, 16);
      const rv = rt ? `<text class="rv" x="${R + 3}" y="${R + 8}" data-k="rv:${id}">${esc(rt)}</text>` : "";
      nodes += `<g transform="translate(${x},${y})"><g class="nd c${tags[id] ? " at" : ""}${path.has(id) ? " path" : ""}${waiting.has(id) ? " wait" : ""}${seen.has(id) ? " seen" : ""}${newH[id] ? " new" : ""}" data-k="n:${id}"${par[id] === undefined ? "" : ` data-from="n:${par[id]}"`}><circle r="${R}"/><text y="4.5">${esc(cellText(rec[1], S.heap, 4))}</text></g>${tg}${rv}</g>`;
    });
    if (ghost && T.at[ghost[0]]) {
      const gx = X(ghost[0]) + (ghost[1] === "left" ? -DX * 0.8 : DX * 0.8), gy = Y(ghost[0]) + DY * 0.72;
      C.add(gx - 14, gy - 14, 28, 28);
      lines += `<path d="M${X(ghost[0])} ${Y(ghost[0])}L${gx} ${gy}" class="ln tr ghost" data-k="l:nil"/>`;
      nodes += `<g transform="translate(${gx},${gy})"><g class="nd c at none" data-k="n:nil" data-from="n:${ghost[0]}"><circle r="11"/><text y="4">∅</text></g></g>`;
    }
    const w = Math.max(120, 48 + Math.max(0, T.w - 1) * DX + 30), h = 38 + T.d * DY + 42;
    const val = (id) => cellText(S.heap[id][1], S.heap, 6), kid = (id, k, side) => (S.heap[id][k] !== null && S.heap[S.heap[id][k]] ? `${side} ${val(S.heap[id][k])}` : "");
    const words = `${roots.length > 1 ? "Trees" : "Tree"} with the root ${listed(roots.map(val))}.` + ids.filter((id) => T.at[id]).map((id) => { const k = [kid(id, 2, "left"), kid(id, 3, "right")].filter(Boolean); return k.length ? ` Under ${val(id)}: ${k.join(", ")}.` : ""; }).join("") + tagWords(tags, S);
    return card("tree", svg(w, h, lines + nodes, C, words) + noneLine(tr, e, ghost ? [] : none), { s: "tree", sub: calls.length ? "↩ = what the call returned" : "" });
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
        lines += `<path d="M${pa[0] + (mx - pa[0]) / u * r} ${pa[1] + (my - pa[1]) / u * r}Q${mx} ${my} ${pb[0] + (mx - pb[0]) / z * r} ${pb[1] + (my - pb[1]) / z * r}" class="ln${fresh ? " new" : ""}${cur.has(J(a)) ? " on" : ""}" data-k="e:${esc(id)}" ${it.dir ? `marker-end="url(#${fresh ? "dvB" : cur.has(J(a)) ? "dvC" : "dvA"})"` : ""}/>`;
        if (w !== undefined) lines += `<text class="ew" x="${mx}" y="${(pa[1] + 2 * my + pb[1]) / 4 - 5}">${esc(txt(w))}</text>`;
        return;
      }
      const x1 = pa[0] + dx / L * r + ox, y1 = pa[1] + dy / L * r + oy, x2 = pb[0] - dx / L * r + ox, y2 = pb[1] - dy / L * r + oy;
      lines += `<path d="M${x1} ${y1}L${x2} ${y2}" class="ln${fresh ? " new" : ""}${cur.has(J(a)) ? " on" : ""}" data-k="e:${esc(id)}" ${it.dir ? `marker-end="url(#${fresh ? "dvB" : cur.has(J(a)) ? "dvC" : "dvA"})"` : ""}/>`;
      if (w !== undefined) lines += `<text class="ew" x="${(x1 + x2) / 2 - dy / L * 10}" y="${(y1 + y2) / 2 + dx / L * 10 + 4}">${esc(txt(w))}</text>`;
    });
    G.N.forEach((a) => {
      const k = J(a), [x, y] = G.pos[k], b = bOf(a);
      const tg = nameTags(C, curs[k], x, y, 34), has = b !== null && b !== undefined, [ox, oy] = G.off[k] || [0, 26], bw = has ? wOf(txt(b), 6.4, 8) : 0;
      if (has) C.add(x + ox - bw / 2 - 2, y + oy - 10, bw + 4, 20);
      nodes += `<g transform="translate(${x},${y})"><g class="nd c${cur.has(k) ? " at" : ""}${vis.has(k) ? " seen" : ""}${q.has(k) ? " wait" : ""}" data-k="g:${esc(k)}"><circle r="17"/><text y="4.5">${esc(cellText(a, S.heap, 5))}</text></g>${tg}${has ? `<g class="bd" data-c="${esc(`${it.badge}:${k}`)}" transform="translate(${ox},${oy})"><rect x="${-bw / 2}" y="-8" width="${bw}" height="16" rx="8"/><text y="4">${esc(txt(b))}</text></g>` : ""}</g>`;
    });
    const nm = (a) => cellText(a, S.heap, 8), own = (set) => G.N.filter((a) => set.has(J(a))).map(nm), said = new Set();
    const ways = E.filter(([a, b]) => { const id = it.dir ? J([a, b]) : J([a, b].map(J).sort()); return said.has(id) ? false : said.add(id); }).map(([a, b, w]) => `${nm(a)} ${it.dir ? "→" : "–"} ${nm(b)}${w === undefined ? "" : ` (${txt(w)})`}`);
    const words = `Graph with the nodes ${listed(G.N.map(nm))}. Edges: ${ways.join(", ") || "none"}.` + Object.keys(curs).map((k) => ` ${listed(curs[k])} at ${nm(JSON.parse(k))}.`).join("")
      + (vis.size ? ` In ${it.vis}: ${listed(own(vis))}.` : "") + (q.size ? ` In ${it.q}: ${listed(own(q))}.` : "") + (badge ? ` ${it.badge}: ${G.N.filter((a) => bOf(a) !== null && bOf(a) !== undefined).map((a) => `${nm(a)} = ${txt(bOf(a))}`).join(", ")}.` : "");
    const leg = [it.badge && `badge = ${it.badge}`, it.vis && `filled = in ${it.vis}`, it.q && `dashed = in ${it.q}`].filter(Boolean).join(" · ");
    return card(it.label ? esc(it.label) : "graph", svg(G.w, G.h, lines + nodes, C, words), { s: "graph" + e.name, sub: esc(leg) });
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
      if (!pos[k]) return; const pr = [+id, +k].sort((a, b) => a - b), both = S.heap[k] && S.heap[k][2].includes(+id);
      if (both && done.has(pr.join("-"))) return; done.add(pr.join("-"));
      // drawn from the smaller number to the bigger one, whichever way the arrow points
      const [x1, y1] = pos[pr[0]], [x2, y2] = pos[pr[1]], L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L * 17, uy = (y2 - y1) / L * 17, fresh = newH[id] || newH[k];
      lines += `<path d="M${x1 + ux} ${y1 + uy}L${x2 - ux} ${y2 - uy}" class="ln${fresh ? " new" : ""}" data-k="e:${pr.join("-")}" ${both ? "" : `marker-${+k === pr[1] ? "end" : "start"}="url(#${fresh ? "dvB" : "dvA"})"`}/>`; }); });
    ids.forEach((id) => { if (!pos[id]) return; const [x, y] = pos[id];
      const tg = nameTags(C, tags[id], x, y, 34);
      nodes += `<g transform="translate(${x},${y})"><g class="nd c${tags[id] ? " at" : ""}${orig.has(id) ? "" : " copy"}${newH[id] ? " new" : ""}" data-k="n:${id}"><circle r="17"/><text y="4.5">${esc(cellText(S.heap[id][1], S.heap, 4))}</text></g>${tg}</g>`; });
    const near = (list) => list.filter((id) => S.heap[id]).map((id) => `${cellText(S.heap[id][1], S.heap, 4)} next to ${listed(S.heap[id][2].filter((k) => S.heap[k]).map((k) => cellText(S.heap[k][1], S.heap, 4))) || "nothing"}`).join("; ");
    const words = `Original graph: ${near(A)}. Copy: ${near(B) || "nothing yet"}.${tagWords(tags, S)}`;
    return card("graph", svg(410, 192, `<text class="sub" x="100" y="188">original</text><text class="sub" x="310" y="188">copy</text>` + lines + nodes, C, words), { s: "gnodes" });
  }

  /* ---- a heap: the list and the tree it stands for ---- */
  function drawHeap(C, e) {
    const { S, P, tr } = C, xs = items(get(S, e.name));
    if (!xs) return "";
    const n = Math.min(xs.length, 15), keys = keysOf(S, e.name), oldK = keysOf(P, e.name);
    const lab = xs.slice(0, n).map((x) => itemPlain(C, e.it, x)), wide = (list) => Math.max(30, ...list.map((s) => wOf(s, 7, 14)));
    // every place in the tree stays where it is during the run, if that is not too wide
    const all = tr._heaps = tr._heaps || {};
    if (!all[e.name]) { let m = 1, w = 30; replay(tr).forEach((X) => { const ys = (items(get(X, e.name)) || []).slice(0, 15); m = Math.max(m, ys.length); w = Math.max(w, wide(ys.map((y) => itemPlain({ S: X }, e.it, y)))); }); all[e.name] = [m, w]; }
    const full = 2 ** Math.floor(Math.log2(all[e.name][0])) * (all[e.name][1] + 10) + 10 <= 560, most = full ? all[e.name][0] : Math.max(1, n), bw = full ? all[e.name][1] : wide(lab);
    const D = Math.floor(Math.log2(most)), W = Math.max(2 ** D * (bw + 10) + 10, 84);
    const spot = (i) => { const d = Math.floor(Math.log2(i + 1)), k = i + 1 - 2 ** d; return [5 + (k + 0.5) * (W - 10) / 2 ** d, 18 + d * 48]; };
    let lines = "", nodes = n ? "" : `<text class="sub" x="${W / 2}" y="22">empty heap</text>`;
    for (let i = 0; i < n; i++) {
      const [x, y] = spot(i);
      if (i) { const [px, py] = spot((i - 1) >> 1); lines += `<path d="M${px} ${py}L${x} ${y}" class="ln tr" data-k="hl:${esc(e.name)}:${i}"/>`; }
      nodes += `<g transform="translate(${x - bw / 2},${y - 13})"><g class="nd${i ? "" : " at"}${P && C.changed(e.name) && !oldK.includes(keys[i]) ? " new" : ""}" data-k="${esc(e.name)}:${keys[i] || "i" + i}"><rect width="${bw}" height="26" rx="13"/><text x="${bw / 2}" y="17.5">${esc(lab[i])}</text></g></g>`;
    }
    return card(cap(e.name, e.it), svg(W, 36 + D * 48 + 2, lines + nodes, null, n ? `Heap, smallest first: ${lab.join(", ")}.` : "Empty heap"), { s: e.name, sub: "heap: smallest on top" });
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
      if (L.at[c[0]]) { const [px, pd] = L.at[c[0]]; lines += `<path d="M${px} ${16 + pd * DY + 11}L${x} ${y - 11}" class="ln tr${on.has(i) ? " on" : ""}" data-k="cl:${i}"/>`; }
      nodes += `<g transform="translate(${x - w / 2},${y - 11})"><g class="nd call${i === S.f ? " at" : on.has(i) ? " path" : fin ? " fin" : ""}${c[3] === S.i ? " new" : ""}" data-k="c:${i}"${L.at[c[0]] ? ` data-from="c:${c[0]}"` : ""} ${i === S.f ? 'data-here="1"' : ""}><rect width="${w}" height="22" rx="6"/><text x="${w / 2}" y="15">${esc(c[2] || "( )")}</text></g>${rv ? `<text class="rv" x="${w / 2}" y="34" data-k="cr:${i}">${esc(rv)}</text>` : ""}</g>`;
    });
    const fn = tr.calls[L.show[L.show.length - 1]][1], arg = (f) => `(${(tr.calls[f][2] || "").replace(/^\(|\)$/g, "").trim()})`, wait = S.stack.filter((f) => f !== S.f && L.at[f]);
    const words = `Recursion tree, ${L.show.filter((i) => tr.calls[i][3] <= S.i).length} calls so far.${L.at[S.f] ? ` Now in ${fn}${arg(S.f)}.` : ""}${wait.length ? ` Waiting: ${listed(wait.map((f) => fn + arg(f)))}.` : ""}`;
    return card(`calls to <code>${esc(fn)}</code>`, svg(Math.max(140, L.w), 16 + L.d * DY + 34, lines + nodes, C, words), { s: "calls", sub: "recursion tree", cls: "wide" });
  }

  /* ---- plain variables ---- */
  function drawChips(C, plan) {
    const { S, P, tr } = C, fr = S.frames[S.f] || {}, old = P ? P.frames[S.f] || {} : {}, { info } = survey(tr);
    const out = [];
    plan.list.filter((e) => e.kind === "calc").forEach((e) => {
      const v = get(S, `#${e.k}.calc`); if (v === undefined || v === null) return;
      const o = P ? get(P, `#${e.k}.calc`) : undefined;
      out.push(`<span class="dv-chip calc ${o !== undefined && J(o) !== J(v) ? "wr" : ""}" data-k="calc:${esc(e.name)}"><code>${esc(e.name)}</code><b class="v">${esc(cut(txt(v, S.heap), 40))}</b></span>`);
    });
    if (!plan.only) Object.keys(fr).forEach((n) => {
      if (n[0] === "#" || n[0] === "@" || kindFor(tr, n) !== "chip" || (plan.used.has(n) && plan.hidden.has(n))) return;
      const v = fr[n], ch = S.i > 0 && S.s.v && n in S.s.v, w = info[n] ? info[n].w : 0;       // w: its longest value, so that the chip keeps its size
      const o = ch && n in old && J(old[n]) !== J(v) && isNum(v) && isNum(old[n]) ? `<s>${esc(txt(old[n], S.heap))}</s>` : "";
      out.push(`<span class="dv-chip ${ch ? "wr" : ""} ${v === null ? "nul" : ""}" data-k="chip:${esc(n)}"><code>${esc(n)}</code><b class="v"${w > 1 && w < 11 ? ` style="min-width:${w}ch"` : ""}>${esc(cut(txt(v, S.heap), 44))}</b>${o}</span>`);
    });
    const r = room && room["#chips"];
    return out.length || r ? `<div class="dv-chips"${r ? ` style="min-height:${r[1]}px"` : ""}>${out.join("")}</div>` : "";
  }
  function drawStackBar(C) {
    const { S, tr } = C, calls = tr.calls || [];
    if (!tr._deep) tr._deep = Math.max(1, ...replay(tr).map((x) => x.stack.length));
    if (calls.length < 2 || tr._deep < 2 || planView(tr).list.some((e) => e.kind === "calls")) return "";
    const list = S.stack.slice(-6), r = room && room["#stack"];
    return `<div class="dv-frames"${r ? ` style="min-height:${r[1]}px"` : ""}><small>call stack</small>${S.stack.length > 6 ? "<span>…</span>" : ""}${list.map((f) => `<span class="${f === S.f ? "on" : ""}" data-k="fr:${f}">${esc(calls[f][1])}(${esc(calls[f][0] < 0 && calls[f][2].length > 18 ? "…" : cut(calls[f][2], 22))})</span>`).join("<i>›</i>")}</div>`;
  }

  /* ---------------- values on the move ----------------
     harness.py says for every step which values go where: [to, from], with 1 for the key of a new entry in a map, and 2 if it
     comes from such a key. A place is "x", ["nums", 3], ["dp", 2, 1], ["seen", "a"] or {n: node}. Here it becomes something in the picture. */
  const sel = (k, a = "data-k") => `[${a}="${String(k).replace(/["\\]/g, "\\$&")}"]`;
  function place(S, p) {
    if (typeof p === "string") {
      const v = get(S, p);
      return { v, name: p, at: isNode(v) ? [sel("n:" + v.id)] : [sel("chip:" + p) + " > .v", sel(p + ":it"), sel("card:" + p) + " .dv-scroll > *"] };
    }
    if (!Array.isArray(p)) return S.heap[p.n] ? { v: S.heap[p.n][1], at: [sel("n:" + p.n)] } : {};
    const [name, ...ix] = p, k = ix[0], jk = J(k), key = isNum(k) ? keysOf(S, name)[k] : undefined;
    let v = get(S, name); const map = v && v.$ === "d", set = v && v.$ === "s";
    ix.forEach((i) => { if (v && v.$ === "d") { const x = v.v.find(([a]) => J(a) === J(i)); v = x ? x[1] : undefined; } else if (v && v.$ === "s") v = i; else { const xs = items(v); v = xs ? xs[i] : undefined; } });
    if (map || set) { const e = sel(`${name}:${jk}`); return { v, k, at: map ? [e + " > i", sel(`${name}:${jk}`, "data-c")] : [e, sel(`${name}:${jk}`, "data-c")], key: [map ? e + " > b" : e] }; }
    return { v, at: [ix.length > 1 && sel(`${name}:${k},${ix[1]}`, "data-c"), key !== undefined && sel(`${name}:${key}:v`), key !== undefined && sel(`${name}:${key}`), sel(`${name}:${k}`, "data-c")].filter(Boolean) };
  }
  function flights(tr, i) {
    const SS = replay(tr), S = SS[i], P = SS[i - 1], out = []; if (!P) return out;
    const say = (v) => cellText(isNode(v) && P.heap[v.id] ? P.heap[v.id][1] : v, P.heap, 12);
    (S.s.m || []).forEach(([to, from, how]) => {
      const a = place(P, from), b = place(S, to); if (!a.at || !b.at || a.v === undefined) return;
      if (how === 1) { out.push({ from: a.at, to: b.key || b.at, text: say(b.k) }); return; }
      if (how === 2) { out.push({ from: a.key || a.at, to: b.at, text: say(b.v) }); return; }
      // from a pair or a list only one part goes: r, c = queue.popleft(), or max(piles)
      const parts = typeof a.v === "string" ? null : items(a.v), n = parts && !isNode(b.v) && J(b.v) !== J(a.v) ? parts.findIndex((x) => J(x) === J(b.v)) : -1;
      if (n >= 0) { const c = typeof from === "string" ? place(P, [from, n]) : a; out.push({ from: c.at.concat(a.at), to: b.at, text: say(b.v) }); return; }
      if (parts && typeof b.v === "number") return;        // the whole list doesn't become a number
      out.push({ from: a.at, to: b.at, text: say(a.v) });
    });
    const calls = tr.calls || [], c = calls[S.f];          // an answer goes back to the call that waits for it
    if (S.s.k === "r" && c && c[0] >= 0 && c[5] !== null && c[5] !== undefined && c[4] === i) {
      const text = cut(txt(c[5], S.heap), 10), tree = planView(tr).list.find((e) => e.kind === "tree");
      if (planView(tr).list.some((e) => e.kind === "calls")) out.push({ from: sel("c:" + S.f), to: sel("c:" + c[0]), text });
      if (tree) { const x = nodeOf(tr, S.f, tree.names), y = nodeOf(tr, c[0], tree.names); if (isNode(y) && !isNode(c[5])) out.push({ from: isNode(x) ? sel("n:" + x.id) : sel("n:nil"), to: sel("n:" + y.id), text }); }
    }
    return out;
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
    heads();
    room = tr._room4 || null;
    try {
      const body = plan.list.filter((e) => e.kind !== "calc").map((e) => {
        e.it._k = e.k;
        try { return (DRAW[e.kind] || drawArr)(C, e); } catch (err) { if (root.PYDSA_DEBUG) throw err; return ""; }
      }).join("");
      return drawStackBar(C) + drawChips(C, plan) + `<div class="dv-all">${body}</div>` + (S.text ? `<div class="dv-out"><small>printed</small><pre>${esc(S.text.slice(-1200))}</pre></div>` : "");
    } finally { room = null; }
  }
  // The steps in which some picture is at its biggest: the most text and boxes, or the most pointers under one cell
  function fullest(tr) {
    const best = {}, note = (k, size, i) => { if (!best[k] || size > best[k][0]) best[k] = [size, i]; };
    tr.steps.forEach((_, i) => {
      draw(tr, i).split(/(?=<figure|<div class="dv-chips|<div class="dv-frames)/).forEach((c) => {
        const k = c.slice(0, 7) === "<figure" ? (c.match(/data-s="([^"]*)"/) || [])[1] : c.slice(12, 21);
        note(k, c.replace(/<[^>]+>/g, "·").length + 4 * c.split(/"dv-(?:c|q|s|kv|tag)\b/).length, i);
        const cols = c.split('"dv-col').slice(1);           // a column is as wide as its longest text: the item or a pointer name
        if (cols.length) note(k + " columns", cols.reduce((sum, x) => sum + Math.max(4, ...x.replace(/<[^>]*>?/g, "·").split("·").map((t) => t.length + 1)), 0), i);
        const under = c.split('"dv-ps"'); if (under.length > 1) note(k + " pointers", Math.max(...under.map((x) => x.split('"dv-p"').length)), i);
      });
    });
    return Array.from(new Set(Object.values(best).map((x) => x[1])));
  }
  /* Every picture gets the room that it needs at its fullest. So nothing jumps to another place when a list grows. */
  function roomFor(tr, host, width) {
    const probe = host.ownerDocument.createElement("div"), max = {};
    probe.className = "dv-pic dv-probe"; probe.setAttribute("aria-hidden", "true"); probe.style.width = width + "px";
    tr._room4 = null; host.appendChild(probe);
    const note = (k, x) => { const r = x.getBoundingClientRect(), m = max[k] = max[k] || [0, 0]; m[0] = Math.max(m[0], Math.min(width, Math.ceil(r.width))); m[1] = Math.max(m[1], Math.ceil(r.height)); };
    fullest(tr).forEach((i) => {
      probe.innerHTML = draw(tr, i);
      probe.querySelectorAll(".dv").forEach((x) => note(x.querySelector("[data-s]").getAttribute("data-s"), x));
      const c = probe.querySelector(".dv-chips"), f = probe.querySelector(".dv-frames"); if (c) note("#chips", c); if (f) note("#stack", f);
    });
    probe.remove();
    tr._room4 = max;
  }

  /* =====================================================================
     Player
     ===================================================================== */
  const hl = (s) => (root.PYDSA_highlight ? root.PYDSA_highlight(s) : esc(s));
  const SPEEDS = [0.5, 1, 2, 4];
  let speed = 0;                                           // one choice for all players on the page
  const speedNow = () => {
    if (!speed) { try { speed = +localStorage.getItem("pydsa.speed"); } catch (e) { /* storage is blocked */ } if (!SPEEDS.includes(speed)) speed = 1; }
    return speed;
  };
  const speedBox = () => `<select class="dv-speed" aria-label="Speed" title="Speed">${SPEEDS.map((x) => `<option value="${x}" ${x === speedNow() ? "selected" : ""}>${x}×</option>`).join("")}</select>`;
  const keepSpeed = (s) => {
    speed = s; try { localStorage.setItem("pydsa.speed", s); } catch (e) { /* private mode */ }
    root.document.querySelectorAll(".dv-speed").forEach((x) => { x.value = s; });
  };
  const pace = () => Math.max(110, Math.min(850, 460 / speedNow()));      // how long one movement takes, in ms
  const onScreen = (x) => x.isConnected && x.getClientRects().length > 0;

  /* ← and → belong to the picture you look at. Inside a picture it takes them itself. Everywhere else on the page they
     go to the one that fills most of the screen: after opening a link nothing has the focus yet, and Safari never gives
     it to a button you click. Fields and other things that use the arrows themselves keep them.
     After a click with the mouse, space plays: it doesn't press the clicked button again. */
  let mouse = false, last = null;    // mouse: a mouse or finger was used last, not Tab. last: the picture that was used last
  const byMouse = () => mouse, steppers = new Map();                       // picture → [its step(d), what gets the focus]
  const steps = (el, step, spot) => { if (step) steppers.set(el, [step, spot]); else steppers.delete(el); };
  function lookedAt(from) {
    const page = root.document, box = Array.from(page.querySelectorAll(".cdlg-wrap")).pop() || from.closest(".prob, .viz-card") || page, H = root.innerHeight;
    let best = null, most = 0.35;    // less than a third of it on the screen: that isn't what you look at
    Array.from(steppers.keys()).sort((a, b) => (a.compareDocumentPosition(b) & 2 ? 1 : -1)).forEach((el) => {
      if (!el.isConnected) { steppers.delete(el); return; }
      const r = el.getBoundingClientRect(), share = r.height && box.contains(el) ? (Math.min(r.bottom, H) - Math.max(r.top, 0)) / Math.min(r.height, H) : 0;
      if (share > 0.35 && share + (el === last ? 0.3 : 0) > most + 0.01) { most = share + (el === last ? 0.3 : 0); best = el; }
    });
    return best;
  }
  if (root.document) {
    root.document.addEventListener("pointerdown", (e) => { mouse = true; steppers.forEach((_, el) => { if (el.contains(e.target)) last = el; }); }, true);
    root.document.addEventListener("keydown", (e) => { if (e.key === "Tab") mouse = false; }, true);
    root.document.addEventListener("keydown", (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], t = e.target;
      if (!d || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !t.closest || t.closest(".coach")) return;
      const free = t === root.document.body || t === root.document.documentElement || t.id === "app" || t.matches('button, a, summary, input[type="checkbox"]');
      const el = free && (mouse || !t.matches('[role="tab"]')) && lookedAt(t); if (!el) { mouse = false; return; }
      const [step, spot] = steppers.get(el); e.preventDefault(); last = el; spot.focus({ preventScroll: true }); step(d);
    });
  }

  // The height of the highest of these notes. They are tried out in a hidden copy of the note's box
  function noteRoom(note, list) {
    const probe = note.ownerDocument.createElement("div");
    probe.className = "dv-probe"; probe.setAttribute("aria-hidden", "true"); probe.style.width = note.offsetWidth + "px";
    probe.innerHTML = list.map((x) => `<${note.localName} class="${note.className}" style="min-height:0">${x}</${note.localName}>`).join("");
    note.parentNode.insertBefore(probe, note);
    const h = Math.max(0, ...Array.from(probe.children).map((x) => x.offsetHeight));
    probe.remove(); return h;
  }

  // A picture that is wider than its place scrolls along with what happens in it
  const twins = (x) => { const s = x.closest(".cv-stage"); return s && x.closest(".cv-line") ? Array.from(s.querySelectorAll(".cv-line .dv-scroll")).filter((y) => y !== x && Math.abs(y.scrollWidth - x.scrollWidth) < 3) : []; };      // rows above and below that are equally wide
  function follow(box, moving) {
    const done = new Set();
    box.querySelectorAll(".dv-scroll").forEach((x) => {
      if (x.scrollWidth <= x.clientWidth + 4 || done.has(x)) return;
      const b = x.getBoundingClientRect(), span = (list) => { const r = Array.from(list).map((y) => y.getBoundingClientRect()).filter((y) => y.width); return r.length ? [Math.min(...r.map((y) => y.left)), Math.max(...r.map((y) => y.right))] : null; };
      const fits = (s) => s && s[1] - s[0] <= b.width - 24;
      let s = span(x.querySelectorAll('[data-here="1"]'));
      if (!s) {
        const all = span(x.querySelectorAll(".dv-p, .rd, .wr, .dv-c.at, .dv-ring.cur, .dv-tagg, .nd.at, .nd.new, .cur, .src")), hot = span(x.querySelectorAll(".rd, .wr, .dv-ring.cur, .nd.new, .cur"));
        s = fits(all) ? all : fits(hot) ? hot : span(Array.from(x.querySelectorAll(".rd, .wr, .dv-p, .dv-c.at, .dv-tagg, .nd.at")).slice(0, 1));
      }
      if (!s) return;
      const pair = twins(x); pair.forEach((y) => done.add(y));      // this row leads, the others go along
      const still = s[0] >= b.left + 8 && s[1] <= b.right - 8, left = still ? x.scrollLeft : Math.max(0, x.scrollLeft + (s[0] + s[1]) / 2 - b.left - b.width / 2);
      (still ? pair.filter((y) => Math.abs(y.scrollLeft - left) > 1) : pair.concat(x)).forEach((y) => { if (moving && y.scrollTo) y.scrollTo({ left, behavior: "smooth" }); else y.scrollLeft = left; });
    });
  }

  /* mountPlayer(el, {code, trace, want, note}) -> {destroy, go} */
  function mountPlayer(el, o) {
    const tr = o.trace, n = tr.steps.length, marks = tr.marks || [];
    if (!n) { el.innerHTML = `<div class="lab-note">Nothing to step through.</div>`; return { destroy() {} }; }
    const lines = o.code.replace(/\s+$/, "").split("\n"), ran = new Set(tr.steps.map((s) => s.l));
    const html = hl(lines.join("\n")).split("\n");
    let cur = 0, timer = null, width = 0;
    el.innerHTML = `
      ${marks.length > 1 ? `<div class="sx-pipe dv-marks" role="group" aria-label="Jump to a part of the run">${marks.map((m, k) => `<button class="lab-chip" data-mark="${k}" title="Step ${m[0] + 1}">${esc(m[1])}</button>`).join("")}</div>` : ""}
      <div class="lab-stage dv-stage" tabindex="-1">
        <div class="lab-head">
          <span class="lab-step"></span>
          <span class="lab-nav">
            <button class="btn small" data-go="first" title="Back to the start (Home)" aria-label="First step">⏮</button>
            <button class="btn small" data-go="-1" title="Previous step (←)">◀<span class="wd">Prev</span></button>
            <button class="btn small primary" data-go="play" title="Play / pause (space)">▶ Play all</button>
            <button class="btn small" data-go="1" title="Next step (→)"><span class="wd">Next</span>▶</button>
            ${speedBox()}
          </span>
        </div>
        <input type="range" class="dv-scrub" min="0" max="${n - 1}" value="0" aria-label="Step">
        <p class="dv-note" aria-live="polite"></p>
        <div class="dv-body">
          <div class="dv-code" tabindex="0" aria-label="Code, current line highlighted"><pre class="py"><i class="cl-bar"></i>${html.map((h, i) => `<span class="cl ${ran.has(i + 1) ? "" : "never"}" data-l="${i + 1}"><i>${i + 1}</i>${h || " "}</span>`).join("")}</pre></div>
          <div class="dv-pic"></div>
        </div>
        <div class="dv-legend"><span class="k rd">looked at</span><span class="k wr">changed</span><span class="k at">pointer here</span>${/"win"/.test(J(tr.view || [])) ? '<span class="k in">window</span>' : ""}${/"mark"/.test(J(tr.view || [])) ? '<span class="k mk">best so far</span>' : ""}</div>
      </div>`;
    const pic = el.querySelector(".dv-pic"), note = el.querySelector(".dv-note"), scrub = el.querySelector(".dv-scrub"), code = el.querySelector(".dv-code"), bPlay = el.querySelector('[data-go="play"]'), bar = el.querySelector(".cl-bar"), frame = el.querySelector(".dv-stage");
    const cls = Array.from(el.querySelectorAll(".cl")), chips = Array.from(el.querySelectorAll("[data-mark]"));
    const say = (x) => esc(cut(o.show ? o.show(x) : J(x).replace(/,/g, ", ").replace(/null/g, "None").replace(/true/g, "True").replace(/false/g, "False"), 160));
    const words = (i) => {
      const st = tr.steps[i]; let end = "";
      if (i === n - 1) end = tr.error ? "" : tr.truncated ? ` <span class="dv-res">Stopped after ${tr.truncated} steps. Try a smaller input to see the end.</span>`
        : tr.out !== undefined ? ` <span class="dv-res ${o.want === undefined ? "" : o.good === false ? "bad" : "ok"}">Answer: <b>${say(tr.out)}</b>${o.want !== undefined ? (o.good === false ? " ✗" : " ✓") : ""}</span>${o.want !== undefined && o.good === false ? ` <span class="dv-res">Expected: <b>${say(o.want)}</b></span>` : ""}` : "";
      return `${st.c === undefined ? "" : `<span class="dv-tf ${st.c ? "t" : "f"}">${st.c ? "yes" : "no"}</span>`}${md(st.n || "")}${end}`;
    };

    // the longest notes and the fullest pictures decide how much room there is, so nothing jumps while it plays
    function measure() {
      const w = pic.clientWidth; if (!w || w === width) return false;
      width = w; pic.style.minHeight = "";
      const len = (i) => (tr.steps[i].n || "").length;
      note.style.minHeight = Math.min(170, noteRoom(note, tr.steps.map((_, i) => i).sort((a, b) => len(b) - len(a)).slice(0, 6).concat(n - 1).map(words))) + "px";
      try { roomFor(tr, pic.parentNode, w); } catch (err) { if (root.PYDSA_DEBUG) throw err; }
      return true;
    }

    // how: 1 = one step on (values fly), true = move there, nothing = just show it
    function show(i, how) {
      i = Math.max(0, Math.min(n - 1, i));
      const on1 = how && i === cur + 1, S = replay(tr)[i], st = tr.steps[i];
      let fly = []; if (on1) try { fly = flights(tr, i); } catch (err) { if (root.PYDSA_DEBUG) throw err; }
      const moving = !!how && i !== cur;
      cur = i;
      MOVE.paint(pic, draw(tr, i), { animate: moving, ms: pace(), flights: fly, fix: (m) => follow(pic, m) });
      reach(pic);
      const h = pic.offsetHeight; if (h > (parseFloat(pic.style.minHeight) || 0)) pic.style.minHeight = h + "px";
      note.innerHTML = words(i);
      note.classList.toggle("err", st.k === "e");
      el.querySelector(".lab-step").textContent = `Step ${i + 1} of ${n}`;
      scrub.value = i; scrub.setAttribute("aria-valuetext", `Step ${i + 1} of ${n}`);
      const waiting = new Set((tr.calls && tr.calls.length ? S.stack.slice(1) : []).map((f) => tr.calls[f][6]).filter(Boolean));
      cls.forEach((c, k) => { c.classList.toggle("on", k + 1 === st.l); c.classList.toggle("wait", k + 1 !== st.l && waiting.has(k + 1)); });
      const on = cls[st.l - 1];
      if (on) { bar.style.transform = `translateY(${on.offsetTop}px)`; bar.style.height = on.offsetHeight + "px"; bar.style.opacity = "1"; } else bar.style.opacity = "0";
      if (on && code.scrollHeight > code.clientHeight + 4) {
        const y = on.getBoundingClientRect().top - code.getBoundingClientRect().top + code.scrollTop, H = code.clientHeight;
        if (y < code.scrollTop + 10 || y > code.scrollTop + H - 40) { const top = Math.max(0, y - H / 2); if (moving && !MOVE.still() && code.scrollTo) code.scrollTo({ top, behavior: "smooth" }); else code.scrollTop = top; }
      }
      let m = -1; marks.forEach((x, k) => { if (x[0] <= i) m = k; });
      chips.forEach((c, k) => { const isOn = k === m; if (isOn && !c.classList.contains("on")) { const box = c.parentElement; if (c.offsetLeft < box.scrollLeft || c.offsetLeft + c.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = c.offsetLeft - box.clientWidth / 2; } c.classList.toggle("on", isOn); });
      el.querySelector('[data-go="-1"]').disabled = el.querySelector('[data-go="first"]').disabled = i === 0;
      el.querySelector('[data-go="1"]').disabled = i === n - 1;
      button();
      if (o.onStep) o.onStep(i, st);
    }
    const button = () => { bPlay.textContent = timer ? "⏸ Pause" : cur >= n - 1 && n > 1 ? "↻ Again" : "▶ Play all"; };
    const stop = () => { clearTimeout(timer); timer = null; button(); };
    const beat = () => { const len = (tr.steps[cur].n || "").length; return (800 + Math.min(1700, len * 15)) / speedNow(); };        // time to look and to read
    const tick = () => { if (!onScreen(el) || cur >= n - 1) { stop(); return; } show(cur + 1, true); if (cur >= n - 1) stop(); else timer = setTimeout(tick, beat()); };
    const play = () => { if (timer) { stop(); return; } const again = cur >= n - 1; if (again) show(0, true); timer = setTimeout(tick, again ? beat() : 350); button(); };
    const onClick = (e) => {
      const b = e.target.closest("[data-go],[data-mark],.cl"); if (!b || !el.contains(b)) return;
      if (b.dataset.mark) { stop(); show(marks[+b.dataset.mark][0], true); return; }
      if (b.classList.contains("cl")) {     // click a line: jump to the next time it runs
        if (root.getSelection && String(root.getSelection())) return;
        const l = +b.dataset.l; let k = tr.steps.findIndex((s, i) => i > cur && s.l === l); if (k < 0) k = tr.steps.findIndex((s) => s.l === l);
        if (k >= 0) { stop(); show(k, true); }
        return;
      }
      const g = b.dataset.go;
      if (g === "play") play();
      else if (g === "first") { stop(); show(0, true); }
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
      else if (e.key === "Home") { e.preventDefault(); stop(); show(0, true); }
      else if (e.key === "End") { e.preventDefault(); stop(); show(n - 1, true); }
      else if (e.key === " " && (mouse || e.target.tagName !== "BUTTON")) { e.preventDefault(); if (e.target.tagName === "BUTTON") frame.focus({ preventScroll: true }); play(); }
    };
    el.addEventListener("click", onClick);
    el.addEventListener("keydown", onKey);
    el.addEventListener("focusin", onFocus);
    scrub.addEventListener("input", () => { const k = +scrub.value; stop(); show(k, Math.abs(k - cur) === 1); });
    el.querySelector(".dv-speed").addEventListener("change", (e) => { keepSpeed(+e.target.value); if (mouse) frame.focus({ preventScroll: true }); });
    steps(el, (d) => { stop(); show(cur + d, true); }, frame);
    measure();
    show(o.start || 0);
    // the chat opened next to it, the phone was turned, the tab came into view, …
    const watch = root.ResizeObserver ? new ResizeObserver(() => { if (measure()) show(cur); else reach(pic); }) : null; if (watch) watch.observe(pic);
    return { go: show, stop, destroy() { stop(); steps(el); if (watch) watch.disconnect(); MOVE.settle(pic); el.removeEventListener("click", onClick); el.removeEventListener("keydown", onKey); el.removeEventListener("focusin", onFocus); el.innerHTML = ""; } };
  }

  root.PYDSA_VIZ = { mountPlayer, reach, follow, twins, draw, flights, replay, heads, txt, cellText, md, esc, speedNow, speedBox, keepSpeed, pace, onScreen, noteRoom, steps, byMouse };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PYDSA_VIZ;
})(typeof window !== "undefined" ? window : globalThis);
