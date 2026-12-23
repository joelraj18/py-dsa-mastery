/* =========================================================================
   Concept pictures, part 3: trees, heaps, graphs, dynamic programming, bits
   ========================================================================= */
(function () {
  "use strict";
  const { $, esc, paint, at, atNode, subOf, seg, onSeg, stepper, onStep, text, onText, on, press, btn, rnd, plural, row, line, chips, tags, stack, queue, queueRoom, card, talk, NOTE, chain, player, binary, svg, node, link, arrow } = window.PYDSA_VH, MOVE = window.PYDSA_MOVE;
  const V = window.VISUALS;
  const T = (v, l, r) => ({ k: v, v, l: l || null, r: r || null });
  const edges = (t, L, cls) => { let g = ""; (function go(x) { if (!x) return; [x.l, x.r].forEach((c) => { if (c) { g += link(L.pos[x.k], L.pos[c.k], cls ? cls(x, c) : "", x.k + "-" + c.k, x.k); go(c); } }); })(t); return g; };
  const each = (t, fn) => { if (!t) return; each(t.l, fn); fn(t); each(t.r, fn); };

  /* ================= Tree walks ================= */
  V.push({
    id: "v-trees", title: "Tree walks: when do you write the node down?",
    blurb: "Preorder, inorder and postorder take **the same path** through the tree. They only differ in the moment they write a node down. Level order uses a queue instead of the call stack.",
    render(el) {
      const S = { mode: "in" }, root = T(5, T(3, T(1, null, T(2)), T(4)), T(7, T(6), T(9)));
      const P = player(el, {
        controls: () => seg("mode", [["pre", "Preorder"], ["in", "Inorder"], ["post", "Postorder"], ["level", "Level order"], ["depth", "Depth, bottom up"]], S.mode, "Walk"),
        frames: () => {
          const out = [], res = [], st = [], val = {}, add = (me, note, o = {}) => out.push({ me, st: st.slice(), res: res.slice(), val: { ...val }, note, ...o });
          if (S.mode === "level") {
            let q = [root]; add(null, "Put the root into a queue. Then handle the queue **one level at a time**.", { q: [5] });
            let d = 0; while (q.length) { const nx = [], lv = []; q.forEach((t, i) => { res.push(t.v); lv.push(t.v); if (t.l) nx.push(t.l); if (t.r) nx.push(t.r); const n = res.length - 1; add(t.v, `Level ${d}: take ${t.v} from the front${t.l || t.r ? `, put its ${t.l && t.r ? "children" : "child"} ${[t.l, t.r].filter(Boolean).map((x) => x.v).join(" and ")} at the back` : ", no children"}.`, { q: q.slice(i + 1).concat(nx).map((x) => x.v), hit: 1, fly: [[`[data-k="q:${t.v}"]`, at("res", n), t.v]] }); }); d++; q = nx; }
            add(null, `Order: ${res.join(", ")}. It took ${d} levels.`, { q: [], end: 1 }); return out;
          }
          const say = { pre: "before its children", in: "after the left side, before the right side", post: "after both sides" }[S.mode];
          (function go(t) {
            st.push(t.v); const w = () => { res.push(t.v); add(t.v, `**Write ${t.v} down**, ${say}.`, { hit: 1, fly: [[atNode(t.v), at("res", res.length - 1), t.v]] }); };
            if (S.mode === "depth") { add(t.v, `How deep is the tree under ${t.v}? Ask both sides first.`); const a = t.l ? go(t.l) : 0, b = t.r ? go(t.r) : 0; val[t.v] = 1 + Math.max(a, b); add(t.v, `${t.v}: left ${a}, right ${b}, so 1 + max(${a}, ${b}) = **${val[t.v]}**. Hand it up.`, { hit: 1, fly: [t.l, t.r].filter(Boolean).map((x) => [subOf(x.v), subOf(t.v), val[x.v]]) }); st.pop(); return val[t.v]; }
            if (S.mode === "pre") w(); else add(t.v, `Arrive at ${t.v}. ${S.mode === "in" ? (t.l ? "Go left first." : "Nothing on the left.") : "Do both sides first."}`);
            if (t.l) go(t.l); if (S.mode === "in") w(); if (t.r) go(t.r); if (S.mode === "post") w(); st.pop();
          })(root);
          add(null, S.mode === "depth" ? `The tree is **${val[5]}** deep. Diameter, balance and height all work like this: children first, then the node.` : S.mode === "in" ? `Order: ${res.join(", ")}. This is a search tree, so **inorder comes out sorted**.` : S.mode === "pre" ? `Order: ${res.join(", ")}. The root is always first: good for copying a tree.` : `Order: ${res.join(", ")}. The root is always last: good when a node needs its children's answers.`, { end: 1 });
          return out;
        },
        draw: (f) => {
          const L = binary(root, 46, 58), on = new Set(f.st); let g = edges(root, L, (a, b) => (on.has(a.v) && on.has(b.v) ? "on" : ""));
          each(root, (t) => { const i = f.res.indexOf(t.v); g += node(L.pos[t.k], t.v, t.v === f.me ? (f.hit ? "at seen" : "at") : on.has(t.v) ? "path" : (S.mode === "depth" ? f.val[t.v] : i >= 0) ? "seen" : (f.q || []).includes(t.v) ? "wait" : "", { sub: S.mode === "depth" ? (f.val[t.v] ? "depth " + f.val[t.v] : "") : i >= 0 ? `#${i + 1}` : "" }); });
          return `<div class="cv-two"><div>${svg(L.w, L.h, g, 36)}</div><div>${S.mode === "level" ? card("`queue`", queue(f.q || [], { key: (x) => "q:" + x }), { w: queueRoom([[1, 2, 3, 4]]) }) : card("call stack", stack(f.st, { n: 4 }))}</div></div>${S.mode === "depth" ? "" : line("result", tags(f.res, (x, i) => (f.hit && i === f.res.length - 1 ? "wr" : ""), { id: "res" }))}`;
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(); });
    },
  });

  /* ================= Binary search tree ================= */
  V.push({
    id: "v-bst", title: "Search tree: every node has a range",
    blurb: "Left is smaller, right is bigger, and that holds for the **whole** subtree, not just the children. Insert numbers, or click a node to see the range it must stay in.",
    render(el) {
      const parentOf = (v) => { let t = S.root, par = null; while (t && t.v !== v) { par = t.v; t = v < t.v ? t.l : t.r; } return par; };
      const base = () => [8, 3, 10, 1, 6, 14, 4, 7, 13].reduce((t, v) => put(t, v), null), S = { root: null, path: [], say: "", sel: null, deep: 0 };
      function put(t, v) { if (!t) return T(v); if (v < t.v) t.l = put(t.l, v); else if (v > t.v) t.r = put(t.r, v); return t; }
      const size = (t) => (t ? 1 + size(t.l) + size(t.r) : 0), deep = (t) => (t ? 1 + Math.max(deep(t.l), deep(t.r)) : 0);
      const walk = (v) => { const p = []; let t = S.root, lo = "−∞", hi = "∞"; const steps = []; while (t) { p.push(t.v); if (t.v === v) break; steps.push(v < t.v ? `${v} < ${t.v}, go left` : `${v} > ${t.v}, go right`); if (v < t.v) { hi = t.v; t = t.l; } else { lo = t.v; t = t.r; } } return { p, found: !!t, steps, lo, hi }; };
      S.root = base();
      el.innerHTML = `<form class="viz-controls"><input class="vtext" type="number" min="-99" max="99" aria-label="A number" placeholder="a number" style="width:110px"><button class="btn small primary" name="b" value="add">Insert</button><button class="btn small" name="b" value="find">Find</button>${btn("do", "line", "Insert 1 to 7 in order")}${btn("do", "reset", "Reset", "ghost")}</form>${NOTE}<div class="cv-stage"></div>`;
      const range = (v, lo, hi) => `<b>${v}</b> must stay <b>between ${lo} and ${hi}</b>, and so must everything below it. Going left lowers the top limit, going right raises the bottom one.`;
      const tell = talk(el, [range(13, 10, 14)]);
      const draw = () => {
        const L = binary(S.root, 40, 54), p = new Set(S.path); let g = edges(S.root, L, (a, b) => (p.has(a.v) && p.has(b.v) ? "on" : ""));
        each(S.root, (t) => { g += node(L.pos[t.k], t.v, t.v === S.sel ? "at" : p.has(t.v) ? "path" : "", { from: parentOf(t.v), attr: press("n", t.v, `Node ${t.v}: show its range`) }); });
        const n = size(S.root), d = deep(S.root);
        tell(S.say || "Click a node to see its range.");
        paint($(".cv-stage", el), `${svg(L.w, Math.max(L.h, S.deep * 54), g, 30)}${chips([["nodes", n], ["depth", d], ["best possible depth", Math.ceil(Math.log2(n + 1))]])}<p class="viz-foot" data-k="foot">Finding and inserting cost one step per level: O(log n) when the tree is bushy, <b>O(n) when it is a stick</b>.</p>`);
      }, C = chain(el, draw);
      el.addEventListener("submit", (e) => {
        e.preventDefault(); C.end(); const i = $("input", el), v = parseInt(i.value, 10); if (isNaN(v)) { i.focus(); return; } const w = walk(v), add = e.submitter ? e.submitter.value === "add" : true; S.path = w.p; S.sel = null;
        if (add && !w.found) { if (size(S.root) >= 20) { S.say = "Twenty nodes are enough for one picture. Press Reset."; draw(); return; } S.root = put(S.root, v); S.path = w.p.concat(v); S.sel = v; S.say = `${w.steps.join("; ") || "The tree was empty"}. An empty place: <b>put ${v} here</b>.`; }
        else S.say = w.found ? `${w.steps.concat(`${v} = ${v}`).join("; ")}. <b>${add ? "It is already in the tree." : `Found after ${plural(w.p.length, "look")}.`}</b>` : `${w.steps.join("; ")}. An empty place: <b>${v} is not in the tree</b>.`;
        i.value = ""; draw();
      });
      on(el, "n", (v) => { C.end(); v = +v; const w = walk(v); if (!w.found) return; S.sel = v; S.path = w.p; S.say = range(v, w.lo, w.hi); draw(); });
      on(el, "do", (v) => {
        C.end(); S.path = []; S.sel = null; S.deep = 0;
        if (v === "reset") { S.root = base(); S.say = ""; draw(); return; }
        S.root = null; S.deep = 6;                           // one number after the other. The picture gets its full height right away
        C.run([1, 2, 3, 4, 5, 6, 7].map((x) => () => { S.root = put(S.root, x); S.path = S.path.concat(x); S.say = x < 7 ? `Insert ${x}${x > 1 ? `: bigger than everything before, so it goes to the right of ${x - 1}` : " into the empty tree"}.` : "Sorted input is the worst case: each number goes to the right of the last one. The tree is a <b>stick</b>, and searching is as slow as in a list."; }));
      });
      draw();
    },
  });

  /* ================= Heap ================= */
  V.push({
    id: "v-heap", title: "Heap: a tree that lives in a list",
    blurb: "The smallest item is always at index 0. The children of index i are at **2i + 1** and **2i + 2**, so no nodes and no pointers are needed. Python: `heapq`.",
    render(el) {
      const S = { mode: "ops", h: [1, 3, 2, 7, 4, 9, 5], ids: null, op: null, k: 3, s: [5, 2, 9, 1, 7, 8, 3, 6] }; let next = 0;
      // who is who from one step to the next: numbers can appear twice, so the values alone don't say it
      const named = (out, h, ids) => { out.forEach((f) => { ids = ids ? MOVE.match(h, f.h).map((j) => (j < 0 ? next++ : ids[j])) : f.h.map(() => next++); h = f.h; f.ids = ids; }); return ids; };
      const up = (h, i, t) => { while (i) { const p = (i - 1) >> 1; if (h[p] <= h[i]) { t(h, [i, p], `Its parent ${h[p]} is not bigger: **stop**.`); return; } t(h, [i, p], `${h[i]} is smaller than its parent ${h[p]}: swap them.`); [h[p], h[i]] = [h[i], h[p]]; i = p; } t(h, [0], `${h[0]} is at the top: it is the smallest.`); };
      const down = (h, i, t) => { while (true) { let c = 2 * i + 1; if (c >= h.length) { t(h, [i], h.length > 1 ? "No children below: **done**." : "Done."); return; } if (c + 1 < h.length && h[c + 1] < h[c]) c++; if (h[i] <= h[c]) { t(h, [i, c], `The smaller child is ${h[c]}, not smaller than ${h[i]}: **stop**.`); return; } t(h, [i, c], `The smaller child is ${h[c]}, smaller than ${h[i]}: swap them.`); [h[i], h[c]] = [h[c], h[i]]; i = c; } };
      const P = player(el, {
        controls: () => seg("mode", [["ops", "Push and pop"], ["top", "Largest k in a stream"]], S.mode, "Example") + (S.mode === "ops" ? btn("op", "push", "Push a number", "primary") + btn("op", "pop", "Pop the smallest") + btn("op", "reset", "Reset", "ghost") : stepper("k", "k", S.k, 1, 6) + btn("op", "new", "New numbers")),
        frames: () => {
          const out = [];
          if (S.mode === "ops") {
            const h = S.h.slice(), t = (x, hot, note) => out.push({ h: x.slice(), hot, note });
            if (!S.op) { t(h, [], "Every parent is smaller than its children. The two sides are **not** sorted against each other. Push or pop to see it repair itself."); S.ids = named(out, S.h, S.ids); return out; }
            if (S.op[0] === "push") { h.push(S.op[1]); t(h, [h.length - 1], `Push ${S.op[1]}: put it at the end, the next free place in the tree. Now let it rise.`); up(h, h.length - 1, t); }
            else { const x = h[0], l = h.pop(); if (h.length) { h[0] = l; t(h, [0], `Take out ${x}, the smallest. **The last item, ${l}, jumps to the top**, so there is no gap. Now let it sink.`); down(h, 0, t); } else t(h, [], `Take out ${x}. The heap is empty.`); }
            out.push({ h: h.slice(), hot: [], end: 1, note: `Done in at most log n swaps: a heap of a million items needs about 20.` }); S.ids = named(out, S.h, S.ids); S.h = h; return out;
          }
          const h = [], k = Math.min(S.k, S.s.length); out.push({ i: -1, h: [], hot: [], note: `Keep only the ${k} largest seen so far, in a **min**-heap. Its top is the weakest of them, the first one to go.` });
          S.s.forEach((x, i) => { if (h.length < k) { h.push(x); up(h, h.length - 1, () => {}); out.push({ i, h: h.slice(), hot: [h.indexOf(x)], fly: [[at("stream", i), at("heap", h.indexOf(x)), x]], note: `Take ${x}: there is still room.` }); } else if (x > h[0]) { const w = h[0]; h[0] = x; down(h, 0, () => {}); out.push({ i, h: h.slice(), hot: [h.indexOf(x)], fly: [[at("stream", i), at("heap", h.indexOf(x)), x]], note: `${x} is bigger than the weakest, ${w}: **throw ${w} out**, take ${x} in.` }); } else out.push({ i, h: h.slice(), hot: [0], note: `${x} is not bigger than the weakest, ${h[0]}. Ignore it.` }); });
          out.push({ i: S.s.length, h: h.slice(), hot: [0], end: 1, note: `The top is **the ${k}${["th", "st", "nd", "rd"][k] || "th"} largest: ${h[0]}**. Cost n × log k, and only k numbers in memory.` }); named(out, [], []); return out;
        },
        draw: (f, _, fs) => {
          const n = f.h.length, L = Math.floor(Math.log2(Math.max(1, ...fs.map((x) => x.h.length)))), W = Math.max(1, 2 ** L) * 46, xy = (i) => { const d = Math.floor(Math.log2(i + 1)), k = i - (2 ** d - 1); return { x: W * (k + 0.5) / 2 ** d, y: d * 56 }; }; let g = "";
          for (let i = 1; i < n; i++) g += link(xy((i - 1) >> 1), xy(i), f.hot.includes(i) && f.hot.includes((i - 1) >> 1) ? "on" : "", i, f.ids[(i - 1) >> 1]);
          f.h.forEach((x, i) => { const p = xy(i); g += `<text class="rv" data-k="ix:${i}" style="text-anchor:middle" x="${p.x}" y="${p.y + 31}">${i}</text>`; });
          f.h.forEach((x, i) => { g += node(xy(i), x, f.hot[0] === i ? "at" : f.hot.includes(i) ? "path" : i ? "" : "seen", { id: f.ids[i], attr: `data-c="heap:${i}"` }); });
          if (!n) g = `<text class="sub" x="${W / 2}" y="5">the heap is empty</text>`;
          return (S.mode === "top" ? line("stream", row(S.s, { id: "stream", ix: false, cell: (i) => (i === f.i ? "at" : ""), col: (i) => (i > f.i ? "" : i < f.i ? "cv-off" : "") })) : "") + svg(W, L * 56, g, 34) + line("list", row(f.h, { cell: (i) => (f.hot[0] === i ? "at" : f.hot.includes(i) ? "rd" : "") }), "the same heap");
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; S.op = null; S.ids = null; P.load(true); });
      onStep(el, "k", (v) => { S.k = v; P.load(); });
      on(el, "op", (v) => {
        if (v === "new") { S.s = Array.from({ length: 8 }, () => rnd(1, 20)); P.load(); return; }
        if (v === "reset") { S.h = [1, 3, 2, 7, 4, 9, 5]; S.ids = null; S.op = null; P.load(); return; }
        if (v === "push" && S.h.length >= 15) return; if (v === "pop" && !S.h.length) return;
        S.op = v === "push" ? ["push", rnd(0, 12)] : ["pop"]; P.load(false, "new"); P.play();
      });
    },
  });

  /* ================= Grid BFS / DFS ================= */
  V.push({
    id: "v-grid", title: "Flood a grid: BFS in waves, DFS in dives",
    blurb: "Click cells to build walls. **BFS** spreads evenly, so its numbers are the shortest distances. **DFS** runs as far as it can first: fine for “which cells belong together”, wrong for shortest paths.",
    render(el) {
      const R = 7, C = 11, S = { mode: "bfs", w: new Set(["1,3", "2,3", "3,3", "4,3", "4,4", "4,5", "1,7", "2,7", "3,7", "5,8", "5,9", "2,9"]) }, start = [3, 1];
      const P = player(el, {
        ms: 110,
        controls: () => seg("mode", [["bfs", "BFS (queue)"], ["dfs", "DFS (stack)"]], S.mode, "Search") + btn("do", "clear", "No walls") + btn("do", "mix", "Random walls"),
        frames: () => {
          const out = [], key = (r, c) => r + "," + c, D = new Map([[key(...start), 0]]), ord = new Map(), q = [start], add = (cur, note) => out.push({ cur, D: new Map(D), ord: new Map(ord), q: q.map((x) => key(...x)), note }); add(null, S.mode === "bfs" ? "Start at the dot. The queue holds the edge of the flood." : "Start at the dot. The stack holds the cells to come back to.");
          while (q.length) { const [r, c] = S.mode === "bfs" ? q.shift() : q.pop(), k = key(r, c); if (ord.has(k)) continue; ord.set(k, ord.size); const nw = []; [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([a, b]) => { const x = r + a, y = c + b, z = key(x, y); if (x < 0 || y < 0 || x >= R || y >= C || S.w.has(z)) return; if (S.mode === "bfs") { if (!D.has(z)) { D.set(z, D.get(k) + 1); q.push([x, y]); nw.push(z); } } else if (!ord.has(z)) { q.push([x, y]); nw.push(z); } });
            add(k, S.mode === "bfs" ? `Take the **oldest** cell, distance ${D.get(k)}. ${nw.length ? `${plural(nw.length, "new neighbour")} at distance ${D.get(k) + 1} join${nw.length === 1 ? "s" : ""} the queue.` : "No new neighbours."}` : `Take the **newest** cell: visit number ${ord.get(k)}. ${nw.length ? `Remember ${plural(nw.length, "neighbour")} and dive on.` : "A dead end: go back to the last open choice."}`); }
          const free = R * C - S.w.size; out[out.length - 1].note = `Reached ${ord.size} of ${free} free cells. Every cell was handled once: O(rows × columns). ${S.mode === "bfs" ? `The farthest cell is **${Math.max(...D.values())} steps** away.` : "The numbers are the order of visits, not distances."}`; return out;
        },
        draw: (f, _, fs) => { const facts = (x) => [[S.mode === "bfs" ? "in the queue" : "on the stack", x.q.length], ["visited", x.ord.size]], top = S.mode === "bfs" ? Math.max(1, ...f.D.values()) : Math.max(1, f.ord.size); let g = ""; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = r + "," + c, w = S.w.has(k), v = f.ord.has(k), n = S.mode === "bfs" ? f.D.get(k) : f.ord.get(k), st = r === start[0] && c === start[1]; g += `<button type="button" data-c="${k}" aria-label="Row ${r}, column ${c}${w ? ", wall" : ""}" class="cel ${w ? "wall" : ""} ${v ? "on" : ""} ${!v && f.q.includes(k) ? "edge" : ""} ${f.cur === k ? "cur" : ""} ${st ? "start" : ""}" style="--h:${v ? Math.round(62 - 50 * n / Math.max(12, top)) : 0}%">${st ? "●" : v || (S.mode === "bfs" && n !== undefined) ? n : ""}</button>`; } return `<div class="dv-scroll"><div class="fg" style="grid-template-columns:repeat(${C},minmax(0,34px))">${g}</div></div>` + `<div class="cv-gap">${chips(facts(f), fs.map(facts))}</div>`; },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(); P.play(); });
      const redo = () => P.load(false, "new", Infinity);
      on(el, "c", (k) => { if (k === start.join(",")) return; if (S.w.has(k)) S.w.delete(k); else S.w.add(k); redo(); });
      on(el, "do", (v) => { S.w = new Set(); if (v === "mix") for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (Math.random() < 0.27 && !(r === start[0] && c === start[1])) S.w.add(r + "," + c); redo(); });
    },
  });

  /* ================= Union-find ================= */
  V.push({
    id: "v-union", title: "Union-find: groups that grow together",
    blurb: "Every group has one boss, the root. Two items are in the same group if they have the **same root**. Click two items to join their groups.",
    render(el) {
      const N = 9, S = { p: [], sz: [], a: null, say: "", hot: [], press: true, deep: 0 };
      const reset = () => { S.p = Array.from({ length: N }, (_, i) => i); S.sz = S.p.map(() => 1); S.a = null; S.say = ""; S.hot = []; S.deep = 0; }; reset();
      const path = (x) => { const r = [x]; while (S.p[x] !== x) { x = S.p[x]; r.push(x); } return r; };
      const join = (a, b) => { const A = path(a), B = path(b), ra = A[A.length - 1], rb = B[B.length - 1]; let t = `find(${a}): ${A.join(" → ")}, root <b>${ra}</b>. find(${b}): ${B.join(" → ")}, root <b>${rb}</b>. `; if (S.press) { A.forEach((x) => (S.p[x] = ra)); B.forEach((x) => (S.p[x] = rb)); } if (ra === rb) t += "The same root: <b>already connected</b>. In a graph this edge would close a loop."; else { const [w, l] = S.sz[ra] >= S.sz[rb] ? [ra, rb] : [rb, ra]; S.p[l] = w; S.sz[w] += S.sz[l]; t += `Hang the smaller group under the bigger one: <b>parent[${l}] = ${w}</b>. One group less.`; } if (S.press && (A.length > 2 || B.length > 2)) t += " On the way, everyone on the path was hung directly under the root."; S.say = t; S.hot = [a, b]; };
      el.innerHTML = `<div class="viz-controls">${btn("do", "auto", "Join a random pair", "primary")}${btn("do", "deep", "Build a chain")}${btn("do", "reset", "Reset", "ghost")}<label class="chk"><input type="checkbox" checked> shorten paths</label></div>${NOTE}<div class="cv-stage"></div>`;
      const tell = talk(el, ["find(6): 6 → 2, root <b>2</b>. find(5): 5 → 1, root <b>1</b>. Hang the smaller group under the bigger one: <b>parent[1] = 2</b>. One group less."]);
      const draw = () => {
        const kids = S.p.map(() => []), roots = []; S.p.forEach((q, i) => (q === i ? roots.push(i) : kids[q].push(i))); const pos = {}; let x = 0, deep = 0;
        const go = (i, d) => { deep = Math.max(deep, d); if (!kids[i].length) { pos[i] = { x, y: d * 54 }; x += 44; return; } kids[i].forEach((k) => go(k, d + 1)); pos[i] = { x: (pos[kids[i][0]].x + pos[kids[i][kids[i].length - 1]].x) / 2, y: d * 54 }; }; roots.forEach((r) => { go(r, 0); x += 5; });
        let g = ""; S.p.forEach((q, i) => { if (q !== i) g += arrow(pos[i], pos[q], "", { r: 17, id: i, from: i }); }); S.p.forEach((q, i) => { g += node(pos[i], i, i === S.a ? "at" : S.hot.includes(i) ? "path" : q === i ? "seen" : "", { attr: press("n", i, `Item ${i}${i === S.a ? ", chosen" : ""}`) }); });
        tell(S.say || (S.a === null ? "Everyone is alone at first: nine groups. Click one item, then another." : `<b>${S.a}</b> is chosen. Now click the second one.`));
        paint($(".cv-stage", el), `${svg(x - 49, Math.max(deep, S.deep, 2) * 54, g, 22)}${line("parent", row(S.p, { cell: (i) => (S.p[i] === i ? "wr" : "") }), "who is above me?")}${chips([["groups", roots.length], ["longest path", deep]])}<p class="viz-foot" data-k="foot">With short paths and “small under big”, a find takes practically constant time.</p>`);
      }, C = chain(el, draw);
      on(el, "n", (v) => { C.end(); v = +v; if (S.a === null) { S.a = v; S.say = ""; S.hot = []; } else if (S.a !== v) { const a = S.a; S.a = null; join(a, v); } else S.a = null; draw(); });
      on(el, "do", (v) => {
        C.end(); S.a = null; S.deep = 0;
        if (v === "deep") {
          reset(); S.deep = N - 1;                           // each one is hung under the next bigger one
          C.run(Array.from({ length: N - 1 }, (_, j) => () => { const i = N - 2 - j; S.p[i] = i + 1; S.sz[N - 1]++; S.hot = [i, i + 1]; S.say = i ? `Without any rule a chain can grow: parent[${i}] = ${i + 1}.` : "The worst case: a chain of nine. Finding the root of 0 takes 8 steps. Now click <b>0</b> and then <b>1</b> and see what “shorten paths” does."; if (!i) S.hot = []; }));
          return;
        }
        if (v === "reset") reset(); else { let a = rnd(0, N - 1), b = rnd(0, N - 1), i = 0; while (i++ < 60 && path(a).pop() === path(b).pop()) { a = rnd(0, N - 1); b = rnd(0, N - 1); } if (a !== b) join(a, b); } draw(); });
      $('input[type="checkbox"]', el).addEventListener("change", (e) => { S.press = e.target.checked; });
      draw();
    },
  });

  /* ================= Topological sort ================= */
  V.push({
    id: "v-topo", title: "Topological sort: take what is ready",
    blurb: "An arrow means “first this, then that”. The number on a course says **how many courses are still in its way**. Click a green course to take it.",
    render(el) {
      const C = [["Maths", 0, 0], ["Python", 0, 1], ["Statistics", 1, 0], ["Data structures", 1, 1], ["Algorithms", 2, 1], ["AI", 3, 0], ["Interview", 3, 1.15]], E0 = [[0, 2], [1, 2], [1, 3], [3, 4], [0, 4], [2, 5], [4, 5], [4, 6]], S = { got: [], loop: false };
      let slim = false;                                      // on a phone the courses go from top to bottom
      const xy = (i) => (slim ? { x: C[i][2] ? 226 : 62, y: C[i][1] * 82 } : { x: 62 + C[i][1] * 168, y: C[i][2] * 104 });
      el.innerHTML = `<div class="viz-controls">${btn("do", "next", "Take the next ready one", "primary")}${btn("do", "reset", "Start over")}<label class="chk"><input type="checkbox"> add a loop (Interview → Data structures)</label></div>${NOTE}<div class="cv-stage"></div>`;
      const tell = talk(el, ["Took <b>Data structures</b>, and lowered the number of everything behind it. Ready now: Statistics, Algorithms.", "<b>Nobody is ready</b>, but 5 courses are left: they wait for each other in a loop. No order exists: return False or an empty list."]);
      const draw = (how) => {
        const E = S.loop ? E0.concat([[6, 3]]) : E0, got = new Set(S.got), need = C.map((_, i) => E.filter(([a, b]) => b === i && !got.has(a)).length), ready = C.map((_, i) => i).filter((i) => !got.has(i) && !need[i]), left = C.length - got.size; let g = "";
        E.forEach(([a, b]) => { const p = xy(a), q = xy(b), dx = q.x - p.x, dy = q.y - p.y, w = (i) => (C[i][0].length * 7.6 + 14) / 2 + 5, clip = (h, ww) => Math.min(Math.abs(dx) < 1 ? 1e9 : ww / Math.abs(dx), Math.abs(dy) < 1 ? 1e9 : h / Math.abs(dy)), s = clip(19, w(a)), t = clip(20, w(b)), back = a === 6 && b === 3; g += back ? `<path class="ln ghost ${got.has(a) ? "dim" : ""}" style="stroke:var(--hard)" data-k="a:${a}-${b}" d="${slim ? `M${p.x + 42} ${p.y}C${p.x + 102} ${p.y - 30} ${q.x + 122} ${q.y + 40} ${q.x + 66} ${q.y + 3}` : `M${p.x} ${p.y + 15}C${p.x - 20} ${p.y + 62} ${q.x + 20} ${q.y + 74} ${q.x} ${q.y + 16}`}" marker-end="url(#dvE)"/>` : arrow({ x: p.x + dx * s, y: p.y + dy * s }, { x: q.x - dx * t, y: q.y - dy * t }, got.has(a) ? "dim" : "", { r: 0, id: `${a}-${b}` }); });
        C.forEach(([n], i) => { const p = xy(i), ok = ready.includes(i), w = n.length * 7.6 + 14; g += node(p, n, got.has(i) ? "fin dim" : ok ? "done" : "", { id: i, box: 1, attr: ok ? press("v", i, `Take ${n}`) : "" }); const bx = slim && !C[i][2] ? p.x - w / 2 - 12 : p.x + w / 2 - 6; if (!got.has(i)) g += `<g class="bd" data-k="bd:${i}"><rect x="${bx}" y="${p.y - 24}" width="18" height="17" rx="5"/><text x="${bx + 9}" y="${p.y - 11.5}">${need[i]}</text></g>`; });
        const isIt = (x) => "course:" + x;
        tell(!left ? "<b>All done.</b> This is one valid order, there can be several." : !ready.length ? `<b>Nobody is ready</b>, but ${plural(left, "course")} ${left === 1 ? "is" : "are"} left: they wait for each other in a loop. No order exists: return False or an empty list.` : S.got.length ? `Took <b>${C[S.got[S.got.length - 1]][0]}</b>, and lowered the number of everything behind it. Ready now: ${ready.map((i) => C[i][0]).join(", ")}.` : `Ready now: ${ready.map((i) => C[i][0]).join(", ")}. Their number is 0, nothing is in their way.`);
        paint($(".cv-stage", el), `${slim ? svg(S.loop ? 332 : 292, 246, g, 14, 28) : svg(3 * 168 + 124, S.loop ? 175 : 126, g, 30)}${line("ready", tags(ready.map((i) => C[i][0]), () => "wr", { key: isIt }), "the queue")}${line("order", tags(S.got.map((i) => C[i][0]), null, { key: isIt }))}`, how);
      };
      const take = (i) => { S.got.push(+i); draw(); }, narrow = () => { const w = $(".cv-stage", el).clientWidth; return w ? w < 470 : slim; };
      on(el, "v", take);
      on(el, "do", (v) => { if (v === "reset") { S.got = []; draw(); return; } const b = $("[data-v]", el); if (b) take(b.dataset.v); });
      $('input[type="checkbox"]', el).addEventListener("change", (e) => { S.loop = e.target.checked; S.got = []; draw(); });
      slim = narrow(); draw(); if (window.ResizeObserver) new ResizeObserver(() => { if (narrow() !== slim) { slim = !slim; draw({ animate: false }); } }).observe($(".cv-stage", el));
    },
  });

  /* ================= Dijkstra ================= */
  V.push({
    id: "v-dijkstra", title: "Dijkstra: always finish the nearest one",
    blurb: "Like BFS, but roads have lengths. A heap hands out the **nearest unfinished** place, and its distance can't get any better. Click a number on a road to change it.",
    render(el) {
      const PN = { A: [0, 75], B: [120, 0], C: [120, 150], D: [260, 0], E: [260, 150], F: [380, 75] }, E = [["A", "B", 4], ["A", "C", 1], ["C", "B", 2], ["B", "D", 5], ["C", "E", 8], ["B", "E", 3], ["D", "F", 2], ["E", "F", 6], ["E", "D", 1]], xy = (k) => ({ x: PN[k][0], y: PN[k][1] });
      const P = player(el, {
        controls: () => `<span class="chk">Start: A</span>`,
        frames: () => {
          const D = { A: 0 }, from = {}, fin = [], h = [[0, "A"]], out = [], add = (me, note, o = {}) => out.push({ me, D: { ...D }, from: { ...from }, fin: fin.slice(), h: h.slice().sort((a, b) => a[0] - b[0]), note, ...o }); add(null, "A is 0 away from itself. All others: unknown (∞).");
          while (h.length) { h.sort((a, b) => a[0] - b[0]); const [d, u] = h.shift(); if (fin.includes(u)) { add(u, `(${d}, ${u}) is an old entry: ${u} was already finished with ${D[u]}. **Skip it.**`, { old: 1 }); continue; } fin.push(u); const say = [], hot = []; E.forEach((e) => { if (e[0] !== u) return; const [, v, w] = e, nd = d + w; if (D[v] === undefined || nd < D[v]) { say.push(`${v}: ${d} + ${w} = ${nd}${D[v] !== undefined ? `, better than ${D[v]}` : ""}`); D[v] = nd; from[v] = u; h.push([nd, v]); hot.push(v); } else say.push(`${v}: ${d} + ${w} = ${nd}, not better than ${D[v]}`); }); add(u, `Nearest unfinished: **${u}, ${d} away. Final.** ${say.length ? "Roads from here: " + say.join("; ") + "." : "No roads lead away from it."}`, { hot, fly: hot.map((v) => [atNode(u), `[data-k="far:${v}"]`, D[v]]) }); }
          out[out.length - 1].note += ` Everything is finished. The slowest place is **${Math.max(...Object.values(D))}** away.`; return out;
        },
        draw: (f) => { let g = ""; E.forEach(([a, b, w], i) => { const p = xy(a), q = xy(b); g += arrow(p, q, f.from[b] === a ? "on" : a === f.me && !f.old ? "new" : "", { r: 19, id: a + b }); const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2; g += `<g class="hit" ${press("e", i, `Road from ${a} to ${b}, length ${w}: change it`)}><rect x="${mx - 12}" y="${my - 11}" width="24" height="22" rx="6"/><text x="${mx}" y="${my + 4.5}">${w}</text></g>`; }); Object.keys(PN).forEach((k) => { g += node(xy(k), k, k === f.me ? "at" : f.fin.includes(k) ? "seen" : f.D[k] !== undefined ? "wait" : "", { r: 19 }); const p = xy(k), up = p.y < 80, d = f.D[k]; g += `<text class="rv" data-k="far:${k}" style="text-anchor:middle" x="${p.x}" y="${p.y + (up ? -26 : 36)}">${d === undefined ? "∞" : d}</text>`; }); return svg(380, 150, g, 24, 46) + line("heap", tags(f.h.map(([d, k]) => `${d}, ${k}`)), "nearest first") + line("final", tags(f.fin.map((k) => `${k} = ${f.D[k]}`), () => "wr")); },
      });
      on(el, "e", (i) => { E[+i][2] = E[+i][2] % 9 + 1; P.load(); });
    },
  });

  /* ================= DP tables ================= */
  V.push({
    id: "v-dp", title: "DP tables: every cell from a few earlier ones",
    blurb: "Say what one cell **means**, find the rule that builds it from smaller cells, fill the easy ones first. Click any filled cell to see where its number comes from.",
    render(el) {
      const S = { mode: "coins", a: "horse", b: "ros", x: "abcde", y: "ace" }, INF = Infinity, sh = (v) => (v === INF ? "∞" : v === true ? "T" : v === false ? "F" : v);
      const lcsw = (w) => w.toLowerCase().replace(/[^a-z]/g, "").slice(0, 8) || "a";
      const spec = {
        stairs() { const n = 8; return { mean: "ways to reach step i", cols: Array.from({ length: n + 1 }, (_, i) => i), rows: [""], cell: (i, j, g) => (j < 2 ? [1, [], j ? "One way to reach step 1." : "One way to stand still."] : [g[0][j - 1] + g[0][j - 2], [[0, j - 1], [0, j - 2]], `The last jump was 1 or 2 steps: ${g[0][j - 1]} + ${g[0][j - 2]} = **${g[0][j - 1] + g[0][j - 2]}**.`]) }; },
        robber() { const h = [2, 7, 9, 3, 1, 5]; return { mean: "most money from the first i houses", cols: ["none", ...h], rows: [""], cell: (i, j, g) => { if (!j) return [0, [], "No houses, no money."]; const skip = g[0][j - 1], take = (j > 1 ? g[0][j - 2] : 0) + h[j - 1]; return [Math.max(skip, take), take > skip ? (j > 1 ? [[0, j - 2]] : []) : [[0, j - 1]], `House with ${h[j - 1]}: skip it (${skip}) or rob it and add the best up to two houses back (${take}). Take the bigger: **${Math.max(skip, take)}**.`]; } }; },
        coins() { const c = [1, 3, 4], t = 10; return { mean: "fewest coins for the amount (coins 1, 3, 4)", cols: Array.from({ length: t + 1 }, (_, i) => i), rows: [""], cell: (i, j, g) => { if (!j) return [0, [], "Amount 0 needs no coins."]; const o = c.filter((x) => x <= j).map((x) => [g[0][j - x] + 1, x]), b = Math.min(...o.map((x) => x[0])); return [b, o.map((x) => [0, j - x[1]]), `Last coin ${o.map(([v, x]) => `${x}: ${v - 1} + 1 = ${v}`).join("; ")}. The best is **${b}**.${j === 6 ? " (Greedy would take 4 + 1 + 1 = 3 coins. 3 + 3 is better.)" : ""}`]; } }; },
        paths() { return { mean: "ways to reach this cell, moving right or down", cols: [0, 1, 2, 3, 4, 5], rows: [0, 1, 2, 3], cell: (i, j, g) => (!i || !j ? [1, i ? [[i - 1, j]] : j ? [[i, j - 1]] : [], i || j ? "On the edge there is only one way: straight." : "Start here."] : [g[i - 1][j] + g[i][j - 1], [[i - 1, j], [i, j - 1]], `From above ${g[i - 1][j]}, from the left ${g[i][j - 1]}: **${g[i - 1][j] + g[i][j - 1]}** ways.`]) }; },
        lcs() { const a = lcsw(S.x), b = lcsw(S.y); return { mean: `longest common subsequence of the two beginnings`, cols: ["", ...b], rows: ["", ...a], cell: (i, j, g) => { if (!i || !j) return [0, [], "An empty word has nothing in common."]; if (a[i - 1] === b[j - 1]) return [g[i - 1][j - 1] + 1, [[i - 1, j - 1]], `Both end in "${a[i - 1]}": take it, diagonal + 1 = **${g[i - 1][j - 1] + 1}**.`]; const u = g[i - 1][j], l = g[i][j - 1]; return [Math.max(u, l), [u >= l ? [i - 1, j] : [i, j - 1]], `"${a[i - 1]}" and "${b[j - 1]}" differ: drop one of them. Best of above ${u} and left ${l}: **${Math.max(u, l)}**.`]; } }; },
        edit() { const a = lcsw(S.a), b = lcsw(S.b); return { mean: `changes to turn the row word into the column word`, cols: ["", ...b], rows: ["", ...a], cell: (i, j, g) => { if (!i || !j) return [i + j, i ? [[i - 1, 0]] : j ? [[0, j - 1]] : [], i ? `Delete ${plural(i, "letter")}.` : j ? `Insert ${plural(j, "letter")}.` : "Nothing to do."]; const d = g[i - 1][j - 1], u = g[i - 1][j], l = g[i][j - 1]; if (a[i - 1] === b[j - 1]) return [d, [[i - 1, j - 1]], `Same letter "${a[i - 1]}": free, copy the diagonal **${d}**.`]; const m = Math.min(d, u, l); return [m + 1, [m === d ? [i - 1, j - 1] : m === u ? [i - 1, j] : [i, j - 1]], `Replace ${d}, delete ${u}, insert ${l}: the cheapest is ${m}, plus this change = **${m + 1}**.`]; } }; },
        sack() { const w = [1, 5, 11, 5], t = 11; return { mean: "can the first numbers make this sum?", cols: Array.from({ length: t + 1 }, (_, i) => i), rows: ["none", ...w], cell: (i, j, g) => { if (!i) return [!j, [], j ? "No numbers: only 0 works." : "The sum 0 always works: take nothing."]; const x = w[i - 1], no = g[i - 1][j], yes = j >= x && g[i - 1][j - x]; return [no || yes, no ? [[i - 1, j]] : yes ? [[i - 1, j - x]] : [], no ? `Already possible without ${x}.` : yes ? `Take ${x}: the rest, ${j - x}, was possible one row above. **Yes.**` : `Not without ${x}, and ${j >= x ? `${j - x} wasn't possible either` : `${x} is too big`}. No.`]; } }; },
      };
      const P = player(el, {
        ms: 1000,
        controls: () => seg("mode", [["stairs", "Stairs"], ["robber", "House robber"], ["coins", "Coins"], ["paths", "Grid paths"], ["lcs", "Common subsequence"], ["edit", "Edit distance"], ["sack", "Subset sum"]], S.mode, "Problem") + (S.mode === "lcs" ? text("x", "word 1", S.x, 8) + text("y", "word 2", S.y, 8) : S.mode === "edit" ? text("a", "from", S.a, 8) + text("b", "to", S.b, 8) : ""),
        frames: () => { const m = spec[S.mode](), g = m.rows.map(() => []), out = [], src = {}; m.rows.forEach((_, i) => m.cols.forEach((__, j) => { const [v, s, note] = m.cell(i, j, g); g[i][j] = v; src[i + "," + j] = s; const cell = (r, x) => `[data-cell="${r * m.cols.length + x}"]`; out.push({ m, g: g.map((r) => r.slice()), at: [i, j], s, note, fly: s.map(([r, x]) => [cell(r, x), cell(i, j), sh(g[r][x])]) }); }));
          const pth = []; let c = [m.rows.length - 1, m.cols.length - 1]; while (c && pth.length < 60) { pth.push(c.join(",")); const s = src[c.join(",")]; c = s && s.length ? (S.mode === "coins" ? s.reduce((x, y) => (g[y[0]][y[1]] < g[x[0]][x[1]] ? y : x)) : s[0]) : null; } const z = g[m.rows.length - 1][m.cols.length - 1];
          out.push({ m, g, at: null, s: [], path: ["paths", "stairs"].includes(S.mode) ? [] : pth, note: `The answer is in the last cell: **${z === true ? "yes" : z === false ? "no" : z}**.${["paths", "stairs"].includes(S.mode) ? "" : " Following each cell back to where it came from (blue) shows the choices behind it."}` }); return out; },
        draw: (f) => { const m = f.m, two = m.rows.length > 1, is = (l, i, j) => l.some((x) => x[0] === i && x[1] === j); let h = `<div class="dv-scroll"><div class="dpt" style="grid-template-columns:repeat(${m.cols.length + (two ? 1 : 0)},auto)">${two ? "<b></b>" : ""}${m.cols.map((c) => `<b>${c === "" ? "–" : esc(c)}</b>`).join("")}`; m.rows.forEach((r, i) => { if (two) h += `<b>${r === "" ? "–" : esc(r)}</b>`; m.cols.forEach((_, j) => { const v = f.g[i][j], cur = f.at && f.at[0] === i && f.at[1] === j; h += `<button type="button" data-cell="${i * m.cols.length + j}" ${v === undefined ? 'disabled aria-label="empty"' : ""} class="cel ${cur ? "cur" : is(f.s, i, j) ? "src" : (f.path || []).includes(i + "," + j) ? "path" : ""}"${(f.path || []).includes(i + "," + j) ? ` style="--i:${f.path.indexOf(i + "," + j)}"` : ""}>${v === undefined ? "" : sh(v)}</button>`; }); }); return `<p class="viz-foot" style="margin:0 0 8px">One cell = <b>${esc(m.mean)}</b></p>` + h + "</div></div>"; },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(true); });
      ["a", "b", "x", "y"].forEach((k) => onText(el, k, (v) => { S[k] = v; P.load(); }));
      on(el, "cell", (v) => { P.stop(); P.go(+v); });
    },
  });

  /* ================= Bits ================= */
  V.push({
    id: "v-bits", title: "Bits and XOR: pairs cancel out",
    blurb: "XOR compares bit by bit: **different gives 1, equal gives 0**. So x ^ x = 0, and in a list where everything comes twice, only the single one is left. Click the bits.",
    render(el) {
      const S = { mode: "two", a: 13, b: 7, op: "^", l: [4, 1, 2, 1, 2] }, W = 6, bits = (x) => Array.from({ length: W }, (_, i) => (x >> (W - 1 - i)) & 1);
      const say = { "^": ["XOR", "1 where the two differ"], "&": ["AND", "1 where both are 1"], "|": ["OR", "1 where at least one is 1"] }, modes = [["two", "Two numbers"], ["single", "Single Number"]];
      const br = (n, x, o = {}) => `<div class="bitrow"><code>${esc(n)}</code>${bits(x).map((b, i) => (o.k ? `<button type="button" data-bit="${o.k},${W - 1 - i}" class="cel ${b ? "one" : ""}" aria-label="${o.k}, bit ${W - 1 - i}: ${b}">${b}</button>` : `<i class="cel ${b ? "one" : ""} ${o.res ? "res" : ""}">${b}</i>`)).join("")}<span${o.id ? ` data-c="${o.id}:0"` : ""}>${x}</span></div>`;
      const places = `<div class="bitrow"><code></code>${bits(0).map((_, i) => `<small>${2 ** (W - 1 - i)}</small>`).join("")}</div>`;
      const draw = () => { const r = S.op === "^" ? S.a ^ S.b : S.op === "&" ? S.a & S.b : S.a | S.b, one = bits(r).filter(Boolean).length; paint($(".cv-stage", el), `<div class="dv-scroll">${places}${br("a", S.a, { k: "a" })}${br("b", S.b, { k: "b" })}${br(`a ${S.op} b`, r, { res: 1 })}</div><div class="viz-explain"><b>${say[S.op][0]}</b>: ${say[S.op][1]}. ${S.a} ${esc(S.op)} ${S.b} = <b>${r}</b>${S.a === S.b && S.op === "^" ? ". Equal numbers cancel to 0" : ""}.</div><p class="viz-foot">Handy: <code>x &amp; 1</code> is 1 for odd numbers, <code>x &gt;&gt; 1</code> halves, <code>x &lt;&lt; 1</code> doubles, <code>x &amp; (x - 1)</code> removes the lowest 1. This result has ${plural(one, "one")}.</p>`); };
      const setup = () => {
        if (S.mode === "two") { el.innerHTML = `<div class="viz-controls">${seg("mode", modes, S.mode, "Example")}${seg("op", [["^", "XOR ^"], ["&", "AND &"], ["|", "OR |"]], S.op, "Operation")}</div><div class="cv-stage"></div>`; draw(); return; }
        el.innerHTML = `<div class="viz-controls">${seg("mode", modes, S.mode, "Example")}</div>`; const box = document.createElement("div"); el.appendChild(box);
        const P = player(box, { controls: () => btn("new", 1, "New numbers"), frames: () => { const out = [{ i: -1, was: 0, now: 0, note: "Start with 0. XOR every number into it. The order doesn't matter." }]; let x = 0; S.l.forEach((v, i) => { const was = x; x ^= v; out.push({ i, was, now: x, v, fly: [[at("nums", i), at("bits", 0), v]], note: S.l.indexOf(v) < i ? `${v} comes for the second time: **it cancels itself**. ${was} ^ ${v} = ${x}.` : `${was} ^ ${v} = ${x}.` }); }); out.push({ i: S.l.length, was: x, now: x, note: `All pairs are gone, **${x}** is left. O(n) time and one single number of memory.` }); return out; }, draw: (f) => row(S.l, { id: "nums", cell: (i) => (i === f.i ? "at" : ""), col: (i) => (i < f.i ? "cv-off" : "") }) + `<div class="dv-scroll cv-gap">${places}<div class="${f.v === undefined ? "cv-off" : ""}">${br("before", f.was) + br("number", f.v || 0, { id: "bits" })}</div>${br("result", f.now, { res: 1 })}</div>` });
        on(box, "new", () => { const p = new Set(); while (p.size < 4) p.add(rnd(1, 40)); const [s, ...r] = p; S.l = [s, ...r, ...r].sort(() => Math.random() - 0.5); P.load(); });
      };
      onSeg(el, "mode", (v) => { S.mode = v; setup(); }); onSeg(el, "op", (v) => { S.op = v; draw(); });
      on(el, "bit", (v) => { const [k, i] = v.split(","); S[k] ^= 1 << +i; draw(); const b = $(`[data-bit="${v}"]`, el); if (b) b.focus(); });
      setup();
    },
  });

  /* ================= Jump game ================= */
  V.push({
    id: "v-jump", title: "Greedy: how far can I reach?",
    blurb: "You don't need to know **which** jumps to take. One number is enough: the farthest index anyone so far can reach. Click a number to change it.",
    render(el) {
      const S = { a: [2, 3, 1, 0, 1, 0, 2, 0] };
      const P = player(el, {
        controls: () => btn("p", "2,3,1,1,4", "Example 1") + btn("p", "3,2,1,0,4", "Example 2") + btn("p", "new", "New numbers"),
        frames: () => { const out = [], a = S.a, n = a.length; let far = 0; out.push({ i: -1, far: 0, note: "We stand on index 0, so for now index 0 is the farthest." }); for (let i = 0; i < n; i++) { if (i > far) { out.push({ i, far, bad: 1, note: `Index ${i} is beyond the farthest reachable one, ${far}. **Stuck: the end can't be reached.**` }); return out; } const r = i + a[i], more = r > far; const was = far; far = Math.max(far, r); out.push({ i, far, more, note: `Index ${i} can be reached (${i} ≤ ${was}). From here up to ${i} + ${a[i]} = ${r}. ${more ? `**Farthest is now ${Math.min(far, n - 1) === n - 1 && far >= n - 1 ? `${far}: that covers the end` : far}.**` : `Not farther than ${far}.`}` }); if (far >= n - 1) { out.push({ i, far, good: 1, note: `The farthest reach covers the last index ${n - 1}: **yes, the end can be reached**. One pass, no trying out.` }); return out; } } return out; },
        draw: (f) => row(S.a, { pick: "cell", ptr: (i) => [i === f.i ? "i" : "", i === Math.min(f.far, S.a.length - 1) ? "far" : ""].filter(Boolean), cell: (i) => (i === f.i ? (f.bad ? "cv-no" : "at") : f.good && i === S.a.length - 1 ? "wr" : !f.bad && f.i >= 0 && i > f.i && i <= f.i + S.a[f.i] ? "rd" : ""), col: (i) => (i <= f.far ? "dn" : "cv-off") }) + chips([["farthest", f.far], ["last index", S.a.length - 1]]),
      });
      on(el, "cell", (i) => { S.a[+i] = (S.a[+i] + 1) % 5; P.load(false, "new", Infinity); });
      on(el, "p", (v) => { S.a = v === "new" ? Array.from({ length: 8 }, () => Math.max(0, rnd(-1, 3))) : v.split(",").map(Number); P.load(); });
    },
  });

  /* ================= Sieve ================= */
  V.push({
    id: "v-sieve", title: "Sieve: cross out instead of testing",
    blurb: "Don't ask every number “are you prime?”. Take the next number that is left and **cross out its multiples**. Whatever survives is prime. Click a number to do its turn.",
    render(el) {
      const N = 100, S = { by: {}, turn: [], now: null };
      el.innerHTML = `<div class="viz-controls">${btn("do", "next", "Next prime's turn", "primary")}${btn("do", "all", "Finish")}${btn("do", "reset", "Start over", "ghost")}</div>${NOTE}<div class="cv-stage"></div>`;
      const next = () => { for (let i = 2; i * i <= N; i++) if (!S.by[i] && !S.turn.includes(i)) return i; return null; };
      const run = (p) => { S.now = { p, list: [] }; for (let m = p * p; m <= N; m += p) { if (!S.by[m]) { S.by[m] = p; S.now.list.push(m); } } if (!S.turn.includes(p)) S.turn.push(p); return S.now.list.length * 45 + 700; };      // so long the crossing out takes, and a moment to look
      const turnOf = ({ p, list }) => (p * p > N ? `<b>${p}</b>: ${p}×${p} = ${p * p} is past the end, so there is nothing to cross out.` : `<b>${p}</b>: cross out every ${{ 2: "2nd", 3: "3rd" }[p] || p + "th"} number from ${p}×${p} = ${p * p} on.${p > 2 ? ` (${p}×2${p > 3 ? ` to ${p}×${p - 1}` : ""} went in ${p > 3 ? "earlier turns" : "the turn of 2"}.)` : ""} ${list.length ? `New: ${list.slice(0, 4).join(", ")}${list.length > 4 ? ` and ${list.length - 4} more` : ""}.` : "They are all gone already."}`);
      const stop = (n) => ` <b>11×11 is more than 100, so we can stop: ${n} primes are left.</b>`;
      const tell = talk(el, [turnOf({ p: 7, list: [49, 77, 91] }) + stop(25)]);
      const draw = () => { const nx = next(), left = []; for (let i = 2; i <= N; i++) if (!S.by[i]) left.push(i); const done = nx === null;
        tell((S.now ? S.now.bad || turnOf(S.now) : "Start with 2, the first prime.") + (done ? stop(left.length) : ""));
        const order = (i) => (S.now && S.now.list ? S.now.list.indexOf(i) : -1);
        paint($(".cv-stage", el), `<div class="svg100">${Array.from({ length: N }, (_, i) => i + 1).map((i) => `<button type="button" data-s="${i}" class="cel ${i === 1 ? "out" : S.by[i] ? `out ${order(i) >= 0 ? "now" : ""}` : S.now && S.now.p === i ? "at" : done || S.turn.includes(i) ? "prime" : ""}"${order(i) >= 0 ? ` style="--i:${order(i)}"` : ""}>${i}</button>`).join("")}</div>${`<div class="cv-gap">${chips([["turns", S.turn.join(", ") || "–"], [done ? "primes" : "still in", left.length]])}</div>`}<p class="viz-foot">Up to a million this takes about 2 million crossings. Testing every number by dividing takes about 68 million steps.</p>`); }, C = chain(el, draw);
      on(el, "s", (v) => { C.end(); v = +v; if (v === 1) S.now = { bad: "1 is not a prime: it has only one divisor." }; else if (S.by[v]) S.now = { bad: `<b>${v}</b> is crossed out: ${S.by[v]} divides it. Its multiples are gone already, because they are multiples of ${S.by[v]} too.` }; else { const f = next(); if (f !== null && v > f) S.now = { bad: `First it is the turn of <b>${f}</b>. We don't know yet whether ${v} is prime.` }; else run(v); } draw(); });
      on(el, "do", (v) => {
        C.end();
        if (v === "all") { const l = [2, 3, 5, 7].filter((p) => !S.turn.includes(p)); if (l.length) C.run(l.map((p) => () => run(p))); return; }      // one turn after the other
        if (v === "reset") { S.by = {}; S.turn = []; S.now = null; } else { const p = next(); if (p !== null) run(p); }
        draw();
      });
      draw();
    },
  });
})();
