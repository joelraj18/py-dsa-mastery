/* =========================================================================
   Coach AI: everything that runs a model, all on this device.
   - LLM: WebLLM (WebGPU) in a Web Worker
   - Speech-to-text: Whisper via transformers.js in a Web Worker
   (Your code is run by py.js.)
   Nothing here touches the DOM except the microphone recorder.
   ========================================================================= */
(function () {
  "use strict";
  const BASE = (document.currentScript && document.currentScript.src) ? new URL(".", document.currentScript.src).href : "assets/js/";
  const WEBLLM_URL = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";

  /* ---------------- catalog ---------------- */
  const MODELS = [
    { id: "Qwen3-4B", label: "Balanced", name: "Qwen3 4B", gb: 2.26, vram: 3.5, note: "Good feedback, quick replies on most laptops with a GPU. Recommended." },
    { id: "Qwen3-8B", label: "Best", name: "Qwen3 8B", gb: 4.61, vram: 5.8, note: "Sharpest critique. Needs a strong GPU (6 GB+)." },
    { id: "Qwen3-1.7B", label: "Fast", name: "Qwen3 1.7B", gb: 0.97, vram: 2.1, note: "Snappy, weaker reasoning. Good for older GPUs." },
    { id: "Qwen3-0.6B", label: "Tiny", name: "Qwen3 0.6B", gb: 0.34, vram: 1.4, note: "Smallest. Basic hints only." },
  ];
  const WHISPER = [
    { id: "onnx-community/whisper-base.en", label: "Standard", name: "Whisper base (English)", mb: 77, note: "Accurate for normal speech. Recommended." },
    { id: "onnx-community/whisper-tiny.en", label: "Light", name: "Whisper tiny (English)", mb: 41, note: "Faster, more mistakes." },
    { id: "onnx-community/whisper-small.en", label: "Accurate", name: "Whisper small (English)", mb: 249, note: "Best accuracy, slower to load." },
  ];
  const LS = {
    get: (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  };

  /* ---------------- WebGPU probe ---------------- */
  let gpuInfo = null;
  async function gpu() {
    if (gpuInfo) return gpuInfo;
    if (!("gpu" in navigator)) return (gpuInfo = { ok: false, reason: "This browser has no WebGPU. Use a recent Chrome or Edge on a laptop/desktop." });
    try {
      const a = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
      if (!a) return (gpuInfo = { ok: false, reason: "WebGPU is present but no GPU adapter is available (blocked GPU, remote desktop, or an old driver)." });
      const info = a.info || {};
      gpuInfo = { ok: true, f16: a.features.has("shader-f16"), maxBuf: a.limits.maxBufferSize, vendor: info.vendor || "", arch: info.architecture || "", desc: info.description || "" };
    } catch (e) { gpuInfo = { ok: false, reason: "WebGPU failed to start: " + e.message }; }
    return gpuInfo;
  }
  // q4f16 needs the shader-f16 GPU feature; otherwise use the q4f32 build
  const mlcId = (m, g) => `${m.id}-${g && g.f16 === false ? "q4f32_1" : "q4f16_1"}-MLC`;

  /* ---------------- LLM ---------------- */
  let webllm = null, engine = null, worker = null, loadedId = null, loading = null;
  const lib = () => webllm || import(WEBLLM_URL).then((m) => (webllm = m));
  const llm = {
    MODELS,
    get loadedId() { return loadedId; },
    get busy() { return !!loading; },
    chosen() { const id = LS.get("pydsa.coach.model", MODELS[0].id); return MODELS.find((m) => m.id === id) || MODELS[0]; },
    choose(id) { LS.set("pydsa.coach.model", id); },
    async isCached(m) {
      try { const g = await gpu(); const L = await lib(); return await L.hasModelInCache(mlcId(m, g)); } catch (e) { return false; }
    },
    // load (download on first use) the chosen model; onProgress({progress 0..1, text})
    async load(m, onProgress) {
      const g = await gpu();
      if (!g.ok) throw new Error(g.reason);
      const id = mlcId(m, g);
      if (engine && loadedId === id) return engine;
      if (loading) return loading;
      loading = (async () => {
        const L = await lib();
        if (!worker) worker = new Worker(new URL("workers/llm-worker.js", BASE), { type: "module" });
        const cb = (r) => onProgress && onProgress({ progress: r.progress || 0, text: r.text || "" });
        if (engine) { engine.setInitProgressCallback(cb); await engine.reload(id, { context_window_size: 4096 }); }
        else engine = await L.CreateWebWorkerMLCEngine(worker, id, { initProgressCallback: cb }, { context_window_size: 4096 });
        loadedId = id;
        return engine;
      })();
      try { return await loading; }
      catch (e) { await llm.reset(); throw friendlyLLMError(e); }
      finally { loading = null; }
    },
    // stream a reply; onToken(fullTextSoFar). Returns the final text.
    async chat(messages, { onToken, maxTokens } = {}) {
      if (!engine) throw new Error("The model isn't loaded yet.");
      const thinking = /Qwen3/.test(loadedId);
      const stream = await engine.chat.completions.create({
        messages, stream: true, temperature: 0.4, top_p: 0.9, max_tokens: maxTokens || 700,
        ...(thinking ? { extra_body: { enable_thinking: false } } : {}),
      });
      let text = "";
      try {
        for await (const ch of stream) {
          const d = ch.choices && ch.choices[0] && ch.choices[0].delta && ch.choices[0].delta.content;
          if (d) { text += d; if (onToken) onToken(cleanReply(text)); }
        }
      } catch (e) {
        // a lost GPU device kills the engine: drop it so the next message offers a reload
        if (/device (was )?lost|Instance dropped|Instance reference|GPUDevice/i.test((e && e.message) || "")) await this.reset();
        throw friendlyLLMError(e);
      }
      return cleanReply(text);
    },
    async reset() {
      try { worker && worker.terminate(); } catch (e) { /* gone */ }
      worker = null; engine = null; loadedId = null;
    },
    stop() { try { engine && engine.interruptGenerate(); } catch (e) { /* not generating */ } },
    async unload() { try { engine && await engine.unload(); } catch (e) { /* gone */ } loadedId = null; },
    async remove(m) {
      const g = await gpu(); const L = await lib(); const id = mlcId(m, g);
      if (loadedId === id) await this.unload();
      await L.deleteModelAllInfoInCache(id);
    },
  };
  // drop any <think> block a model emits, and trailing special tokens
  function cleanReply(t) {
    return t.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").replace(/<\|im_end\|>|<\|endoftext\|>/g, "").replace(/^\s+/, "");
  }
  function friendlyLLMError(e) {
    const m = (e && e.message) || String(e);
    if (/out of memory|OOM|allocate|Buffer size|maxBufferSize|too large/i.test(m)) return new Error("Your GPU ran out of memory for this model. Pick a smaller one (Fast or Tiny) in the model menu.");
    if (/device (was )?lost|DXGI|GPU device|Instance dropped|Instance reference/i.test(m)) return new Error("The GPU reset (often memory pressure). Close other GPU-heavy tabs, then press the model button to reload it, or choose a smaller model.");
    if (/fetch|network|Failed to fetch|NetworkError|QuotaExceeded|quota/i.test(m)) return new Error(/quota/i.test(m) ? "Not enough browser storage for the model. Free some disk space or remove another downloaded model." : "The download was interrupted. Check your connection and press Download again: finished parts are kept.");
    return new Error(m);
  }

  /* ---------------- Whisper (speech to text) ---------------- */
  let asrWorker = null, asrLoaded = null, asrLoading = null, asrSeq = 0;
  const asrWait = new Map();
  function asrW() {
    if (asrWorker) return asrWorker;
    asrWorker = new Worker(new URL("workers/whisper-worker.js", BASE), { type: "module" });
    asrWorker.onmessage = (e) => {
      const d = e.data || {}, w = asrWait.get(d.id);
      if (!w) return;
      if (d.type === "progress") { w.onProgress && w.onProgress(d); return; }
      asrWait.delete(d.id);
      d.ok ? w.resolve(d) : w.reject(new Error(d.err));
    };
    asrWorker.onerror = (e) => { asrWait.forEach((w) => w.reject(new Error(e.message || "Speech worker crashed"))); asrWait.clear(); asrWorker = null; asrLoaded = null; };
    return asrWorker;
  }
  const asrCall = (msg, onProgress) => new Promise((resolve, reject) => {
    const id = ++asrSeq; asrWait.set(id, { resolve, reject, onProgress });
    asrW().postMessage({ ...msg, id }, msg.audio ? [msg.audio.buffer] : []);
  });
  const asr = {
    MODELS: WHISPER,
    get loadedId() { return asrLoaded; },
    chosen() { const id = LS.get("pydsa.coach.asr", WHISPER[0].id); return WHISPER.find((m) => m.id === id) || WHISPER[0]; },
    choose(id) { LS.set("pydsa.coach.asr", id); },
    async isCached(m) {
      try {
        const c = await caches.open("transformers-cache");
        return !!(await c.match(`https://huggingface.co/${m.id}/resolve/main/onnx/decoder_model_merged_quantized.onnx`));
      } catch (e) { return false; }
    },
    async load(m, onProgress) {
      if (asrLoaded === m.id) return;
      if (asrLoading) return asrLoading;
      asrLoading = asrCall({ type: "load", model: m.id }, onProgress).then(() => { asrLoaded = m.id; });
      try { await asrLoading; } finally { asrLoading = null; }
    },
    async transcribe(audio) { const r = await asrCall({ type: "run", audio }); return fixWords(r.text || ""); },
    async remove(m) {
      const c = await caches.open("transformers-cache");
      const keys = await c.keys();
      await Promise.all(keys.filter((k) => k.url.includes(`/${m.id}/`)).map((k) => c.delete(k)));
      if (asrLoaded === m.id) { asrWorker && asrWorker.terminate(); asrWorker = null; asrLoaded = null; }
    },
  };

  // Whisper doesn't know coding words well: fix the usual mishearings
  const FIXES = [
    // costs: "O of n squared", "big oh of n log n", "order n"
    [/\b(?:big[- ])?(?:o|oh) of\b/gi, "O of"], [/\bbig[- ]?(?:o|oh)\b(?! of)/gi, "Big-O"], [/\ben (?=log|squared|times|plus)/gi, "n "], [/\b(n|m|k|v|e) log (?:en|end|in|and)\b/gi, "$1 log n"], [/\blog (?:en|end)\b/gi, "log n"],
    [/\bO of (?:one|1)\b/g, "O(1)"], [/\bO of n log n\b/gi, "O(n log n)"], [/\bO of n log k\b/gi, "O(n log k)"], [/\bO of log n\b/gi, "O(log n)"], [/\bO of n (?:squared|square|2)\b/gi, "O(n²)"], [/\bO of n cubed\b/gi, "O(n³)"],
    [/\bO of (?:two|2) to the (?:power of )?n\b/gi, "O(2ⁿ)"], [/\bO of n (?:plus|and) m\b/gi, "O(n + m)"], [/\bO of n (?:times|by) ([mk])\b/gi, "O(n · $1)"], [/\bO of (?:n|en|end|an)\b/gi, "O(n)"], [/\bO of ([mkh])\b/gi, "O($1)"],
    // Python words
    [/\bdicks?\b/gi, "dict"], [/\bdict ?key\b/gi, "dict key"], [/\bdefault (?:dict|dick)\b/gi, "defaultdict"], [/\bhash[- ]?maps?\b/gi, (m) => (/s$/i.test(m) ? "hash maps" : "hash map")], [/\bhash[- ]?sets?\b/gi, (m) => (/s$/i.test(m) ? "hash sets" : "hash set")],
    [/\bheap ?q\b/gi, "heapq"], [/\bheap (?:cue|queue)\b/gi, "heapq"], [/\b(heap) (push|pop|ify)\b/gi, "$1$2"], [/\bmin[- ]?heep\b/gi, "min-heap"], [/\bmax[- ]?heep\b/gi, "max-heap"],
    [/\b(?:deck|dequeue|d ?q|dee ?queue)\b/gi, "deque"], [/\bpop left\b/gi, "popleft"], [/\bappend left\b/gi, "appendleft"], [/\b(a|the|my|this|that) (?:q|cue)\b/gi, "$1 queue"], [/\bby ?sect\b/gi, "bisect"],
    [/\btupp?les?\b|\btwo ?pulls?\b/gi, (m) => (/s$/i.test(m) ? "tuples" : "tuple")], [/\bin ?numerate\b/gi, "enumerate"], [/\bnon[- ]?local\b/gi, "nonlocal"], [/\ba range of land\b/gi, "a range of len"],
    // ideas
    [/\bmemori[sz]ation\b/gi, "memoization"], [/\bmemori[sz]e\b/gi, "memoize"], [/\bback[- ]tracking\b/gi, "backtracking"], [/\bsub[- ]arrays?\b/gi, (m) => (/s$/i.test(m) ? "subarrays" : "subarray")], [/\bsub[- ]strings?\b/gi, (m) => (/s$/i.test(m) ? "substrings" : "substring")],
    [/\bsub[- ]sequences?\b/gi, (m) => (/s$/i.test(m) ? "subsequences" : "subsequence")], [/\bB\.? ?F\.? ?S\b\.?/g, "BFS"], [/\bD\.? ?F\.? ?S\b\.?/g, "DFS"], [/\bB\.? ?S\.? ?T\b\.?/g, "BST"], [/\bD\.? ?P\b\.?/g, "DP"], [/\bx[- ]?or\b/gi, "XOR"],
    [/\b(?:dykstra|dike ?stra|dijkstras?|dextra|die ?kstra)(?:'s)?\b/gi, "Dijkstra"], [/\b(?:cadane|kadane|kadan|kaden)(?:'s|s)?\b/gi, "Kadane's"], [/\btopo(?:logical)? sort\b/gi, "topological sort"], [/\bunion[- ]find\b/gi, "union-find"], [/\bleap ?code\b|\bleet ?code\b/gi, "LeetCode"],
    [/\bpalin ?drones?\b/gi, "palindrome"], [/\banna ?grams?\b/gi, (m) => (/s$/i.test(m) ? "anagrams" : "anagram")], [/\bfront tier\b/gi, "frontier"],
  ];
  function fixWords(t) { let s = t.trim(); FIXES.forEach(([re, to]) => { s = s.replace(re, to); }); return s; }

  /* ---------------- microphone ---------------- */
  // start() → { stop(): Promise<Float32Array 16 kHz mono>, cancel(), level(): 0..1 }
  async function record({ maxSec = 120, onAuto } = {}) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("This browser can't record audio.");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    try { return listen(stream, maxSec, onAuto); } catch (e) { stream.getTracks().forEach((t) => t.stop()); throw e; } // never leave the microphone on
  }
  function listen(stream, maxSec, onAuto) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume().catch(() => { /* only the level bar stays still */ });
    const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 512; src.connect(an);
    const buf = new Uint8Array(an.fftSize);
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    rec.start(250);
    const t0 = Date.now();
    const timer = setTimeout(() => onAuto && onAuto(), maxSec * 1000);
    const cleanup = () => { clearTimeout(timer); stream.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}); };
    return {
      started: t0,
      level() { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); return Math.min(1, m / 64); },
      cancel() { try { rec.stop(); } catch (e) { /* stopped */ } cleanup(); },
      stop() {
        return new Promise((resolve, reject) => {
          rec.onstop = async () => {
            cleanup();
            try {
              const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
              const ab = await blob.arrayBuffer();
              const dec = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 16000);
              const audio = await dec.decodeAudioData(ab);
              resolve(await to16kMono(audio));
            } catch (e) { reject(new Error("Couldn't decode the recording: " + e.message)); }
          };
          try { rec.stop(); } catch (e) { reject(e); }
        });
      },
    };
  }
  async function to16kMono(audio) {
    const len = Math.ceil(audio.duration * 16000);
    if (!len) return new Float32Array(0);
    const off = new OfflineAudioContext(1, len, 16000);
    const s = off.createBufferSource(); s.buffer = audio; s.connect(off.destination); s.start();
    const r = await off.startRendering();
    return r.getChannelData(0).slice();
  }

  /* ---------------- storage helpers ---------------- */
  async function storage() {
    const out = { persisted: false, quota: 0, usage: 0 };
    try { if (navigator.storage && navigator.storage.persisted) out.persisted = await navigator.storage.persisted(); } catch (e) { /* n/a */ }
    try { if (navigator.storage && navigator.storage.estimate) Object.assign(out, await navigator.storage.estimate()); } catch (e) { /* n/a */ }
    return out;
  }
  async function persist() { try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; } catch (e) { return false; } }

  // tests can swap in a fake engine: window.PYDSA_COACH_ENGINE = { chat, stop }
  window.PYDSA_AI = { gpu, llm, asr, record, storage, persist, fixWords, cleanReply, MODELS, WHISPER, BASE };
})();
