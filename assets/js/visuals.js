/* =========================================================================
   Concept pictures, part 1. Each entry: { id, title, blurb, render(el) }.
   Plain DOM and inline SVG, no libraries. The helpers are shared with parts 2 and 3.
   ========================================================================= */
(function () {
  "use strict";
  const VIZ = window.PYDSA_VIZ, MOVE = window.PYDSA_MOVE, { esc, md } = VIZ;
  const V = (window.VISUALS = []);
  const $ = (s, r) => r.querySelector(s);

  /* ---------------- movement ---------------- */
  /* Draws a picture into its box. What was there before moves to its new place: data-k says who is who (see move.js).
     o: animate: false = no movement, fly: [[from, to, text], …] = values that fly from one place to another */
  function paint(box, html, o = {}) {
    VIZ.heads();
    MOVE.paint(box, html, {
      animate: o.animate !== false, ms: o.ms || VIZ.pace(), flights: (o.fly || []).map(([from, to, text]) => ({ from, to, text: String(text) })),
      fix: (moving) => { VIZ.reach(box); VIZ.follow(box, moving); },
    });
  }
  // addresses for fly: box 3 of the row "cur", the value in the chip "best", tree node 7 and the text under it
  const at = (id, i) => `[data-c="${id}:${i}"]`, inChip = (k) => `[data-k="chip:${k}"] > .v`, atNode = (id) => `[data-k="n:${id}"]`, subOf = (id) => `[data-k="s:${id}"]`;
  const isK = (v) => (v === undefined || v === null ? "" : ` data-k="${esc(v)}"`), isC = (id, i) => (id === undefined ? "" : ` data-c="${esc(id)}:${i}"`);

  /* ---------------- helpers ---------------- */
  const seg = (name, options, cur, label) => `<div class="seg" role="group" aria-label="${esc(label || name)}" data-seg="${name}">${options.map(([v, t]) =>
    `<button type="button" data-v="${esc(v)}" aria-pressed="${String(v) === String(cur)}" class="${String(v) === String(cur) ? "on" : ""}">${esc(t)}</button>`).join("")}</div>`;
  const onSeg = (el, name, fn) => el.addEventListener("click", (e) => {
    const b = e.target.closest(`[data-seg="${name}"] button`); if (!b) return;
    b.parentElement.querySelectorAll("button").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
    fn(b.dataset.v);
  });
  const stepper = (name, label, v, min, max) => `<span class="chk">${esc(label)} <span class="vstep" data-step="${name}" data-min="${min}" data-max="${max}"><button type="button" aria-label="${esc(label)}: less">−</button><b>${v}</b><button type="button" aria-label="${esc(label)}: more">+</button></span></span>`;
  const onStep = (el, name, fn) => el.addEventListener("click", (e) => {
    const b = e.target.closest(`[data-step="${name}"] button`); if (!b) return;
    const w = b.parentElement, x = $("b", w), v = Math.max(+w.dataset.min, Math.min(+w.dataset.max, +x.textContent + (b === w.firstElementChild ? -1 : 1)));
    x.textContent = v; fn(v);
  });
  const onText = (el, name, fn) => { let t; el.addEventListener("input", (e) => { if (e.target.dataset.text !== name) return; clearTimeout(t); t = setTimeout(() => fn(e.target.value), 200); }); };
  const text = (name, label, v, max = 14) => `<label class="chk">${esc(label)} <input class="vtext" data-text="${name}" value="${esc(v)}" maxlength="${max}" autocapitalize="off" autocomplete="off" spellcheck="false"></label>`;
  const on = (el, attr, fn) => {
    el.addEventListener("click", (e) => { const b = e.target.closest(`[data-${attr}]`); if (b) fn(b.dataset[attr], b); });
    // parts of an svg picture are buttons too: Enter or space, and the focus stays where it was after the picture is drawn again
    el.addEventListener("keydown", (e) => {
      const b = (e.key === "Enter" || e.key === " ") && e.target.closest(`g[data-${attr}]`); if (!b) return;
      e.preventDefault(); const v = b.dataset[attr]; fn(v, b);
      const next = $(`g[data-${attr}="${CSS.escape(v)}"]`, el) || $(`g[data-${attr}]`, el); if (next) next.focus();
    });
  };
  const press = (attr, v, label) => `data-${attr}="${esc(v)}" tabindex="0" role="button" aria-label="${esc(label)}"`;
  const btn = (attr, v, t, cls = "") => `<button type="button" class="btn small ${cls}" data-${attr}="${esc(v)}">${esc(t)}</button>`;
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const num = (x) => Number(x).toLocaleString("en-US");
  const plural = (n, w) => `${num(n)} ${w}${n === 1 ? "" : "s"}`;

  // A row of boxes, the same look as in the step-through player.
  // o: id -> gives the boxes an address, ptr(i) -> labels under box i (many: the same label under several boxes), col(i) / cell(i) -> classes,
  //    style(i) -> style of the box, pick -> data attribute that makes boxes clickable
  const under = (o, i) => `<div class="dv-ps">${(o.ptr ? o.ptr(i) : []).map((p) => `<span class="dv-p"${isK("p:" + p + (o.many ? i : ""))}>${esc(p)}</span>`).join("")}</div>`;
  const row = (xs, o = {}) => `<div class="dv-scroll"><div class="dv-arr ${o.cls || ""} ${o.ptr ? "" : "noptr"}" data-auto=".dv-c">${xs.map((x, i) => {
    const t = o.pick ? "button" : "div";
    return `<div class="dv-col ${o.col ? o.col(i) : ""}">${o.ix === false ? "" : `<span class="dv-ix">${o.ix ? esc(o.ix(i)) : i}</span>`}<${t} ${o.pick ? `type="button" data-${o.pick}="${i}"` : ""} class="dv-c ${o.cell ? o.cell(i) : ""}"${isC(o.id, i)}${o.style ? ` style="${o.style(i)}"` : ""}>${x === null || x === undefined ? "" : esc(x)}</${t}>${under(o, i)}</div>`;
  }).join("")}</div></div>`;
  // Bars with a number on top; clickable like row(). o.key(i) -> who this bar is, so it can change its place. o.low -> the value at the bottom
  const bars = (xs, o = {}) => { const low = o.low || 0, top = (o.top || Math.max(1, ...xs)) - low, h = (x) => Math.round(100 * (x - low) / top); return `<div class="dv-scroll"><div class="dv-arr ${o.cls || ""} ${o.ptr ? "" : "noptr"}">${xs.map((x, i) =>
    `<div class="dv-col ${o.col ? o.col(i) : ""}"${o.key ? isK("b:" + o.key(i)) : ""}><span class="dv-bv">${esc(x)}</span><div class="dv-barbox"><${o.pick ? `button type="button" data-${o.pick}="${i}" aria-label="${esc(x)}"` : "div"} class="dv-c dv-bar ${o.cell ? o.cell(i) : ""}"${o.key ? "" : isK("bar:" + i) + ' data-size="h"'}${isC(o.id, i)} style="height:${Math.max(4, h(x))}px"></${o.pick ? "button" : "div"}>${o.fill && o.fill(i) ? `<span class="dv-fill" style="height:${h(o.fill(i))}px"></span>` : ""}</div>${o.ix === false ? "" : `<span class="dv-ix">${i}</span>`}${under(o, i)}</div>`).join("")}</div></div>`; };
  const line = (label, html, sub, id) => `<div class="cv-line"${isK("line:" + (id || label))}><div class="cv-lab"><code>${esc(label)}</code>${sub ? `<small>${esc(sub)}</small>` : ""}</div>${html}</div>`;
  // all -> the chips of every step: each one gets room for its longest value, so it doesn't push the others around
  const chips = (list, all) => {
    const wide = {}; (all || []).forEach((l) => l.forEach(([n, v]) => { wide[n] = Math.max(wide[n] || 0, String(v).length); }));
    return `<div class="dv-chips">${list.map(([n, v, cls]) => `<span class="dv-chip ${cls || ""}"${isK("chip:" + n)}><code>${esc(n)}</code><span class="v"${wide[n] > 1 ? ` style="min-width:${wide[n]}ch"` : ""}>${esc(v)}</span></span>`).join("")}</div>`;
  };
  // Lists of things. o: id -> an address for each, key(x, i) -> who it is, when it can move from one list to another
  const who = (o, x, i) => (o.key ? isK(o.key(x, i)) : "") + isC(o.id, i);
  const tags = (list, cls, o = {}) => `<div class="dv-map"${o.key ? "" : ' data-auto=".dv-tag"'}>${list.length ? list.map((x, i) => `<span class="dv-tag ${cls ? cls(x, i) : ""}"${who(o, x, i)}>${esc(x)}</span>`).join("") : `<span class="dv-empty">empty</span>`}</div>`;
  // the newest item lies on top (the list has it last). o.n -> room for so many: the bottom stays where it is
  const stack = (list, o = {}) => `<div class="dv-stack" style="--n:${Math.max(1, o.n || 0, list.length)}"${o.key ? "" : ' data-auto=".dv-s:not(.dv-empty)" data-back="both"'}>${list.length ? list.map((x, i) => `<div class="dv-s ${i < list.length - 1 ? "" : "top"} ${i === list.length - 1 && o.fresh ? "wr" : ""}"${who(o, x, i)}>${esc(x)}</div>`).reverse().join("") : `<div class="dv-s dv-empty">empty</div>`}</div>`;
  const queueRoom = (lists) => 104 + Math.max(...lists.map((l) => l.reduce((n, x) => n + String(x).length * 7.9 + 26, 0)));
  const queue = (list, o = {}) => `<div class="dv-scroll"><div class="dv-queue"${o.key ? "" : ' data-auto=".dv-q" data-back'}><small>out ←</small>${list.length ? list.map((x, i) => `<div class="dv-q ${o.cls ? o.cls(x, i) : ""}"${who(o, x, i)}>${esc(x)}</div>`).join("") : `<span class="dv-empty">empty</span>`}<small>← in</small></div></div>`;
  // o.w -> at least so wide, so it keeps its width when something is taken out
  const card = (title, html, o = {}) => `<figure class="dv"${isK("card:" + title)}${o.w ? ` style="min-width:min(100%,${Math.round(o.w)}px)"` : ""}><figcaption>${md(title)}</figcaption>${html}</figure>`;
  const table = (head, rows, o = {}) => `<div class="vt-wrap"><table class="vt"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r, i) => `<tr class="${o.row ? o.row(i) : ""}">${r.map((x) => `<td>${md(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

  /* The explanation above a picture without steps. longest: its longest texts. There is room for them, so the picture below stays where it is */
  function talk(el, longest) {
    const note = $(".cv-note", el); let width = 0;
    const room = () => { const w = note.clientWidth; if (w && w !== width) { width = w; note.style.minHeight = VIZ.noteRoom(note, longest) + "px"; } };
    room(); if (window.ResizeObserver) new ResizeObserver(room).observe(note);
    return (html) => { if (note.innerHTML !== html) note.innerHTML = html; };
  }
  const NOTE = `<div class="viz-explain cv-note" aria-live="polite"></div>`;

  /* One click that does several things: draw() shows them one after the other. Each one may return how many ms to wait longer.
     end() does the rest at once, for the next click */
  function chain(el, draw) {
    let left = [], timer = 0;
    const end = () => { clearTimeout(timer); timer = 0; if (left.length) { left.splice(0).forEach((f) => f()); draw(); } };
    const step = () => {
      timer = 0; if (MOVE.still() || !VIZ.onScreen(el)) { end(); return; }
      const more = left.shift()() || 0; draw(); if (left.length) timer = setTimeout(step, VIZ.pace() * 1.1 + more);
    };
    return { run: (list) => { end(); left = list; step(); }, end };
  }

  /* A small player. o.frames() -> [{note, fly, …}], o.draw(frame, i, frames) -> HTML, o.controls() -> HTML above it.
     Each step stays as long as its note takes to read. o.ms: a fixed time, for pictures where one step says little. */
  function player(el, o) {
    let fs = [], i = 0, timer = 0, width = 0;
    el.innerHTML = `<div class="viz-controls cv-ctl"></div>
      <div class="cv-nav" role="group" aria-label="Steps"><button type="button" class="btn small" data-go="first" title="Back to the start (Home)" aria-label="Back to the start">⏮</button><button type="button" class="btn small" data-go="prev" title="Previous step (←)" aria-label="One step back">◀</button><button type="button" class="btn small primary" data-go="play" title="Play / pause (space)">▶ Play</button><button type="button" class="btn small" data-go="next" title="Next step (→)">Next ▶</button><input type="range" min="0" value="0" aria-label="Step"><span class="cv-count"></span>${VIZ.speedBox()}</div>
      <div class="viz-explain cv-note" aria-live="polite"></div><div class="cv-stage" tabindex="-1"></div>`;
    const ctl = $(".cv-ctl", el), nav = $(".cv-nav", el), range = $("input", nav), count = $(".cv-count", el), note = $(".cv-note", el), stage = $(".cv-stage", el), play = $('[data-go="play"]', el), next = $('[data-go="next"]', el);
    const beat = () => (o.ms || 900 + Math.min(2300, 17 * (fs[i].note || "").length)) / VIZ.speedNow();
    // move: true = go there, "new" = only the old picture turns into the new one, nothing = just show it
    const show = (to, move) => {
      const one = move === true && to === i + 1; i = to; const f = fs[i];
      stage.classList.toggle("back", !one);              // what happens one after the other is only shown on the way forward
      paint(stage, o.draw(f, i, fs), { animate: !!move && !(o.ms < 300), ms: Math.min(VIZ.pace(), Math.max(90, beat() * 0.8)), fly: one || move === "new" ? f.fly : [] });
      const h = stage.offsetHeight; if (h > (parseFloat(stage.style.minHeight) || 0)) stage.style.minHeight = h + "px";
      note.innerHTML = md(f.note || "");
      range.value = i; range.setAttribute("aria-valuetext", `Step ${i + 1} of ${fs.length}`); count.textContent = `${i + 1} / ${fs.length}`;
      el.querySelectorAll('[data-go="first"],[data-go="prev"]').forEach((b) => (b.disabled = !i)); next.disabled = i >= fs.length - 1;
      label();
    };
    const label = () => { play.textContent = timer ? "⏸ Pause" : i >= fs.length - 1 && fs.length > 1 ? "↻ Again" : "▶ Play"; note.setAttribute("aria-live", timer ? "off" : "polite"); };
    const stop = () => { clearTimeout(timer); timer = 0; label(); };
    const go = (to, move = true) => { to = Math.max(0, Math.min(fs.length - 1, to)); show(to, move && to !== i); };
    const tick = () => { if (!VIZ.onScreen(el) || i >= fs.length - 1) { stop(); return; } go(i + 1); if (i >= fs.length - 1) stop(); else timer = setTimeout(tick, beat()); };
    const start = () => { if (timer || fs.length < 2) return; const again = i >= fs.length - 1; if (again) go(0); timer = setTimeout(tick, again ? beat() : Math.min(350, beat())); label(); };
    const user = (to) => { stop(); go(to); };
    nav.addEventListener("click", (e) => {
      const b = e.target.closest("[data-go]"); if (!b) return; const g = b.dataset.go;
      if (g === "play") { if (timer) stop(); else start(); } else user(g === "first" ? 0 : i + (g === "next" ? 1 : -1));
    });
    range.addEventListener("input", () => { const to = +range.value; stop(); go(to, Math.abs(to - i) === 1); });
    $(".dv-speed", nav).addEventListener("change", (e) => { VIZ.keepSpeed(+e.target.value); if (VIZ.byMouse()) stage.focus({ preventScroll: true }); });
    VIZ.steps(el, (d) => { if (fs.length > 1) user(i + d); }, stage);
    // arrow keys, Home, End and space, as in the player of the problems. A wide picture that you went to with Tab scrolls with them instead
    let wide = false;
    // equally wide rows scroll together. first: the one that is being scrolled, the others only go along
    let first = null, rest = 0;
    el.addEventListener("scroll", ({ target: x }) => {
      if (!x.matches || !x.matches(".cv-line .dv-scroll") || (first && first !== x)) return;
      first = x; clearTimeout(rest); rest = setTimeout(() => { first = null; }, 150);
      VIZ.twins(x).forEach((y) => { if (Math.abs(y.scrollLeft - x.scrollLeft) > 1) y.scrollLeft = x.scrollLeft; });
    }, { capture: true, passive: true });
    el.addEventListener("focusin", (e) => { wide = e.target.matches(".dv-scroll:focus-visible, .vt-wrap:focus-visible"); });
    el.addEventListener("keydown", (e) => {
      if (wide || fs.length < 2 || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.target.matches("input, select, textarea") && !(e.target === range && e.key === " "))) return;
      const d = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: fs.length - 1 }[e.key];
      if (d !== undefined) { e.preventDefault(); user(d); }
      else if (e.key === " " && (VIZ.byMouse() || !e.target.closest('button, [role="button"]'))) { e.preventDefault(); if (e.target.closest("button")) stage.focus({ preventScroll: true }); if (timer) stop(); else start(); }
    });
    // room for the longest note and for the fullest picture, so nothing below them moves
    // The highest picture is one of those with the most in it, with the most text (its tags need a second line) or with the most pointers on one box
    const highest = () => {
      const text = (x) => x.replace(/<svg[\s\S]*?<\/svg>|<[^>]*>/g, "").length, piled = (x) => Math.max(0, ...(x.match(/(?:<span class="dv-p"[^>]*>[^<]*<\/span>)+/g) || []).map((y) => y.split("dv-p").length));
      const all = fs.map((f, n) => { const x = o.draw(f, n, fs); return [x, x.length, text(x), piled(x)]; }), most = (k) => all.slice().sort((a, b) => b[k] - a[k]).slice(0, k < 3 ? 4 : 1).map((x) => x[0]);
      return Array.from(new Set([1, 2, 3].flatMap(most)));
    };
    const measure = () => {
      const w = note.clientWidth; if (!w) return; width = w;
      stage.style.minHeight = VIZ.noteRoom(stage, highest()) + "px";
      note.style.minHeight = VIZ.noteRoom(note, fs.map((f) => f.note || "").sort((a, b) => b.length - a.length).slice(0, 6).map(md)) + "px";
    };
    if (window.ResizeObserver) new ResizeObserver(() => { if (note.clientWidth && note.clientWidth !== width) { measure(); show(i); } }).observe(note);
    // all: the controls change too. move: "new" = the old picture turns into the new one. to: the step to start with
    const load = (all, move, to = 0) => {
      if (all) ctl.innerHTML = o.controls ? o.controls() : "";
      fs = o.frames(); clearTimeout(timer); timer = 0; range.max = fs.length - 1; nav.hidden = fs.length < 2;
      const first = !stage.firstChild; measure(); show(Math.max(0, Math.min(fs.length - 1, to)), move);
      if (!move && !first && !MOVE.still() && stage.animate) stage.animate([{ opacity: 0.3 }, { opacity: 1 }], 220);
    };
    load(true);
    return { load, go, stop, play: start, at: () => i, size: () => fs.length };
  }

  /* svg pictures of trees. kids(id) -> child ids. Children sit under their parent, leaves side by side */
  function layout(root, kids, gx = 40, gy = 56) {
    const pos = {}; let leaf = 0, deep = 0;
    (function go(id, d) { deep = Math.max(deep, d); const ks = kids(id); ks.forEach((x) => go(x, d + 1)); pos[id] = { x: ks.length ? (pos[ks[0]].x + pos[ks[ks.length - 1]].x) / 2 : leaf++ * gx, y: d * gy }; })(root, 0);
    return { pos, w: Math.max(0, leaf - 1) * gx, h: deep * gy };
  }
  // binary trees: x is the place in left-to-right order. node = {k, v, l, r}
  function binary(root, gx = 38, gy = 56) {
    const pos = {}; let n = 0, deep = 0;
    (function go(t, d) { if (!t) return; go(t.l, d + 1); pos[t.k] = { x: n++ * gx, y: d * gy }; deep = Math.max(deep, d); go(t.r, d + 1); })(root, 0);
    return { pos, w: Math.max(0, n - 1) * gx, h: deep * gy };
  }
  // px, py: empty space around the picture. It may shrink to 72% on a phone before it starts to scroll
  const svg = (w, h, body, px = 26, py = px) => `<div class="dv-scroll"><svg class="dv-svg" style="--w:${Math.round(w + 2 * px)}px" viewBox="${-px} ${-py} ${w + 2 * px} ${h + 2 * py}" width="${w + 2 * px}" height="${h + 2 * py}" ${/ role="button"/.test(body) ? 'role="group" aria-label="Picture. Its parts are buttons."' : 'aria-hidden="true"'}>${body}</svg></div>`;
  // o.id -> who this is, o.from -> a new node grows out of that one, o.sub -> a text under it
  const node = (p, label, cls = "", o = {}) => { const wd = Math.max(30, String(label).length * 7.6 + 14), id = o.id === undefined ? label : o.id; return `<g class="nd ${cls}"${isK("n:" + id)}${grows(o.from)} ${o.attr || ""}>${o.box ? `<rect x="${p.x - wd / 2}" y="${p.y - 14}" width="${wd}" height="28" rx="7"/>` : `<circle cx="${p.x}" cy="${p.y}" r="${o.r || 17}"/>`}<text x="${p.x}" y="${p.y + 4.5}">${esc(label)}</text></g>${o.sub ? `<text class="rv"${isK("s:" + id)} style="text-anchor:middle" x="${p.x}" y="${p.y + (o.r || 17) + 14}">${esc(o.sub)}</text>` : ""}`; };
  const grows = (from) => (from === undefined || from === null ? "" : ` data-from="n:${esc(from)}"`);
  const link = (a, b, cls = "", id, from) => `<path class="ln ${cls}"${id === undefined ? "" : isK("l:" + id)}${grows(from)} d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`;
  // an arrow from a to b that starts and ends at the edge of circles of radius r; bend moves the middle sideways
  const HEAD = { new: "dvB", on: "dvC", dim: "dvD", bad: "dvE" };
  function arrow(a, b, cls = "", o = {}) {
    const r = o.r === undefined ? 17 : o.r, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, bend = o.bend || 0, mx = (a.x + b.x) / 2 - dy / d * bend, my = (a.y + b.y) / 2 + dx / d * bend;
    const u = Math.hypot(mx - a.x, my - a.y) || 1, w = Math.hypot(b.x - mx, b.y - my) || 1, f = (x) => Math.round(x * 100) / 100;
    return `<path class="ln ${cls}"${o.id === undefined ? "" : isK("a:" + o.id)}${grows(o.from)} d="M${f(a.x + (mx - a.x) / u * r)} ${f(a.y + (my - a.y) / u * r)}Q${f(mx)} ${f(my)} ${f(b.x - (b.x - mx) / w * (r + 1))} ${f(b.y - (b.y - my) / w * (r + 1))}" marker-end="url(#${HEAD[cls.trim().split(" ")[0]] || "dvA"})"/>`;
  }
  const tag = (x, y, t) => { const w = t.length * 6.6 + 10; return `<g class="dv-tagg"${isK("t:" + t)}><rect x="${x - w / 2}" y="${y - 8}" width="${w}" height="16" rx="4"/><text x="${x}" y="${y + 3.8}">${esc(t)}</text></g>`; };

  const H = (window.PYDSA_VH = { $, esc, md, paint, at, inChip, atNode, subOf, seg, onSeg, stepper, onStep, text, onText, on, press, btn, rnd, num, plural, row, bars, line, chips, tags, stack, queue, queueRoom, card, table, talk, NOTE, chain, player, layout, binary, svg, node, link, arrow, tag });

  /* ================= Big-O ================= */
  V.push({
    id: "v-bigo", title: "How fast does the work grow?",
    blurb: "Move the slider and watch each kind of algorithm. Python does roughly **10 million simple steps per second**, so whatever passes the dashed line is too slow for LeetCode.",
    render(el) {
      const NS = [5, 10, 15, 20, 30, 50, 100, 500, 1000, 5000, 10000, 100000, 1000000, 10000000], lg = Math.log2;
      const K = [["O(1)", "look up a key in a dict", () => 1], ["O(log n)", "binary search", (n) => Math.ceil(lg(n))], ["O(n)", "one loop", (n) => n], ["O(n log n)", "sort a list", (n) => Math.round(n * lg(n))], ["O(n²)", "a loop inside a loop", (n) => n * n], ["O(2ⁿ)", "every subset", (n) => Math.pow(2, n)]];
      const L = [[10, "O(n!)", "try every order"], [20, "O(2ⁿ)", "try every subset"], [200, "O(n³)", "three loops"], [5000, "O(n²)", "two loops, a DP table"], [1e5, "O(n log n)", "sort, heap, binary search in a loop"], [1e6, "O(n)", "one pass, hash map, two pointers"], [Infinity, "O(log n) or O(1)", "binary search on the answer, a formula"]];
      const big = (v) => (v < 1e6 ? num(v) : v < 1e9 ? `${+(v / 1e6).toFixed(1)} million` : v < 1e12 ? `${+(v / 1e9).toFixed(1)} billion` : v < 1e15 ? `${+(v / 1e12).toFixed(1)} trillion` : !isFinite(v) || v > 1e300 ? "too many to write" : `about 10^${Math.round(Math.log10(v))}`);
      const time = (v) => { const s = v / 1e7; return s < 0.001 ? ["ok", "✓ instant"] : s < 1 ? ["ok", `✓ ${s < 0.01 ? "a few ms" : Math.round(s * 1000) + " ms"}`] : s <= 3 ? ["mid", `~ ${+s.toFixed(1)} s, risky`] : ["bad", "✗ " + (s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : s < 172800 ? `${Math.round(s / 3600)} hours` : s < 3e7 ? `${Math.round(s / 86400)} days` : s < 3e12 ? `${big(Math.round(s / 3.15e7))} years` : "never")]; };
      let k = 8;
      el.innerHTML = `<div class="viz-controls"><label class="chk">n <input type="range" min="0" max="${NS.length - 1}" value="${k}" aria-label="Size of the input"></label><b class="bo-now"></b></div><div class="bo" role="table" aria-label="Steps for each kind of algorithm"></div><p class="viz-foot">The bars use a log scale: a little longer already means ten times more work.</p><div class="mini-label" style="margin:16px 0 6px">What the limits in a question tell you</div><div class="bo-lim"></div>`;
      const draw = () => {
        const n = NS[k], fit = L.findIndex(([m]) => n <= m);
        $(".bo-now", el).textContent = `n = ${num(n)}`;
        paint($(".bo", el), K.map(([o, eg, f]) => { const v = f(n), w = Math.max(0.8, 74 * Math.min(14, Math.log10(v)) / 14), [c, t] = time(v); return `<div class="bo-row" role="row"><div class="bo-n" role="rowheader"><b>${o}</b><small>${eg}</small></div><div class="bo-t" role="cell"><i style="width:${w}%"></i><span style="left:${w}%">${esc(big(v))}</span></div><div class="bo-v ${c}" role="cell">${esc(t)}</div></div>`; }).join("") + `<div class="bo-line" aria-hidden="true"><i></i><span>1 second: 10 million steps</span></div>`, { animate: false });       // css moves the bars
        paint($(".bo-lim", el), table(["n up to", "What fits", "Usually"], L.map(([m, o, t]) => [isFinite(m) ? num(m) : "more", `**${o}**`, t]), { row: (i) => (i === fit ? "hl" : "") }), { animate: false });
      };
      $("input", el).addEventListener("input", (e) => { k = +e.target.value; draw(); });
      draw();
    },
  });

  /* ================= Hash map ================= */
  V.push({
    id: "v-hash", title: "Inside a dict: one look instead of many",
    blurb: "A dict turns the key into a number, its **hash**. That number says which bucket to look in. A list has to compare one by one. Click a word to find it, or add your own.",
    render(el) {
      const S = { keys: ["cat", "dog", "owl", "cow", "ant", "bee", "fox"], m: 8, find: "bee", turn: 0 };
      const codes = (w) => Array.from(w).map((c) => c.charCodeAt(0)), h = (w) => codes(w).reduce((a, c) => a + c, 0);
      el.innerHTML = `<form class="viz-controls"><input class="vtext" maxlength="10" aria-label="A word" placeholder="type a word" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="btn small primary" name="b" value="find">Find</button><button class="btn small" name="b" value="add">Add</button><span class="chk">Buckets</span>${seg("m", [[4, "4"], [8, "8"], [16, "16"]], S.m, "Number of buckets")}<button type="button" class="btn small ghost" data-reset="1">Reset</button></form><div class="cv-stage"></div>`;
      // scan: each search shows the looks one after the other (two equal animations take turns, so it starts again)
      const draw = (scan) => {
        if (scan) S.turn = 1 - S.turn; const look = (i) => `--i:${i}`, sc = "scan" + S.turn;
        const w = S.find, b = h(w) % S.m, pos = S.keys.indexOf(w), B = Array.from({ length: S.m }, () => []);
        S.keys.forEach((x) => B[h(x) % S.m].push(x));
        const inB = B[b].indexOf(w), looks = inB < 0 ? B[b].length : inB + 1, ll = pos < 0 ? S.keys.length : pos + 1;
        paint($(".cv-stage", el), `
          <div class="viz-explain" style="margin:0 0 14px"><b>1.</b> hash("${esc(w)}") = ${codes(w).join(" + ")} = <b>${h(w)}</b> &nbsp; <b>2.</b> ${h(w)} % ${S.m} = <b data-c="hash:0">${b}</b>, so look in bucket ${b} &nbsp; <b>3.</b> ${B[b].length ? `compare there: ${plural(looks, "look")}, ${inB < 0 ? "not in the dict" : "found"}` : "it is empty: not in the dict"}</div>
          <div class="hm">${B.map((list, i) => `<div class="hm-b ${i === b ? "on" : ""}" data-k="b:${i}"><span data-c="bucket:${i}">${i}</span>${list.map((x, j) => `<button type="button" class="dv-tag ${i === b && j < looks ? (x === w ? "wr" : "hit") + " " + sc : ""}" style="${look(j)}" data-k="w:${esc(x)}" data-w="${esc(x)}">${esc(x)}</button>`).join("")}</div>`).join("")}</div>
          <div class="cv-gap">${line("list", row(S.keys, { cell: (i) => (i < ll ? (S.keys[i] === w ? "wr" : "rd") + " " + sc : ""), style: look, cls: "words" }), `${plural(ll, "look")}`)}</div>
          <p class="viz-foot">${looks < ll ? `Dict: ${plural(looks, "look")}. List: ${plural(ll, "look")}. With a million words the dict still needs about one, the list up to a million.` : "Here the list is just as quick, because the word is near the front. With a million words it rarely is."} Few buckets mean more words share one: that is a collision. Python adds buckets by itself. (Its real hash function is cleverer than adding letters.)</p>`, { fly: [[at("hash", 0), at("bucket", b), b]] });
      };
      el.addEventListener("submit", (e) => {
        e.preventDefault(); const i = $("input", el), w = i.value.trim(); if (!w) { i.focus(); return; }
        if (e.submitter && e.submitter.value === "add" && !S.keys.includes(w)) { S.keys.push(w); if (S.keys.length > 14) S.keys.shift(); }
        S.find = w; i.value = ""; draw(true);
      });
      onSeg(el, "m", (v) => { S.m = +v; draw(); });
      on(el, "w", (w) => { S.find = w; draw(true); });
      on(el, "reset", () => { S.keys = ["cat", "dog", "owl", "cow", "ant", "bee", "fox"]; S.find = "bee"; draw(); });
      draw();
    },
  });

  /* ================= Prefix sums ================= */
  V.push({
    id: "v-prefix", title: "Prefix sums: any range with one subtraction",
    blurb: "Store the running total before every index once. Then the sum of any range is **one subtraction**, however long it is.",
    render(el) {
      const S = { mode: "range", a: [3, -1, 4, 2, -2, 5, 1, 3], l: 2, r: 5, i: 2, k: 4 };
      const modes = [["range", "Sum of a range"], ["count", "How many ranges sum to k?"], ["product", "Product of all others"]];
      const pre = (a) => a.reduce((p, x) => (p.push(p[p.length - 1] + x), p), [0]);
      let drag = null;
      const setup = () => {
        if (S.mode === "count") {
          const box = document.createElement("div"); el.innerHTML = `<div class="viz-controls">${seg("mode", modes, S.mode, "What to work out")}</div>`; el.appendChild(box);
          const starts = (f) => pre(S.a).slice(0, f.i + 1).map((x, j) => (x === f.need ? j : -1)).filter((j) => j >= 0);
          const P = player(box, {
            controls: () => stepper("k", "k", S.k, -5, 12) + btn("new", 1, "New numbers"),
            frames: () => {
              const seen = new Map([[0, 1]]), p = pre(S.a), out = [{ i: -1, seen: new Map(seen), total: 0, note: "Before anything, the running total is 0. We count that total once, so ranges that start at index 0 work too." }]; let total = 0;
              S.a.forEach((x, i) => { const now = p[i + 1], need = now - S.k, hit = seen.get(need) || 0; total += hit; out.push({ i, now, need, hit, seen: new Map(seen), total, fly: [[at("total", i), at("total", i + 1), now - x], [at("nums", i), at("total", i + 1), x], ...(hit ? [[`[data-k="seen:${need}"] > i`, inChip("count"), "+" + hit]] : [])], note: `Add ${x}: the running total is **${now}**. A range ending here sums to ${S.k} if it started right after a total of ${now} − ${S.k} = **${need}**. ${hit ? `We saw that ${hit === 1 ? "once" : hit + " times"}, so **+${hit}**.` : "We never saw that total."}` }); seen.set(now, (seen.get(now) || 0) + 1); });
              return out;
            },
            draw: (f) => line("nums", row(S.a, { id: "nums", cell: (i) => (i === f.i ? "at" : ""), col: (i) => (f.hit && starts(f).some((s) => i >= s && i <= f.i) ? "dn" : "") })) + line("total", row(pre(S.a).slice(0, f.i + 2), { id: "total", ix: (i) => (i ? `after ${i - 1}` : "start"), cell: (i) => (i === f.i + 1 && f.i >= 0 ? "at" : f.hit && pre(S.a)[i] === f.need ? "wr" : "") })) + line("seen", `<div class="dv-map">${[...f.seen].map(([k, v]) => `<span class="dv-kv ${f.hit && k === f.need ? "hit" : ""}" data-k="seen:${k}"><b>${k}</b><i>${v}×</i></span>`).join("")}</div>`, "total: times") + line("answer", chips([["count", f.total, f.hit ? "wr" : ""]])),
          });
          onStep(box, "k", (v) => { S.k = v; P.load(); });
          on(box, "new", () => { S.a = Array.from({ length: 8 }, () => rnd(-3, 6)); P.load(); });
          return;
        }
        el.innerHTML = `<div class="viz-controls">${seg("mode", modes, S.mode, "What to work out")}</div><div class="viz-controls cv-sub"></div><div class="cv-stage"></div>`; draw();
      };
      const draw = () => {
        const st = $(".cv-stage", el), sub = $(".cv-sub", el), p = pre(S.a);
        if (S.mode === "range") {
          sub.innerHTML = stepper("l", "from", S.l, 0, S.r) + stepper("r", "to", S.r, S.l, S.a.length - 1) + btn("new", 1, "New numbers");
          paint(st, line("nums", row(S.a, { pick: "cell", col: (i) => (i >= S.l && i <= S.r ? `in ${i === S.l ? "in0" : ""} ${i === S.r ? "in1" : ""}` : "") }), "drag over it") + line("pre", row(p, { cell: (i) => (i === S.r + 1 ? "wr" : i === S.l ? "rd" : "") }), "total before i")
            + `<div class="viz-explain">sum of nums[${S.l}..${S.r}] = pre[${S.r + 1}] − pre[${S.l}] = ${p[S.r + 1]} − ${p[S.l] < 0 ? `(${p[S.l]})` : p[S.l]} = <b>${p[S.r + 1] - p[S.l]}</b>. Everything up to ${S.r}, minus everything before ${S.l}.</div>`, { animate: drag === null });
        } else {
          const a = [2, 3, 1, 4, 5], i = Math.min(S.i, 4), L = a.map((_, j) => a.slice(0, j).reduce((x, y) => x * y, 1)), R = a.map((_, j) => a.slice(j + 1).reduce((x, y) => x * y, 1));
          sub.innerHTML = `<span class="chk">Click a number to leave it out.</span>`;
          paint(st, line("nums", row(a, { pick: "cell", cell: (j) => (j === i ? "at" : ""), col: (j) => (j < i ? "cv-l" : j > i ? "cv-r" : "") })) + line("left", row(L, { id: "left", ix: false, cell: (j) => (j === i ? "rd" : "") }), "product before i") + line("right", row(R, { id: "right", ix: false, cell: (j) => (j === i ? "rd" : "") }), "product after i") + line("answer", row(a.map((_, j) => L[j] * R[j]), { id: "ans", ix: false, cell: (j) => (j === i ? "wr" : "") }), "left × right")
            + `<div class="viz-explain">Everything except ${a[i]}: left part ${a.slice(0, i).join(" × ") || "(nothing) 1"} = <b>${L[i]}</b>, right part ${a.slice(i + 1).join(" × ") || "(nothing) 1"} = <b>${R[i]}</b>. Together <b>${L[i] * R[i]}</b>. No division, so a 0 in the list is no problem.</div>`, { fly: [[at("left", i), at("ans", i), L[i]], [at("right", i), at("ans", i), R[i]]] });
        }
      };
      onSeg(el, "mode", (v) => { S.mode = v; setup(); });
      onStep(el, "l", (v) => { S.l = Math.min(v, S.r); draw(); }); onStep(el, "r", (v) => { S.r = Math.max(v, S.l); draw(); });
      on(el, "new", () => { if (S.mode === "range") { S.a = Array.from({ length: 8 }, () => rnd(-4, 9)); draw(); } });
      on(el, "cell", (v) => { if (S.mode === "product") { S.i = +v; draw(); } });
      // drag over the numbers to choose a range. The picture gets all moves of this finger or mouse until it lets go
      el.addEventListener("pointerdown", (e) => { const c = S.mode === "range" && e.target.closest("[data-cell]"); if (!c) return; drag = +c.dataset.cell; S.l = S.r = drag; if (el.setPointerCapture) el.setPointerCapture(e.pointerId); draw(); });
      el.addEventListener("pointermove", (e) => { if (drag === null) return; const t = document.elementFromPoint(e.clientX, e.clientY), c = t && t.closest("[data-cell]"); if (!c || !el.contains(c)) return; const j = +c.dataset.cell, l = Math.min(drag, j), r = Math.max(drag, j); if (l !== S.l || r !== S.r) { S.l = l; S.r = r; draw(); } });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => el.addEventListener(n, () => { drag = null; }));
      setup();
    },
  });

  /* ================= Kadane / best so far ================= */
  V.push({
    id: "v-kadane", title: "Best so far: keep the run or start again?",
    blurb: "One pass, two numbers in your head: the best run that **ends right here**, and the best one seen anywhere.",
    render(el) {
      const S = { mode: "sub", a: [-2, 1, -3, 4, -1, 2, 1, -5, 4], b: [7, 1, 5, 3, 6, 4] };
      const P = player(el, {
        controls: () => seg("mode", [["sub", "Largest sum in a row"], ["stock", "Buy low, sell high"]], S.mode, "Problem") + btn("new", 1, "New numbers"),
        frames: () => {
          const out = [];
          if (S.mode === "sub") {
            let cur = 0, st = 0, best = -Infinity, bl = 0, br = 0; const C = [], B = [];
            out.push({ i: -1, C: [], B: [], note: "Walk from left to right. At each number ask: is the run so far worth keeping?" });
            S.a.forEach((x, i) => {
              const was = cur, fresh = i === 0 || was < 0; cur = fresh ? x : was + x; if (fresh) st = i; const better = cur > best; if (better) { best = cur; bl = st; br = i; } C.push(cur); B.push(best);
              out.push({ i, st, cur, best, bl, br, better, C: C.slice(), B: B.slice(), fly: [...(fresh ? [] : [[at("cur", i - 1), at("cur", i), was]]), [at("nums", i), at("cur", i), x]], note: `${i === 0 ? `Start with ${x}.` : fresh ? `The run so far sums to ${was}. That only pulls us down, so **start again** at ${x}.` : `The run so far sums to ${was}, that helps: ${was} + ${x < 0 ? `(${x})` : x} = **${cur}**.`} ${better ? `New best: **${best}**.` : `Best stays ${best}.`}` });
            });
            return out;
          }
          let low = Infinity, lo = 0, best = 0, pair = null;
          out.push({ i: -1, low: null, note: "Walk through the days. Remember the lowest price so far, and check what selling today would bring." });
          S.b.forEach((x, i) => { const nl = x < low; if (nl) { low = x; lo = i; } const g = x - low, better = g > best; if (better) { best = g; pair = [lo, i]; } out.push({ i, low, lo, best, pair, note: nl ? `${x} is the lowest price so far. If we buy, then here.` : `Buy at ${low}, sell today at ${x}: **${g}** profit. ${better ? "New best!" : `The best is still ${best}.`}` }); });
          return out;
        },
        draw: (f) => {
          if (S.mode === "sub") return line("nums", row(S.a, { id: "nums", cell: (i) => (i === f.i ? "at" : ""), col: (i) => (f.i >= 0 && i >= f.st && i <= f.i ? `in ${i === f.st ? "in0" : ""} ${i === f.i ? "in1" : ""}` : "") })) + line("cur", row(S.a.map((_, i) => f.C[i]), { id: "cur", ix: false, cell: (i) => (i === f.i ? "wr" : "") }), "best ending here") + line("best", row(S.a.map((_, i) => f.B[i]), { ix: false, cell: (i) => (i === f.i && f.better ? "wr" : "") }), "best anywhere") + `<p class="viz-foot">Best run so far: ${f.i >= 0 ? `<code>[${S.a.slice(f.bl, f.br + 1).join(", ")}]</code> = <b>${f.best}</b>` : "none yet"}</p>`;
          return bars(S.b, { cell: (i) => (f.pair && f.pair.includes(i) ? "wr" : i === f.i ? "at" : ""), ptr: (i) => [i === f.lo && f.i >= 0 ? "low" : "", i === f.i ? "today" : ""].filter(Boolean), fill: (i) => (f.low !== null && i <= f.i && i >= f.lo ? f.low : 0) }) + chips([["low", f.low === null ? "–" : f.low], ["best", f.best || 0]]);
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(); });
      on(el, "new", () => { if (S.mode === "sub") S.a = Array.from({ length: 9 }, () => rnd(-6, 6) || 2); else S.b = Array.from({ length: 8 }, () => rnd(1, 9)); P.load(); });
    },
  });

  /* ================= Two pointers ================= */
  V.push({
    id: "v-twoptr", title: "Two pointers: every move crosses out many pairs",
    blurb: "The table holds every pair. Checking all of them is O(n²). Two pointers look at one cell, and then a **whole row or column** can't be the answer any more.",
    render(el) {
      const S = { mode: "sum", a: [1, 3, 4, 6, 8, 10, 13, 15], h: [1, 8, 6, 2, 5, 4, 8, 3, 7], t: 12 };
      const P = player(el, {
        controls: () => seg("mode", [["sum", "Two Sum, sorted list"], ["water", "Most water"]], S.mode, "Problem") + (S.mode === "sum" ? stepper("t", "target", S.t, 4, 28) : ""),
        frames: () => {
          const a = S.mode === "sum" ? S.a : S.h, n = a.length, out = [], cut = new Set(), all = n * (n - 1) / 2; let l = 0, r = n - 1, best = 0, at = null, looked = 0;
          const key = (i, j) => i + "," + j;
          while (l < r) {
            const v = S.mode === "sum" ? a[l] + a[r] : Math.min(a[l], a[r]) * (r - l); looked++;
            const f = { l, r, v, cut: new Set(cut), looked, all };
            if (S.mode === "sum") {
              if (v === S.t) { f.note = `${a[l]} + ${a[r]} = ${v}. **Found it** after ${plural(looked, "look")}, out of ${all} pairs.`; f.hit = true; out.push(f); return out; }
              f.note = v < S.t ? `${a[l]} + ${a[r]} = ${v}, too small. ${a[r]} is the biggest partner left, so **${a[l]} can never work**. Cross out its row, move left up.` : `${a[l]} + ${a[r]} = ${v}, too big. ${a[l]} is the smallest partner left, so **${a[r]} can never work**. Cross out its column, move right down.`;
              if (v < S.t) { for (let j = l + 1; j < n; j++) cut.add(key(l, j)); l++; } else { for (let i = 0; i < r; i++) cut.add(key(i, r)); r--; }
            } else {
              const nb = v > best; if (nb) { best = v; at = [l, r]; } f.best = best; f.at = at; const left = a[l] <= a[r];
              f.note = `${r - l} wide × ${Math.min(a[l], a[r])} high = **${v}**${nb ? ", new best" : ""}. The ${left ? "left" : "right"} line (${left ? a[l] : a[r]}) is the shorter one. Any other partner is closer and the water can't get higher, so **cross out all its pairs**.`;
              if (left) { for (let j = l + 1; j < n; j++) cut.add(key(l, j)); l++; } else { for (let i = 0; i < r; i++) cut.add(key(i, r)); r--; }
            }
            out.push(f);
          }
          out.push({ l, r, cut: new Set(cut), looked, all, end: true, best, at, note: S.mode === "sum" ? `The pointers met: no pair sums to ${S.t}. That took ${plural(looked, "look")} instead of ${all}.` : `The pointers met. The answer is **${best}**, after ${plural(looked, "look")} instead of ${all}.` });
          return out;
        },
        draw: (f, step, fs) => {
          const old = step ? fs[step - 1].cut : f.cut, order = new Map(); f.cut.forEach((x) => { if (!old.has(x)) order.set(x, order.size); });
          const a = S.mode === "sum" ? S.a : S.h, n = a.length, val = (i, j) => (S.mode === "sum" ? a[i] + a[j] : Math.min(a[i], a[j]) * (j - i));
          const top = S.mode === "sum" ? row(a, { ptr: (i) => [i === f.l && !f.end ? "l" : "", i === f.r && !f.end ? "r" : ""].filter(Boolean), cell: (i) => (f.hit && (i === f.l || i === f.r) ? "wr" : ""), col: (i) => (i < f.l || i > f.r ? "cv-off" : "") })
            : bars(a, { ptr: (i) => [i === f.l && !f.end ? "l" : "", i === f.r && !f.end ? "r" : ""].filter(Boolean), cell: (i) => (f.at && f.at.includes(i) && f.end ? "wr" : i === f.l || i === f.r ? "at" : ""), fill: (i) => (!f.end && i >= f.l && i <= f.r ? Math.min(a[f.l], a[f.r]) : f.end && f.at && i >= f.at[0] && i <= f.at[1] ? Math.min(a[f.at[0]], a[f.at[1]]) : 0), col: (i) => (!f.end && (i < f.l || i > f.r) ? "cv-off" : "") });
          let g = `<div class="cv-mx" style="grid-template-columns:repeat(${n + 1},minmax(24px,40px))"><span></span>${a.map((x) => `<b>${x}</b>`).join("")}`;
          for (let i = 0; i < n; i++) { g += `<b>${a[i]}</b>`; for (let j = 0; j < n; j++) g += j <= i ? `<i class="no"></i>` : `<i class="cel ${i === f.l && j === f.r && !f.end ? (f.hit ? "hit" : "at") : f.cut.has(i + "," + j) ? `cut ${order.has(i + "," + j) ? "now" : ""}` : ""}"${order.has(i + "," + j) ? ` style="--i:${order.get(i + "," + j)}"` : ""}>${val(i, j)}</i>`; }
          return `<div class="cv-two"><div>${top}${S.mode === "water" ? chips([["best", f.best]]) : ""}</div><div><div class="mini-label" style="margin-bottom:6px">${S.mode === "sum" ? "The sum of every pair" : "The water of every pair"} (left ↓, right →)</div><div class="dv-scroll">${g}</div></div><p class="viz-foot">${plural(f.looked, "look")}, ${f.cut.size} of ${f.all} pairs crossed out so far.</p></div></div>`;
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(true); });
      onStep(el, "t", (v) => { S.t = v; P.load(); });
    },
  });

  /* ================= Read and write pointers ================= */
  V.push({
    id: "v-readwrite", title: "Read and write pointers: change a list in place",
    blurb: "One pointer **reads** every item, another marks where the next good item is **written**. No second list, and nothing has to be shifted.",
    render(el) {
      const S = { mode: "dup" };
      const P = player(el, {
        controls: () => seg("mode", [["dup", "Remove duplicates"], ["zero", "Move zeroes"], ["color", "Sort 3 colours"], ["merge", "Merge from the back"]], S.mode, "Problem"),
        frames: () => {
          const out = [], push = (a, o, note) => out.push({ a: a.slice(), note, ...o });
          if (S.mode === "dup") {
            const a = [1, 1, 2, 2, 2, 3, 4, 4]; let w = 1; push(a, { p: { write: 1 }, done: 1 }, "The list is sorted, so copies stand next to each other. The first number always stays.");
            for (let r = 1; r < a.length; r++) { if (a[r] !== a[w - 1]) { const to = w; a[w++] = a[r]; push(a, { p: { write: w, read: r }, wr: [to], done: w, fly: [[at("nums", r), at("nums", to), a[r]]] }, `${a[to]} is new (the last kept one was ${a[to - 1]}). **Write it at ${to}**, then move write.`); } else push(a, { p: { write: w, read: r }, done: w }, `${a[r]} is the same as the last kept number. Skip it, write stays.`); }
            push(a, { p: {}, done: w, end: 1 }, `Done: the first **${w}** places hold the answer. What comes after doesn't matter.`);
          } else if (S.mode === "zero") {
            const a = [0, 1, 0, 3, 12, 0, 5]; let w = 0; push(a, { p: { write: 0 }, done: 0 }, "Everything before `write` is a number we keep.");
            for (let r = 0; r < a.length; r++) { if (a[r]) { const x = a[r]; [a[w], a[r]] = [a[r], a[w]]; w++; push(a, { p: { write: w, read: r }, wr: [w - 1, r], done: w }, `${x} is not zero: **swap it to index ${w - 1}**. The zero moves back.`); } else push(a, { p: { write: w, read: r }, done: w }, "A zero. Read moves on, write waits here."); }
            push(a, { p: {}, done: w, end: 1 }, "All numbers are in front in their old order, all zeroes at the back.");
          } else if (S.mode === "color") {
            const a = [2, 0, 2, 1, 1, 0]; let lo = 0, i = 0, hi = a.length - 1; push(a, { p: { lo, i, hi }, col: 1 }, "0 = red, 1 = white, 2 = blue. Before `lo` all red, after `hi` all blue.");
            while (i <= hi) { if (a[i] === 0) { [a[lo], a[i]] = [a[i], a[lo]]; const k = lo; lo++; i++; push(a, { p: { lo, i, hi }, col: 1, wr: [k, i - 1] }, "It was a 0: swap it to the front. We already know what came back, so `i` moves too."); } else if (a[i] === 1) { i++; push(a, { p: { lo, i, hi }, col: 1 }, "A 1 is fine in the middle. Only `i` moves."); } else { [a[hi], a[i]] = [a[i], a[hi]]; const k = hi; hi--; push(a, { p: { lo, i, hi }, col: 1, wr: [k, i] }, "It was a 2: swap it to the back. **`i` stays**, because the number that came back is new to us."); } }
            push(a, { p: {}, col: 1, end: 1 }, "`i` passed `hi`: sorted in one pass.");
          } else {
            const a = [1, 4, 7, null, null, null], b = [2, 5, 6]; let i = 2, j = 2, k = 5; push(a, { b: b.slice(), p: { i, k }, q: { j } }, "nums1 has free places at the end. Fill them from the back, biggest first, so nothing gets overwritten.");
            while (j >= 0) { if (i >= 0 && a[i] > b[j]) { const x = a[i]; a[k] = x; a[i] = null; i--; k--; push(a, { b: b.slice(), p: { i, k }, q: { j }, wr: [k + 1] }, `${x} is the bigger one: it goes to index ${k + 1}.`); } else { const x = b[j]; a[k] = x; j--; k--; push(a, { b: b.slice(), p: { i, k }, q: { j }, wr: [k + 1], fly: [[at("nums2", j + 1), at("nums", k + 1), x]] }, `${x} from nums2 ${i >= 0 ? "is the bigger one" : "is next, nums1 is used up"}: it goes to index ${k + 1}.`); } }
            push(a, { b: b.slice(), p: {}, q: {}, end: 1 }, "nums2 is used up. What is left of nums1 is already in the right place.");
          }
          return out;
        },
        draw: (f) => {
          const here = (o, i) => Object.keys(o).filter((k) => o[k] === i);
          return line(S.mode === "merge" ? "nums1" : "nums", row(f.a, { id: "nums", ptr: (i) => here(f.p, i), cell: (i) => [(f.wr || []).includes(i) ? "wr" : "", f.col ? "cv-c" + f.a[i] : "", f.a[i] === null ? "nul" : ""].join(" "), col: (i) => (f.done !== undefined && i < f.done ? "dn" : f.end && f.done !== undefined && S.mode === "dup" ? "cv-off" : "") })) + (f.b ? line("nums2", row(f.b, { id: "nums2", ptr: (i) => here(f.q, i), col: (i) => (i > (f.q.j === undefined ? -1 : f.q.j) ? "cv-off" : "") })) : "");
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(); });
    },
  });

  /* ================= Sliding window ================= */
  V.push({
    id: "v-window", title: "Sliding window: grow on the right, shrink on the left",
    blurb: "Don't start again for every beginning. The right edge takes in one item, and the left edge gives items up only while the window **breaks the rule**. Both only move forward.",
    render(el) {
      const S = { mode: "rep", s: "abcabcbb", swap: "AABABBA", k: 1, a: [2, 3, 1, 2, 4, 3], t: 7, f: [1, 12, -5, -6, 50, 3], w: 4 };
      const facts = (f) => [["window", f.r < f.l ? "empty" : `${f.r - f.l + 1} long`], ...(f.sum !== undefined ? [["sum", f.sum]] : []), ...(f.bag ? [["inside", f.bag.join(" ") || "–"]] : []), ["best", f.best, f.nb ? "wr" : ""], ["left moved", `${f.lm}×`], ["right moved", `${f.end ? f.xs.length : f.r + 1}×`]];
      const P = player(el, {
        controls: () => seg("mode", [["rep", "Longest without repeats"], ["swap", "At most k changes"], ["min", "Shortest with sum ≥ t"], ["fix", "Fixed size"]], S.mode, "Problem") + (S.mode === "rep" ? text("s", "text", S.s) : S.mode === "swap" ? text("swap", "text", S.swap) + stepper("k", "k", S.k, 0, 4) : S.mode === "min" ? stepper("t", "t", S.t, 1, 15) : stepper("w", "k", S.w, 1, 6)),
        frames: () => {
          const out = []; let l = 0, lm = 0;
          const add = (o) => out.push({ lm, ...o });
          if (S.mode === "rep") {
            const s = Array.from(S.s), inw = new Set(); let best = 0; add({ xs: s, l: 0, r: -1, bag: [], best, note: "The window is empty. The rule: no letter twice." });
            s.forEach((c, r) => { while (inw.has(c)) { const x = s[l]; inw.delete(x); l++; lm++; add({ xs: s, l, r: r - 1, next: r, bag: [...inw], best, note: `"${c}" is already inside. Drop "${x}" on the left${inw.has(c) ? ", but it is still there" : ": now it fits"}.` }); } inw.add(c); const nb = r - l + 1 > best; if (nb) best = r - l + 1; add({ xs: s, l, r, bag: [...inw], best, nb, fly: [[at("xs", r), inChip("inside"), c]], note: `Take in "${c}". The window "${s.slice(l, r + 1).join("")}" has no repeats, length ${r - l + 1}${nb ? ", **new best**" : ""}.` }); });
          } else if (S.mode === "swap") {
            const s = Array.from(S.swap.toUpperCase()), c = {}; let best = 0; add({ xs: s, l: 0, r: -1, best, note: `You may change ${plural(S.k, "letter")}. A window works if everything except its most common letter fits into that.` });
            const top = () => Object.entries(c).sort((a, b) => b[1] - a[1])[0] || ["", 0], bag = () => Object.entries(c).filter((x) => x[1]).map(([k, v]) => `${k}×${v}`);
            s.forEach((x, r) => { c[x] = (c[x] || 0) + 1; let [t, m] = top(), need = r - l + 1 - m; if (need > S.k) { add({ xs: s, l, r, bag: bag(), best, bad: 1, note: `Take in "${x}". Window of ${r - l + 1}, most common "${t}" ${m}×: ${need} changes needed, only ${S.k} allowed. **Too many.**` }); while (r - l + 1 - top()[1] > S.k) { c[s[l]]--; l++; lm++; } add({ xs: s, l, r, bag: bag(), best, note: `Give up letters on the left until it works again: "${s.slice(l, r + 1).join("")}".` }); } else { const nb = r - l + 1 > best; if (nb) best = r - l + 1; add({ xs: s, l, r, bag: bag(), best, nb, note: `Take in "${x}". Most common "${t}" ${m}×, so ${plural(need, "change")}: allowed. Length ${r - l + 1}${nb ? ", **new best**" : ""}.` }); } });
          } else if (S.mode === "min") {
            const a = S.a; let sum = 0, best = Infinity; const B = () => (isFinite(best) ? best : "–"); add({ xs: a, l: 0, r: -1, sum, best: "–", note: `Find the shortest piece that sums to at least ${S.t}.` });
            a.forEach((x, r) => { sum += x; add({ xs: a, l, r, sum, best: B(), fly: [[at("xs", r), inChip("sum"), "+" + x]], note: `Take in ${x}: sum ${sum}. ${sum >= S.t ? "**Enough!** Now make it shorter." : `Still less than ${S.t}, keep growing.`}` }); while (sum >= S.t) { const len = r - l + 1, nb = len < best; if (nb) best = len; const y = a[l]; sum -= y; l++; lm++; add({ xs: a, l, r, sum, best: B(), nb, fly: [[at("xs", l - 1), inChip("sum"), "−" + y]], note: `Length ${len} worked${nb ? " (**new best**)" : ""}. Drop ${y}: sum ${sum}, ${sum >= S.t ? "still enough" : "too little, so grow again"}.` }); } });
          } else {
            const a = S.f, k = Math.min(S.w, a.length); let sum = 0, best = -Infinity; add({ xs: a, l: 0, r: -1, sum: 0, best: "–", note: `Every window has exactly ${plural(k, "number")}. Don't add them all up again each time.` });
            a.forEach((x, r) => { sum += x; if (r < k - 1) { add({ xs: a, l: 0, r, sum, best: "–", fly: [[at("xs", r), inChip("sum"), x < 0 ? "−" + -x : "+" + x]], note: `Fill the first window: + ${x < 0 ? `(${x})` : x}.` }); return; } let y = null; if (r >= k) { y = a[l]; sum -= y; l++; lm++; } const nb = sum > best; if (nb) best = sum; add({ xs: a, l, r, sum, best, nb, fly: [[at("xs", r), inChip("sum"), x < 0 ? "−" + -x : "+" + x], ...(y === null ? [] : [[at("xs", l - 1), inChip("sum"), y < 0 ? "+" + -y : "−" + y]])], note: `${y === null ? `The first window is full: sum ${sum}.` : `Slide: + ${x < 0 ? `(${x})` : x} on the right, − ${y < 0 ? `(${y})` : y} on the left. Sum **${sum}**, two steps instead of ${k}.`}${nb ? " New best." : ""}` }); });
          }
          const last = out[out.length - 1]; add({ ...last, end: 1, nb: 0, bad: 0, note: `Done. Answer: **${last.best}**${S.mode === "fix" && last.best !== "–" ? ` (average ${+(last.best / Math.min(S.w, S.f.length)).toFixed(2)})` : S.mode === "min" && last.best === "–" ? ", so no piece is big enough (return 0)" : ""}. The right edge moved ${last.xs.length} times, the left edge ${last.lm} times: about 2n steps, never n².` });
          return out;
        },
        draw: (f, _, fs) => row(f.xs, { id: "xs", cls: typeof f.xs[0] === "string" ? "chars" : "", ptr: (i) => [i === f.l && f.r >= f.l ? "l" : "", i === f.r ? "r" : "", i === f.next ? "next" : ""].filter(Boolean), cell: (i) => (i === f.r && !f.end ? (f.bad ? "rd" : "wr") : i === f.next ? "rd" : ""), col: (i) => (i >= f.l && i <= f.r ? `in ${i === f.l ? "in0" : ""} ${i === f.r ? "in1" : ""}` : i < f.l ? "cv-off" : "") }) + `<div class="cv-gap">${chips(facts(f), fs.map(facts))}</div>`,
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(true); });
      onText(el, "s", (v) => { S.s = v || "a"; P.load(); }); onText(el, "swap", (v) => { S.swap = v || "A"; P.load(); });
      onStep(el, "k", (v) => { S.k = v; P.load(); }); onStep(el, "t", (v) => { S.t = v; P.load(); }); onStep(el, "w", (v) => { S.w = v; P.load(); });
    },
  });
})();
