/* =========================================================================
   A problem's working tabs: ▶ Visualize, Try it, Examples.
   Also here: the Python highlighter, the code editor and the plain-words
   help for Python errors (the coach uses them too).
   ========================================================================= */
(function () {
  "use strict";
  const PY = window.PYDSA_PY, VIZ = window.PYDSA_VIZ;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const md = (s) => esc(s).replace(/`([^`]+)`/g, (m, c) => `<code>${c.replace(/\*/g, "&#42;")}</code>`).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  const $ = (s, r) => r.querySelector(s), $$ = (s, r) => Array.from(r.querySelectorAll(s));
  const mem = new Map();        // what the browser didn't let us save (private window, full): kept until the page closes
  const store = {
    get(k) { if (mem.has(k)) return mem.get(k); try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); mem.delete(k); } catch (e) { v === null ? mem.delete(k) : mem.set(k, v); } },
  };

  /* ---------------- Python highlighting ---------------- */
  const KW = new Set("False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield".split(" "));
  const FN = new Set("abs all any bin bool chr dict divmod enumerate filter float frozenset int isinstance iter len list map max min next ord pow print range repr reversed round set sorted str sum super tuple type zip".split(" "));
  const TY = new Set("self cls List Dict Set Tuple Optional Deque Counter defaultdict deque OrderedDict ListNode TreeNode Node heapq bisect math itertools functools collections random string".split(" "));
  const TOK = /(#[^\n]*)|([rRbBfFuU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?))|(@[\w.]+)|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b)|([A-Za-z_]\w*)/g;
  function highlight(code) {
    let out = "", last = 0, m, prev = "";
    const span = (c, t) => t.split("\n").map((x) => `<span class="t-${c}">${esc(x)}</span>`).join("\n");
    TOK.lastIndex = 0;
    while ((m = TOK.exec(code))) {
      out += esc(code.slice(last, m.index));
      const [t, com, str, dec, num, word] = m;
      if (com) out += span("com", t);
      else if (str) out += span("str", t);
      else if (dec) out += span("id", t);
      else if (num) out += span("num", t);
      else if (word) {
        const paren = code[TOK.lastIndex] === "(";
        if (prev === "def" || prev === "class") out += span("def", t);
        else if (KW.has(t)) out += span("kw", t);
        else if (TY.has(t)) out += span("id", t);
        else if (paren || FN.has(t)) out += span("fn", t);
        else out += esc(t);
        prev = t;
      }
      last = TOK.lastIndex;
    }
    return out + esc(code.slice(last));
  }
  window.PYDSA_highlight = highlight;

  /* ---------------- values as Python text ---------------- */
  function val(v) {
    if (v === null || v === undefined) return "None";
    if (v === true) return "True";
    if (v === false) return "False";
    if (typeof v === "string") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(val).join(", ") + "]";
    return typeof v === "object" ? JSON.stringify(v) : String(v);
  }
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const isDesign = (p) => /^class /.test(p.sig);
  const paramName = (p, i) => (p.params[i] === "@pos" ? "pos" : p.params[i]);
  function argsText(p, args, n = 220) {
    if (isDesign(p)) return cut(args[0].map((f, i) => `${f}(${args[1][i].map(val).join(", ")})`).join("  →  "), n);
    const per = Math.max(40, Math.floor(n / args.length));
    return args.map((a, i) => `${paramName(p, i)} = ${cut(val(a), per)}`).join(", ");
  }
  function resultText(p, out, args, n = 200) {
    if (isDesign(p) && Array.isArray(out)) return cut("[" + out.map(val).join(", ") + "]", n);
    return cut(val(out), n);
  }

  /* ---------------- per-problem data (examples, tests, traces) ---------------- */
  const waiting = {};
  function data(id) {
    if (window.PYDSA_DATA && window.PYDSA_DATA[id]) return Promise.resolve(window.PYDSA_DATA[id]);
    return waiting[id] || (waiting[id] = new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = `assets/data/${id}.js`;
      s.onload = () => (window.PYDSA_DATA && window.PYDSA_DATA[id] ? ok(window.PYDSA_DATA[id]) : no(new Error("empty")));
      s.onerror = () => { delete waiting[id]; s.remove(); no(new Error("load")); };
      document.head.appendChild(s);
    }));
  }
  const loading = (el, t = "Loading…") => { el.innerHTML = `<div class="lab-loading"><span class="spin"></span><span>${esc(t)}</span></div>`; };
  const loadFail = (el, again) => { el.innerHTML = `<div class="lab-err">Couldn't load this problem's data. Check your connection. <button class="btn small">Try again</button></div>`; $("button", el).onclick = again; };

  /* ---------------- Python errors in plain words ---------------- */
  function errorHelp(e, p) {
    const t = e.type, m = e.msg || "";
    const grid = p && !isDesign(p) && /\(\w+:(str|int)\[\]\[\]/.test(p.sig.replace(/\s/g, "")) && /grid|matrix|image/i.test(p.sig + " " + p.task);
    if (t === "IndentationError" || t === "TabError") return "The spaces at the start of this line don't match the lines around it. Use 4 spaces per level, and put something inside every `if`, `for` and `def`.";
    if (t === "SyntaxError") {
      if (/expected ':'/.test(m)) return "A `:` is missing at the end of the line.";
      if (/never closed|unmatched|does not match/.test(m)) return "Count the brackets: every `(`, `[` and `{` needs its partner.";
      if (/Maybe you meant '=='|cannot assign/.test(m)) return "Use `==` to compare and `=` to store a value.";
      if (/unterminated/.test(m)) return "A quote is missing at the end of a text.";
      if (/invalid (non-printable )?character/.test(m)) return "Python doesn't know this character. It often comes from copied text. Delete it and type it again.";
      return "Python can't read this line. Look for a missing `:` or bracket here or on the line above.";
    }
    if (t === "WrongKind") return /in a circle/.test(m) ? "Some node still points back to an older one. Set the last `next` (or the child) to `None`." : /more than once/.test(m) ? "Keep a dict from each old node to its copy, and look there before you make a new one." : "";
    if (t === "ModuleNotFoundError" || t === "ImportError") return "LeetCode has Python's standard library, `sortedcontainers` and `numpy`, and so does this page. Check the spelling.";
    if (t === "NameError" && /'(true|false|null)'/.test(m)) return "Python writes `True`, `False` and `None`.";
    if (t === "NameError" && /'Sorted(List|Dict|Set)'/.test(m)) return "Import it first: `from sortedcontainers import SortedList`.";
    if (t === "EOFError" || (t === "OSError" && /I\/O/.test(m))) return "Nobody can type anything here. The input comes in as the arguments of your function, so you don't need `input()`.";
    if (t === "NameError") return /cannot access free|free variable/.test(m) ? "This name gets its value later in the outer function. Set it before you call this one." : "This name doesn't exist here. Check the spelling, and that it gets a value before you use it. Methods of the class need `self.` in front.";
    if (t === "UnboundLocalError") return "You change this name inside the function, so Python treats it as a new local one. In a nested function, add `nonlocal name` (or keep the value in a list or as `self.name`).";
    if (t === "IndexError") return /pop from/.test(m) ? "You take something out of an empty list. Check `if stack:` first." : grid ? "You read a cell outside the grid. Check that the row and the column are inside BEFORE you look at the cell." : "You read past the end. Check where the loop stops and what happens with an empty input.";
    if (t === "KeyError") return "This key isn't in the dict. Check `if key in d` first, use `d.get(key, 0)`, or a `defaultdict`.";
    if (t === "AttributeError") return /'NoneType'/.test(m) ? "You follow a pointer that is `None`. Check it first, for example `while cur:` or `if node:`." : "This kind of object has no such method or attribute. Check the spelling and what type the variable is.";
    if (t === "TypeError") {
      if (/'NoneType'/.test(m)) return "Something is `None` here. Did a function forget to `return`? Note that `list.sort()` and `list.append()` return `None`.";
      if (/unhashable/.test(m)) return "Lists, dicts and sets can't be keys. Use `tuple(…)` or a string instead.";
      if (/positional argument/.test(m)) return "The number of arguments doesn't fit. Is `self` missing in the `def` line?";
      if (/not subscriptable|not iterable/.test(m)) return "You use `[…]` or a loop on something that isn't a list. Check the type of the variable.";
      if (/not supported between/.test(m)) return "These two types can't be compared. In a heap, add a counter as a tie-breaker: `(value, i, node)`.";
      return "The types don't fit together here. Print the values to see what they are.";
    }
    if (t === "RecursionError") return "The function calls itself too often. Check the stopping case, and that every call gets a smaller problem.";
    if (t === "ZeroDivisionError") return "You divide by 0. Check for that case first.";
    if (t === "ValueError") return /not in list/.test(m) ? "`.index()` or `.remove()` didn't find the value. Check `if x in …` first." : /unpack/.test(m) ? "The number of names on the left doesn't match the number of values." : /max\(\)|min\(\)/.test(m) ? "`max()` and `min()` fail on an empty list. Use `default=…` or check first." : "The value isn't allowed here.";
    if (t === "RuntimeError" && /changed size/.test(m)) return "You add or remove items while looping over the same dict or set. Loop over `list(d)` instead.";
    if (t === "MemoryError") return "The program ran out of memory. Something keeps growing.";
    return "";
  }
  // bare: "Wrong kind of answer" already stands in the line above
  const errorHTML = (e, p, bare) => e.type === "Missing" ? `<div class="lab-note">${esc(e.msg)}</div>` : `<div class="lab-err">${bare && e.type === "WrongKind" ? esc(e.msg.replace(/^./, (c) => c.toUpperCase())) : `<b>${e.type === "WrongKind" ? "Wrong kind of answer" : esc(e.type)}</b>${e.line ? ` on line ${e.line}` : ""}: ${esc(e.msg)}`}${errorHelp(e, p) ? `<small>${md(errorHelp(e, p))}</small>` : ""}</div>`;

  /* ---------------- code editor ---------------- */
  // Phones type curly quotes and long dashes, and text copied from a document brings special spaces and tabs.
  // Python can't read any of them, so they become the plain characters.
  const ODD = /[\u2018-\u201f\u00a0\u2000-\u200d\u2010-\u2015\u2026\u202f\u205f\u2060\u2212\u3000\ufeff]|^ *\t/m;
  const tidy = (t) => !ODD.test(t) ? t : t.replace(/[\u201c-\u201f]/g, '"').replace(/[\u2018-\u201b]/g, "'").replace(/[\u200b-\u200d\u2060\ufeff]/g, "").replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, " ")
    .replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\u2026/g, "...").replace(/^[ \t]*\t[ \t]*/gm, (s) => " ".repeat([...s].reduce((n, c) => (c === "\t" ? n - (n % 4) + 4 : n + 1), 0)));
  function editor(host, o) {
    host.innerHTML = `
      <div class="ed">
        <div class="ed-keys"><button type="button" data-ed="in" title="Indent">⇥ Indent</button><button type="button" data-ed="out" title="Unindent">⇤ Back</button><button type="button" data-ed="undo" title="Undo">↶ Undo</button></div>
        <div class="ed-scroll"><div class="ed-gut" aria-hidden="true"></div>
          <div class="ed-main"><pre class="py" aria-hidden="true"><code></code></pre>
          <textarea spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" wrap="off" aria-label="${esc(o.label || "Your Python code")}" ${o.tip ? `aria-describedby="${o.tip}"` : ""}></textarea></div></div>
      </div>`;
    const ta = $("textarea", host), code = $("code", host), gut = $(".ed-gut", host);
    let bad = 0, leave = false;
    const paint = () => {
      const v = ta.value, n = v.split("\n").length;
      code.innerHTML = highlight(v) + "\n ";
      gut.innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i + 1 === bad ? "bad" : ""}">${i + 1}</span>`).join("");
    };
    const put = (t) => { if (!document.execCommand || !document.execCommand("insertText", false, t)) { ta.setRangeText(t, ta.selectionStart, ta.selectionEnd, "end"); changed(); } };
    const del = () => { if (!document.execCommand || !document.execCommand("delete")) { ta.setRangeText("", ta.selectionStart, ta.selectionEnd, "end"); changed(); } };
    const changed = () => { bad = 0; paint(); if (o.onChange) o.onChange(ta.value); };
    // change whole lines of the selection
    const lines = (fn) => {
      const v = ta.value, a = v.lastIndexOf("\n", ta.selectionStart - 1) + 1, e0 = ta.selectionEnd > ta.selectionStart && v[ta.selectionEnd - 1] === "\n" ? ta.selectionEnd - 1 : ta.selectionEnd;
      const b = v.indexOf("\n", e0) < 0 ? v.length : v.indexOf("\n", e0), was = v.slice(a, b), now = fn(was.split("\n")).join("\n");
      if (was === now) return;
      const one = !was.includes("\n") && ta.selectionStart === ta.selectionEnd, at = ta.selectionStart + now.length - was.length;
      ta.setSelectionRange(a, b); put(now);
      one ? ta.setSelectionRange(Math.max(a, at), Math.max(a, at)) : ta.setSelectionRange(a, a + now.length);
    };
    const indent = () => {
      if (ta.selectionStart !== ta.selectionEnd && ta.value.slice(ta.selectionStart, ta.selectionEnd).includes("\n")) { lines((ls) => ls.map((l) => (l ? "    " + l : l))); return; }
      const col = ta.selectionStart - (ta.value.lastIndexOf("\n", ta.selectionStart - 1) + 1); put(" ".repeat(4 - (col % 4)));
    };
    const dedent = () => lines((ls) => ls.map((l) => l.replace(/^ {1,4}/, "")));
    ta.addEventListener("beforeinput", (e) => { if (e.data && e.cancelable && !e.isComposing && ODD.test(e.data)) { e.preventDefault(); put(tidy(e.data)); } });
    // what the browser didn't announce (or didn't let us change) is put right afterwards
    const typed = (e) => {
      if (!e.isComposing && ODD.test(ta.value)) { const at = tidy(ta.value.slice(0, ta.selectionStart)).length; ta.value = tidy(ta.value); ta.setSelectionRange(at, at); }
      changed();
    };
    ta.addEventListener("input", typed);
    ta.addEventListener("compositionend", typed);
    ta.addEventListener("blur", () => (leave = false));
    ta.addEventListener("keydown", (e) => {
      const mod = e.ctrlKey || e.metaKey, v = ta.value, s = ta.selectionStart, line0 = v.lastIndexOf("\n", s - 1) + 1, before = v.slice(line0, s);
      if (e.key === "Escape") { leave = true; return; }
      if (e.key === "Tab" && !leave && !mod && !e.altKey) { e.preventDefault(); e.shiftKey ? dedent() : indent(); return; }
      if (e.key === "Enter" && mod) { e.preventDefault(); if (o.onRun) o.onRun(e.shiftKey); return; }
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        let ind = before.match(/^ */)[0].length; const bare = before.replace(/#.*$/, "").trim();
        if (/[:([{]$/.test(bare)) ind += 4; else if (/^(return|break|continue|pass|raise)\b/.test(bare)) ind = Math.max(0, ind - 4);
        put("\n" + " ".repeat(ind));
      } else if (e.key === "Backspace" && !mod && s === ta.selectionEnd && before && /^ +$/.test(before)) {
        e.preventDefault(); ta.setSelectionRange(s - (before.length % 4 || 4), s); del();
      } else if (e.key === "/" && mod) {
        e.preventDefault();
        lines((ls) => { const on = ls.filter((l) => l.trim()).every((l) => /^\s*#/.test(l)); return ls.map((l) => (!l.trim() ? l : on ? l.replace(/^(\s*)# ?/, "$1") : l.replace(/^(\s*)/, "$1# "))); });
      }
      leave = false;
    });
    $(".ed-keys", host).addEventListener("mousedown", (e) => e.preventDefault());
    $(".ed-keys", host).addEventListener("click", (e) => { const b = e.target.closest("[data-ed]"); if (!b) return; ta.focus(); b.dataset.ed === "in" ? indent() : b.dataset.ed === "out" ? dedent() : document.execCommand && document.execCommand("undo"); });
    ta.value = tidy(o.value || ""); paint();
    return {
      get: () => ta.value,
      set(v) { ta.focus(); ta.select(); put(v); if (ta.value !== v) { ta.value = v; changed(); } ta.setSelectionRange(v.length, v.length); },
      load(v) { ta.value = tidy(v); bad = 0; paint(); },
      mark(line) { bad = line || 0; paint(); if (line) { const b = $(".bad", gut); if (b && b.scrollIntoView) b.scrollIntoView({ block: "nearest" }); } },
      focus: () => ta.focus(), ta,
    };
  }

  /* ---------------- input picker (examples or your own) ---------------- */
  // onPick(args, label, want) runs when an input is chosen
  function inputPicker(el, p, shows, o) {
    const types = p.sig.replace(/\s/g, "").match(/\((.*)\)/);
    const names = isDesign(p) ? ["methods", "arguments"] : p.params.map((_, i) => paramName(p, i));
    const first = shows[0].args;
    let cur = o.start || 0;
    el.innerHTML = `
      <div class="lab-inputs" role="group" aria-label="Input"><span class="mini-label">Input</span>${shows.map((s, i) => `<button class="lab-chip" data-in="${i}">${esc(s.label)}</button>`).join("")}<button class="lab-chip" data-in="own">Your own…</button></div>
      <p class="lab-args"></p>
      <form class="lab-own" hidden>${names.map((n, i) => `<label><code>${esc(n)}</code><input name="a${i}" value="${esc(val(first[i]))}" autocomplete="off" spellcheck="false" autocapitalize="off"></label>`).join("")}
        <div class="lab-actions"><button class="btn small primary" type="submit">${esc(o.go || "Use this input")}</button><span class="lab-own-msg" role="status"></span></div></form>`;
    const form = $("form", el), line = $(".lab-args", el);
    const mark = (k) => $$("[data-in]", el).forEach((b) => b.classList.toggle("on", b.dataset.in === String(k)));
    const pick = (i, quiet) => { cur = i; form.hidden = true; mark(i); line.hidden = false; line.innerHTML = `<code>${esc(argsText(p, shows[i].args))}</code>`; o.onPick(shows[i].args, shows[i].label, shows[i].out, quiet); };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-in]"); if (!b) return;
      if (b.dataset.in === "own") { mark("own"); form.hidden = false; line.hidden = true; $("input", form).focus(); PY.boot().catch(() => {}); } else pick(+b.dataset.in);
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const msg = $(".lab-own-msg", el), texts = names.map((_, i) => tidy(form["a" + i].value));
      msg.className = "lab-own-msg"; msg.textContent = PY.state === "ready" ? "" : "Starting Python…";
      PY.ask({ kind: "args", sig: p.sig, texts, limit: o.limit || 1500 }).then((r) => {
        if (r.bad) { msg.classList.add("bad"); msg.innerHTML = md(r.bad); return; }
        msg.textContent = ""; cur = "own";
        o.onPick(r.args, "Your own input");
      }, (err) => { msg.classList.add("bad"); msg.textContent = failText(err); });
    });
    pick(cur, true);
    return { get index() { return cur; }, types };
  }
  const failText = (e) => (e.crash && /call stack/i.test(e.message) ? "Too many calls inside each other: the recursion never stops, or goes too deep. Check the stopping case." : e.timeout ? `Stopped after ${e.seconds} seconds.` : e.stopped ? "Stopped." : e.message || "Something went wrong.");

  /* ---------------- ▶ Visualize ---------------- */
  function mountViz(el, p) {
    loading(el);
    data(p.id).then((d) => {
      let si = 0, args = d.shows[0].args, label = d.shows[0].label, own = false, player = null, turn = 0;
      el.innerHTML = `
        ${p.sols.length > 1 ? `<div class="lab-inputs" role="group" aria-label="Solution"><span class="mini-label">Solution</span>${p.sols.map((s, i) => `<button class="lab-chip" data-sol="${i}">${esc(s.label)}</button>`).join("")}</div>` : ""}
        <div class="vz-in"></div>
        <div class="vz-play"></div>
        <p class="lab-explain">Click a line of code to jump to the next time it runs. Keys: ← → step, space plays.</p>`;
      const box = $(".vz-play", el), marks = () => $$("[data-sol]", el).forEach((b) => b.classList.toggle("on", +b.dataset.sol === si));
      const put = (tr, code) => { if (player) player.destroy(); player = VIZ.mountPlayer(box, { code, trace: tr, show: (o) => resultText(p, o, args) }); };
      const show = () => {
        marks();
        const s = p.sols[si], mine = ++turn;
        if (!own) { const k = d.shows.findIndex((x) => x.label === label); put(d.traces[si][k < 0 ? 0 : k], s.code); return; }
        if (player) { player.destroy(); player = null; }
        loading(box, PY.state === "ready" ? "Running your input…" : "Starting Python for your own input. The first time takes a few seconds…");
        const off = PY.on((st, t) => { const x = $(".lab-loading span:last-child", box); if (x && t) x.textContent = t; });
        PY.ask({ kind: "trace", code: s.code, sig: p.sig, args, notes: d.notes[si], view: s.view, max: 600 }, { ms: 15000 }).then((tr) => {
          off(); if (mine !== turn) return;
          if (tr.load || tr.bad) { box.innerHTML = `<div class="lab-err">${esc(tr.bad || tr.load.msg)}</div>`; return; }
          if (tr.error) { box.innerHTML = `<div class="lab-note">The solution doesn't expect this input (${esc(tr.error.type)}: ${esc(tr.error.msg)}). Keep to the rules of the problem, for example a sorted list where it asks for one.</div><div class="vz-err"></div>`; const b2 = $(".vz-err", box); VIZ.mountPlayer(b2, { code: s.code, trace: tr }); return; }
          put(tr, s.code);
        }, (e) => { off(); if (mine === turn) box.innerHTML = `<div class="lab-err">${esc(failText(e))}</div>`; });
      };
      inputPicker($(".vz-in", el), p, d.shows, { go: "▶ Visualize", onPick(a, l, w, quiet) { args = a; label = l; own = l === "Your own input"; if (!quiet) show(); } });
      el.addEventListener("click", (e) => { const b = e.target.closest("[data-sol]"); if (b) { si = +b.dataset.sol; show(); } });
      show();
    }).catch(() => loadFail(el, () => mountViz(el, p)));
  }

  /* ---------------- Examples ---------------- */
  function mountExamples(el, p) {
    loading(el);
    data(p.id).then((d) => {
      const design = isDesign(p);
      const io = (e) => design
        ? `<div class="vt-wrap"><table class="cmp-table ex-ops"><thead><tr><th>Call</th><th>Returns</th></tr></thead><tbody>${e.args[0].map((f, i) => `<tr><td><code>${esc(`${f}(${e.args[1][i].map(val).join(", ")})`)}</code></td><td>${e.out[i] === null ? "–" : `<code>${esc(val(e.out[i]))}</code>`}</td></tr>`).join("")}</tbody></table></div>`
        : `<dl class="ex-io">${e.args.map((a, i) => `<dt>${esc(paramName(p, i))}</dt><dd><code>${esc(cut(val(a), 260))}</code></dd>`).join("")}<dt class="o">answer</dt><dd class="o"><code>${esc(cut(val(e.out), 260))}</code></dd></dl>`;
      el.innerHTML = `
        <div class="ex-grid">${d.ex.map((e, i) => `<section class="ex-card"><h4>Example ${i + 1}</h4>${io(e)}${e.why ? `<p class="ex-why">${md(e.why)}</p>` : ""}${d.pics[i] ? `<div class="ex-pic dv-pic" data-pic="${i}"></div>` : ""}</section>`).join("")}</div>
        ${p.note ? `<div class="lab-note">${md(p.note)}</div>` : ""}
        <h4 class="ex-h">Awkward inputs worth testing</h4>
        <div class="vt-wrap"><table class="cmp-table ex-edge"><thead><tr><th>Case</th><th>Input</th><th>Answer</th></tr></thead><tbody>${d.edge.map((e) => `<tr><td>${esc(e.label)}</td><td><code>${esc(argsText(p, e.args, 160))}</code></td><td><code>${esc(resultText(p, e.out, e.args, 80))}</code></td></tr>`).join("")}</tbody></table></div>
        ${p.cmp !== "eq" && HOW[p.cmp] ? `<p class="lab-explain">${esc(HOW[p.cmp])}</p>` : ""}`;
      $$("[data-pic]", el).forEach((b) => { b.innerHTML = VIZ.draw(d.pics[+b.dataset.pic], 0); if (!$(".dv, .dv-chip", b)) b.remove(); });
    }).catch(() => loadFail(el, () => mountExamples(el, p)));
  }
  const HOW = {
    pair: "Any order of the two indexes is accepted.", set: "Any order is accepted.", groups: "The groups, and the items in a group, can be in any order.",
    pal: "If there are several longest ones, any of them is accepted.", window: "If there are several shortest ones, any of them is accepted.",
    "bst+": "Any valid binary search tree is accepted.", kclose: "The points can be in any order.", topo: "Any valid order is accepted.",
  };

  /* ---------------- Try it ---------------- */
  const tryKey = (id) => "pydsa.try." + id;
  const savedCode = (p) => { const v = store.get(tryKey(p.id)); return v && v.trim() && v.trim() !== p.starter.trim() ? v : null; };

  // everything a check needs
  const checkReq = (p, d, code) => ({ kind: "check", code, sig: p.sig, how: p.cmp, ref: p.sols[0].code, ex: d.ex.map((e) => ({ args: e.args, out: e.out })), edge: d.edge, gen: d.gen, big: d.big });
  function runCheck(p, code, onTell, ms = 8000) {
    let seen = [];
    return data(p.id).then((d) => PY.ask(checkReq(p, d, code), { ms, onTell(t) { if (t.tests) seen = t.tests; if (onTell) onTell(t); } }))
      .then((r) => { if (r.big && r.ok) r.speed = speedOf(r.big); return r; }, (e) => {
        const l = e.last, deep = e.crash && /call stack|recursion/i.test(e.message) && { type: "RecursionError", msg: "too many calls inside each other", line: null };
        if (deep && l) {
          if (l.stage === "big") return { ok: true, tests: seen, random: l.random, big: { ok: false, err: deep, ms: null, ref_ms: l.ref_ms, size: l.size }, speed: "deep" };
          return { ok: false, tests: seen, random: l.done || 0, fail: { label: l.label, args: l.args, want: l.want, err: deep, print: "" } };
        }
        if (!e.timeout || !l) throw e;
        // the worker was stopped: say where it hung
        if (l.stage === "big") return { ok: true, tests: seen, random: l.random, big: { ok: false, timeout: true, ms: null, ref_ms: l.ref_ms, size: l.size, seconds: e.seconds }, speed: "slow" };
        return { ok: false, tests: seen, random: l.done || 0, fail: { label: l.label, args: l.args, want: l.want, timeout: true, seconds: e.seconds, print: "" } };
      });
  }
  const speedOf = (b) => (!b.ok ? (b.err && b.err.type === "RecursionError" ? "deep" : "wrong") : b.ms > 500 && b.ms > b.ref_ms * 15 ? "slow" : "fine");
  const ms = (x) => (x >= 1000 ? (x / 1000).toFixed(1) + " s" : x >= 10 ? Math.round(x) + " ms" : x.toFixed(1) + " ms");

  // what a slow solution means on LeetCode
  const slowThere = (p) => (p.small ? `LeetCode's inputs are smaller here (${esc(p.small)}), so it can still pass there. In an interview, aim for ${esc(p.sols[0].time)}.` : "LeetCode can answer “Time Limit Exceeded” to that.");

  // verdict of a check as HTML
  function verdictHTML(p, r) {
    if (r.load) return `<div class="lab-verdict bad">Your code doesn't run yet.</div>${errorHTML(r.load, p)}`;
    const chips = r.tests && r.tests.length ? `<div class="tc-row">${r.tests.map((t) => `<span class="tc ${t.ok ? "ok" : "bad"}" title="${esc(argsText(p, t.args, 300))}">${t.ok ? "✓" : "✗"} ${esc(t.label)}</span>`).join("")}${r.random ? `<span class="tc ok">✓ ${r.random} random inputs</span>` : ""}</div>` : "";
    if (!r.ok) {
      const f = r.fail, none = "out" in f && f.out === null && f.want !== null, hint = "out" in f && !none && window.PYDSA_CHECK ? window.PYDSA_CHECK.diffHint(p, f.want, f.out, f.args) : "";
      const what = f.timeout ? "Endless loop?" : f.err ? (f.err.type === "WrongKind" ? "Wrong kind of answer" : "Your code crashed") : "Wrong answer";
      return `<div class="lab-verdict bad">✗ ${what} on ${/^Example|^a |^random/.test(f.label) ? esc(f.label.replace(/^random/, "a random")) : `“${esc(f.label)}”`}</div>
        <dl class="ex-io"><dt>input</dt><dd><code>${esc(argsText(p, f.args, 420))}</code></dd><dt>expected</dt><dd><code>${esc(resultText(p, f.want, f.args, 300))}</code></dd>
        ${"out" in f ? `<dt class="b">yours</dt><dd class="b"><code>${esc(resultText(p, f.out, f.args, 300))}</code></dd>` : ""}</dl>
        ${f.timeout ? `<div class="lab-err">Still running after ${f.seconds} seconds, so I stopped it.<small>Check that every round of your loop moves a pointer or makes the problem smaller.</small></div>` : f.err ? errorHTML(f.err, p, true) : none ? `<div class="lab-note">Your function returned <code>None</code>. Is a <code>return</code> missing on this path?</div>` : hint ? `<div class="lab-note">${md(hint)}</div>` : ""}
        ${f.print ? `<div class="dv-out"><small>printed</small><pre>${esc(cut(f.print, 1500))}</pre></div>` : ""}
        ${f.timeout ? "" : `<div class="lab-actions"><button class="btn small" data-seefail>▶ Step through this input</button></div>`}${chips}`;
    }
    const b = r.big;
    let extra = "";
    if (b) {
      if (r.speed === "fine") extra = `Large input (${esc(b.size)}): ${ms(b.ms)}, our solution ${ms(b.ref_ms)}.`;
      else if (b.timeout) extra = `<b>But it's too slow.</b> It didn't finish ${esc(b.size)} in ${b.seconds} seconds. Our solution needs ${ms(b.ref_ms)}. ${slowThere(p)}`;
      else if (r.speed === "slow") extra = `<b>But it's slow.</b> ${esc(b.size)}: ${ms(b.ms)}, our solution ${ms(b.ref_ms)}. ${slowThere(p)}`;
      else if (r.speed === "deep") extra = `On a large input (${esc(b.size)}) the recursion goes deeper than Python's normal limit of 1000 calls. LeetCode allows more, so it can still pass there. In an interview, say so and offer a loop or your own stack.`;
      else extra = `The small tests pass, but with ${esc(b.size)} ${b.err ? `your code stops: <b>${esc(b.err.type)}</b>${b.err.line ? ` on line ${b.err.line}` : ""}: ${esc(b.err.msg)}` : `you return <code>${esc(b.out)}</code> instead of <code>${esc(b.want)}</code>`}. What changes when there is a lot of input, or when the numbers get big?`;
    }
    if (b && r.speed === "wrong") return `<div class="lab-verdict bad">✗ ${b.err ? "Your code crashed" : "Wrong answer"} on a large input</div><p class="lab-explain">${extra}</p>${chips}`;
    const good = !b || r.speed === "fine" || r.speed === "deep";
    return `<div class="lab-verdict ${good ? "ok" : "mid"}">${good ? "✓ Accepted" : "✓ Right answers"}: ${r.tests.length} tests${r.random ? ` and ${r.random} random inputs` : ""} passed</div>${extra ? `<p class="lab-explain">${extra}</p>` : ""}${chips}`;
  }

  let tips = 0;
  function mountTry(el, p, o = {}) {
    loading(el);
    data(p.id).then((d) => {
      const shows = d.ex.map((e, i) => ({ label: `Example ${i + 1}`, args: e.args, out: e.out }));
      let args = shows[0].args, want = shows[0].out, own = false, player = null, last = null, passed = "";
      const tip = "ed-tip" + ++tips;
      el.innerHTML = `
        <div class="try-ed"></div>
        <div class="lab-actions">
          <button class="btn primary" data-t="check" title="Runs the examples, awkward inputs, random inputs and one large input">✓ Check answer</button>
          <button class="btn" data-t="run" title="Ctrl/⌘ + Enter">▶ Run</button>
          <button class="btn" data-t="viz" title="Step through your own code">Visualize my code</button>
          <button class="btn ghost" data-t="clear">Start over</button>
          <span class="try-state" role="status"></span>
        </div>
        <div class="try-in"></div>
        <div class="lab-out" aria-live="polite"></div>
        <p class="lab-explain" id="${tip}">Runs in your browser with Python 3.13. Tab indents (Esc, then Tab leaves the editor), Ctrl/⌘ + Enter runs, Ctrl/⌘ + / comments. <code>List</code>, <code>deque</code>, <code>Counter</code>, <code>heapq</code> and friends are already imported, like on LeetCode.</p>`;
      const out = $(".lab-out", el), st = $(".try-state", el);
      const ed = editor($(".try-ed", el), {
        value: savedCode(p) || p.starter, label: `Python code for ${p.title}`, tip,
        onChange: (v) => store.set(tryKey(p.id), v.trim() === p.starter.trim() || !v.trim() ? null : v),
        onRun: (shift) => act(shift ? "check" : "run"),
      });
      // the same problem is open in another tab: take over what is written there, unless the learner is typing here
      window.addEventListener("storage", function other(e) {
        if (!el.isConnected) { window.removeEventListener("storage", other); return; }
        if (e.key === tryKey(p.id) && !(document.hasFocus() && document.activeElement === ed.ta)) ed.load(savedCode(p) || p.starter);
      });
      const wipe = () => { if (player) player.destroy(); player = null; };
      let doing = "";      // what the spinner says once Python is ready
      const spinText = () => $(".lab-loading .bt", out);
      const off = PY.on((s, t) => {
        if (!el.isConnected) { off(); return; }
        const b = spinText(), wait = s === "loading" ? t : "";
        st.textContent = b ? "" : wait;
        if (b) b.textContent = wait || doing;
      });
      const busy = (t) => { wipe(); doing = t; st.textContent = ""; out.innerHTML = `<div class="lab-loading"><span class="spin"></span><span class="bt">${esc(PY.state === "ready" ? t : PY.text || "Starting Python…")}</span><button class="btn small" data-t="stop">Stop</button></div>`; };
      const fail = (e) => { out.innerHTML = `<div class="lab-err">${e.timeout ? `Still running after ${e.seconds} seconds, so I stopped it.<small>Probably an endless loop: check that every round moves a pointer or makes the problem smaller.</small>` : esc(failText(e))}</div>`; };
      inputPicker($(".try-in", el), p, shows, { go: "Use this input", onPick(a, l, w, quiet) { args = a; want = w; own = w === undefined; if (!quiet) act("run"); } });

      function step(a, w) {
        busy("Recording every step…");
        PY.ask({ kind: "trace", code: ed.get(), sig: p.sig, args: a, view: null, max: 600, how: p.cmp, ...(w === undefined ? { ref: p.sols[0].code } : { want: [w] }) }, { ms: 12000 }).then((tr) => {
          if (tr.load) { out.innerHTML = errorHTML(tr.load, p); ed.mark(tr.load.line); return; }
          out.innerHTML = `<div class="vz-play"></div>`;
          player = VIZ.mountPlayer($(".vz-play", out), { code: ed.get(), trace: tr, want: tr.want, good: tr.good, show: (x) => resultText(p, x, a) });
        }, fail);
      }
      function act(kind) {
        ed.mark(0);
        if (kind === "stop") { PY.stop(); return; }
        if (kind === "clear") {
          const was = ed.get(); ed.load(p.starter); store.set(tryKey(p.id), null); wipe(); out.innerHTML = "";
          if (was.trim() !== p.starter.trim() && window.PYDSA_toast) window.PYDSA_toast("Back to an empty solution", { label: "Undo", fn: () => { ed.load(was); store.set(tryKey(p.id), was); } });
          return;
        }
        if (kind === "viz") { step(args, own ? undefined : want); return; }
        if (kind === "run") {
          busy("Running…");
          PY.ask({ kind: "run", code: ed.get(), sig: p.sig, args, ref: p.sols[0].code, how: p.cmp }, { ms: 8000 }).then((r) => {
            if (r.load || r.err) { const e = r.load || r.err; out.innerHTML = (r.print ? `<div class="dv-out"><small>printed</small><pre>${esc(cut(r.print, 3000))}</pre></div>` : "") + errorHTML(e, p); ed.mark(e.line); return; }
            out.innerHTML = `<dl class="ex-io"><dt class="${r.ok ? "o" : "b"}">yours</dt><dd class="${r.ok ? "o" : "b"}"><code>${esc(resultText(p, r.out, args, 400))}</code> ${r.ok ? "✓" : "✗"}</dd>${r.ok ? "" : `<dt>expected</dt><dd><code>${esc(resultText(p, r.want, args, 400))}</code></dd>`}</dl>
              ${r.print ? `<div class="dv-out"><small>printed</small><pre>${esc(cut(r.print, 3000))}</pre></div>` : ""}
              <p class="lab-explain">${r.ok ? "Matches. Press <b>Check answer</b> to test it on many more inputs." : "Not the same. <b>Visualize my code</b> shows where it goes wrong."}</p>`;
          }, fail);
          return;
        }
        // check
        busy("Checking…");
        const code = ed.get();
        runCheck(p, code, (t) => { const b = spinText(); if (b) b.textContent = t.stage === "tests" ? `Testing: ${t.label}…` : t.stage === "random" ? `Random inputs: ${t.done}/${t.of}…` : t.stage === "package" ? `Loading ${t.label}…` : `Large input (${t.size})…`; }).then((r) => {
          const good = r.ok && (r.speed === "fine" || r.speed === "deep" || !r.big);
          last = r; passed = code; out.innerHTML = verdictHTML(p, r) + (good ? `<div class="lab-actions"><a class="btn small" data-submit href="${p.url}" target="_blank" rel="noopener">Copy my code and open LeetCode ↗</a></div>` : "");
          if (r.load) ed.mark(r.load.line); else if (r.fail && r.fail.err) ed.mark(r.fail.err.line);
          if (good && o.onSolved) o.onSolved(code);
          if (o.onCheck) o.onCheck(r, code);
        }, fail);
      }
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-t],[data-seefail],[data-submit]"); if (!b) return;
        if ("submit" in b.dataset) window.PYDSA_APP.copyText(passed).then(() => window.PYDSA_toast("Your code is copied. Paste it there and submit"), () => window.PYDSA_toast("Copying didn't work: copy your code by hand"));
        else if (b.dataset.t) act(b.dataset.t);
        else if (last && last.fail) step(last.fail.args, last.fail.want);
      });
    }).catch(() => loadFail(el, () => mountTry(el, p, o)));
  }

  window.PYDSA_LAB = { tidy, slowThere, mountViz, mountTry, mountExamples, editor, highlight, val, argsText, resultText, data, runCheck, verdictHTML, errorHelp, errorHTML, savedCode, tryKey, store, failText, isDesign, esc, md, cut, HOW };
})();
