/* =========================================================================
   Python in the browser: Pyodide inside a web worker.
   The worker gets assets/py/*.py (bundled as py-src.js) and answers JSON
   requests: run, check, trace, args… A worker can be stopped at any time, so
   an endless loop in your code never freezes the page.
   ========================================================================= */
(function () {
  "use strict";
  const VERSION = "0.29.5";
  const BASE = (window.PYDSA_PYODIDE_URL || `https://cdn.jsdelivr.net/pyodide/v${VERSION}/full/`);

  // runs inside the worker
  function workerMain() {
    let py = null;
    self.onmessage = async (e) => {
      const m = e.data;
      if (m.boot) {
        try {
          postMessage({ state: "Downloading Python (about 12 MB, only the first time)…" });
          importScripts(m.boot.base + "pyodide.js");
          py = await self.loadPyodide({ indexURL: m.boot.base, stdin: () => null });      // input() finds nothing, like on LeetCode
          postMessage({ state: "Starting Python…" });
          Object.entries(m.boot.src).forEach(([name, text]) => py.FS.writeFile("/home/pyodide/" + name, text));
          py.runPython("import sys\nsys.dont_write_bytecode = True\nif '/home/pyodide' not in sys.path: sys.path.insert(0, '/home/pyodide')\nimport harness");
          postMessage({ ready: true });
        } catch (err) { postMessage({ failed: String((err && err.message) || err) }); }
        return;
      }
      try {
        for (const name of ["sortedcontainers", "numpy"]) {       // LeetCode has them too: fetched when the code imports one
          if (!new RegExp("(import|from)\\s+" + name).test(m.text) || py.loadedPackages[name]) continue;
          postMessage({ id: m.id, tell: JSON.stringify({ stage: "package", label: name }) });
          await py.loadPackage(name, { messageCallback() {}, errorCallback() {} });
          postMessage({ id: m.id, tell: '{"stage":"go"}' });
        }
        const serve = py.globals.get("harness").serve;
        const out = serve(m.text, (t) => postMessage({ id: m.id, tell: t }));
        serve.destroy();
        postMessage({ id: m.id, out });
      } catch (err) { postMessage({ id: m.id, crash: String((err && err.message) || err).split("\n").filter(Boolean).pop() }); }
    };
  }

  let worker = null, state = "off", text = "", ready = null, busy = null, seq = 0;
  const queue = [], fns = new Set();
  const set = (s, t) => { state = s; text = t || ""; fns.forEach((f) => { try { f(state, text); } catch (e) { /* a panel that is gone */ } }); };

  // the Python files of this site. Only people who run code need them
  const source = () => (window.PYDSA_PYSRC ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = "assets/js/py-src.js"; s.onload = ok;
    s.onerror = () => { s.remove(); no(new Error("a file of this site didn't arrive")); };
    document.head.appendChild(s);
  }));
  function boot() {
    if (ready) return ready;
    ready = new Promise((ok, no) => {
      set("loading", "Loading Python…");
      try {
        const src = new Blob(["(" + workerMain.toString() + ")()"], { type: "text/javascript" });
        worker = new Worker(URL.createObjectURL(src));
      } catch (e) { ready = null; set("failed", "This browser can't start a web worker."); no({ load: true, message: text }); return; }
      const w = worker;
      const fail = (msg) => { if (w !== worker) return; ready = null; worker = null; w.terminate(); set("failed", navigator.onLine === false ? "You're offline. Python needs a connection the first time." : "Python couldn't load: " + msg); no({ load: true, message: text }); };
      const slow = setTimeout(() => { if (state === "loading" && w === worker) set("loading", text + " Still loading, slow connections take a minute."); }, 20000);
      w.onerror = (e) => { clearTimeout(slow); fail(e.message || "the worker stopped"); };
      w.onmessage = (e) => {
        const m = e.data;
        if (w !== worker) return;
        if (m.state) set("loading", m.state);
        else if (m.ready) { clearTimeout(slow); set("ready"); ok(); }
        else if (m.failed) { clearTimeout(slow); fail(m.failed); }
        else if (busy && m.id === busy.id) {
          if (m.tell) {
            const t = JSON.parse(m.tell), load = t.stage === "package";
            arm(busy, load ? 60000 : 0);
            if (!load && t.stage !== "go") busy.last = t;
            if (busy.onTell && t.stage !== "go") busy.onTell(t);
            return;
          }
          const b = busy; busy = null; clearTimeout(b.timer);
          if (m.crash) { b.no({ crash: true, message: m.crash }); restart(); } else b.ok(JSON.parse(m.out));
          next();
        }
      };
      source().then(() => { if (w === worker) w.postMessage({ boot: { base: BASE, src: window.PYDSA_PYSRC } }); }, (e) => { clearTimeout(slow); fail(e.message); });
    });
    ready.catch(() => {});
    return ready;
  }

  function restart() { if (worker) worker.terminate(); worker = null; ready = null; set("off"); }

  // the clock starts again with every progress message
  function arm(b, extra) {
    clearTimeout(b.timer);
    b.timer = setTimeout(() => {
      if (busy !== b) return;
      busy = null; restart();
      b.no({ timeout: true, seconds: Math.round(b.ms / 1000), last: b.last });
      boot().catch(() => {});       // have a fresh one ready for the next run
      next();
    }, b.ms + (extra || 0));
  }

  function next() {
    if (busy || !queue.length) return;
    const b = (busy = queue.shift());
    boot().then(() => { if (busy !== b) return; arm(b); worker.postMessage({ id: b.id, text: b.text }); },
      (e) => { if (busy === b) { busy = null; b.no(e); next(); } });
  }

  // ask({kind:"run", …}, {ms: 8000, onTell}) -> the answer of harness.serve()
  function ask(req, opts = {}) {
    return new Promise((ok, no) => {
      queue.push({ id: ++seq, text: JSON.stringify(req), ms: opts.ms || 8000, onTell: opts.onTell, ok, no, last: null });
      next();
    });
  }
  // stop whatever is running (the Stop button)
  function stop() {
    if (!busy) return;
    const b = busy; busy = null; clearTimeout(b.timer); restart();
    b.no({ stopped: true, last: b.last }); boot().catch(() => {}); next();
  }

  window.PYDSA_PY = { boot, ask, stop, on(f) { fns.add(f); return () => fns.delete(f); }, get state() { return state; }, get text() { return text; }, get busy() { return !!busy; } };
})();
