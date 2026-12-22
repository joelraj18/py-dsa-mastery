/* =========================================================================
   Python DSA Mastery: app logic (no build step, no dependencies)
   ========================================================================= */
(function () {
  "use strict";

  /* ---------------- data prep ---------------- */
  const WEEKS = window.WEEKS;
  const ALL = [];
  WEEKS.forEach((w) => w.problems.forEach((p, i) => {
    p.week = w.n; p.idx = i + 1; if (p.slug) p.url = `https://leetcode.com/problems/${p.slug}/`;
    ALL.push(p);
  }));
  const LC = ALL.filter((p) => !p.revision);      // the real problems (without the revision slots)
  const BY_ID = Object.fromEntries(ALL.map((p) => [p.id, p]));
  const PATTERNS = window.PATTERNS, GROUPS = window.PATTERN_GROUPS, VISUALS = window.VISUALS || [];
  const VIZ_BY_ID = Object.fromEntries(VISUALS.map((v) => [v.id, v]));
  const PAT_BY_ID = Object.fromEntries(PATTERNS.map((p) => [p.id, p]));
  const LAB = window.PYDSA_LAB, GROUP = window.PYDSA_GROUP;

  // pattern families: colour + short code (AH1, PW2 …) to make them easy to recall
  PATTERNS.forEach((p) => {
    p.gi = GROUPS.findIndex((g) => g.name === p.group);
    p.code = GROUPS[p.gi].code + (PATTERNS.filter((q) => q.group === p.group).indexOf(p) + 1);
  });
  const TOPIC_GRP = {
    "Arrays & hashing": 0, "Two pointers": 1, "Sliding window": 1, "Strings": 1, "Sorting": 2, "Binary search": 2, "Stacks & queues": 3, "Linked lists": 4,
    "Recursion & backtracking": 5, "Trees": 6, "Heaps": 6, "Graphs": 7, "Dynamic programming": 8, "Bits, greedy & maths": 9,
  };
  const TOPICS = Object.keys(TOPIC_GRP).filter((t) => LC.some((p) => p.topic === t));

  // every problem gets concept visuals: its own list + ones implied by its patterns
  const PAT2VIZ = {
    "seen-map": "v-hash", "seen-set": "v-hash", "count-map": "v-hash", "group-key": "v-hash", bucket: "v-hash", "seq-start": "v-hash",
    "prefix-suffix": "v-prefix", "prefix-sum": "v-prefix", kadane: "v-kadane", "best-so-far": "v-kadane",
    "two-ends": "v-twoptr", "fix-one": "v-twoptr", "read-write": "v-readwrite", "merge-back": "v-readwrite", "dutch-flag": "v-readwrite", "expand-center": "v-twoptr",
    "fixed-window": "v-window", "grow-shrink": "v-window", "shrink-min": "v-window", "char-scan": "v-bigo", "split-join": "v-bigo",
    "bs-exact": "v-binary", "bs-left": "v-binary", "bs-rotated": "v-binary", "bs-answer": "v-answer", "merge-sort": "v-sorts", "quick-partition": "v-sorts", "merge-intervals": "v-intervals",
    "match-stack": "v-stack", "min-stack": "v-stack", "eval-stack": "v-stack", "two-stacks": "v-stack", "mono-stack": "v-mono", "mono-deque": "v-mono",
    "reverse-list": "v-linked", "dummy-tail": "v-linked", "add-carry": "v-linked", "nth-gap": "v-fastslow", "fast-slow": "v-fastslow",
    recursion: "v-recursion", memo: "v-recursion", "fast-pow": "v-recursion", "bt-subsets": "v-backtrack", "bt-perms": "v-backtrack", "bt-product": "v-backtrack",
    "tree-orders": "v-trees", "tree-levels": "v-trees", "tree-combine": "v-trees", "tree-pair": "v-trees", "bst-bounds": "v-bst", "bst-walk": "v-bst",
    "heap-topk": "v-heap", "heap-merge": "v-heap", "grid-dfs": "v-grid", "grid-bfs": "v-grid", "graph-dfs": "v-union", "graph-copy": "v-grid", "union-find": "v-union",
    "topo-sort": "v-topo", "graph-colors": "v-topo", dijkstra: "v-dijkstra",
    "dp-line": "v-dp", "dp-take-skip": "v-dp", "dp-coins": "v-dp", "dp-lis": "v-dp", "dp-grid": "v-dp", "dp-two-strings": "v-dp", "dp-knapsack": "v-dp",
    xor: "v-bits", "greedy-reach": "v-jump", sieve: "v-sieve",
  };
  LC.forEach((p) => {
    const list = (p.viz || []).slice();
    p.patterns.forEach((id) => { const v = PAT2VIZ[id]; if (v && !list.includes(v)) list.push(v); });
    if (list.length < 2 && !list.includes("v-bigo")) list.push("v-bigo");
    p.vizAll = list.filter((id) => VIZ_BY_ID[id]).slice(0, 3);
  });

  /* ---------------- persistent state ---------------- */
  const KEY = "pydsa.state";
  const state = Object.assign(
    { done: {}, star: {}, notes: {}, rev: {}, practice: false },
    (() => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } })()
  );
  let warned = false;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { if (!warned) { warned = true; toast("Your browser doesn't let me save. Progress is lost when you close the page."); } } };

  /* ---------------- ui state ---------------- */
  const ui = {
    open: new Set(),          // expanded problem ids
    revealed: new Set(),      // practice mode: solutions shown
    hinted: new Set(),        // practice mode: key ideas shown
    diff: new Set(),          // Easy / Medium / Hard filter
    topic: "all",
    status: "all",
    query: "",
    reviewPool: "todo",
    reviewId: null,
    reviewStep: 0,
    ptab: {},                 // problem id -> open tab
  };

  /* ---------------- helpers ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const { esc, md } = LAB;
  const label = (p) => (p.num ? `${p.num}. ${p.title}` : p.title);
  const minutes = (p) => ({ Easy: 15, Medium: 25, Hard: 40 }[p.diff] || 25);

  // toast("Done") or toast("Cleared", {label: "Undo", fn})
  function toast(msg, act) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show"); t.classList.toggle("has-act", !!act);
    if (act) { const b = document.createElement("button"); b.textContent = act.label; b.onclick = () => { t.classList.remove("show"); act.fn(); }; t.appendChild(b); }
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), act ? 6000 : 1800);
  }
  window.PYDSA_toast = toast;

  // the browser's clipboard only exists on https:// and localhost
  function copyText(txt) {
    if (navigator.clipboard) return navigator.clipboard.writeText(txt);
    const a = document.createElement("textarea"); a.value = txt; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select();
    const ok = document.execCommand("copy"); a.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error("copy"));
  }
  // blocks: [{label, code}]
  let codeSeq = 0;
  function codeBox(blocks, opts = {}) {
    const id = "cb" + (++codeSeq);
    const tabs = blocks.length > 1
      ? `<div class="code-tabs" role="group" aria-label="Versions">${blocks.map((b, i) =>
          `<button class="${i ? "" : "on"}" data-cb="${id}" data-i="${i}">${esc(b.label)}</button>`).join("")}</div>`
      : (blocks[0].label && opts.showLabel !== false ? `<div class="code-label">${esc(blocks[0].label)}</div>` : "");
    const pres = blocks.map((b, i) =>
      `<pre class="py" data-cb="${id}" data-i="${i}" tabindex="0" ${i ? "hidden" : ""}><code>${LAB.highlight(b.code)}</code></pre>`).join("");
    const lock = opts.locked ? `<button class="btn primary small reveal" data-reveal="${opts.revealId}">Reveal solution</button>` : "";
    const metas = opts.meta ? blocks.map((b, i) => `<div class="sol-meta" data-cb="${id}" data-i="${i}" ${i ? "hidden" : ""}><span class="bigo">Time <b>${esc(b.time)}</b></span><span class="bigo">Memory <b>${esc(b.space)}</b></span>${b.note ? `<span class="sol-note">${md(b.note)}</span>` : ""}</div>`).join("") : "";
    return `<div class="codebox ${opts.locked ? "locked" : ""}" id="${id}">${tabs}${pres}${lock}<button class="copy-btn" data-copy="${id}">Copy</button></div>${opts.locked ? "" : metas}`;
  }
  window.PYDSA_codeBox = codeBox;

  /* ---------------- progress ---------------- */
  function updateProgress() {
    const n = ALL.filter((p) => state.done[p.id]).length;
    $("#progress-text").textContent = `${n}/${ALL.length}`;
    $("#progress-fill").style.width = (100 * n / ALL.length) + "%";
    WEEKS.forEach((w) => {
      const d = w.problems.filter((p) => state.done[p.id]).length;
      $$(`[data-wkcount="${w.n}"]`).forEach((el) => (el.textContent = `${d}/${w.problems.length}`));
      $$(`[data-wkbar="${w.n}"]`).forEach((el) => (el.style.width = (100 * d / w.problems.length) + "%"));
      $$(`[data-weekdone="${w.n}"]`).forEach((el) => (el.hidden = d === w.problems.length));
    });
    if (GROUP) GROUP.onProgress();
  }
  // tick a problem (from the checkbox, a passed check, or the coach)
  function setDone(id, on, quiet) {
    if (!!state.done[id] === on) return;
    if (on) state.done[id] = Date.now(); else delete state.done[id];
    save(); updateProgress();
    if (on && !quiet) toast("Nice! Marked as solved ✓");
  }
  // solved once more: the coach counts the day and says when it comes back
  function again(id) {
    const C = window.PYDSA_COACH; if (!C) return;
    const due = C.isDue(id);
    C.onSolved(id);
    const n = C.nextIn(id);
    if (due && n) toast(`Solved again ✓ It comes back in ${n} day${n === 1 ? "" : "s"}`);
  }
  // a check passed: tick the problem, and the revision slot that picked it
  function solved(p) {
    const slot = ALL.find((r) => r.revision && !state.done[r.id] && state.rev[r.id] && state.rev[r.id].pick === p.id);
    const fresh = !state.done[p.id];
    setDone(p.id, true, true);
    if (slot) { setDone(slot.id, true, true); const el = document.getElementById("prob-" + slot.id); if (el) el.outerHTML = problemRow(slot); }
    if (fresh || slot) {
      toast(slot ? `Solved again ✓ ${slot.title.split(":")[0]} is done` : "Nice! Marked as solved ✓");
      const row = document.getElementById("prob-" + p.id);      // update the row, keep the open panel
      if (row) { row.classList.add("done"); $(".check", row).setAttribute("aria-pressed", "true"); const b = $(".pd-actions [data-done]", row); if (b) b.textContent = "✓ Solved"; }
    }
    again(p.id);
  }

  /* ---------------- routing ---------------- */
  const views = ["roadmap", "patterns", "visuals", "review", "group"];
  // first load: jump (layout is still settling); later navigation: smooth
  let firstRoute = true;
  const smooth = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  function scrollToEl(el) {
    if (!firstRoute) { el.scrollIntoView({ behavior: smooth(), block: "start" }); return; }
    el.scrollIntoView({ block: "start" });
    setTimeout(() => el.scrollIntoView({ block: "start" }), 350);
  }
  const rendered = {};
  function route() {
    let h = location.hash.replace(/^#/, "");
    try { h = decodeURIComponent(h); } catch (e) { /* a broken link: use it as it is */ }
    h = h || "roadmap";
    if (h === "app") return;                    // the "skip to content" link
    const [head, arg, sub] = h.split("/");
    let view = head;
    if (head === "p") view = "roadmap";
    if (head === "join") {
      view = "group";
      if (GROUP && arg) GROUP.handleJoin(arg);
      history.replaceState(null, "", "#group");
    }
    if (!views.includes(view)) view = "roadmap";

    views.forEach((v) => ($(`#view-${v}`).hidden = v !== view));
    $$(".tabs a").forEach((a) => { const on = a.dataset.tab === view; a.classList.toggle("active", on); on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });

    if (!rendered[view] || view === "review" || view === "group") { RENDER[view](); rendered[view] = true; }

    if (head === "p" && arg && BY_ID[arg]) {
      ui.open.add(arg);
      if (sub && PTABS.some(([k]) => k === sub)) ui.ptab[arg] = sub;
      // make sure filters don't hide it
      if (!matches(BY_ID[arg])) { ui.query = ""; $("#search").value = ""; ui.diff.clear(); ui.topic = "all"; ui.status = "all"; renderRoadmapFilters(); }
      renderProblemLists();
      requestAnimationFrame(() => {
        const el = document.getElementById("prob-" + arg);
        if (el) scrollToEl(el);
      });
    } else if (arg && head !== "join") {
      const el = document.getElementById(arg);
      if (el) requestAnimationFrame(() => {
        scrollToEl(el);
        el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
      });
    } else if (head !== "p") {
      window.scrollTo({ top: 0 });
    }
    mountPanels();
    requestAnimationFrame(() => { firstRoute = false; });
  }

  /* =======================================================================
     ROADMAP
     ======================================================================= */
  function matches(p) {
    if (ui.diff.size && !ui.diff.has(p.diff)) return false;
    if (ui.topic !== "all" && p.topic !== ui.topic) return false;
    if (ui.status === "todo" && state.done[p.id]) return false;
    if (ui.status === "done" && !state.done[p.id]) return false;
    if (ui.status === "starred" && !state.star[p.id]) return false;
    if (ui.query) {
      const hay = [p.title, p.num, p.diff, p.topic, p.task, p.idea, ...(p.tags || []), ...(p.patterns || []).map((id) => (PAT_BY_ID[id] || {}).title), "week " + p.week].join(" ").toLowerCase();
      return ui.query.toLowerCase().split(/\s+/).every((t) => hay.includes(t));
    }
    return true;
  }

  function renderRoadmap() {
    const el = $("#view-roadmap");
    el.innerHTML = `
      <div class="view-head">
        <h1>10-week roadmap: arrays → dynamic programming</h1>
        <p>${LC.length} LeetCode problems in learning order, then ${ALL.length - LC.length} revision slots. Click a problem for the key idea, clear Python solutions, a <b>step-by-step visualizer</b> that runs the code line by line,
        and an editor that checks your own solution in the browser. Tick it when you can write it from memory. Turn on <b>Practice mode</b> to hide solutions until you've tried.</p>
      </div>
      <div class="roadmap">
        <aside class="sidebar">
          <div>
            <div class="side-title">Weeks</div>
            <nav class="week-nav" aria-label="Weeks">${WEEKS.map((w) => `
              <a href="#wk-${w.n}" data-weeklink="${w.n}" title="${esc(w.title)}">
                <span class="wk-name">W${w.n} · ${esc(w.short || w.title)}</span>
                <span class="wk-count" data-wkcount="${w.n}"></span>
                <span class="wk-bar"><i data-wkbar="${w.n}"></i></span>
              </a>`).join("")}
            </nav>
          </div>
          <div class="filters" id="filters"></div>
        </aside>
        <div id="weeks"></div>
      </div>`;
    renderRoadmapFilters();
    renderProblemLists();
    // week links scroll without changing the hash route
    $$("[data-weeklink]", el).forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      const t = document.getElementById("wk-" + a.dataset.weeklink);
      if (t) t.scrollIntoView({ behavior: smooth() });
    }));
  }

  function renderRoadmapFilters() {
    const f = $("#filters"); if (!f) return;
    const chip = (group, val, text, on) => `<button class="fchip ${on ? "on" : ""}" data-f="${group}" data-v="${val}" aria-pressed="${on}">${text}</button>`;
    f.innerHTML = `
      <div class="side-title">Filter</div>
      <div class="chip-row">${["Easy", "Medium", "Hard"].map((d) => chip("diff", d, d, ui.diff.has(d))).join("")}</div>
      <label class="topic-pick"><span class="sr-only">Topic</span><select id="topic"><option value="all">All topics</option>${TOPICS.map((t) => `<option value="${esc(t)}" ${ui.topic === t ? "selected" : ""}>${esc(t)} (${LC.filter((p) => p.topic === t).length})</option>`).join("")}</select></label>
      <div class="chip-row">${[["all", "All"], ["todo", "To do"], ["done", "Solved"], ["starred", "★ Starred"]]
        .map(([v, t]) => chip("status", v, t, ui.status === v)).join("")}</div>
      <label class="toggle"><input type="checkbox" id="practice-toggle" ${state.practice ? "checked" : ""}> Practice mode (hide solutions)</label>
      <button class="btn small ghost" id="collapse-all">Collapse all</button>`;
  }

  const CHECK = '<svg viewBox="0 0 16 16" width="12" height="12"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHEV = '<span class="chev"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>';
  function problemRow(p) {
    const done = !!state.done[p.id], star = !!state.star[p.id], open = ui.open.has(p.id);
    const tags = (p.tags || []).filter((t) => t.toLowerCase() !== (p.topic || "").toLowerCase()).slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join("");
    return `
    <div class="prob ${done ? "done" : ""} ${open ? "open" : ""} ${p.revision ? "rev" : ""}" id="prob-${p.id}" data-id="${p.id}">
      <div class="prob-row" data-toggle="${p.id}">
        <button class="check" data-done="${p.id}" title="Mark solved" aria-label="Mark ${esc(p.title)} as solved" aria-pressed="${done}">${CHECK}</button>
        <span class="p-idx">${p.week}.${p.idx}</span>
        <div class="p-main">
          <button class="p-title" aria-expanded="${open}">${esc(label(p))}</button>
          <div class="p-sub">${p.revision ? `<span class="tag">spaced repetition</span>` : `<span class="plat" style="--gc:var(--grp${TOPIC_GRP[p.topic]})">${esc(p.topic)}</span>${tags}`}</div>
        </div>
        <span class="diff ${p.diff}">${p.diff}</span>
        ${p.revision ? "" : `${coachBtn(p)}
        <button class="star ${star ? "on" : ""}" data-star="${p.id}" title="Star for review" aria-label="Star ${esc(p.title)} for review" aria-pressed="${star}">${star ? "★" : "☆"}</button>`}
        ${CHEV}
      </div>
      ${open ? (p.revision ? revisionDetail(p) : problemDetail(p)) : ""}
    </div>`;
  }

  const COACH_ICON = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 8.5h7M8.5 11.5h4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  function coachBtn(p) {
    const n = window.PYDSA_COACH ? window.PYDSA_COACH.count(p.id) : 0;
    return `<button class="coach-btn ${n ? "has" : ""}" data-coach="${p.id}" title="Talk it through with the coach (voice or text)" aria-label="Open coach chat for ${esc(p.title)}">${COACH_ICON}<span class="cc">${n || ""}</span></button>`;
  }
  const patChip = (pt) => `<a class="rchip pchip" style="--gc:var(--grp${pt.gi})" href="#patterns/pat-${pt.id}"><b>${pt.code}</b>${esc(pt.title)}</a>`;
  const solutionHTML = (p, opts = {}) => codeBox(p.sols, { meta: true, ...opts });
  const trapsHTML = (p) => (p.traps && p.traps.length ? `<div class="traps"><b class="mini-label">Watch out</b><ul class="gotchas">${p.traps.map((g) => `<li>${md(g)}</li>`).join("")}</ul></div>` : "");

  const PTABS = [["solution", "Solution"], ["viz", "▶ Visualize"], ["try", "Try it"], ["examples", "Examples"], ["concepts", "Concepts"]];
  function problemDetail(p, opts = {}) {
    const locked = state.practice && !ui.revealed.has(p.id) && !opts.unlocked, noIdea = locked && !ui.hinted.has(p.id);
    const pats = p.patterns.filter((id) => PAT_BY_ID[id]).map((id) => patChip(PAT_BY_ID[id])).join("");
    const viz = p.vizAll.map((id) => `<a class="rchip viz" href="#visuals/${id}">◐ ${esc(VIZ_BY_ID[id].title)}</a>`).join("");
    const tab = opts.tab || ui.ptab[p.id] || (locked ? "try" : "solution");
    const tabs = PTABS.map(([k, t]) => `<button role="tab" id="tab-${p.id}-${k}" aria-selected="${k === tab}" aria-controls="panel-${p.id}" tabindex="${k === tab ? 0 : -1}" class="${k === tab ? "on" : ""}" data-ptab="${k}" data-pid="${p.id}">${t}${k === "concepts" ? ` <span class="cnt">${p.vizAll.length}</span>` : ""}</button>`).join("");
    let body;
    if (tab === "solution") body = `${locked ? "" : `<div class="plan"><b class="mini-label">Plan</b><ol>${p.plan.map((s) => `<li>${md(s)}</li>`).join("")}</ol></div>`}
      ${solutionHTML(p, { locked, revealId: p.id })}${locked ? "" : trapsHTML(p)}`;
    else if (tab === "viz" && locked) body = `<div class="lab-note">The step-through shows the solution. Try it yourself first, or <button class="btn small" data-reveal="${p.id}">reveal it</button>.</div>`;
    else body = `<div class="ptab-panel" data-panel="${tab}" data-pid="${p.id}"></div>`;
    return `
    <div class="pdetail">
      <div class="pd-actions">
        <a class="btn primary" href="${p.url}" target="_blank" rel="noopener">Open on LeetCode ↗</a>
        <button class="btn" data-coach="${p.id}" data-coach-inline="1">💬 Talk it through</button>
        <button class="btn" data-timer="${p.id}">⏱ ${minutes(p)}-min timer</button>
        <button class="btn" data-done="${p.id}">${state.done[p.id] ? "✓ Solved" : "Mark solved"}</button>
      </div>
      <p class="task"><b>Task</b>${md(p.task)}</p>
      <div class="idea ${noIdea ? "locked" : ""}"><span class="lbl">Key idea</span><span${noIdea ? ' aria-hidden="true"' : ""}>${md(p.idea)}</span>${noIdea ? `<button class="btn small reveal" data-hint="${p.id}">Show hint</button>` : ""}</div>
      <div class="ptabs" role="tablist" aria-label="${esc(p.title)}">${tabs}</div>
      <div class="ptab-body" role="tabpanel" id="panel-${p.id}" aria-labelledby="tab-${p.id}-${tab}">${body}</div>
      ${pats || viz ? `<div class="related">Related: ${pats}${viz}</div>` : ""}
      ${opts.noNotes ? "" : `<div class="notes"><label for="note-${p.id}">My notes</label>
        <textarea id="note-${p.id}" data-note="${p.id}" placeholder="Your own approach, mistakes you made, things to remember…">${esc(state.notes[p.id] || "")}</textarea></div>`}
    </div>`;
  }

  /* ---------------- revision slots ---------------- */
  // which problems a slot suggests: starred first, then the ones solved longest ago
  function revisionPool(r) {
    const n = +r.id.slice(3), wk = { 1: [1, 2], 2: [3, 4], 3: [5, 6], 4: [6], 5: [7, 8], 6: [9], 7: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }[n];
    const fits = LC.filter((p) => wk.includes(p.week) && (n !== 4 || p.topic === "Recursion & backtracking") && (n !== 7 || p.diff === "Hard" || state.star[p.id]));
    const taken = new Set(ALL.filter((x) => x.revision && x.id !== r.id && state.rev[x.id]).map((x) => state.rev[x.id].pick));
    const due = window.PYDSA_COACH && window.PYDSA_COACH.isDue ? (id) => window.PYDSA_COACH.isDue(id) : () => false;
    const why = (p) => (state.star[p.id] ? "★ starred" : due(p.id) ? "due for review" : state.done[p.id] ? "solved " + ago(state.done[p.id]) : "not solved yet");
    const rank = (p) => (state.star[p.id] ? 0 : due(p.id) ? 1 : state.done[p.id] ? 2 : 3);
    return fits.filter((p) => !taken.has(p.id)).sort((a, b) => rank(a) - rank(b) || (state.done[a.id] || 0) - (state.done[b.id] || 0)).map((p) => ({ p, why: why(p) }));
  }
  function ago(t) {
    if (typeof t !== "number" || t < 1e12) return "earlier";
    const d = Math.floor((Date.now() - t) / 864e5);
    return d < 1 ? "today" : d === 1 ? "yesterday" : d < 14 ? `${d} days ago` : d < 60 ? `${Math.round(d / 7)} weeks ago` : `${Math.round(d / 30)} months ago`;
  }
  function revisionDetail(r) {
    const sel = state.rev[r.id] && BY_ID[state.rev[r.id].pick], pool = revisionPool(r);
    return `
    <div class="pdetail">
      <p class="task"><b>Task</b>${md(r.task)}</p>
      ${sel ? `<div class="rev-pick"><div><b class="mini-label">Your pick</b><div class="rev-t">${esc(label(sel))} <span class="diff ${sel.diff}">${sel.diff}</span></div></div>
        <div class="pd-actions"><button class="btn primary" data-revstart="${r.id}">▶ Start: empty editor + ${minutes(sel)} min</button><button class="btn" data-revclear="${r.id}">Pick another</button><button class="btn" data-done="${r.id}">${state.done[r.id] ? "✓ Done" : "Mark done"}</button></div>
        <p class="lab-explain">This slot is ticked by itself when your new solution passes <b>Check answer</b>.</p></div>`
      : `<div class="rev-list"><b class="mini-label">Pick one</b>${pool.slice(0, 8).map(({ p, why }) => `<button class="rev-opt" data-revpick="${r.id}" data-pid="${p.id}"><span>${esc(label(p))}</span><small>${esc(why)}</small></button>`).join("") || `<span class="muted">Star a problem (☆) that you want to repeat, and it shows up here.</span>`}</div>`}
    </div>`;
  }

  // fill the visualizer / editor / example / concept panels that are on screen
  function mountPanels() {
    $$(".ptab-panel:not([data-mounted])").forEach((el) => {
      el.dataset.mounted = "1";
      const p = BY_ID[el.dataset.pid], kind = el.dataset.panel;
      if (kind === "viz") LAB.mountViz(el, p);
      else if (kind === "try") LAB.mountTry(el, p, { onSolved: () => solved(p), onCheck: (r, code) => { if (window.PYDSA_COACH && window.PYDSA_COACH.onCheck) window.PYDSA_COACH.onCheck(p, r, code); } });
      else if (kind === "examples") LAB.mountExamples(el, p);
      else if (kind === "concepts") {
        el.innerHTML = p.vizAll.map((id) => `<div class="concept"><h4>${esc(VIZ_BY_ID[id].title)}</h4><p class="blurb">${md(VIZ_BY_ID[id].blurb)}</p><div class="viz-body" data-cviz="${id}"></div></div>`).join("");
        $$("[data-cviz]", el).forEach((box) => VIZ_BY_ID[box.dataset.cviz].render(box));
      }
    });
  }

  function renderProblemLists() {
    const box = $("#weeks"); if (!box) return;
    box.innerHTML = WEEKS.map((w) => {
      const list = w.problems.filter(matches);
      if (!list.length) return "";
      return `
      <section class="week" id="wk-${w.n}">
        <div class="week-head">
          <span class="wk-label">Week ${w.n}</span>
          <h2>${esc(w.title)}</h2>
          <span class="wk-stat" data-wkcount="${w.n}"></span>
          <button class="btn small ghost wk-all" data-weekdone="${w.n}" title="Tick every problem of this week">✓ Mark week solved</button>
        </div>
        <p class="week-goal">${esc(w.goal)}</p>
        <div class="plist">${list.map(problemRow).join("")}</div>
      </section>`;
    }).join("") || `<div class="empty">No problems match these filters. <button class="btn small" id="clear-filters">Show all</button></div>`;
    document.body.classList.toggle("practice", !!state.practice);
    updateProgress();
    mountPanels();
  }

  function rerenderProblem(id) {
    const el = document.getElementById("prob-" + id);
    if (el) el.outerHTML = problemRow(BY_ID[id]);
    mountPanels();
  }

  /* =======================================================================
     PATTERNS
     ======================================================================= */
  const patternTable = (t) => `<div class="vt-wrap"><table class="cmp-table"><thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

  function renderPatterns() {
    const el = $("#view-patterns");
    const usedIn = (id) => LC.filter((p) => p.patterns.includes(id));
    const byGroup = (g) => PATTERNS.filter((p) => p.group === g.name);
    el.innerHTML = `
      <div class="view-head">
        <h1>Code to remember</h1>
        <p>The ${PATTERNS.length} templates behind all ${LC.length} problems, colour-coded by family. Learn the <b>signals</b> (words in a question that should make you think of a pattern)
        and the code. Each card links to the problems that use it. Every template was run and tested.</p>
      </div>
      <div class="grp-legend">${GROUPS.map((g, i) => `<a class="gl" style="--gc:var(--grp${i})" href="#patterns/grp-${i}"><span class="gcode">${g.code}</span>${esc(g.name)}<span class="gn">${byGroup(g).length}</span></a>`).join("")}</div>
      <div class="side-title">In every interview: eight steps</div>
      <div class="checklist">${window.CHECKLIST.map(([t, d]) => `<div class="check-item"><b>${esc(t)}</b>${esc(d)}</div>`).join("")}</div>
      <div class="pat-layout">
        <nav class="pat-toc" aria-label="Patterns">${GROUPS.map((g, i) => `
          <div class="grp" style="--gc:var(--grp${i})"><span class="gdot"></span>${esc(g.name)}</div>
          ${byGroup(g).map((p) => `<a href="#patterns/pat-${p.id}" style="--gc:var(--grp${i})"><span class="pcode">${p.code}</span>${esc(p.title)}</a>`).join("")}`).join("")}
        </nav>
        <div>${GROUPS.map((g, gi) => `
          <h2 class="pat-group-title" id="grp-${gi}" style="--gc:var(--grp${gi})"><span class="gcode">${g.code}</span>${esc(g.name)}</h2>
          ${byGroup(g).map((p) => {
            const probs = usedIn(p.id), v = PAT2VIZ[p.id] && VIZ_BY_ID[PAT2VIZ[p.id]];
            return `
            <article class="pattern" id="pat-${p.id}" style="--gc:var(--grp${gi})">
              <h3><span class="pcode">${p.code}</span>${esc(p.title)}</h3>
              ${p.why ? `<p class="why">${md(p.why)}</p>` : ""}
              ${p.signals && p.signals.length ? `<div class="signals"><span class="lbl">Signals</span>${p.signals.map((s) => `<span class="signal">${esc(s)}</span>`).join("")}</div>` : ""}
              ${p.table ? patternTable(p.table) : ""}
              ${p.blocks.map((b) => codeBox([b])).join("")}
              ${p.notes && p.notes.length ? `<ul class="notes">${p.notes.map((n) => `<li>${md(n)}</li>`).join("")}</ul>` : ""}
              ${probs.length || v ? `<div class="used-in">${probs.length ? `Used in: ${probs.map((q) => `<a class="rchip" href="#p/${q.id}">${esc(label(q))}</a>`).join("")}` : ""}${v ? `<a class="rchip viz" href="#visuals/${v.id}">◐ ${esc(v.title)}</a>` : ""}</div>` : ""}
            </article>`;
          }).join("")}`).join("")}
        </div>
      </div>`;
  }

  /* =======================================================================
     VISUALS
     ======================================================================= */
  function renderVisuals() {
    const el = $("#view-visuals");
    el.innerHTML = `
      <div class="view-head">
        <h1>Visualizations</h1>
        <p>Interactive pictures of the ideas that are hard to “see” from code alone. Click, drag, change the data.
        Every problem also has its own <b>▶ Visualize</b> tab that runs its solution line by line.</p>
      </div>
      <div class="viz-nav">${VISUALS.map((v) => `<a class="rchip viz" href="#visuals/${v.id}">${esc(v.title)}</a>`).join("")}</div>
      ${VISUALS.map((v) => {
        const probs = LC.filter((p) => p.vizAll.includes(v.id));
        return `
        <article class="viz-card" id="${v.id}">
          <h2>${esc(v.title)}</h2>
          <p class="blurb">${md(v.blurb)}</p>
          <div class="viz-body" data-viz="${v.id}"></div>
          ${probs.length && v.id !== "v-bigo" ? `<div class="used-in" style="margin-top:14px">Practice: ${probs.map((q) => `<a class="rchip" href="#p/${q.id}/viz">${esc(label(q))}</a>`).join("")}</div>` : ""}
        </article>`;
      }).join("")}`;
    VISUALS.forEach((v) => v.render($(`[data-viz="${v.id}"]`, el)));
  }

  /* =======================================================================
     REVIEW (flashcards)
     ======================================================================= */
  function reviewPool() {
    const v = ui.reviewPool;
    if (v === "todo") return LC.filter((p) => !state.done[p.id]);
    if (v === "done") return LC.filter((p) => state.done[p.id]).sort((a, b) => state.done[a.id] - state.done[b.id]);
    if (v === "starred") return LC.filter((p) => state.star[p.id]);
    if (v === "due") return window.PYDSA_COACH && window.PYDSA_COACH.isDue ? LC.filter((p) => window.PYDSA_COACH.isDue(p.id)) : [];
    if (v.startsWith("w")) return LC.filter((p) => p.week === +v.slice(1));
    if (v.startsWith("t:")) return LC.filter((p) => p.topic === v.slice(2));
    return LC;
  }
  function pickRandom() {
    const pool = reviewPool();
    if (!pool.length) { ui.reviewId = null; return; }
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && next.id === ui.reviewId) next = pool[(pool.indexOf(next) + 1) % pool.length];
    ui.reviewId = next.id; ui.reviewStep = 0;
  }
  function renderReview() {
    const el = $("#view-review");
    if (!ui.reviewId || !reviewPool().some((p) => p.id === ui.reviewId)) pickRandom();
    const p = ui.reviewId && BY_ID[ui.reviewId];
    const opt = ([v, t]) => `<option value="${esc(v)}" ${ui.reviewPool === v ? "selected" : ""}>${esc(t)}</option>`;
    el.innerHTML = `
      <div class="view-head">
        <h1>Review</h1>
        <p>Flashcard drill. Read the task and say the pattern, the plan and the cost out loud. Then reveal the key idea and the solution, and compare.</p>
      </div>
      ${window.PYDSA_COACH && window.PYDSA_COACH.reviewHTML ? window.PYDSA_COACH.reviewHTML() : ""}
      <div class="review-wrap">
        <div class="review-controls">
          <label for="pool" class="mini-label">Pool</label>
          <select id="pool">${[["todo", "Not solved yet"], ["due", "Due for review"], ["starred", "★ Starred"], ["done", "Solved"], ["all", "All problems"]].map(opt).join("")}
            <optgroup label="By topic">${TOPICS.map((t) => opt(["t:" + t, t])).join("")}</optgroup>
            <optgroup label="By week">${WEEKS.filter((w) => w.problems.some((x) => !x.revision)).map((w) => opt(["w" + w.n, `Week ${w.n}: ${w.title}`])).join("")}</optgroup></select>
          <button class="btn" id="rv-next">Next random →</button>
        </div>
        ${p ? `
        <div class="flash-card">
          <div class="fc-meta"><span class="diff ${p.diff}">${p.diff}</span><span>Week ${p.week}</span>${ui.reviewStep ? `<span>· ${esc(p.topic)}</span>` : ""}${state.star[p.id] ? "<span>★</span>" : ""}</div>
          <h2>${esc(label(p))}</h2>
          <p class="task" style="margin:0"><b>Task</b>${md(p.task)}</p>
          <div class="fc-steps">
            <a class="btn" href="#p/${p.id}/try">Solve it here</a>
            <a class="btn" href="${p.url}" target="_blank" rel="noopener">Open on LeetCode ↗</a>
            <button class="btn" data-timer="${p.id}">⏱ Start ${minutes(p)} min</button>
            ${ui.reviewStep < 1 ? `<button class="btn primary" id="rv-hint">Show key idea</button>` : ""}
            ${ui.reviewStep < 2 ? `<button class="btn ${ui.reviewStep === 1 ? "primary" : ""}" id="rv-sol">Show solution</button>` : ""}
          </div>
          ${ui.reviewStep >= 1 ? `<div class="idea"><span class="lbl">Key idea</span><span>${md(p.idea)}</span></div>` : ""}
          ${ui.reviewStep >= 2 ? `<div class="plan"><b class="mini-label">Plan</b><ol>${p.plan.map((s) => `<li>${md(s)}</li>`).join("")}</ol></div>${solutionHTML(p)}${trapsHTML(p)}` : ""}
          <div class="fc-steps">
            ${window.PYDSA_COACH && window.PYDSA_COACH.isDue(p.id) ? `<button class="btn primary" id="rv-again">✓ I solved it again</button>` : ""}
            <button class="btn" data-done="${p.id}">${state.done[p.id] ? "✓ Solved" : "Mark solved"}</button>
            <button class="btn" data-star="${p.id}">${state.star[p.id] ? "★ Starred" : "☆ Star for later"}</button>
            <a class="btn ghost" href="#p/${p.id}">Open in roadmap</a>
          </div>
        </div>` : `<div class="flash-card empty">Nothing in this pool. Pick another one above.</div>`}
        <div class="review-stats">${reviewPool().length} problem${reviewPool().length === 1 ? "" : "s"} in this pool.</div>
      </div>`;
  }

  const RENDER = { roadmap: renderRoadmap, patterns: renderPatterns, visuals: renderVisuals, review: renderReview, group: () => GROUP && GROUP.render() };

  /* =======================================================================
     TIMER
     ======================================================================= */
  const timer = { end: 0, remaining: 0, running: false, iv: null, label: "", mins: 25 };
  function fmt(sec) {
    const neg = sec < 0; sec = Math.abs(sec);
    return (neg ? "+" : "") + String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  }
  function tick() {
    const left = timer.running ? Math.round((timer.end - Date.now()) / 1000) : timer.remaining;
    const box = $("#timer");
    $("#timer-time").textContent = fmt(left);
    box.classList.toggle("warn", left <= 120 && left > 0);
    box.classList.toggle("over", left <= 0);
    if (left <= 0 && timer.running && !timer.rung) { timer.rung = true; toast("⏱ Time's up! Look at the key idea, then finish it."); }
  }
  function startTimer(lbl, mins = 25) {
    Object.assign(timer, { label: lbl, mins, end: Date.now() + mins * 60000, running: true, rung: false });
    $("#timer-label").textContent = lbl; $("#timer").hidden = false; $("#timer-pause").textContent = "Pause";
    clearInterval(timer.iv); timer.iv = setInterval(tick, 1000); tick();
  }
  $("#timer-pause").addEventListener("click", () => {
    if (timer.running) { timer.remaining = Math.round((timer.end - Date.now()) / 1000); timer.running = false; $("#timer-pause").textContent = "Resume"; }
    else { timer.end = Date.now() + timer.remaining * 1000; timer.running = true; $("#timer-pause").textContent = "Pause"; clearInterval(timer.iv); timer.iv = setInterval(tick, 1000); }
    tick();
  });
  $("#timer-reset").addEventListener("click", () => startTimer(timer.label, timer.mins));
  $("#timer-close").addEventListener("click", () => { clearInterval(timer.iv); timer.running = false; $("#timer").hidden = true; });

  /* =======================================================================
     EVENTS (delegated)
     ======================================================================= */
  const showRow = (id) => { if (!$("#view-roadmap").hidden) { if (matches(BY_ID[id])) rerenderProblem(id); else renderProblemLists(); } if (!$("#view-review").hidden) renderReview(); };
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-coach],[data-done],[data-star],[data-toggle],[data-f],[data-cb],[data-copy],[data-reveal],[data-hint],[data-timer],[data-ptab],[data-weekdone],[data-revpick],[data-revstart],[data-revclear],#collapse-all,#clear-filters,#rv-next,#rv-hint,#rv-sol,#rv-again");
    if (!t) return;

    if (t.dataset.ptab) {
      ui.ptab[t.dataset.pid] = t.dataset.ptab;
      rerenderProblem(t.dataset.pid);
      const nb = document.getElementById(`tab-${t.dataset.pid}-${t.dataset.ptab}`);
      if (nb && e.detail === 0) nb.focus(); // keyboard activation: keep focus on the tab
      return;
    }
    if (t.dataset.coach) {
      e.stopPropagation();
      if (window.PYDSA_COACH) window.PYDSA_COACH.open(BY_ID[t.dataset.coach]);
      else toast("The coach couldn't load. Check your connection and reload.");
      return;
    }
    if (t.dataset.done) { e.stopPropagation(); const id = t.dataset.done; setDone(id, !state.done[id]); showRow(id); return; }
    if (t.dataset.star) {
      e.stopPropagation();
      const id = t.dataset.star;
      if (state.star[id]) delete state.star[id]; else state.star[id] = 1;
      save();
      const row = document.getElementById("prob-" + id), b = row && $(".star", row);       // keep an open panel as it is
      if (b && matches(BY_ID[id])) { const on = !!state.star[id]; b.classList.toggle("on", on); b.textContent = on ? "★" : "☆"; b.setAttribute("aria-pressed", on); if (!$("#view-review").hidden) renderReview(); }
      else showRow(id);
      return;
    }
    if (t.dataset.weekdone) {
      const w = WEEKS.find((x) => x.n === +t.dataset.weekdone), now = w.problems.filter((p) => !state.done[p.id]).map((p) => p.id);
      now.forEach((id) => (state.done[id] = 1)); save(); renderProblemLists();      // 1: solved some time ago, no date
      toast(`Week ${w.n} marked as solved ✓`, { label: "Undo", fn: () => { now.forEach((id) => delete state.done[id]); save(); renderProblemLists(); } });
      return;
    }
    if (t.dataset.revpick) { state.rev[t.dataset.revpick] = { pick: t.dataset.pid, at: Date.now() }; save(); rerenderProblem(t.dataset.revpick); return; }
    if (t.dataset.revclear) { delete state.rev[t.dataset.revclear]; save(); rerenderProblem(t.dataset.revclear); return; }
    if (t.dataset.revstart) {
      const p = BY_ID[state.rev[t.dataset.revstart].pick], old = LAB.savedCode(p);
      LAB.store.set(LAB.tryKey(p.id), null);
      ui.ptab[p.id] = "try"; ui.open.add(p.id);
      startTimer(label(p), minutes(p));
      location.hash = `#p/${p.id}/try`;
      toast("Empty editor. No peeking at the Solution tab!", old ? { label: "Keep my old code", fn: () => { LAB.store.set(LAB.tryKey(p.id), old); rerenderProblem(p.id); } } : null);
      return;
    }
    if (t.dataset.toggle) {
      if (e.target.closest("a")) return;
      const id = t.dataset.toggle, key = e.detail === 0;
      if (ui.open.has(id)) ui.open.delete(id); else ui.open.add(id);
      rerenderProblem(id);
      if (key) { const b = $(`#prob-${CSS.escape(id)} .p-title`); if (b) b.focus(); }
      return;
    }
    if (t.dataset.f) {
      const g = t.dataset.f, v = t.dataset.v;
      if (g === "diff") { if (ui.diff.has(v)) ui.diff.delete(v); else ui.diff.add(v); }
      else ui[g] = ui[g] === v && v !== "all" ? "all" : v;
      renderRoadmapFilters(); renderProblemLists();
      return;
    }
    if (t.dataset.cb && t.tagName === "BUTTON") {
      const id = t.dataset.cb, i = t.dataset.i;
      $$(`[data-cb="${id}"]`).forEach((b) => { if (b.tagName === "BUTTON") b.classList.toggle("on", b.dataset.i === i); else b.hidden = b.dataset.i !== i; });
      return;
    }
    if (t.dataset.copy) {
      const pre = $(`#${t.dataset.copy} pre:not([hidden])`);
      copyText(pre.textContent).then(() => toast("Copied to clipboard"), () => toast("Copy failed"));
      return;
    }
    if (t.dataset.hint) {                       // only the key idea; the open tab stays as it is
      e.stopPropagation(); ui.hinted.add(t.dataset.hint);
      const box = t.closest(".idea"); box.classList.remove("locked"); $("[aria-hidden]", box).removeAttribute("aria-hidden"); t.remove();
      return;
    }
    if (t.dataset.reveal) {
      e.stopPropagation();
      ui.revealed.add(t.dataset.reveal); if (!ui.ptab[t.dataset.reveal]) ui.ptab[t.dataset.reveal] = "solution"; rerenderProblem(t.dataset.reveal);
      return;
    }
    if (t.dataset.timer) { e.stopPropagation(); const p = BY_ID[t.dataset.timer]; startTimer(label(p), minutes(p)); return; }
    if (t.id === "collapse-all") { ui.open.clear(); renderProblemLists(); return; }
    if (t.id === "clear-filters") { ui.query = ""; $("#search").value = ""; ui.diff.clear(); ui.topic = "all"; ui.status = "all"; renderRoadmapFilters(); renderProblemLists(); return; }
    if (t.id === "rv-next") { pickRandom(); renderReview(); return; }
    if (t.id === "rv-hint") { ui.reviewStep = 1; renderReview(); return; }
    if (t.id === "rv-sol") { ui.reviewStep = 2; renderReview(); return; }
    if (t.id === "rv-again") { again(ui.reviewId); pickRandom(); renderReview(); }
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "topic") { ui.topic = e.target.value; renderProblemLists(); }
    if (e.target.id === "practice-toggle") {
      state.practice = e.target.checked; save(); ui.revealed.clear(); ui.hinted.clear(); renderProblemLists();
      toast(state.practice ? "Practice mode on: solutions hidden" : "Practice mode off");
    }
    if (e.target.id === "pool") { ui.reviewPool = e.target.value; pickRandom(); renderReview(); }
  });

  let noteTimer;
  document.addEventListener("input", (e) => {
    if (e.target.dataset && e.target.dataset.note) {
      const id = e.target.dataset.note, v = e.target.value;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => { if (v.trim()) state.notes[id] = v; else delete state.notes[id]; save(); }, 300);
    }
  });

  // search
  const search = $("#search");
  search.addEventListener("input", () => {
    ui.query = search.value.trim();
    if ($("#view-roadmap").hidden) location.hash = "#roadmap";
    renderProblemLists();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); search.focus(); }
    if (e.key === "Escape" && document.activeElement === search) { search.value = ""; ui.query = ""; renderProblemLists(); search.blur(); }
  });

  // theme
  $("#theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("pydsa.theme", next); } catch (e) { /* private mode */ }
  });

  // export / import / reset
  const codeKeys = () => { try { return Object.keys(localStorage).filter((k) => k.startsWith("pydsa.try.")); } catch (e) { return []; } };
  $("#export-btn").addEventListener("click", () => {
    const code = Object.fromEntries(codeKeys().map((k) => [k.slice(10), localStorage.getItem(k)]));
    const solves = window.PYDSA_COACH ? window.PYDSA_COACH.solves() : {};
    const blob = new Blob([JSON.stringify({ ...state, code, solves }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "python-dsa-progress.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("#import-file").addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then((txt) => {
      try {
        const d = JSON.parse(txt), known = (o) => Object.fromEntries(Object.entries(o).filter(([id]) => BY_ID[id]));
        if (!d || !["done", "star", "notes"].some((k) => d[k] && typeof d[k] === "object")) throw new Error("not an export");
        ["done", "star", "notes", "rev"].forEach((k) => { if (d[k] && typeof d[k] === "object") state[k] = known(d[k]); });
        Object.entries(d.code && typeof d.code === "object" ? d.code : {}).forEach(([id, c]) => { if (BY_ID[id] && typeof c === "string") LAB.store.set(LAB.tryKey(id), c); });
        if (window.PYDSA_COACH && d.solves && typeof d.solves === "object") window.PYDSA_COACH.mergeSolves(d.solves);
        save(); Object.keys(rendered).forEach((k) => delete rendered[k]); route(); updateProgress(); toast("Progress imported");
      } catch (err) { toast("That file isn't an export from this site"); }
    });
    e.target.value = "";
  });
  $("#reset-btn").addEventListener("click", () => {
    if (!confirm("Reset all progress, stars, notes and your code? This can't be undone (export first if unsure).")) return;
    state.done = {}; state.star = {}; state.notes = {}; state.rev = {}; save(); codeKeys().forEach((k) => localStorage.removeItem(k)); if (window.PYDSA_COACH) window.PYDSA_COACH.clearSolves();
    Object.keys(rendered).forEach((k) => delete rendered[k]); route(); updateProgress(); toast("Progress reset");
  });

  /* ---------------- boot ---------------- */
  window.PYDSA_APP = {
    ALL, LC, WEEKS, state, save, BY_ID, PAT_BY_ID, VIZ_BY_ID, PAT2VIZ, toast, startTimer, minutes, label, solved, setDone, copyText,
    refresh() { updateProgress(); if (rendered.roadmap && !$(".ptab-panel[data-panel='try']")) renderProblemLists(); if (!$("#view-review").hidden) renderReview(); },
    // only the small coach counters of the rows
    refreshCoach(id) { const b = document.querySelector(`#prob-${CSS.escape(id)} .coach-btn`); if (b) b.outerHTML = coachBtn(BY_ID[id]); },
    isLocked: (p) => !!state.practice && !ui.revealed.has(p.id),
    openTab(id, tab) {
      ui.open.add(id); ui.ptab[id] = tab;
      if (location.hash !== `#p/${id}/${tab}`) location.hash = `#p/${id}/${tab}`; else route();
    },
  };
  // keep sticky offsets right when the top bar wraps onto two lines
  const setTbh = () => {
    const tb = $(".topbar");
    document.documentElement.style.setProperty("--tbh", (getComputedStyle(tb).position === "sticky" ? tb.offsetHeight : 0) + "px");
  };
  setTbh(); window.addEventListener("resize", setTbh);
  if (window.ResizeObserver) new ResizeObserver(setTbh).observe($(".topbar"));
  if (GROUP) GROUP.boot();
  // arrow keys move between a problem's tabs
  document.addEventListener("keydown", (e) => {
    const tb = e.target.closest && e.target.closest('[role="tab"][data-ptab]');
    if (!tb || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const all = Array.from(tb.parentElement.querySelectorAll('[role="tab"]'));
    const i = all.indexOf(tb);
    const j = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + all.length) % all.length;
    e.preventDefault();
    const pid = tb.dataset.pid, k = all[j].dataset.ptab;
    ui.ptab[pid] = k; rerenderProblem(pid);
    const nb = document.getElementById(`tab-${pid}-${k}`); if (nb) nb.focus();
  });
  window.addEventListener("hashchange", route);
  route();
  updateProgress();
})();
