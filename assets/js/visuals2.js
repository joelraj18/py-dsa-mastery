/* =========================================================================
   Concept pictures, part 2: searching, sorting, stacks, linked lists, recursion
   ========================================================================= */
(function () {
  "use strict";
  const { $, esc, paint, at, atNode, subOf, seg, onSeg, stepper, onStep, text, onText, on, btn, rnd, num, plural, row, bars, line, chips, tags, stack, queue, queueRoom, card, table, talk, NOTE, chain, player, layout, svg, node, link, arrow, tag } = window.PYDSA_VH, MOVE = window.PYDSA_MOVE, VIZ = window.PYDSA_VIZ;
  const V = window.VISUALS;

  /* ================= Binary search ================= */
  V.push({
    id: "v-binary", title: "Binary search: throw away half each time",
    blurb: "One look at the middle tells you which half can't hold the answer. A million items need only **20 looks**. Click any number to search for it.",
    render(el) {
      const D = { exact: [2, 5, 8, 12, 16, 21, 23, 27, 31, 38, 42, 49, 56, 63, 72, 81], left: [1, 2, 2, 2, 4, 5, 5, 7, 8, 8, 8, 9, 11, 12, 12, 15], rot: [27, 31, 38, 42, 49, 56, 63, 72, 81, 2, 5, 8, 12, 16, 21, 23] };
      const S = { mode: "exact", t: 63 };
      const P = player(el, {
        controls: () => seg("mode", [["exact", "Find it"], ["left", "First ≥ target"], ["rot", "Rotated list"]], S.mode, "Kind of search") + text("t", "target", S.t, 4),
        frames: () => {
          const a = D[S.mode], n = a.length, t = S.t, out = []; let lo = 0, hi = S.mode === "left" ? n : n - 1, looks = 0;
          const add = (o, note) => out.push({ lo, hi, looks, note, ...o });
          if (S.mode === "exact") {
            add({}, `Where is ${t}? It can be anywhere from \`lo\` to \`hi\`: ${n} places.`);
            while (lo <= hi) { const m = (lo + hi) >> 1; looks++; if (a[m] === t) { add({ m, hit: m }, `The middle is ${a[m]}. **Found at index ${m}** after ${plural(looks, "look")}.`); return out; } add({ m }, a[m] < t ? `The middle is ${a[m]}, too small. Everything up to index ${m} is too small as well: **lo = ${m + 1}**.` : `The middle is ${a[m]}, too big. Everything from index ${m} on is too big as well: **hi = ${m - 1}**.`); if (a[m] < t) lo = m + 1; else hi = m - 1; add({}, lo <= hi ? `${plural(hi - lo + 1, "place")} left.` : `\`lo\` passed \`hi\`: nothing left, **${t} is not in the list** (return -1).`); }
          } else if (S.mode === "left") {
            add({}, `Find the first place where the number is at least ${t}. That is also where you would insert it. The answer may be after the end, so hi starts at ${n}.`);
            while (lo < hi) { const m = (lo + hi) >> 1; looks++; add({ m }, a[m] < t ? `${a[m]} < ${t}: the answer is to the right. **lo = ${m + 1}**.` : `${a[m]} ≥ ${t}: this could be the answer, so **keep it: hi = ${m}**.`); if (a[m] < t) lo = m + 1; else hi = m; }
            add({ hit: lo }, `lo and hi met at **${lo}**. ${lo === n ? "Every number is smaller, so it goes at the end." : `Everything before it is smaller than ${t}.`}`);
          } else {
            add({}, `The list was sorted, then cut and swapped. Whatever the middle is, **one half is still in order**.`);
            while (lo <= hi) { const m = (lo + hi) >> 1; looks++; if (a[m] === t) { add({ m, hit: m }, `The middle is ${t}. **Found at index ${m}** after ${plural(looks, "look")}.`); return out; }
              const L = a[lo] <= a[m], inside = L ? a[lo] <= t && t < a[m] : a[m] < t && t <= a[hi];
              add({ m, good: L ? [lo, m] : [m, hi] }, `${L ? "Left" : "Right"} half is in order (${L ? `${a[lo]} … ${a[m]}` : `${a[m]} … ${a[hi]}`}). ${t} is ${inside ? "inside it: **keep this half**." : "not in that range: **take the other half**."}`);
              if (L === inside) hi = m - 1; else lo = m + 1; }
            add({}, `Nothing left: **${t} is not in the list** (return -1).`);
          }
          return out;
        },
        draw: (f) => { const a = D[S.mode], last = S.mode === "left" ? f.hi - 1 : f.hi, xs = S.mode === "left" ? [...a, "end"] : a;
          return row(xs, { pick: "pick", ptr: (i) => [i === f.lo ? "lo" : "", i === f.m ? "mid" : "", i === f.hi ? "hi" : ""].filter(Boolean), cell: (i) => (f.hit === i ? "wr" : i === f.m ? "rd" : ""), col: (i) => (f.hit === i ? "" : (i < f.lo || i > last) && !(S.mode === "left" && f.lo === i) ? "cv-off" : f.good && i >= f.good[0] && i <= f.good[1] ? "dn" : "") }) + chips([["places left", Math.max(0, S.mode === "left" ? f.hi - f.lo : f.hi - f.lo + 1)], ["looks", f.looks], ["one by one", `up to ${a.length}`]]); },
      });
      onSeg(el, "mode", (v) => { S.mode = v; S.t = v === "left" ? 8 : v === "rot" ? 5 : 63; P.load(true); });
      onText(el, "t", (v) => { const x = parseInt(v, 10); if (!isNaN(x)) { S.t = x; P.load(); } });
      on(el, "pick", (i) => { const x = D[S.mode][+i]; if (x === undefined) return; S.t = x; P.load(true); });
    },
  });

  /* ================= Binary search on the answer ================= */
  V.push({
    id: "v-answer", title: "Binary search on the answer",
    blurb: "Koko must eat every pile within h hours. What is the **slowest speed** that works? The answers go “no, no, no, yes, yes, yes”, and that is all a binary search needs.",
    render(el) {
      const S = { p: [3, 6, 7, 11], h: 8 };
      const hours = (k) => S.p.reduce((s, x) => s + Math.ceil(x / k), 0);
      const P = player(el, {
        controls: () => stepper("h", "hours", S.h, S.p.length, 26) + btn("new", 1, "New piles"),
        frames: () => {
          const top = Math.max(...S.p), know = {}, out = []; let lo = 1, hi = top; const add = (o, note) => out.push({ lo, hi, know: { ...know }, note, ...o });
          add({ show: top }, `The speed is between 1 and ${top}. (Faster than the biggest pile never helps: one pile per hour is the limit.)`);
          while (lo < hi) { const m = (lo + hi) >> 1, h = hours(m); if (h <= S.h) { for (let k = m; k <= top; k++) know[k] = true; add({ m, show: m }, `Speed ${m} needs ${h} hours. **That works**, and every faster speed works too. Look for a slower one: hi = ${m}.`); hi = m; } else { for (let k = 1; k <= m; k++) know[k] = false; add({ m, show: m }, `Speed ${m} needs ${h} hours. **Too slow**, and every slower speed fails too: lo = ${m + 1}.`); lo = m + 1; } }
          know[lo] = true; add({ show: lo, end: 1 }, `lo and hi met: **speed ${lo}** is the slowest one that works. We tried ${plural(out.length - 1, "speed")} out of ${top}.`);
          return out;
        },
        draw: (f) => {
          const top = Math.max(...S.p), ks = Array.from({ length: top }, (_, i) => i + 1), hue = (i) => (f.know[i + 1] === true ? "wr" : f.know[i + 1] === false ? "cv-no" : "");
          const k = f.show;
          return line("speed", row(ks, { cls: "w42", ix: false, cell: (i) => (i + 1 === f.m ? "rd" : hue(i)), col: (i) => (i + 1 < f.lo || i + 1 > f.hi ? "cv-off" : ""), ptr: (i) => [i + 1 === f.lo ? "lo" : "", i + 1 === f.m ? "mid" : "", i + 1 === f.hi ? "hi" : ""].filter(Boolean) }), "bananas per hour") + line("works?", row(ks.map((x) => (f.know[x] === undefined ? "?" : f.know[x] ? "yes" : "no")), { cls: "w42", ix: false, cell: (i) => hue(i) }), `≤ ${S.h} hours`)
            + `<div class="cv-gap"><div class="mini-label" style="margin-bottom:6px">Speed ${k}: one box is one hour</div>${S.p.map((x) => `<div class="cv-line">${`<div class="cv-lab"><code>pile of ${x}</code></div>`}<div class="dv-map">${Array.from({ length: Math.ceil(x / k) }, (_, i) => `<span class="dv-tag ${(i + 1) * k > x ? "miss" : ""}">${Math.min(k, x - i * k)}</span>`).join("")}<small class="muted">${Math.ceil(x / k)} h</small></div></div>`).join("")}<p class="viz-foot">Together <b>${hours(k)} hours</b>, allowed ${S.h}.</p></div>`;
        },
      });
      onStep(el, "h", (v) => { S.h = v; P.load(); });
      on(el, "new", () => { S.p = Array.from({ length: 4 }, () => rnd(2, 14)); S.h = Math.max(4, Math.min(26, rnd(5, 12))); P.load(true); });
    },
  });

  /* ================= Sorting ================= */
  V.push({
    id: "v-sorts", title: "Merge sort and quick sort against the simple way",
    blurb: "Merge sort splits first and does the work **while putting together**. Quick sort does the work **while splitting**. Insertion sort does neither, and pays with n² steps.",
    render(el) {
      const S = { algo: "merge", kind: "random", a: [] };
      const make = (kind, n) => { const a = Array.from({ length: n }, (_, i) => i + 1); if (kind === "random") for (let i = n - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } if (kind === "back") a.reverse(); if (kind === "same") return a.map(() => 5); return a; };
      const algos = {
        insert(a, t) { for (let i = 1; i < a.length; i++) { const x = a[i]; let j = i - 1; t.s && t.s(a, { hold: [i, x], rng: [0, i] }, `Take ${x} out. Everything to its left is sorted. Slide it to its place.`); while (j >= 0 && t.c(a[j] > x)) { a[j + 1] = a[j]; j--; t.s && t.s(a, { wr: [j + 2], hold: [j + 1, x], rng: [0, i] }, `${a[j + 2]} is bigger than ${x}: move it one to the right.`); } a[j + 1] = x; t.s && t.s(a, { wr: [j + 1], rng: [0, i] }, `${x} fits here.`); } },
        merge(a, t) { (function go(lo, hi) { if (hi - lo < 1) return; const m = (lo + hi) >> 1; t.s && t.s(a, { rng: [lo, hi], cut: m }, `Split ${lo}–${hi} into two halves. Sort each half first.`); go(lo, m); go(m + 1, hi); const L = a.slice(lo, m + 1), R = a.slice(m + 1, hi + 1); let i = 0, j = 0; t.s && t.s(a, { rng: [lo, hi], cut: m, two: 1 }, `Both halves are sorted: [${L.join(", ")}] and [${R.join(", ")}]. Merge: always take the smaller front number.`); for (let k = lo; k <= hi; k++) { const left = j >= R.length || (i < L.length && t.c(L[i] <= R[j])), x = left ? L[i++] : R[j++]; a[k] = x; t.s && t.s(a.slice(0, k + 1).concat(L.slice(i), R.slice(j), a.slice(hi + 1)), { rng: [lo, hi], wr: [k] }, i + j < L.length + R.length ? `Take ${x} from the ${left ? "left" : "right"} half.` : `Take the last one, ${x}. This part is sorted.`); } })(0, a.length - 1); },
        quick(a, t) { (function go(lo, hi) { if (lo >= hi) return; const p = a[hi]; let w = lo; t.s && t.s(a, { rng: [lo, hi], piv: hi }, `The last number, **${p}**, is the pivot. Bring everything smaller to the front.`); for (let i = lo; i < hi; i++) { if (t.c(a[i] < p)) { const x = a[i]; [a[w], a[i]] = [a[i], a[w]]; t.s && t.s(a, { rng: [lo, hi], piv: hi, wr: [w, i], w: w + 1 }, `${x} < ${p}: swap it into the front part.`); w++; } else t.s && t.s(a, { rng: [lo, hi], piv: hi, at: [i], w }, `${a[i]} is not smaller than ${p}: leave it.`); } [a[w], a[hi]] = [a[hi], a[w]]; t.s && t.s(a, { rng: [lo, hi], wr: [w], fix: w }, `Put the pivot between both parts. **${p} is in its final place.** Now sort both sides the same way.`); go(lo, w - 1); go(w + 1, hi); })(0, a.length - 1); },
      };
      const count = (name, a) => { let n = 0; algos[name](a.slice(), { c: (x) => { n++; return x; } }); return n; };      // without s: no pictures and no texts, that saves a lot of time
      S.a = [6, 3, 9, 1, 8, 2, 10, 5, 7, 4];
      const P = player(el, {
        ms: 750,
        controls: () => seg("algo", [["merge", "Merge sort"], ["quick", "Quick sort"], ["insert", "Insertion sort"]], S.algo, "Algorithm") + btn("new", "random", "Shuffle") + btn("new", "up", "Sorted") + btn("new", "back", "Backwards"),
        frames: () => { const out = []; let c = 0; const a = S.a.slice(); out.push({ a: a.slice(), c: 0, note: "Ten numbers in the wrong order. Press Play, or step through it." }); algos[S.algo](a, { s: (x, o, note) => out.push({ a: x.slice(), c, note, ...o }), c: (x) => { c++; return x; } }); out.push({ a: a.slice(), c, end: 1, note: `Sorted, with ${plural(c, "comparison")}.` }); return out; },
        draw: (f) => { const a = f.a.slice(); if (f.hold) a[f.hold[0]] = f.hold[1];
          return bars(a, { top: 10, ix: false, cls: "slim" + (S.algo === "insert" ? " cv-lift" : ""), key: (i) => a[i], cell: (i) => (f.end || f.fix === i ? "wr" : f.hold && f.hold[0] === i ? "at" : (f.wr || []).includes(i) ? "wr" : f.piv === i ? "cv-piv" : (f.at || []).includes(i) ? "at" : ""), col: (i) => (f.hold && f.hold[0] === i ? "cv-up" : f.rng && (i < f.rng[0] || i > f.rng[1]) ? "cv-off" : f.cut !== undefined && i > f.cut ? "cv-r" : f.w !== undefined && i < f.w ? "cv-l" : "") }) + chips([["comparisons", f.c]]); },
      });
      const race = document.createElement("div"); race.className = "cv-gap"; el.appendChild(race);
      const drawRace = () => {
        const kinds = [["random", "random order"], ["up", "already sorted"], ["back", "backwards"]], n = 1000;
        race.innerHTML = `<div class="mini-label" style="margin-bottom:6px">Comparisons for 1,000 numbers</div>` + table(["Sort", ...kinds.map((k) => k[1])], [["merge", "Merge sort"], ["quick", "Quick sort, last number as pivot"], ["insert", "Insertion sort"]].map(([a, t]) => [t, ...kinds.map(([k]) => num(count(a, make(k, n))))])) + `<p class="viz-foot">Quick sort with a fixed pivot is terrible on sorted lists: every split is 0 to n − 1. **A random pivot fixes that.** Python's <code>sorted()</code> is a clever merge sort that spots parts already in order: a sorted list costs it only n − 1 comparisons.</p>`.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
      };
      onSeg(el, "algo", (v) => { S.algo = v; P.load(); });
      on(el, "new", (k) => { S.a = make(k, 10); P.load(); });
      drawRace();
    },
  });

  /* ================= Intervals ================= */
  V.push({
    id: "v-intervals", title: "Merge intervals: sort by start, then sweep",
    blurb: "After sorting by start, an interval can only touch the **last merged one**. Drag the bars and watch the result. With the keyboard: arrows move a bar, Shift + arrows change its length.",
    render(el) {
      const M = 20, start = () => [[1, 4], [3, 7], [9, 12], [6, 8], [14, 17], [16, 19]]; let list = start(), foc = -1;
      el.innerHTML = `<div class="viz-controls">${btn("iv", "add", "Add one")}${btn("iv", "del", "Remove one")}${btn("iv", "mix", "Shuffle")}${btn("iv", "reset", "Reset", "ghost")}</div><div class="cv-stage"></div>`;
      const st = $(".cv-stage", el), pct = (x) => 100 * x / M;
      const lane = (ivs, cls) => `<div class="iv-lane ${cls || ""}">${ivs.map(([s, e, i], j) => `<div class="iv" data-size="w" ${i === undefined ? `data-k="m:${j}"` : `data-k="iv:${i}" data-i="${i}" tabindex="0" role="slider" aria-label="Interval ${s} to ${e}" aria-valuemin="0" aria-valuemax="${M}" aria-valuenow="${s}"`} style="left:${pct(s)}%;width:${pct(e - s)}%"><em>${s}–${e}</em></div>`).join("")}</div>`;
      let drag = null;
      const draw = () => {
        const s = list.map((x, i) => [x[0], x[1], i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), out = [], say = [];
        s.forEach(([a, b]) => { const l = out[out.length - 1]; if (l && a <= l[1]) { say.push(`<b>[${a}, ${b}]</b> starts at ${a} ≤ ${l[1]}: overlaps, end becomes max(${l[1]}, ${b}) = <b>${Math.max(l[1], b)}</b>`); l[1] = Math.max(l[1], b); } else { say.push(`<b>[${a}, ${b}]</b> ${l ? `starts at ${a} > ${l[1]}: a gap` : "comes first"}, start a new block`); out.push([a, b]); } });
        paint(st, `<div class="iv-box"><div class="mini-label">Yours (drag them)</div>${list.map((x, i) => lane([[x[0], x[1], i]])).join("")}<div class="mini-label" style="margin-top:10px">Merged: ${out.length}</div>${lane(out, "res")}<div class="iv-ticks">${Array.from({ length: 11 }, (_, i) => `<span style="left:${i * 10}%">${i * 2}</span>`).join("")}</div></div><ol class="iv-say">${say.map((x) => `<li>${x}</li>`).join("")}</ol>`, { animate: !drag });
        if (foc >= 0) { const b = $(`[data-i="${foc}"]`, st); if (b) b.focus({ preventScroll: true }); }
      };
      st.addEventListener("pointerdown", (e) => { const b = e.target.closest("[data-i]"); if (!b) return; const i = +b.dataset.i; MOVE.settle(st); drag = { i, x: e.clientX, s: list[i][0], w: b.parentElement.getBoundingClientRect().width }; foc = i; b.focus({ preventScroll: true }); if (st.setPointerCapture) st.setPointerCapture(e.pointerId); e.preventDefault(); });
      st.addEventListener("pointermove", (e) => { if (!drag) return; const len = list[drag.i][1] - list[drag.i][0], s = Math.max(0, Math.min(M - len, drag.s + Math.round((e.clientX - drag.x) / drag.w * M))); if (s !== list[drag.i][0]) { list[drag.i] = [s, s + len]; draw(); } });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => st.addEventListener(n, () => { drag = null; }));
      st.addEventListener("keydown", (e) => { const b = e.target.closest("[data-i]"), d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!b || !d) return; e.preventDefault(); e.stopPropagation(); const i = +b.dataset.i, [s, t] = list[i]; foc = i; if (e.shiftKey) { if (t + d > s && t + d <= M) list[i] = [s, t + d]; } else if (s + d >= 0 && t + d <= M) list[i] = [s + d, t + d]; draw(); });
      on(el, "iv", (v) => { foc = -1; if (v === "add" && list.length < 8) { const s = rnd(0, 16); list.push([s, s + rnd(1, 4)]); } if (v === "del" && list.length > 1) list.pop(); if (v === "mix") list = list.map(() => { const s = rnd(0, 16); return [s, s + rnd(1, 4)]; }); if (v === "reset") list = start(); draw(); });
      draw();
    },
  });

  /* ================= Stack and queue ================= */
  V.push({
    id: "v-stack", title: "Stack and queue: who comes out first?",
    blurb: "A stack gives back the **newest** item, a queue the **oldest**. That one difference decides brackets, undo, DFS and BFS.",
    render(el) {
      const S = { mode: "both", s: "({[]})(]", n: 4, st: [1, 2, 3], q: [1, 2, 3], so: [], qo: [], a: [1, 2, 3], b: [], out: [], moves: 0, say: "", fly: [] }, first = "New items go on the left stack. Taking out needs the oldest one, which lies at the very bottom."; let tell = null;
      const modes = [["both", "Side by side"], ["br", "Matching brackets"], ["two", "Queue from two stacks"]];
      const draw = () => {
        const st = $(".cv-stage", el);
        const it = (x) => "it:" + x, came = (list, id) => line("came out", tags(list, null, { id }), "", id);
        if (S.mode === "both") paint(st, `<div class="cv-two"><div>${card("**Stack**: `append`, `pop`", stack(S.st, { n: 6, key: (x) => "s:" + x }))}${came(S.so, "so")}</div><div>${card("**Queue** (deque): `append`, `popleft`", queue(S.q, { key: (x) => "q:" + x }), { w: queueRoom([[10, 11, 12, 13, 14, 15]]) })}${came(S.qo, "qo")}</div></div>`, { fly: S.fly });
        else { tell(S.say || first); paint(st, `<div class="cv-two"><div class="dv-all">${card("`inbox`", stack(S.a, { n: 5, key: it }))}${card("`outbox`", stack(S.b, { n: 5, key: it }))}</div><div>${chips([["moved over", `${S.moves}×`]])}${came(S.out, "out")}<p class="viz-foot">Pouring one stack into the other turns the order around. Every item is poured at most once, so it is O(1) per call on average.</p></div></div>`, { fly: S.fly }); }
        S.fly = [];
      }, C = chain(el, draw);
      const poured = (n) => `The outbox was empty, so <b>pour the whole inbox over</b> (${plural(n, "move")}). Now the oldest is on top: `;
      const setup = () => {
        if (S.mode !== "br") { el.innerHTML = `<div class="viz-controls">${seg("mode", modes, S.mode, "Example")}${btn("do", "in", "Put in", "primary")}${btn("do", "out", "Take out")}${btn("do", "reset", "Reset", "ghost")}</div>${S.mode === "two" ? NOTE : ""}<div class="cv-stage"></div>`; if (S.mode === "two") tell = talk(el, [first, poured(5) + "take out 10."]); draw(); return; }
        el.innerHTML = `<div class="viz-controls">${seg("mode", modes, S.mode, "Example")}</div>`; const box = document.createElement("div"); el.appendChild(box);
        const P = player(box, {
          controls: () => text("s", "brackets", S.s),
          frames: () => { const pair = { ")": "(", "]": "[", "}": "{" }, st = [], out = [{ i: -1, st: [], note: "Opening brackets go on the stack. A closing one must match the **newest** opening one, which is on top." }], s = Array.from(S.s).filter((c) => "()[]{}".includes(c));
            for (let i = 0; i < s.length; i++) { const c = s[i]; if (!pair[c]) { st.push(c); out.push({ i, st: st.slice(), fresh: 1, fly: [[at("text", i), at("st", st.length - 1), c]], note: `"${c}" opens: push it. It has to be closed before everything below it.` }); } else if (st.length && st[st.length - 1] === pair[c]) { st.pop(); out.push({ i, st: st.slice(), note: `"${c}" closes the "${pair[c]}" on top: a match, pop it.` }); } else { out.push({ i, st: st.slice(), bad: 1, note: `"${c}" closes, but ${st.length ? `the top is "${st[st.length - 1]}"` : "the stack is empty"}. **Not valid.**` }); return out; } }
            out.push({ i: s.length, st: st.slice(), good: !st.length, bad: !!st.length, note: st.length ? `The text is over, but ${st.length} still open. **Not valid.**` : "The text is over and the stack is empty. **Valid.**" }); return out; },
          draw: (f, _, fs) => `<div class="cv-two"><div>${row(Array.from(S.s).filter((c) => "()[]{}".includes(c)), { id: "text", cls: "chars", cell: (i) => (i === f.i ? (f.bad ? "cv-no" : "at") : ""), col: (i) => (i < f.i ? "cv-off" : "") })}</div><div class="dv-all">${card("`stack`", stack(f.st, { id: "st", fresh: f.fresh, n: Math.max(...fs.map((x) => x.st.length)) }))}</div></div>`,
        });
        onText(box, "s", (v) => { S.s = v; P.load(); });
      };
      onSeg(el, "mode", (v) => { C.end(); S.mode = v; S.fly = []; setup(); });
      const takeOut = () => { const x = S.b.pop(); S.out.push(x); S.fly = [[`[data-k="it:${x}"]`, at("out", S.out.length - 1), x]]; S.say += `take out ${x}.`; };
      on(el, "do", (v) => {
        C.end();                                             // you were faster than the animation
        if (v === "reset") Object.assign(S, { n: 4, st: [1, 2, 3], q: [1, 2, 3], so: [], qo: [], a: [1, 2, 3], b: [], out: [], moves: 0, say: "" });
        else if (S.mode === "both") { if (v === "in" && S.st.length < 6) { S.st.push(S.n); S.q.push(S.n); S.n++; } if (v === "out" && S.st.length) { const x = S.st.pop(), y = S.q.shift(); S.so.push(x); S.qo.push(y); S.fly = [[`[data-k="s:${x}"]`, at("so", S.so.length - 1), x], [`[data-k="q:${y}"]`, at("qo", S.qo.length - 1), y]]; } }
        else if (v === "in") { if (S.a.length < 5) { S.a.push(S.n++); S.say = "Push on the inbox. That is all."; } }
        else if (S.b.length) { S.say = "The outbox still has items, already in the right order: "; takeOut(); }
        else if (!S.a.length) S.say = "Both stacks are empty.";
        else { const n = S.a.length; C.run(S.a.map(() => () => { S.b.push(S.a.pop()); S.moves++; S.say = poured(n); }).concat(takeOut)); return; }      // first pour one by one, then take out
        draw();
      });
      setup();
    },
  });

  /* ================= Monotonic stack / deque ================= */
  V.push({
    id: "v-mono", title: "Monotonic stack: who is still waiting?",
    blurb: "Days wait on the stack until a warmer day comes. The new day answers **everyone colder** and then waits itself, so each day goes on and off just once: O(n).",
    render(el) {
      const S = { mode: "next", a: [73, 74, 75, 71, 69, 72, 76, 73], b: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 };
      const P = player(el, {
        controls: () => seg("mode", [["next", "Next warmer day"], ["max", "Maximum of every window"]], S.mode, "Problem") + (S.mode === "max" ? stepper("k", "k", S.k, 1, 6) : "") + btn("new", 1, "New numbers"),
        frames: () => {
          const out = [];
          if (S.mode === "next") { const a = S.a, st = [], ans = a.map(() => null); out.push({ i: -1, st: [], ans: ans.slice(), note: "Nobody knows their answer yet." });
            a.forEach((x, i) => { let any = false; while (st.length && a[st[st.length - 1]] < x) { const j = st.pop(); ans[j] = i - j; any = true; out.push({ i, st: st.slice(), ans: ans.slice(), pop: j, fly: [[at("st", st.length), at("ans", j), i - j]], note: `Day ${i} (${x}°) is warmer than day ${j} (${a[j]}°). **Day ${j} waited ${plural(i - j, "day")}**, take it off.` }); } st.push(i); out.push({ i, st: st.slice(), ans: ans.slice(), fresh: 1, fly: [[at("temps", i), at("st", st.length - 1), `${i}: ${x}°`]], note: `${any ? "" : st.length > 1 ? `Day ${i} (${x}°) is not warmer than day ${st[st.length - 2]}. ` : ""}Day ${i} starts to wait. From bottom to top the stack only gets colder.` }); });
            out.push({ i: a.length, st: st.slice(), ans: ans.map((v) => (v === null ? 0 : v)), end: 1, note: "The ones still on the stack never get a warmer day: their answer is 0." }); return out; }
          const a = S.b, k = Math.min(S.k, a.length), q = [], res = []; out.push({ i: -1, q: [], res: [], note: `Keep a line of candidates for the maximum, **biggest first**. Windows have ${plural(k, "number")}.` });
          a.forEach((x, i) => { const gone = []; if (q.length && q[0] <= i - k) gone.push(`${a[q.shift()]} is out of the window`); let weak = []; while (q.length && a[q[q.length - 1]] <= x) weak.push(a[q.pop()]); q.push(i); if (weak.length) gone.push(`${weak.join(", ")} can't win any more, ${x} is ${weak.includes(x) ? "as big" : "bigger"} and stays longer`); const full = i >= k - 1; if (full) res.push(a[q[0]]); out.push({ i, q: q.slice(), res: res.slice(), full, fly: [[at("nums", i), `[data-k="d:${i}"]`, x], ...(full ? [[[`[data-k="d:${q[0]}"]`, at("nums", q[0])], at("ans", res.length - 1), a[q[0]]]] : [])], note: `${gone.length ? gone.join("; ").replace(/^./, (c) => c.toUpperCase()) + ". " : ""}Add ${x}. ${full ? `The front is this window's maximum: **${a[q[0]]}**.` : "The first window isn't full yet."}` }); });
          return out;
        },
        draw: (f, _, fs) => S.mode === "next"
          ? line("temps", bars(S.a, { id: "temps", cls: "w58", top: Math.max(...S.a), low: Math.min(...S.a) - 8, many: true, cell: (i) => (i === f.i ? "at" : f.pop === i ? "wr" : f.st.includes(i) ? "rd" : ""), ptr: (i) => (f.st.includes(i) ? ["waits"] : []) })) + line("answer", row(f.ans.map((x) => (x === null ? "?" : x)), { id: "ans", ix: false, cls: "w58", cell: (i) => (i === f.pop ? "wr" : f.ans[i] === null ? "nul" : "") }), "days to wait") + `<div class="cv-gap dv-all">${card("`stack` of days", stack(f.st.map((i) => `${i}: ${S.a[i]}°`), { id: "st", fresh: f.fresh, n: Math.max(...fs.map((x) => x.st.length)) }))}</div>`
          : row(S.b, { id: "nums", col: (i) => (i > f.i - Math.min(S.k, S.b.length) && i <= f.i ? `in ${i === Math.max(0, f.i - Math.min(S.k, S.b.length) + 1) ? "in0" : ""} ${i === f.i ? "in1" : ""}` : ""), cell: (i) => (f.q[0] === i ? "wr" : f.q.includes(i) ? "rd" : i === f.i ? "at" : "") }) + `<div class="cv-gap dv-all">${card("`deque` of indexes", queue(f.q.map((i) => `${i}: ${S.b[i]}`), { key: (x) => "d:" + x.split(":")[0], cls: (x, i) => (i ? "" : "wr") }), { w: queueRoom(fs.map((x) => x.q.map((i) => `${i}: ${S.b[i]}`))) })}</div>` + line("answer", row(f.res, { id: "ans", ix: false, cell: (i) => (f.full && i === f.res.length - 1 ? "wr" : "") }), "window maximum"),
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(true); });
      onStep(el, "k", (v) => { S.k = v; P.load(); });
      on(el, "new", () => { if (S.mode === "next") S.a = Array.from({ length: 8 }, () => rnd(60, 82)); else S.b = Array.from({ length: 8 }, () => rnd(-4, 9)); P.load(); });
    },
  });

  /* ================= Linked list surgery ================= */
  V.push({
    id: "v-linked", title: "Linked lists: only the arrows move",
    blurb: "A node knows just one thing about the others: who comes **next**. Every trick is a few arrow changes, in the right order, so that no part of the list gets lost.",
    render(el) {
      const S = { mode: "rev" };
      const P = player(el, {
        controls: () => seg("mode", [["rev", "Reverse"], ["ins", "Insert"], ["del", "Delete"], ["mer", "Merge two lists"]], S.mode, "Operation"),
        frames: () => {
          const out = [], X = (i, y = 0) => ({ x: i * 86, y });
          if (S.mode === "rev") {
            const ids = [1, 2, 3, 4], N = Object.fromEntries(ids.map((v, i) => [v, { v, ...X(i) }])), nx = { 1: 2, 2: 3, 3: 4, 4: null }; let prev = null, cur = 1;
            let turned = false; const add = (note, o = {}) => out.push({ N, nx: { ...nx }, left: turned ? "1" : null, p: { prev, cur, ...(o.nxt !== undefined ? { nxt: o.nxt } : {}) }, note, ...o });
            add("Turn every arrow around. `prev` is the part that is already reversed (nothing yet), `cur` the node we work on.");
            while (cur) { const nxt = nx[cur]; add(`Save the rest first: \`nxt = cur.next\`${nxt ? ` (node ${nxt})` : " (None)"}. Without it, the rest of the list would be lost.`, { nxt }); nx[cur] = prev; if (!prev) turned = true; add(`Turn the arrow: \`cur.next = prev\`. Node ${cur} now points ${prev ? `back to ${prev}` : "to None"}.`, { nxt, hot: cur }); prev = cur; cur = nxt; add(`Step on: \`prev = ${prev}\`, \`cur = ${cur || "None"}\`.`); }
            out[out.length - 1].note += " **`cur` is None, so `prev` is the new head.**";
          } else if (S.mode === "ins") {
            const N = { 1: { v: 1, ...X(0) }, 2: { v: 2, ...X(1) }, 4: { v: 4, ...X(2) }, 5: { v: 5, ...X(3) }, 3: { v: 3, x: 129, y: 74 } }, nx = { 1: 2, 2: 4, 4: 5, 5: null, 3: null }, add = (note, o = {}) => out.push({ N, nx: { ...nx }, note, ...o });
            add("Put node 3 after node 2.", { p: { cur: 2, new: 3 } }); nx[3] = 4; add("First the new node takes hold of the rest: `new.next = cur.next`.", { p: { cur: 2, new: 3 }, hot: 3 }); nx[2] = 3; add("Then `cur.next = new`. The other way round, nodes 4 and 5 would be lost.", { p: { cur: 2, new: 3 }, hot: 2 }); add("Two arrows changed, nothing was shifted. A Python list would have moved every item after it.", { p: {} });
          } else if (S.mode === "del") {
            const N = { D: { v: "dummy", ...X(0) }, 1: { v: 6, ...X(1) }, 2: { v: 2, ...X(2) }, 3: { v: 6, ...X(3) }, 4: { v: 4, ...X(4) } }, nx = { D: 1, 1: 2, 2: 3, 3: 4, 4: null }, off = [], add = (note, o = {}) => out.push({ N, nx: { ...nx }, off: off.slice(), note, ...o }); let c = "D";
            add("Remove every 6. The first node is one too, so the head itself changes. **A dummy node in front** means every node has one before it.", { p: { cur: "D" } });
            while (nx[c]) { const n = nx[c]; if (N[n].v === 6) { nx[c] = nx[n]; off.push(n); add(`The next node is a 6: skip it with \`cur.next = cur.next.next\`. \`cur\` stays, because the new next one must be checked too.`, { p: { cur: c }, hot: c }); } else { c = n; add(`${N[n].v} is fine: step on.`, { p: { cur: c } }); } }
            add("Return `dummy.next`: the right head, whatever was removed.", { p: { "dummy.next": nx.D }, hot: "D" });
          } else {
            const N = { D: { v: "·", x: 0, y: 45 }, a1: { v: 1, ...X(1, 0) }, a4: { v: 4, ...X(2.6, 0) }, a6: { v: 6, ...X(4, 0) }, b2: { v: 2, ...X(1.6, 90) }, b3: { v: 3, ...X(2.6, 90) }, b7: { v: 7, ...X(4.3, 90) } }, nx = { D: null, a1: "a4", a4: "a6", a6: null, b2: "b3", b3: "b7", b7: null }, add = (note, o = {}) => out.push({ N, nx: { ...nx }, note, p: { ...(a ? { a } : {}), ...(b ? { b } : {}), tail: t }, done: done.slice(), ...o }); let a = "a1", b = "b2", t = "D"; const done = ["D"];
            add("Two sorted lists. A dummy node starts the result, and `tail` is its last node.");
            while (a && b) { const left = N[a].v <= N[b].v, k = left ? a : b, o = left ? N[b].v : N[a].v; if (left) a = nx[a]; else b = nx[b]; nx[t] = k; const was = t; t = k; done.push(k); add(`${N[k].v} ≤ ${o}: hang node ${N[k].v} on the tail and move on in that list.`, { hot: was }); }
            nx[t] = a || b; const r = t; let z = a || b; while (z) { done.push(z); t = z; z = nx[z]; } a = b = null; add("One list is used up. Hang the **whole rest** of the other one on with a single arrow.", { hot: r });
          }
          return out;
        },
        draw: (f, _, fs) => {
          const ids = Object.keys(f.N), xs = ids.map((k) => f.N[k]), w = Math.max(...xs.map((n) => n.x)) + (S.mode === "rev" ? 0 : 46), h = Math.max(...xs.map((n) => n.y)), y0 = Math.min(...xs.map((n) => n.y)); let g = "";
          ids.forEach((k) => { const a = f.N[k], to = f.nx[k], cls = `${String(f.hot) === k ? "new" : ""} ${(f.off || []).map(String).includes(k) ? "dim" : ""}`; if (to === null || to === undefined) { if (f.nx[k] === null && !(f.off || []).map(String).includes(k)) { const d = f.left === k ? -1 : 1; g += arrow(a, { x: a.x + 56 * d, y: a.y }, cls, { r: 18, id: k }) + `<text class="sub" data-k="nil:${k}" x="${a.x + 60 * d}" y="${a.y + 4}">None</text>`; } return; } const b = f.N[to], far = Math.abs(b.x - a.x) > 130 && a.y === b.y; g += arrow(a, b, cls, { r: 18, id: k, bend: far ? (b.x > a.x ? -34 : 34) : 0 }); });
          ids.forEach((k) => { const n = f.N[k]; g += node(n, n.v, `${(f.off || []).map(String).includes(k) ? "dim" : ""} ${(f.done || []).includes(k) ? "seen" : ""} ${String(f.hot) === k ? "new" : ""}`, { id: k, r: 18, box: String(n.v).length > 2 }); });
          const tagsAt = (p) => { const at = {}; Object.entries(p || {}).forEach(([n, k]) => { if (k !== null && k !== undefined) (at[k] = at[k] || []).push(n); }); return at; };
          Object.entries(tagsAt(f.p)).forEach(([k, ns]) => ns.forEach((n, i) => { const q = f.N[k], up = S.mode === "mer" && q.y === 0; g += tag(q.x, q.y + (up ? -30 - i * 18 : 30 + i * 18), n); }));
          const nul = Object.entries(f.p || {}).filter(([, k]) => k === null).map(([n]) => n);
          const most = Math.max(1, ...fs.map((x) => Math.max(0, ...Object.values(tagsAt(x.p)).map((y) => y.length)))), any = fs.some((x) => Object.values(x.p || {}).includes(null));
          return svg(w, h - y0 + 6 + 18 * most, g, S.mode === "rev" ? 78 : 30, S.mode === "mer" ? 44 : 24) + (any ? `<p class="viz-foot">${nul.length ? `${nul.map((n) => `<code>${n}</code>`).join(" and ")} ${nul.length > 1 ? "are" : "is"} None` : "&nbsp;"}</p>` : "");
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(); });
    },
  });

  /* ================= Fast and slow ================= */
  V.push({
    id: "v-fastslow", title: "Two speeds on one list",
    blurb: "You can't look back in a linked list and you don't know its length. **Two pointers at different speeds**, or with a fixed gap, tell you everything in one pass.",
    render(el) {
      const S = { mode: "loop", tail: 3, loop: 6, n: 7, k: 2 };
      const P = player(el, {
        controls: () => seg("mode", [["loop", "Is there a loop?"], ["mid", "Find the middle"], ["nth", "k-th from the end"]], S.mode, "Problem") + (S.mode === "loop" ? stepper("tail", "straight part", S.tail, 0, 5) + stepper("loop", "loop", S.loop, 0, 9) : stepper("n", "nodes", S.n, 1, 9) + (S.mode === "nth" ? stepper("k", "k", Math.min(S.k, S.n), 1, S.n) : "")),
        frames: () => {
          const out = [];
          if (S.mode === "loop") {
            const T = S.tail, L = S.loop, n = Math.max(1, T + L), nx = (i) => (i === null ? null : i + 1 < n ? i + 1 : L ? T : null); let s = 0, f = 0, step = 0;
            out.push({ s, f, note: `Both start at node 0. Slow walks 1 node, fast walks 2. ${L ? "" : "There is no loop here."}` });
            while (true) { if (f === null || nx(f) === null) { out.push({ s, f, end: 1, note: `Fast ${f === null ? "ran off the end" : "stands on the last node"}: **no loop**.` }); return out; } s = nx(s); f = nx(nx(f)); step++; const both = L && s >= T && f !== null && f >= T, gap = both ? (((s - f) % L) + L) % L : null; if (s === f) { out.push({ s, f, meet: 1, note: `Step ${step}: they stand on the same node. **There is a loop.**` }); return out; } out.push({ s, f, note: `Step ${step}: ${f === null ? "fast ran off the end." : gap !== null ? `both are in the loop. Fast is ${gap} behind slow, and it gets **one closer every step**. So it can't jump over slow.` : "slow is still on the straight part."}` }); }
          }
          const n = S.n;
          if (S.mode === "mid") { let s = 0, f = 0; out.push({ s, f, note: "When fast has done the whole list, slow has done half of it." }); while (f !== null && f + 1 < n) { s++; f = f + 2 < n ? f + 2 : null; out.push({ s, f, note: `Slow at ${s}, fast ${f === null ? "ran off the end" : `at ${f}`}.` }); } out.push({ s, f, meet: 1, note: `Fast can't go on: **slow is at the middle, node ${s}**${n % 2 ? "" : " (with an even number of nodes, the second of the two)"}.` }); return out; }
          const k = Math.min(S.k, n); let a = 0, b = 0; out.push({ s: 0, f: 0, names: ["back", "front"], note: `Find node number ${k} from the end. First give \`front\` a head start of ${k}.` });
          for (let i = 0; i < k; i++) { b = b + 1 < n ? b + 1 : null; out.push({ s: a, f: b, names: ["back", "front"], note: `Head start ${i + 1} of ${k}.` }); }
          while (b !== null) { a++; b = b + 1 < n ? b + 1 : null; out.push({ s: a, f: b, names: ["back", "front"], note: `Both step on. The gap stays ${k}.` }); }
          out.push({ s: a, f: b, names: ["back", "front"], meet: 1, note: `\`front\` is past the end, so \`back\` is exactly ${k} before it: **node ${a}**. One pass, and no counting.` }); return out;
        },
        draw: (f) => {
          const loop = S.mode === "loop", T = loop ? S.tail : 0, L = loop ? S.loop : 0, n = loop ? Math.max(1, T + L) : S.n, R = L ? Math.max(38, L * 13) : 0, pos = []; let g = "";
          for (let i = 0; i < n; i++) pos.push(L && i >= T ? { x: T * 60 + R + Math.cos(Math.PI + 2 * Math.PI * (i - T) / L) * R, y: R + Math.sin(Math.PI + 2 * Math.PI * (i - T) / L) * R } : { x: i * 60, y: R });
          for (let i = 0; i < n; i++) { const j = i + 1 < n ? i + 1 : L ? T : null; if (j === null) g += arrow(pos[i], { x: pos[i].x + 52, y: pos[i].y }, "", { r: 16, id: i }) + `<text class="sub" data-k="nil" x="${pos[i].x + 66}" y="${pos[i].y + 4}">None</text>`; else if (j !== i) g += arrow(pos[i], pos[j], "", { r: 16, id: i }); }
          const nm = f.names || ["slow", "fast"];
          pos.forEach((p, i) => { g += node(p, i, i === f.s && f.meet ? "new seen" : i === f.s ? "at" : i === f.f ? "path" : "", { r: 16 }); });
          if (L === 1) g += `<path class="ln" d="M${pos[T].x + 12} ${pos[T].y - 12}C${pos[T].x + 34} ${pos[T].y - 38} ${pos[T].x + 40} ${pos[T].y + 12} ${pos[T].x + 17} ${pos[T].y + 5}" marker-end="url(#dvA)"/>`;
          // a name goes above (slow) or below (fast) its node, and in the loop outside of it, so it covers no arrow
          const mark = (i, name, low) => {
            if (i === null) return ""; const p = pos[i], w = (name.length * 6.6 + 10) / 2;
            if (!L || i < T || L < 3) return tag(p.x, p.y + (low ? 27 : -26), name);
            const a = Math.PI + 2 * Math.PI * (i - T) / L, x = Math.cos(a), y = Math.sin(a), far = Math.min(Math.abs(x) < 0.01 ? 1e9 : w / Math.abs(x), Math.abs(y) < 0.01 ? 1e9 : 8 / Math.abs(y)) + 19, two = low && f.s === f.f ? 18 : 0;
            return i === T && T ? tag(p.x - w - 1, p.y + (low ? 25 : -24), name) : tag(p.x + x * far, p.y + y * far + (y < -0.3 ? -two : two), name);
          };
          g += mark(f.s, nm[0], false) + mark(f.f, nm[1], true);
          return svg(Math.max(...pos.map((p) => p.x)) + (L ? 26 : 80), 2 * R, g, 44, 46);
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(true); });
      ["tail", "loop", "k"].forEach((x) => onStep(el, x, (v) => { S[x] = v; P.load(); })); onStep(el, "n", (v) => { S.n = v; P.load(true); });
    },
  });

  /* ================= Recursion ================= */
  V.push({
    id: "v-recursion", title: "Recursion tree, with and without a memory",
    blurb: "Every call waits for the calls it makes. Fibonacci asks the **same questions again and again**. Write the answers down (`@cache`) and the tree shrinks to a line.",
    render(el) {
      const S = { n: 5, memo: "no" };
      const calls = (n) => { let a = 1, b = 1; for (let i = 2; i <= n; i++) [a, b] = [b, a + b + 1]; return b; };
      const P = player(el, {
        ms: 1200,
        controls: () => stepper("n", "fib of", S.n, 2, 7) + seg("memo", [["no", "Plain"], ["yes", "With memory"]], S.memo, "Memory"),
        frames: () => {
          const N = [], ev = [], memo = {}, st = []; let id = 0;
          (function go(n, par) { const me = id++; N[me] = { n, par, kids: [] }; if (par !== null) N[par].kids.push(me); st.push(me); if (S.memo === "yes" && n in memo) { N[me].val = memo[n]; ev.push({ st: st.slice(), me, cached: 1, note: `fib(${n}) is already written down: **${memo[n]}**. No new calls.` }); st.pop(); return memo[n]; } ev.push({ st: st.slice(), me, note: n < 2 ? `fib(${n}) is the smallest case: it knows the answer **${n}** right away.` : `fib(${n}) needs fib(${n - 1}) and fib(${n - 2}). It waits on the stack.` }); let v = n; if (n >= 2) { v = go(n - 1, me) + go(n - 2, me); memo[n] = v; const k = N[me].kids.map((c) => N[c].val); ev.push({ st: st.slice(), me, back: 1, fly: N[me].kids.map((c) => [subOf(c), subOf(me), N[c].val]), note: `fib(${n}) = ${k[0]} + ${k[1]} = **${v}**${S.memo === "yes" ? ", write it down" : ""}. Hand it back.` }); } else if (S.memo === "yes") memo[n] = v; N[me].val = v; st.pop(); return v; })(S.n, null);
          const L = layout(0, (i) => N[i].kids, 42, 54); let seen = 0; const done = new Set();
          return ev.map((e) => { seen = Math.max(seen, e.me); if (e.cached || e.back || N[e.me].n < 2) done.add(e.me); return { ...e, N, L, seen, done: new Set(done) }; });
        },
        draw: (f) => {
          let g = ""; f.N.forEach((x, i) => { if (i <= f.seen && x.par !== null) g += link(f.L.pos[x.par], f.L.pos[i], f.st.includes(i) ? "on" : "", i, x.par); });
          f.N.forEach((x, i) => { if (i <= f.seen) g += node(f.L.pos[i], x.n, i === f.me ? "at" : f.done.has(i) ? "seen" : "path", { id: i, from: x.par, r: 15, sub: f.done.has(i) ? "= " + x.val : "" }); });
          return svg(f.L.w, f.L.h, g, 34) + `<div class="cv-gap">${line("waiting", tags(f.st.map((i) => `fib(${f.N[i].n})`), (x, i) => (i === f.st.length - 1 ? "wr" : "hit"), { key: (x, i) => "st:" + f.st[i] }), "on the stack")}${line("calls", chips([["so far", f.seen + 1]]))}</div>`;
        },
      });
      const more = document.createElement("div"); more.className = "cv-gap"; el.appendChild(more);
      const count = () => paint(more, table(["n", "calls, plain", "calls, with memory"], [S.n, 10, 20, 30, 50].map((n) => [`${n}`, num(calls(n)), num(2 * n - 1)]), { row: (i) => (i ? "" : "hl") }), { animate: false }); count();
      onStep(el, "n", (v) => { S.n = v; P.load(); count(); }); onSeg(el, "memo", (v) => { S.memo = v; P.load(); });
    },
  });

  /* ================= Backtracking ================= */
  V.push({
    id: "v-backtrack", title: "Backtracking: choose, explore, un-choose",
    blurb: "One `path` list for the whole search. Add a choice, go deeper, then **take it back** and try the next one. Stop early where nothing can work any more.",
    render(el) {
      const S = { mode: "sub" };
      const P = player(el, {
        controls: () => seg("mode", [["sub", "Subsets of 1, 2, 3"], ["perm", "Orders of 1, 2, 3"], ["sum", "2, 3, 5 that sum to 8"]], S.mode, "Problem"),
        frames: () => {
          const N = [], ev = [], path = [], res = []; let id = 0;
          const mk = (par, label) => { const me = id++; N[me] = { par, label, kids: [] }; if (par !== null) N[par].kids.push(me); return me; }, say = (me, note, o = {}) => ev.push({ me, path: path.slice(), res: res.slice(), note, ...(o.hit ? { fly: [[".cv-path", at("res", res.length - 1), res[res.length - 1]]] } : {}), ...o });
          if (S.mode === "sub") { const a = [1, 2, 3]; (function go(s, me) { res.push(`[${path.join(", ")}]`); say(me, `Every path is a subset: save **[${path.join(", ")}]**. ${s < 3 ? `Next we may add ${a.slice(s).join(" or ")}. Only later numbers, so nothing comes twice.` : "No numbers left."}`, { hit: 1 }); for (let i = s; i < 3; i++) { path.push(a[i]); const k = mk(me, a[i]); go(i + 1, k); path.pop(); say(me, `Take ${a[i]} back: \`path.pop()\`. ${i < 2 ? `Now try ${a[i + 1]} in its place.` : "Nothing more to try here, go back up."}`, { up: k }); } })(0, mk(null, "[]")); }
          else if (S.mode === "perm") { const a = [1, 2, 3]; (function go(me) { if (path.length === 3) { res.push(path.join("")); say(me, `All three are used: save **${path.join("")}**.`, { hit: 1 }); return; } const free = a.filter((x) => !path.includes(x)); say(me, `Place ${path.length + 1}: ${free.join(" or ")} ${free.length > 1 ? "are" : "is"} still free.`); free.forEach((x, i) => { path.push(x); const k = mk(me, x); go(k); path.pop(); say(me, `Take ${x} back. ${i < free.length - 1 ? `Try ${free[i + 1]} here.` : "All tried, go back up."}`, { up: k }); }); })(mk(null, "[]")); }
          else { const a = [2, 3, 5]; (function go(s, left, me) { if (!left) { res.push(path.join("+")); say(me, `${path.join(" + ")} = 8: **save it**.`, { hit: 1 }); return; } say(me, `${left} left to reach. We may use ${a.slice(s).join(", ")}, each as often as we like.`); for (let i = s; i < 3; i++) { if (a[i] > left) { const k = mk(me, a[i]); N[k].cut = 1; say(me, `${a[i]} is more than the ${left} that is left. The list is sorted, so the bigger ones don't fit either: **stop here**.`, { cut: k }); break; } path.push(a[i]); const k = mk(me, a[i]); go(i, left - a[i], k); path.pop(); say(me, `Take ${a[i]} back.`, { up: k }); } })(0, 8, mk(null, "8")); }
          const L = layout(0, (i) => N[i].kids, S.mode === "sum" ? 36 : 44, 52); let seen = 0; const hits = new Set(), left = new Set();
          return ev.map((e) => { seen = Math.max(seen, e.me, e.cut || 0); if (e.hit) hits.add(e.me); if (e.up !== undefined) left.add(e.up); return { ...e, N, L, seen, hits: new Set(hits), left: new Set(left) }; });
        },
        draw: (f) => {
          const on = new Set(); let k = f.me; while (k !== null) { on.add(k); k = f.N[k].par; } let g = "";
          f.N.forEach((x, i) => { if (i <= f.seen && x.par !== null) g += link(f.L.pos[x.par], f.L.pos[i], on.has(i) ? "on" : x.cut ? "ghost" : "", i, x.par); });
          f.N.forEach((x, i) => { if (i <= f.seen) g += node(f.L.pos[i], x.cut ? "✗" : x.label, x.cut ? "none" : i === f.me ? "at" : on.has(i) ? "path" : f.hits.has(i) ? "seen" : "", { id: i, from: x.par, r: 15 }); });
          return svg(f.L.w, f.L.h, g, 26) + `<div class="cv-gap">${line("path", `<div class="cv-path">${tags(f.path, () => "hit", { key: (x, i) => "path:" + i })}</div>`, "one list")}${line("saved", tags(f.res, (x, i) => (f.hit && i === f.res.length - 1 ? "wr" : ""), { id: "res" }), plural(f.res.length, "result"))}</div>`;
        },
      });
      onSeg(el, "mode", (v) => { S.mode = v; P.load(); });
    },
  });
})();
