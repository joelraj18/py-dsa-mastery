/* =========================================================================
   Moves a picture from one step to the next.
   paint(box, html) turns what is in the box into html without throwing the
   old elements away. Elements with the same data-k are the same thing: they
   slide to their new place. New ones appear, old ones fade out, lines bend,
   and a small copy of a value can fly from where it was read to where it goes.
   When the movement is over, the box holds exactly what html says.

     data-k="nums:7"       who this is (once per picture)
     data-auto=".dv-c"     who is who inside is worked out from the texts
     data-back             things leave at the front there: a queue ("both": they also come in there, a stack)
     data-from="n:3"       a new thing, or a new line, grows out of that one
     data-size="h" or "w"  the height or width changes smoothly too
   ========================================================================= */
(function (root) {
  "use strict";
  const doc = root.document, SVG = "http://www.w3.org/2000/svg";
  const EASE = "cubic-bezier(.4,.05,.2,1)";
  const still = () => doc.hidden || !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* Which old item is each new item? Gives the old index for every new one, or -1 for a new item.
     back: things leave at the front (a queue), so equal values are counted from the back. "both": they come in there too. */
  function match(a, b, back) {
    const n = b.length, o = a.length, m = new Array(n).fill(-1), free = new Array(o).fill(true);
    const take = (i, j) => { m[i] = j; free[j] = false; };
    if (n === o) { for (let i = 0; i < n; i++) if (a[i] === b[i]) take(i, i); }
    else {
      const most = Math.min(n, o); let p = 0, q = 0;
      const head = () => { while (p < most - q && a[p] === b[p]) { take(p, p); p++; } };
      const tail = () => { while (q < most - p && a[o - 1 - q] === b[n - 1 - q]) { take(n - 1 - q, o - 1 - q); q++; } };
      if (back && (n < o || back === "both")) { tail(); head(); } else { head(); tail(); }
    }
    const where = new Map();                              // the rest: the same value somewhere else (a swap, a sort, a heap)
    for (let j = 0; j < o; j++) if (free[j]) { if (!where.has(a[j])) where.set(a[j], []); where.get(a[j]).push(j); }
    for (let i = 0; i < n; i++) if (m[i] < 0) { const w = where.get(b[i]); if (w && w.length) take(i, w.shift()); }
    if (n === o) for (let i = 0; i < n; i++) if (m[i] < 0 && free[i]) take(i, i);        // the same box with a new value in it
    return m;
  }

  /* ---------------- 1. turning the box into the new html ---------------- */
  const LIVE = /^(tabindex|role|aria-label)$/;            // reach() in viz.js gives these to pictures that scroll sideways
  const kind = (x) => x.nodeName + "." + String(x.getAttribute("class") || "").split(" ")[0];
  function attrs(o, n) {
    for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    for (const a of Array.from(o.attributes)) if (!n.hasAttribute(a.name) && !(LIVE.test(a.name) && o.matches(".dv-scroll, .vt-wrap"))) o.removeAttribute(a.name);
  }
  function kids(o, n, ctx) {
    const how = n.nodeType === 1 && n.getAttribute("data-auto");
    if (how) {
      const A = Array.from(o.querySelectorAll(how)), B = Array.from(n.querySelectorAll(how)), say = (x) => x.textContent;
      if (A.length) match(A.map(say), B.map(say), n.hasAttribute("data-back") && (n.getAttribute("data-back") || true)).forEach((j, i) => { if (j >= 0) ctx.pair.set(B[i], A[j]); });
      A.concat(B).forEach((x) => ctx.named.add(x));
    }
    const named = (x) => x.nodeType === 1 && (x.hasAttribute("data-k") || ctx.named.has(x));
    const spare = Array.from(o.childNodes).filter((x) => !named(x));
    const got = Array.from(n.childNodes).map((c) => {
      let e = null;
      if (named(c)) {
        e = ctx.pair.get(c) || ctx.old.get(c.getAttribute("data-k")) || null;
        if (e && (ctx.used.has(e) || e.nodeName !== c.nodeName || e.contains(o))) e = null;
      } else {
        const i = spare.findIndex((x) => x.nodeType === c.nodeType && (c.nodeType !== 1 || kind(x) === kind(c)));
        if (i >= 0) e = spare.splice(0, i + 1)[i];
      }
      if (e) ctx.used.add(e); else { e = c.cloneNode(false); ctx.made.add(e); }
      return [e, c];
    });
    const keep = new Set(got.map((g) => g[0]));
    Array.from(o.childNodes).forEach((x) => { if (!keep.has(x)) o.removeChild(x); });
    let at = o.firstChild;
    got.forEach(([e]) => { if (e === at) at = at.nextSibling; else o.insertBefore(e, at); });
    got.forEach(([e, c]) => {
      if (c.nodeType !== 1) { if (e.nodeValue !== c.nodeValue) { ctx.text.set(e, e.nodeValue); e.nodeValue = c.nodeValue; } return; }
      if (e.isEqualNode(c)) return;
      attrs(e, c); kids(e, c, ctx);
    });
  }

  /* ---------------- 2. where everything was, and where it is now ---------------- */
  function things(box) {
    const all = new Set(box.querySelectorAll("[data-k]"));
    box.querySelectorAll("[data-auto]").forEach((c) => c.querySelectorAll(c.getAttribute("data-auto")).forEach((x) => all.add(x)));
    return Array.from(all);
  }
  const isLine = (x) => x.nodeName === "path", BIG = "figure, .cv-line, p";
  function look(box) {
    const at = new Map(), ctm = new Map();
    things(box).forEach((x) => {
      if (!isLine(x)) { const r = x.getBoundingClientRect(); at.set(x, r); return; }
      const s = x.ownerSVGElement; if (!ctm.has(s)) ctm.set(s, s.getScreenCTM());
      at.set(x, { d: x.getAttribute("d"), m: ctm.get(s) });
    });
    return at;
  }
  const find = (box, sel) => { for (const s of [].concat(sel)) { const x = s && box.querySelector(s); if (x) return x; } return null; };
  const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  // is this spot visible, or scrolled out of its picture?
  const seen = (x, r) => { const s = x.closest(".dv-scroll, .vt-wrap"); if (!s) return true; const b = s.getBoundingClientRect(), c = r.left + r.width / 2; return c > b.left - 4 && c < b.right + 4; };

  // "M1 2L3 4" -> the letters and the numbers
  const parse = (d) => { const n = []; const c = String(d).replace(/-?\d*\.?\d+(e-?\d+)?/gi, (x) => { n.push(+x); return "#"; }); return { c, n }; };
  const build = (c, n) => { let i = 0; return c.replace(/#/g, () => String(Math.round(n[i++] * 100) / 100)); };

  /* ---------------- 3. the end of a movement (also when the next step comes early) ---------------- */
  function settle(box) {
    const st = box._mv; if (!st) return;
    root.cancelAnimationFrame(st.raf);
    st.runs.splice(0).forEach((a) => { a.onfinish = null; a.cancel(); });
    st.ends.splice(0).forEach((f) => f());
    if (st.layer) { st.layer.remove(); st.layer = null; }
  }

  /* ---------------- 4. the movement ---------------- */
  // texts that get a little push when they change and nothing flies to them
  const PUSH = ".v, .dv-c, .dv-g, .dv-bv, .dv-kv > i, .dv-b, .dpt button, .bitrow > :not(code), .bd text, .rv";
  function go(box, st, ctx, was, flights, ms) {
    const list = things(box), now = new Map(), D = new Map(), ctm = new Map();
    list.forEach((x) => { if (!isLine(x)) now.set(x, x.getBoundingClientRect()); });
    const layer = st.layer = doc.createElement("div");
    layer.className = "mv-layer"; layer.setAttribute("aria-hidden", "true"); box.appendChild(layer);
    const o = layer.getBoundingClientRect();
    const run = (x, frames, opt) => { const a = x.animate(frames, Object.assign({ duration: ms, easing: EASE }, opt)); st.runs.push(a); return a; };
    const matrix = (x) => { const s = x.ownerSVGElement; if (!s) return null; if (!ctm.has(s)) ctm.set(s, s.getScreenCTM()); return ctm.get(s); };
    const above = (x) => { for (let p = x.parentElement; p && p !== box; p = p.parentElement) if (now.has(p)) return p; return null; };
    // how far away something starts. A card takes everything in it along, so what is inside only gets the difference
    const shift = (x) => {
      if (D.has(x)) return D.get(x);
      const p = above(x), a = was.get(x), b = now.get(x);
      const d = !a ? (p ? shift(p) : [0, 0]) : [a.left - b.left, x.getAttribute("data-size") === "h" ? a.bottom - b.bottom : a.top - b.top];
      D.set(x, d); return d;
    };
    const px = (x) => Math.round(x * 100) / 100;
    const source = (x) => x.hasAttribute("data-from") && find(box, `[data-k="${x.getAttribute("data-from").replace(/["\\]/g, "\\$&")}"]`);

    // pictures that don't scroll may be left for a moment, so that nothing is cut off on the way
    const open = Array.from(box.querySelectorAll(".dv-scroll")).filter((s) => s.scrollWidth <= s.clientWidth + 1);
    open.forEach((s) => { s.style.overflow = "visible"; });
    if (open.length) st.ends.push(() => open.forEach((s) => { s.style.removeProperty("overflow"); if (!s.getAttribute("style")) s.removeAttribute("style"); }));

    // values that fly
    const goal = new Map();                                // the end point -> when its text may change
    let last = 0, n = 0;
    flights.forEach(({ f, a }) => {
      const t = a && n < 4 ? find(box, f.to) : null; if (!t || !f.text) return;
      const b = t.getBoundingClientRect(); if (!b.width || !seen(t, b)) return;
      const [x0, y0] = mid(a), [x1, y1] = mid(b), far = Math.hypot(x1 - x0, y1 - y0); if (far < 14) return;
      const own = t.closest("[data-k]"), was0 = own && was.get(own);
      if (was0 && was0.width && Math.hypot(mid(was0)[0] - x0, mid(was0)[1] - y0) < 6) return;      // it slides there itself (a swap)
      const tok = doc.createElement("span"); tok.className = "mv-fly"; tok.textContent = f.text; layer.appendChild(tok);
      const w = tok.offsetWidth / 2, h = tok.offsetHeight / 2, up = Math.min(26, far / 5), delay = n * ms * 0.14, frames = [];
      for (let i = 0; i <= 8; i++) { const p = i / 8; frames.push({ transform: `translate(${px(x0 + (x1 - x0) * p - o.left - w)}px,${px(y0 + (y1 - y0) * p - Math.sin(p * Math.PI) * up - o.top - h)}px)` }); }
      run(tok, frames, { delay, fill: "both" }).onfinish = () => { tok.remove(); land(t); };
      n++; last = Math.max(last, delay + ms);
      if (!goal.has(t)) goal.set(t, { left: 0, undo: [] });
      goal.get(t).left++;
    });
    // until the value lands, its place shows what it showed before
    const land = (t, all) => { const g = goal.get(t); if (g && (all || --g.left <= 0)) { g.undo.splice(0).forEach((f) => f()); goal.delete(t); } };
    goal.forEach((g, t) => {
      const hide = (x, how) => { const a = run(x, how, { duration: 60000 }); g.undo.push(() => a.cancel()); };
      if (ctx.made.has(t)) {                               // a new box: empty until then
        const svgText = t.ownerSVGElement && t.querySelector("text");
        if (t.hasAttribute("data-k")) hide(t, [{ opacity: 0 }, { opacity: 0 }]); else hide(svgText || t, [{ color: "transparent", fill: "transparent" }, { color: "transparent", fill: "transparent" }]);
        return;
      }
      const later = (x, old) => { const now = x.nodeValue; x.nodeValue = old; g.undo.push(() => { x.nodeValue = now; }); };
      ctx.text.forEach((old, x) => { if (t.contains(x)) later(x, old); });
      ctx.made.forEach((x) => { if (x.nodeType === 3 && t.contains(x) && !ctx.made.has(x.parentNode)) later(x, ""); });      // the box was empty
      const all = t.matches(".v") ? t.parentElement : t;     // with the old value next to it
      ctx.made.forEach((x) => { if (x.nodeType === 1 && all.contains(x)) hide(x, [{ opacity: 0 }, { opacity: 0 }]); });
    });
    st.ends.push(() => Array.from(goal.keys()).forEach((t) => land(t, true)));

    // things that slide
    const slides = [];
    list.forEach((x) => {
      const a = was.get(x), b = now.get(x); if (isLine(x) || !a) return;
      const p = above(x), base = p ? shift(p) : [0, 0], d = shift(x), m = matrix(x), size = x.getAttribute("data-size"), k = size === "h" ? "height" : "width";
      let dx = d[0] - base[0], dy = d[1] - base[1]; if (m && m.a) { dx /= m.a; dy /= m.d; }
      const grow = size && Math.abs(a[k] - b[k]) > 1 ? [px(a[k]) + "px", px(b[k]) + "px"] : null;
      if (Math.abs(dx) < 0.7 && Math.abs(dy) < 0.7 && !grow) return;
      slides.push({ x, dx, dy, k, grow, arc: 0 });
    });
    // cells that change places: one passes above the other, the other below
    const rows = new Map();
    slides.forEach((s) => { const r = s.x.matches(".dv-c:not(.dv-bar)") && Math.abs(s.dy) < 2 && Math.abs(s.dx) > 20 && s.x.closest(".dv-arr"); if (r) { if (!rows.has(r)) rows.set(r, []); rows.get(r).push(s); } });
    rows.forEach((ss, r) => {
      const box2 = r.closest(".dv-scroll");
      if (ss.some((s) => s.dx > 0) && ss.some((s) => s.dx < 0) && (!box2 || open.includes(box2))) ss.forEach((s) => { s.arc = (s.dx < 0 ? -1 : 1) * Math.min(20, Math.abs(s.dx) / 4); });
    });
    slides.forEach(({ x, dx, dy, k, grow, arc }) => {
      const frames = [];
      if (arc) for (let i = 0; i <= 8; i++) { const p = i / 8; frames.push({ transform: `translate(${px(dx * (1 - p))}px,${px(dy * (1 - p) + Math.sin(p * Math.PI) * arc)}px)` }); }
      else frames.push({ transform: `translate(${px(dx)}px,${px(dy)}px)` }, { transform: "translate(0px,0px)" });
      if (grow) { frames[0][k] = grow[0]; frames[frames.length - 1][k] = grow[1]; }
      run(x, frames);
    });

    // new things
    list.forEach((x) => {
      if (isLine(x) || was.has(x) || goal.has(x) || !ctx.made.has(x)) return;
      const p = above(x); if (p && !was.has(p)) return;    // it comes with the thing it is in
      if (x.matches(BIG)) { run(x, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: ms * 0.8 }); return; }
      const src = source(x);
      if (src) {
        const c = mid(was.get(src) && was.get(src).width ? was.get(src) : src.getBoundingClientRect()), b = mid(now.get(x)), m = matrix(x) || { a: 1, d: 1 };
        run(x, [{ opacity: 0, transform: `translate(${px((c[0] - b[0]) / m.a)}px,${px((c[1] - b[1]) / m.d)}px) scale(.4)` }, { opacity: 1, transform: "translate(0px,0px) scale(1)" }]);
      } else run(x, [{ opacity: 0, transform: "scale(.5)" }, { opacity: 0, transform: "scale(.5)", offset: 0.2 }, { opacity: 1, transform: "scale(1)" }]);
    });

    // things that are gone
    const gone = Array.from(was.keys()).filter((x) => !box.contains(x)), out = new Set(gone);
    const inGone = (x) => { for (let p = x.parentElement; p; p = p.parentElement) if (out.has(p)) return true; return false; };
    let paper = null;
    const lines = [];
    gone.forEach((x) => {
      if (inGone(x)) return;
      const a = was.get(x);
      [x].concat(Array.from(x.querySelectorAll("[data-k],[data-c],[id]"))).forEach((y) => ["data-k", "data-c", "data-from", "data-here", "id"].forEach((z) => y.removeAttribute(z)));
      if (x.namespaceURI === SVG) {
        const s = isLine(x) ? (a.m ? a.m.a : 1) : 1;
        if (!paper) { paper = doc.createElementNS(SVG, "svg"); paper.setAttribute("class", "dv-svg mv-paper"); layer.appendChild(paper); }
        const g = doc.createElementNS(SVG, "g"); g.appendChild(x); paper.appendChild(g);
        if (isLine(x)) {                                   // a line goes back to where it starts
          if (!a.m) { g.remove(); return; }
          g.setAttribute("transform", `translate(${px(a.m.e - o.left)},${px(a.m.f - o.top)}) scale(${s})`);
          const to = parse(a.d); lines.push({ x, c: to.c, from: to.n, to: to.n.map((v, i) => to.n[i % 2]), d: a.d });
        } else { const m = box.querySelector(".dv-svg:not(.mv-paper)"), z = m && m.getScreenCTM(), k = z && z.a ? z.a : 1; g.setAttribute("transform", `scale(${k})`); const r = x.getBoundingClientRect(); g.setAttribute("transform", `translate(${px(a.left - r.left)},${px(a.top - r.top)}) scale(${k})`); }
        run(x, [{ opacity: 1 }, { opacity: 0 }], { duration: ms * 0.7, fill: "forwards" });
        return;
      }
      if (!a.width) return;
      x.style.cssText += `;${ctx.look.get(x) || ""};position:absolute;box-sizing:border-box;margin:0;left:${px(a.left - o.left)}px;top:${px(a.top - o.top)}px;width:${px(a.width)}px;height:${px(a.height)}px`;
      layer.appendChild(x);
      run(x, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: x.matches(BIG) ? "none" : "scale(.6)" }], { duration: ms * 0.6, fill: "forwards" });
    });

    // lines that bend, grow or shrink: in step with the things they are tied to
    list.forEach((x) => {
      if (!isLine(x)) return;
      const a = was.get(x), d = x.getAttribute("d"), to = parse(d), m = matrix(x), p = above(x), base = p ? shift(p) : [0, 0];
      let from;
      if (!a) {                                            // it starts where the thing it belongs to was, and goes along with it
        const q = above(x); if (q && !was.has(q)) return;
        const s = m && source(x), r = s && was.get(s), c = r && r.width ? mid(r) : null, at = c ? [(c[0] - base[0] - m.e) / m.a, (c[1] - base[1] - m.f) / m.d] : to.n;
        from = to.n.map((v, i) => at[i % 2]);
      }
      else {
        const old = parse(a.d); if (old.c !== to.c || !a.m || !m) return;
        from = old.n.map((v, i) => (i % 2 ? (v * a.m.d + a.m.f - base[1] - m.f) / m.d : (v * a.m.a + a.m.e - base[0] - m.e) / m.a));
        if (from.every((v, i) => Math.abs(v - to.n[i]) < 0.5)) return;
      }
      lines.push({ x, c: to.c, from, to: to.n, d });
    });
    const total = Math.max(ms, last) + 20;
    if (lines.length) {
      const clock = run(layer, [{ opacity: 1 }, { opacity: 1 }], {});
      const end = () => lines.splice(0).forEach((l) => l.x.setAttribute("d", l.d));
      const frame = () => {
        const p = clock.effect.getComputedTiming().progress;
        if (p === null || p >= 1) { end(); return; }
        lines.forEach((l) => l.x.setAttribute("d", build(l.c, l.from.map((v, i) => v + (l.to[i] - v) * p))));
        st.raf = root.requestAnimationFrame(frame);
      };
      frame();
      st.ends.push(end);
    }

    // a value that changed in its place
    const pushed = new Set();
    ctx.text.forEach((old, t) => {
      const x = t.parentElement; if (!x || pushed.has(x) || !x.matches(PUSH) || Array.from(goal.keys()).some((g) => g.contains(x)) || slides.some((s) => s.x === x)) return;
      pushed.add(x);
      run(x, [{ transform: "scale(1)" }, { transform: `scale(${x.textContent.length > 6 ? 1.05 : 1.2})`, offset: 0.3 }, { transform: "scale(1)" }], { duration: ms * 0.8 });
    });

    run(layer, [{ opacity: 1 }, { opacity: 1 }], { duration: total }).onfinish = () => settle(box);
  }

  /* paint(box, html, {animate, ms, flights: [{from, to, text}], fix}): from and to are selectors, or lists of them.
     fix(moving) runs after the change and before anything is measured. */
  function paint(box, html, o) {
    o = o || {};
    const st = box._mv || (box._mv = { runs: [], ends: [], raf: 0, layer: null });
    const move = !!o.animate && !!box.firstChild && !still() && typeof box.animate === "function" && box.offsetWidth > 0;
    const was = move ? look(box) : null;                   // where things are on the screen right now, also in the middle of a movement
    const t = doc.createElement("template"); t.innerHTML = html;
    const look0 = new Map();                               // what is about to go: it fades out in the same letters and colours
    if (move) {
      const stay = new Set(Array.from(t.content.querySelectorAll("[data-k]")).map((x) => x.getAttribute("data-k")));
      was.forEach((r, x) => { if (r.width && x.hasAttribute("data-k") && !stay.has(x.getAttribute("data-k")) && !x.ownerSVGElement) { const c = root.getComputedStyle(x); look0.set(x, `font:${c.font};color:${c.color};min-width:0;white-space:nowrap`); } });
    }
    const flights = move ? (o.flights || []).map((f) => { const x = find(box, f.from), r = x && x.getBoundingClientRect(); return { f, a: r && r.width && seen(x, r) ? r : null }; }) : null;
    settle(box);
    const ctx = { old: new Map(), pair: new Map(), named: new Set(), used: new Set(), made: new Set(), text: new Map() };
    box.querySelectorAll("[data-k]").forEach((x) => { const k = x.getAttribute("data-k"); if (!ctx.old.has(k)) ctx.old.set(k, x); });
    const focus = doc.activeElement;
    kids(box, t.content, ctx);
    if (focus && focus !== doc.activeElement && focus.isConnected && box.contains(focus)) focus.focus({ preventScroll: true });
    if (o.fix) o.fix(move);
    if (move) go(box, st, Object.assign(ctx, { look: look0 }), was, flights, o.ms || 400);
  }

  root.PYDSA_MOVE = { paint, settle, match, still, busy: (box) => !!(box._mv && box._mv.runs.length) };
  if (typeof module !== "undefined" && module.exports) module.exports = root.PYDSA_MOVE;
})(typeof window !== "undefined" ? window : globalThis);
