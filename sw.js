/* =========================================================================
   Works without a connection. After your first visit the browser has a copy
   of the whole site (about 0.6 MB), and of Python once you have run code.
   Online you always get the newest files: the copy is only used when the
   network gives no answer.
   ========================================================================= */
"use strict";
// The next two lines are written by tools/build.py: a fingerprint of all files, and their names
const VERSION = "d19c2321823b";
const FILES = ["./","index.html","manifest.webmanifest","assets/css/style.css","assets/data/lc1.js","assets/data/lc100.js","assets/data/lc102.js","assets/data/lc104.js","assets/data/lc11.js","assets/data/lc1143.js","assets/data/lc121.js","assets/data/lc125.js","assets/data/lc128.js","assets/data/lc133.js","assets/data/lc136.js","assets/data/lc14.js","assets/data/lc141.js","assets/data/lc144.js","assets/data/lc15.js","assets/data/lc150.js","assets/data/lc151.js","assets/data/lc153.js","assets/data/lc155.js","assets/data/lc167.js","assets/data/lc17.js","assets/data/lc19.js","assets/data/lc198.js","assets/data/lc2.js","assets/data/lc20.js","assets/data/lc200.js","assets/data/lc204.js","assets/data/lc206.js","assets/data/lc207.js","assets/data/lc209.js","assets/data/lc21.js","assets/data/lc210.js","assets/data/lc215.js","assets/data/lc217.js","assets/data/lc226.js","assets/data/lc23.js","assets/data/lc232.js","assets/data/lc234.js","assets/data/lc236.js","assets/data/lc238.js","assets/data/lc239.js","assets/data/lc242.js","assets/data/lc26.js","assets/data/lc3.js","assets/data/lc300.js","assets/data/lc322.js","assets/data/lc33.js","assets/data/lc34.js","assets/data/lc344.js","assets/data/lc347.js","assets/data/lc35.js","assets/data/lc387.js","assets/data/lc39.js","assets/data/lc416.js","assets/data/lc424.js","assets/data/lc46.js","assets/data/lc49.js","assets/data/lc496.js","assets/data/lc5.js","assets/data/lc50.js","assets/data/lc509.js","assets/data/lc53.js","assets/data/lc543.js","assets/data/lc547.js","assets/data/lc55.js","assets/data/lc56.js","assets/data/lc560.js","assets/data/lc567.js","assets/data/lc57.js","assets/data/lc62.js","assets/data/lc643.js","assets/data/lc647.js","assets/data/lc70.js","assets/data/lc701.js","assets/data/lc703.js","assets/data/lc704.js","assets/data/lc72.js","assets/data/lc733.js","assets/data/lc739.js","assets/data/lc743.js","assets/data/lc75.js","assets/data/lc76.js","assets/data/lc77.js","assets/data/lc78.js","assets/data/lc8.js","assets/data/lc875.js","assets/data/lc876.js","assets/data/lc88.js","assets/data/lc912.js","assets/data/lc94.js","assets/data/lc973.js","assets/data/lc98.js","assets/data/lc994.js","assets/img/apple-touch-icon.png","assets/img/icon-192.png","assets/img/icon-512.png","assets/img/icon-mask-512.png","assets/js/app.js","assets/js/coach-ai.js","assets/js/coach-check.js","assets/js/coach-data.js","assets/js/coach.js","assets/js/config.js","assets/js/data.js","assets/js/group.js","assets/js/lab.js","assets/js/move.js","assets/js/patterns.js","assets/js/py-src.js","assets/js/py.js","assets/js/store.js","assets/js/visuals.js","assets/js/visuals2.js","assets/js/visuals3.js","assets/js/viz.js","assets/js/workers/llm-worker.js","assets/js/workers/whisper-worker.js"];

const SITE = "pydsa-site-" + VERSION, PYTHON = "pydsa-python", HOME = new URL("./", self.location).href;
const isPython = (url) => /^https:\/\/cdn\.jsdelivr\.net\/pyodide\/v[\d.]+\//.test(url);

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(SITE);
  await c.addAll(FILES.map((f) => new Request(new URL(f, HOME), { cache: "no-cache" })));
  await self.skipWaiting();
})()));

self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("pydsa-site-") && name !== SITE) await caches.delete(name);      // copies of older versions
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const q = e.request, url = q.url.split("#")[0];
  if (q.method !== "GET" || q.headers.has("range")) return;
  if (url.startsWith(HOME)) e.respondWith(newest(q));
  else if (isPython(url)) e.respondWith(python(url));
});

// a file of the site: from the network, or our copy if there is no answer within 4 seconds.
// After such a wait the next files don't wait again: for half a minute our copy is used at once
let hanging = 0;
async function newest(q) {
  const c = await caches.open(SITE), copy = () => c.match(q, { ignoreSearch: true, ignoreVary: true });
  let answered = false;
  const net = fetch(q).then((r) => { answered = true; hanging = 0; if (r.ok && r.type === "basic" && !r.redirected) c.put(q.url.split(/[?#]/)[0], r.clone()).catch(() => {}); return r; });
  net.catch(() => {});
  const wait = Date.now() < hanging ? 0 : 4000;
  try {
    return (await Promise.race([net, new Promise((ok) => setTimeout(ok, wait)).then(() => { if (answered) return null; hanging = Date.now() + 30000; return copy(); })])) || (await net);
  } catch (err) {
    const old = await copy(); if (old) return old;
    throw err;
  }
}

// Python itself: these addresses never change what they hold, so one download is enough
async function python(url) {
  const c = await caches.open(PYTHON), old = await c.match(url); if (old) return old;
  const r = await fetch(url, { mode: "cors", credentials: "omit" });
  if (r.ok) {
    c.put(url, r.clone()).catch(() => {});        // no room left: it still runs
    const v = url.match(/\/v[\d.]+\//)[0]; c.keys().then((ks) => ks.forEach((k) => { if (!k.url.includes(v)) c.delete(k); }));      // files of an older Python
  }
  return r;
}
