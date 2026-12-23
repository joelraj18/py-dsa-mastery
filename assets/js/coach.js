/* =========================================================================
   Coach: a chat room per problem to practise thinking out loud.
   - Coach / Interviewer / Talk-track modes
   - an AI model on your own device (coach-ai.js) if your browser can run one,
     a rule-based coach otherwise. Both work with real checks of your code
     (py.js, assets/py/coach.py, coach-check.js)
   - voice input with Whisper on your device; replies can be read aloud
   - rooms stay in IndexedDB until the browser's site data is cleared
   ========================================================================= */
(function () {
  "use strict";
  const AI = () => window.PYDSA_AI;
  const APP = () => window.PYDSA_APP || {};
  const LAB = window.PYDSA_LAB, PY = window.PYDSA_PY, CK = window.PYDSA_CHECK, VIZ = window.PYDSA_VIZ;
  const ANSWERS = window.COACH_ANSWERS || {}, TALK = window.COACH_TALK || {}, RUBRIC = window.COACH_RUBRIC || [], GLOSS = window.COACH_GLOSSARY || [];
  const esc = (s) => LAB.esc(s == null ? "" : s), hl = LAB.highlight;
  const $ = (s, el = document) => el.querySelector(s);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* full or private */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const ENGINE = () => window.PYDSA_COACH_ENGINE || null; // test hook

  /* learner level: changes the tone, the depth and the quick actions */
  const LEVELS = [["beginner", "Beginner"], ["intermediate", "Intermediate"], ["expert", "Expert"]];
  let level = LS.get("pydsa.coach.level", "");
  let root = null, cur = null, room = null, busy = false, streaming = false, rec = null, recTimer = null, starting = false, stale = false;
  const lvl = () => (LEVELS.some((x) => x[0] === level) ? level : "intermediate");

  /* =====================================================================
     STORAGE: IndexedDB rooms (+ a small count index for the row badges)
     ===================================================================== */
  const DBN = "pydsa-coach", STORE = "rooms";
  let dbP = null;
  function idb() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error("no indexedDB"));
      const r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "id" }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error("blocked"));
    });
    dbP.catch(() => { dbP = null; });
    return dbP;
  }
  const tx = (mode, fn) => idb().then((db) => new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), s = t.objectStore(STORE);
    const r = fn(s);
    t.oncomplete = () => res(r && "result" in r ? r.result : undefined);
    t.onerror = t.onabort = () => rej(t.error || new Error("not saved"));
  }));
  const newRoom = (id) => ({ id, msgs: [], mode: "coach", hint: 0, iv: 0, updated: Date.now() });
  async function loadRoom(id) {
    let r = null, spare = null;
    try { r = await tx("readonly", (s) => s.get(id)); } catch (e) { /* no database: there may be a copy in localStorage */ }
    try { spare = JSON.parse(LS.get("pydsa.coach.room." + id, "null")); } catch (e) { /* damaged */ }
    if (spare && Array.isArray(spare.msgs) && !(r && r.updated >= spare.updated)) r = spare;
    const rm = r && Array.isArray(r.msgs) ? r : newRoom(id);
    known.set(rm, r === spare ? new Set() : ats(rm));
    return rm;
  }
  // Another tab may write in the same chat. `known`: the messages that this tab and the database had in common last time.
  // One that is missing on one side was deleted there, all others are new.
  const known = new WeakMap(), gone = new WeakSet(), ats = (r) => new Set((r ? r.msgs : []).map((m) => m.at));
  function mergeRoom(room, stored) {
    const was = known.get(room), here = ats(room), there = ats(stored);
    if (!was) return false;
    const add = stored ? stored.msgs.filter((m) => !here.has(m.at) && !was.has(m.at)) : [], keep = room.msgs.filter((m) => m.work || there.has(m.at) || !was.has(m.at));
    if (!add.length && keep.length === room.msgs.length) return false;
    room.msgs = add.length ? keep.concat(add).sort((a, b) => a.at - b.at) : keep;
    return true;
  }
  async function saveRoom(room) {
    if (gone.has(room)) return;   // the chat was cleared while an answer was on its way
    room.updated = Date.now();
    let news = false, plain = null;
    const pack = () => { plain = JSON.parse(JSON.stringify({ ...room, msgs: room.msgs.filter((m) => !m.work) })); return plain; };
    try {
      await tx("readwrite", (s) => { s.get(room.id).onsuccess = (e) => { news = mergeRoom(room, e.target.result); s.put(pack()); }; });
      known.set(room, ats(plain)); LS.del("pydsa.coach.room." + room.id);
    } catch (e) { LS.set("pydsa.coach.room." + room.id, JSON.stringify(pack())); }
    if (gone.has(room)) return;
    setCount(room.id, room.msgs.filter((m) => m.r === "user").length);
    if (news) repaint(room);
  }
  // the learner comes back to this tab: show what was written in another one
  async function syncRoom() {
    const rm = room; if (!rm || !root || root.hidden || busy || streaming || !known.has(rm)) return;
    const stored = await tx("readonly", (s) => s.get(rm.id)).catch(() => rm);
    if (rm !== room || busy || streaming) return;
    if (!stored && known.get(rm).size) { gone.add(rm); return emptyRoom(rm.id); }   // cleared in the other tab
    if (mergeRoom(rm, stored)) { known.set(rm, ats(stored)); repaint(rm); }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncRoom(); });
  async function deleteRoom(id) {
    try { await tx("readwrite", (s) => s.delete(id)); } catch (e) { /* ignore */ }
    LS.del("pydsa.coach.room." + id);
    setCount(id, 0);
  }
  async function allRooms() { try { return (await tx("readonly", (s) => s.getAll())) || []; } catch (e) { return []; } }
  // synchronous badge counts so the problem list can render them instantly
  const { shared } = window.PYDSA_STORE;
  const each = (d, ok) => Object.fromEntries(Object.entries(d).filter(([id]) => /^[a-z]+\d+$/.test(id)).map(([id, v]) => [id, ok(v)]).filter(([, v]) => v));
  const counts = {}, savedCounts = shared("pydsa.coach.counts", counts, (d) => each(d, (v) => (v > 0 ? Math.round(v) : 0)), () => { (APP().ALL || []).forEach((p) => paintCount(p.id)); syncRoom(); });
  function setCount(id, n) {
    if (n) counts[id] = n; else delete counts[id];
    savedCounts.save();
    paintCount(id);
  }
  function paintCount(id) {
    const n = counts[id] || 0;
    document.querySelectorAll(`[data-coach="${CSS.escape(id)}"]`).forEach((b) => {
      b.classList.toggle("has", !!n);
      const c = b.querySelector(".cc"); if (c) c.textContent = n ? String(n) : "";
    });
  }
  /* ---------------- days on which a problem was solved (for spaced review) ---------------- */
  const cleanSolves = (d) => each(d, (t) => { const a = (Array.isArray(t) ? t : []).filter((x) => typeof x === "number" && x > 1e12 && x < 1e14).sort((x, y) => x - y).slice(-8); return a.length ? a : null; });
  const solves = {}, savedSolves = shared("pydsa.coach.solves", solves, cleanSolves, () => APP().refresh && APP().refresh());
  const dayOf = (t) => { const d = new Date(t); return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() / 864e5); };
  function addSolve(id, at = Date.now()) {
    const t = solves[id] || [];
    if (t.some((x) => dayOf(x) === dayOf(at))) return;
    solves[id] = t.concat(at).sort((a, b) => a - b).slice(-8);
    savedSolves.save();
  }

  /* =====================================================================
     PROBLEM CONTEXT
     ===================================================================== */
  const byId = (id) => (APP().BY_ID || {})[id];
  const label = (p) => (APP().label ? APP().label(p) : p.title);
  const minutes = (p) => (APP().minutes ? APP().minutes(p) : 25);
  function practiceLocked(p) { const a = APP(); return a.isLocked ? a.isLocked(p) : false; }
  const dataOf = (p) => (window.PYDSA_DATA || {})[p.id] || { ex: [], edge: [], bugs: [], pics: [], skel: "" };
  const patTitles = (p) => (p.patterns || []).map((id) => (APP().PAT_BY_ID || {})[id]).filter(Boolean).map((x) => x.title);
  // "O(1) on average" -> "O(1) time on average"
  const timeOf = (s) => s.time.replace(/^(O\(.*\))\s*(.*)$/, (m, a, b) => `${a} time${b ? " " + b : ""}`);
  const costOf = (s) => `${timeOf(s)} and ${s.space} memory`;
  const NAMES = /^(Kadane|Dijkstra|Kahn|Boyer|Floyd|Prim|Kruskal|Counter|Python|Dutch|Morris|Euclid|Bellman)/;
  const lower = (s) => (/^[A-Z][a-z]/.test(s) && !NAMES.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
  // clarifying questions with their answers (written in brackets behind the question, or in coach-data.js)
  const asks = (p) => (p.ask || []).map((q, i) => {
    const at = q.indexOf("? (");
    return { q: at > 0 ? q.slice(0, at + 1) : q, a: (ANSWERS[p.id] || [])[i] || (at > 0 ? q.slice(at + 3).replace(/\)\s*$/, "") : "") };
  });
  const io = (p, e, n = 200) => [LAB.argsText(p, e.args, n), LAB.resultText(p, e.out, e.args, 120)];
  const passed = (c) => !!(c && c.ok && (!c.speed || c.speed === "fine" || c.speed === "deep"));
  const isReal = (l) => l && !/^solution$/i.test(l);

  /* =====================================================================
     PROMPTS (AI model on this device)
     ===================================================================== */
  const MODE_RULES = {
    coach: "MODE = COACH. Critique the learner's THINKING: say what is right, then the flaws or missing cases, most important first. Prefer guiding questions over answers. End with one concrete next step or question.",
    interviewer: "MODE = INTERVIEWER. You are a friendly but rigorous interviewer at a top tech company. Stay in character. Ask ONE question at a time and wait. Start by stating the problem briefly and inviting clarifying questions. Answer clarifying questions using the INTERVIEW NOTES. Push back on vague answers, probe awkward inputs and the time and memory cost, then ask a follow-up. When the learner says they are done or asks for feedback, score each rubric item 1-5 with one line of evidence each, then the top 2 things to improve.",
    talk: "MODE = TALK TRACK. Teach HOW TO SAY IT out loud while solving. Give short first-person lines the learner can actually say, following: restate → clarify → plan (the simple way, then the better idea and why it works) → code step by step → test with a small example → wrap up (time, memory, another way). When the learner gives an explanation, rewrite it into a clearer spoken version and list what was missing.",
  };
  const LEVEL_RULES = {
    beginner: "LEARNER LEVEL = BEGINNER (new to algorithms). Use plain everyday words. The first time you use a technical word (hash map, pointer, stack, recursion, O(n)…) explain it in a short clause. Use one tiny concrete example with real numbers. One idea at a time, in small steps; end by asking them to try ONE small thing (e.g. do Example 1 by hand and write down what they remember). Be warm and encouraging, but honest about mistakes. Up to 220 words.",
    intermediate: "LEARNER LEVEL = INTERMEDIATE (knows the basics, preparing for interviews). Be direct, explain the why behind each point, and connect it to the pattern. Under 170 words.",
    expert: "LEARNER LEVEL = EXPERT (interview-ready, wants to be pushed). Be terse; skip basics. Hold senior standards: every awkward input, exact time and memory, why the approach is correct (invariant), trade-offs between approaches, and behaviour on huge inputs. Challenge vague or hand-wavy claims and ask for precision. Under 130 words.",
  };
  function systemPrompt(p, room) {
    const d = dataOf(p), locked = practiceLocked(p), L = [];
    L.push(`You are an expert coding-interview coach inside a study app for data structures and algorithms in Python. The learner is practising "${label(p)}" (LeetCode, ${p.diff}, topic: ${p.topic}). They may be speaking (voice transcript), so ignore filler words and small transcription errors.`);
    L.push(`TASK: ${p.task}`);
    if (p.limits) L.push(`LIMITS ON LEETCODE: ${p.limits.join("; ")}. What they mean: ${p.means}`);
    L.push(`FUNCTION TO WRITE:\n${p.starter.trim()}`);
    L.push(`EXAMPLES:\n${d.ex.slice(0, 2).map((e) => io(p, e).join("  →  ") + (e.why ? `  (${e.why})` : "")).join("\n")}`);
    if (patTitles(p).length) L.push(`PATTERN(S): ${patTitles(p).join("; ")}`);
    L.push(`KEY IDEA (do not state it outright unless the learner asks for a hint): ${p.idea}`);
    L.push(`COST OF THE KNOWN SOLUTIONS: ${p.sols.map((s) => `${s.label}: ${costOf(s)}`).join("; ")}.`);
    L.push(`INTERVIEW NOTES. Clarifying questions and answers: ${asks(p).map((x) => `${x.q} ${x.a}`).join(" | ")}. Awkward inputs: ${d.edge.map((e) => e.label).join(", ")}. Common mistakes: ${(p.traps || []).join(" | ")} Follow-ups: ${(p.follow || []).join(" | ")}`);
    if (!locked) L.push(`REFERENCE SOLUTION (SECRET: never show it, quote it or write equivalent full code unless the learner explicitly asks to see the solution; use it only to judge their approach):\n${p.sols[0].code}`);
    else L.push("The learner is in Practice mode: you do not have the reference solution. Never write the full solution; give hints only.");
    L.push(`RUBRIC: ${RUBRIC.map((r) => r[0]).join(", ")}.`);
    L.push(MODE_RULES[room.mode] || MODE_RULES.coach);
    L.push(LEVEL_RULES[lvl()]);
    const hist = historyLine(); if (hist) L.push(hist);
    L.push(sessionLine(p, room));
    if (room.challenge) L.push(`ACTIVE CHALLENGE: the learner is re-solving this ${room.challenge.text}. Hold them to it.`);
    L.push("RULES: Keep to the length above unless asked for more, use short bullets. Claims about whether the learner's code is correct must come ONLY from a FACTS block (an automatic run of their code); if there are no FACTS, say you haven't run it and suggest pressing 'Check my code'. If FACTS say it is correct, say so plainly. Never invent results. Format code in ```python blocks.");
    return L.join("\n\n");
  }
  // a compact state of this room, so the model keeps its bearings when older turns are trimmed
  function sessionLine(p, room) {
    const checks = checksOf(room), L = [];
    if (checks.length) {
      const c = checks[checks.length - 1].check, st = stats(room);
      L.push(`${checks.length} code check${checks.length > 1 ? "s" : ""}${st.firstOk ? `, first correct on #${st.firstOk}` : ", not solved yet"}; the latest ${c.load ? "doesn't run" : passed(c) ? "is CORRECT" : c.ok ? "is right but TOO SLOW on large inputs" : `fails on "${c.fail.label}"`}`);
    } else L.push("no code checked yet");
    if (room.hint) L.push(`hints given: ${Math.min(room.hint, 4)} of 4`);
    if (room.msgs.some((m) => m.intent === "solution")) L.push("they have seen the solution");
    if (room.mode === "interviewer" && room.ivStart && !room.ivEnd) L.push(`interview running for ${Math.round((Date.now() - room.ivStart) / 60000)} min (target ${minutes(p)})`);
    if (room.bug) L.push("a spot-the-bug puzzle is open");
    const v = room.msgs.filter((m) => m.r === "user" && m.voice).length;
    if (v) L.push(`${v} spoken answer${v > 1 ? "s" : ""}`);
    return `SESSION SO FAR: ${L.join("; ")}.`;
  }
  const INTENT_NOTE = {
    hint1: "The learner asked for a SMALL hint: say what kind of problem this is and ask one guiding question. No code.",
    hint2: "The learner asked for a BIGGER hint: explain the key idea in one or two sentences. No code.",
    hint3: "The learner asked for the STRUCTURE: outline the solution as numbered steps (what is stored, what each round does, what is returned), no full code.",
    hint4: "The learner asked for a fill-in-the-blanks skeleton. Show the SKELETON given below in a ```python block exactly as given (blanks are ___), and explain in one line what goes in each blank, without filling them in.",
    explain: "Explain the PROBLEM itself in plain words (not the solution): what goes in, what comes out, and why the answer of Example 1 is right (walk through it by hand). Give no code and don't name the technique. End with the first small step to try.",
    term: "Answer the learner's question about the word using the DEFINITIONS given, with a tiny example. Don't reveal the solution of this problem.",
    perf: "Review the speed of the learner's code using the FACTS (measured times, warnings): the time and memory in Big-O and WHY (what runs how often), what would be slow on a huge input, and one way to improve it if there is one. Then one sentence to SAY about it in an interview.",
    alt: "The learner solved it (or is trying to) and wants to be stretched. Present the CHALLENGE given below and, without code, one sentence on how the other approach works. Ask which approach they'd pick and why.",
    follow: "Ask one harder follow-up question for this problem (changed rules, huge input, a stream, less memory). Ask only the question; wait for their answer.",
    tradeoffs: "List the trade-offs worth saying out loud for this problem: other approaches, time against memory, simple against fast. Give them as short first-person lines.",
    edges: "List the awkward inputs worth testing for this problem as bullets, and say what the right answer is for each.",
    limits: "Say how big the input can be on LeetCode and what that means for the speed the solution needs, using the LIMITS given. Don't name the algorithm.",
    approach: "Review the learner's approach.",
    ask: "Answer the learner's question in two or three plain sentences, using what you know about THIS problem. If the answer would give the solution away, give a small hint instead. No full code.",
    more: "The learner wants to hear more. Go on from your last message with the next small step.",
    "iv-repeat": "The learner asks you to repeat. Say your last question again in other words, and nothing else.",
    "iv-start": "Begin the mock interview now: briefly present the problem as an interviewer would, with one example, then ask if they have clarifying questions.",
    "iv-score": "The learner is done. Give the rubric scores now (1-5 each, one line of evidence each) and the top 2 improvements.",
    "iv-follow": "Ask one realistic follow-up question an interviewer would ask next for this problem.",
    script: "Write a 6-step spoken script (first person) for solving this problem in an interview, without full code.",
    rewrite: "Rewrite the learner's latest explanation as a clear, confident spoken version, then list what was missing.",
    opening: "Give 3 strong opening lines for the first 30 seconds of this problem.",
    stuck: "Give phrases to say when stuck on this problem that keep the interviewer engaged, plus the next concrete thing to try.",
    score: "Score the learner's explanation so far against the rubric (1-5 each, one line of evidence each).",
  };
  const est = (s) => Math.ceil(String(s).length / 3.3);
  // fit the conversation into the model's 4k window: newest turns first
  function buildMessages(p, room, intent, extra) {
    let sys = systemPrompt(p, room);
    if (intent && INTENT_NOTE[intent]) sys += `\n\nCURRENT REQUEST: ${INTENT_NOTE[intent]}`;
    if (extra) sys += "\n\n" + extra;
    const budget = 3300 - est(sys) - 700; // leave room for the reply
    const turns = [];
    let used = 0, dropped = false;
    const msgs = room.msgs.filter((m) => !m.ui && (m.r === "user" || m.r === "assistant" || m.r === "check"));
    let lastFactsKept = false;
    for (let i = msgs.length - 1; i >= 0; i--) {
      const m = msgs[i];
      let role = m.r === "assistant" ? "assistant" : "user", content = m.t;
      if (m.r === "check") {
        if (lastFactsKept) continue;
        lastFactsKept = true;
        const perf = (intent === "perf" || lvl() === "expert") && m.perfFacts ? "\n" + m.perfFacts : "";
        const fx = m.fix ? `\nONE-CHANGE FIX (verified: this single edit makes the code pass every test. Guide the learner toward it with a question like "${CK.FIX_Q[m.fix.id] || "What does this line do on the failing input?"}"; do NOT state the edit unless they ask for it): line ${m.fix.line}, ${m.fix.what.replace(/`/g, "")}.` : "";
        content = `FACTS (automatic run of the learner's code):\n${m.facts}${fx}${perf}\nThe code was:\n${m.code}`;
      }
      const c = est(content);
      if (used + c > budget) { dropped = true; if (m.r !== "check") break; else continue; }
      used += c; turns.unshift({ role, content });
    }
    // merge consecutive same-role turns; must start with a user turn
    const out = [];
    turns.forEach((t) => { const last = out[out.length - 1]; if (last && last.role === t.role) last.content += "\n\n" + t.content; else out.push({ ...t }); });
    while (out.length && out[0].role !== "user") out.shift();
    // what the coach already showed after the learner's last message (a fix, a next problem) goes into the notes
    const said = [];
    while (out.length > 1 && out[out.length - 1].role === "assistant") said.unshift(out.pop().content);
    if (said.length) sys += `\n\nALREADY SHOWN after the learner's last message (don't repeat it): ${said.join(" ").slice(0, 700)}`;
    if (dropped) sys += "\n\n(Earlier parts of this conversation were trimmed.)";
    if (!out.length || out[out.length - 1].role !== "user") out.push({ role: "user", content: intent === "iv-start" ? "Let's start the interview." : "Continue." });
    return [{ role: "system", content: sys }, ...out];
  }

  /* =====================================================================
     THE BUILT-IN COACH (no model): rules on top of the checks and the data
     ===================================================================== */
  const gloss = (k) => GLOSS.find((g) => g.k === k);
  // glossary examples aren't solutions, so they're shown without the "Try it / Check" buttons
  const glossLine = (g, ex) => `**${g.n}:** ${g.d}${ex && g.x ? `\n\`\`\`eg\n${g.x}\n\`\`\`` : ""}${g.t ? `\n*Tip:* ${g.t}` : ""}`;
  // "what is a heap?", "difference between BFS and DFS", "explain recursion"
  const TERM_Q = /\b(what('?s| is| are| does| do)|explain|meaning|mean\b|define|definition|difference|vs\.?|versus|how does|how do)\b/i;
  function termsIn(text) {
    const t = String(text || "");
    const hits = GLOSS.map((g) => { const m = g.re.exec(t); return m ? { g, a: m.index, b: m.index + m[0].length } : null; }).filter(Boolean);
    // "linked list" shouldn't also count as "list": drop matches inside a longer one
    return hits.filter((h) => !hits.some((o) => o !== h && o.a <= h.a && o.b >= h.b && o.b - o.a > h.b - h.a)).sort((x, y) => x.a - y.a).map((h) => h.g);
  }
  // "how do I use a heap?" asks for the word, "how do I reverse the list?" asks for help
  const HOW_DO = /^(so |but |and |ok |okay )*how (do|can|could|should|would) (i|we|you|one) (?!(use|create|make|write|define|declare|build|add|access|append|initiali[sz]e|work with)\b)/i;
  const isTermQ = (text) => TERM_Q.test(text) && !HOW_DO.test(text) && !/\b(my|the|this) (code|approach|solution|answer|function|plan|idea|problem|task|time complexity|complexity)\b/i.test(text) && (/\?\s*$/.test(text) || text.length < 90) && termsIn(text).length > 0 && !extractCode(text);
  const blocksOf = (p) => CK.blocks(p, 0);
  const firstQ = (p) => (CK.TECH[blocksOf(p)[0]] || {}).q || "What would you do by hand, step by step?";

  /* ---- "here's my approach" ---- */
  function offlineApproach(p, text) {
    const d = CK.describe(p, text), L = [], lv = lvl(), best = p.sols[0], short = text.trim().split(/\s+/).length < 12;
    if (d.known && !d.brute) {
      L.push(`**On track:** I hear ${CK.list(d.hit.length ? d.hit.map(CK.techName) : [`“${lower(d.sol.label)}”`])}. ${d.slower ? `That works, but it costs ${d.sol.time}. There is a way with ${best.time}.` : `That leads to ${costOf(d.sol)}.`}`);
      if (d.slower) L.push(`**To get there:** ${firstQ(p)}`);
    } else if (d.brute) {
      L.push(CK.costRank(best.time) >= 7 && !d.slower ? "**That's a fair start.** Now make the loops as cheap as you can." : `**That works, and it's the right thing to say first.** But count the steps: with 100,000 items, a loop inside a loop takes 10 billion rounds. There's a way with ${best.time}.`);
      L.push(`**To get there:** ${firstQ(p)}`);
    } else if (d.slower && d.said.time) {
      L.push(`**That can work,** but there's a way with ${best.time}. ${firstQ(p)}`);
    } else if (!short) {
      const heard = d.named.filter((k) => CK.EXPLICIT[k] && CK.EXPLICIT[k].test(text)).slice(0, 3);
      L.push(`${heard.length ? `I hear ${CK.list(heard.map(CK.techName))}. ` : ""}**I can't match this with an approach I know for this problem.** That doesn't make it wrong: write it down and press **Check my code**, the tests will tell. If you're not sure, ask yourself: ${firstQ(p)}`);
    }
    if (short) L.push("**Say a bit more:** what do you store, what happens in each round, and what do you return at the end?");
    const note = d.known ? CK.costNote(d.sol, d.said) : ""; if (note) L.push(`**Check the cost:** ${note}`);
    if (!d.known && d.named.includes("sort") && d.said.time === "n") L.push("**Check the cost:** sorting alone takes O(n log n), so the total can't be O(n).");
    // a hash map or a set is often only a small helper next to the main idea, and backtracking is recursion already
    const miss = d.miss.filter((k) => !(k === "recursion" && (d.hit.includes("path") || d.hit.includes("memo"))));
    const helper = d.hit.length && miss.length && miss.every((k) => k === "map" || k === "set") ? CK.techName(miss[0]) : "";
    if (miss.length && d.known && !helper) L.push(`**Still missing:** ${miss.slice(0, 2).map((k) => CK.TECH[k].q).join(" ")}`);
    else if (d.known && !d.slower && !short) L.push(`**${helper ? "Your plan has the main idea." : "Your plan has every building block."}** ${helper ? `${helper[0].toUpperCase() + helper.slice(1)} will help you with the quick look-ups. ` : ""}Write it in **Try it** and press **Check my code**.`);
    // the trap closest to what they said (we can't be sure they fall in, so it's a reminder)
    const traps = (p.traps || []).map((t) => [t, CK.overlap(text, t)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (traps.length && !short) L.push(`**Watch out:**\n${traps.slice(0, lv === "beginner" ? 1 : 2).map((t) => "- " + t).join("\n")}`);
    const todo = [];
    if (!d.said.time) todo.push("the time, in Big-O");
    if (!d.said.space && lv !== "beginner") todo.push("the extra memory");
    if (!d.edge) todo.push(`one awkward input (for example: ${(dataOf(p).edge[0] || { label: "an empty list" }).label})`);
    if (!d.why && lv === "expert") todo.push("WHY it's right, in one sentence with “because”");
    if (todo.length && !short) L.push(`**${lv === "expert" ? "Senior bar" : "Interview tip"}:** also say ${CK.list(todo)}.`);
    if (lv === "beginner") {
      const k = miss[0] || blocksOf(p)[0], g = k && gloss(CK.TECH[k].g);
      if (g && (miss.length || !d.known)) L.push(`**A word that may help.** ${glossLine(g, false)}`);
      if (short || !d.known) L.push("Not sure where to start? Press **Explain the problem**, or ask me about any word, such as “what is a hash map?”");
    }
    return L.join("\n\n");
  }

  /* ---- hints: four steps, from a nudge to a skeleton ---- */
  function offlineHint(p, room) {
    room.hint = (room.hint || 0) + 1;
    const n = room.hint, lv = lvl(), pats = patTitles(p), lc = lastCheckMsg(room);
    if (n === 1 && lc && lc.fix && !lc.check.ok) {
      const f = lc.fix;
      return `**Hint 1 (a nudge):** your last code is **one small change** away from passing every test. Look at line ${f.line}: ${CK.FIX_Q[f.id] || "what does it do on the input that failed?"}`;
    }
    if (n === 1) {
      const g = lv === "beginner" && blocksOf(p)[0] && gloss(CK.TECH[blocksOf(p)[0]].g);
      return `**Hint 1 (a nudge):** ${firstQ(p)}${g ? `\n\n${glossLine(g, true)}` : ""}`;
    }
    if (n === 2) return `**Hint 2 (the key idea):** ${p.idea}${pats.length ? `\n\nThis pattern has a name: **${pats[0]}**. You find its template under **Code to Remember**.` : ""}${lv === "beginner" ? "\n\nTry it on Example 1 by hand first, and write down what you remember after every step." : ""}`;
    if (n === 3) return `**Hint 3 (the plan):**\n${p.plan.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\n**Watch out:**\n${(p.traps || []).map((g) => "- " + g).join("\n")}`;
    if (n === 4 && dataOf(p).skel) return `**Hint 4 (fill in the blanks):** this is the shape of a working solution. Replace each \`___\`:\n\`\`\`python\n${dataOf(p).skel}\n\`\`\`\nPut it in **Try it**, fill the blanks, then press **Check my code**.`;
    return "That was the last hint. Press **Show solution** to see it. Then close it and write it again from memory.";
  }

  /* ---- one small change makes it right ---- */
  function fixNote(f, prevFix) {
    const lv = lvl();
    if (lv === "expert" && !prevFix) return { t: "**You're one small change away** from code that passes every test. Find it before you check again.", acts: null };
    const lead = lv === "expert" ? "**Still one change away.**" : "**Good news: one small change makes your code pass every test.**";
    return { t: `${lead} Look at **line ${f.line}**, \`${f.old && f.old.length < 60 ? f.old : ((f.before || "").trim().split("\n")[0] || "").slice(0, 60)}\`. Ask yourself: ${CK.FIX_Q[f.id] || "what does it do on the input above?"}`, acts: [["fix:show", "Show me the change"]] };
  }
  function fixShow(f) {
    const dent = (s) => { const l = s.split("\n").filter((x) => x.trim()), n = Math.min(...l.map((x) => x.length - x.trimStart().length)); return s.split("\n").map((x) => x.slice(n)); };
    const all = dent([f.before, f.after].filter(Boolean).join("\n")), k = f.before ? f.before.split("\n").length : 0;
    const diff = all.map((l, i) => (i < k ? "- " : "+ ") + l).join("\n");
    return `**The change (line ${f.line}):** ${f.what}.\n\`\`\`diff\n${diff}\n\`\`\`\nIn an interview, say it like this: “I found it. I have to ${f.what.replace(/`/g, "")}. Let me run my examples again.”`;
  }

  /* ---- what next? ---- */
  // the next unsolved problem that practises the same pattern
  function nextProblem(p) {
    const A = APP(), all = A.LC || [], done = (A.state && A.state.done) || {};
    const pats = new Set(p.patterns || []), tags = new Set(p.tags || []), at = all.findIndex((x) => x.id === p.id);
    let best = null, bs = 0;
    all.forEach((x, i) => {
      if (x.id === p.id || done[x.id]) return;
      const sp = (x.patterns || []).filter((k) => pats.has(k)).length, stg = (x.tags || []).filter((k) => tags.has(k) && !/^(array|string)$/.test(k)).length;
      const sc = sp * 4 + stg * 2 + (x.topic === p.topic ? 1.5 : 0) + (i > at ? 0.5 : 0) - Math.abs(i - at) / 1000;
      if ((sp || stg || x.topic === p.topic) && sc > bs) { bs = sc; best = x; }
    });
    return best;
  }
  function nextNote(p) {
    const x = nextProblem(p); if (!x) return null;
    const pt = (x.patterns || []).filter((k) => (p.patterns || []).includes(k)).map((k) => ((APP().PAT_BY_ID || {})[k] || {}).title).filter(Boolean);
    const tg = (x.tags || []).filter((k) => (p.tags || []).includes(k) && !/^(array|string)$/.test(k));
    const why = pt.length ? `same pattern: ${lower(pt[0])}` : tg.length ? `also ${tg.slice(0, 2).join(" + ")}` : `also ${lower(p.topic)}`;
    return { t: `**Make it stick:** do a similar one next, **${label(x)}** (${x.diff}, ${why}).`, acts: [[`open:${x.id}`, `Open ${label(x)}`]] };
  }
  function offlineEdges(p) {
    const d = dataOf(p);
    return `**Awkward inputs to test (and to say out loud):**\n${d.edge.map((e) => { const [a, b] = io(p, e, 110); return `- **${e.label}:** \`${a}\` → \`${b}\``; }).join("\n")}\n\n**Check my code** runs all of these, some random inputs and one large input.`;
  }

  /* ---- how to say it ---- */
  function offlineTalk(p, kind) {
    const s = p.sols[0], A = asks(p), d = dataOf(p), slow = p.sols.find((x) => CK.costRank(x.time) > CK.costRank(s.time));
    if (kind === "opening") return [
      "**Opening lines (the first 30 seconds):**",
      `1. “${TALK.open} ${p.task}”`,
      `2. “${TALK.clarify} ${A.slice(0, 2).map((x) => x.q).join(" ")}”`,
      "3. “Let me do one small example by hand first, and see what I would have to remember.”",
    ].join("\n");
    if (kind === "stuck") return [
      "**When you're stuck, keep talking:**",
      `- “${TALK.stuck}”`,
      "- “The simple way is to try everything. That would be slow, but it gives me something to improve.”",
      "- “What do I work out again and again? Maybe I can store that.”",
      "- “Let me check the smallest input, and then see what changes with one more item.”",
      `\n**The next thing to try:** ${firstQ(p)}`,
    ].join("\n");
    return [
      "**Spoken script for this problem:**",
      `1. **Restate:** “${TALK.open} ${p.task}”`,
      `2. **Clarify:** “${TALK.clarify} ${A.map((x) => x.q).join(" ")}”`,
      `3. **Plan:** “${slow ? `The simple way takes ${slow.time}. I can do better. ` : ""}${practiceLocked(p) ? "My idea is …" : p.idea}”`,
      `4. **Code:** “${TALK.build}” ${practiceLocked(p) ? "" : `Say these steps while you type: ${p.plan.map((x) => lower(x).replace(/\.$/, "")).join("; ")}.`}`,
      `5. **Test:** “${TALK.test}” Then: “I also want to check ${CK.list(d.edge.slice(0, 2).map((e) => e.label))}.”`,
      `6. **Wrap up:** “The time is ${s.time} and the extra memory is ${s.space}, because …” Be ready for: *${(p.follow || [])[0] || "How would you solve it another way?"}*`,
      "",
      `**Handy phrases:** ${(TALK.phrases || []).join(" · ")}`,
    ].join("\n");
  }
  // the plain-English reading of the code (coach.py), for the chat or spoken in the first person
  const DO = /^(Set|Add|Go through|Count|Start with|Give back|Take|Put|Call|Move|Point|Go back|Remember|Swap|Skip|Push|Sort|Leave|Run|Turn|Repeat until)\b/;
  const sayIt = (t) => t.replace(/^The answer is (.+?)\.( Stop\.)?$/, "I return $1.").replace(/^In (`[^`]+`), store/, "In $1 I store").replace(/, repeat:$/, ", I repeat this:").replace(/^Repeat (.+ times):$/, "I repeat this $1:").replace(DO, (w) => "I " + w[0].toLowerCase() + w.slice(1));
  const readText = (steps, talk) => steps.map((s) => `${"  ".repeat(Math.min(s.n, 5))}- ${talk ? sayIt(s.t) : s.t}`).join("\n");

  /* ---- scores ---- */
  const checksOf = (room) => room.msgs.filter((m) => m.r === "check" && m.check);
  function scoreRows(p, room) {
    const mine = room.msgs.filter((m) => m.r === "user" && !m.intent).map((m) => m.t.replace(/```[\s\S]*?(```|$)/g, " ")).join("\n");
    const checks = checksOf(room), last = checks[checks.length - 1], sc = (v) => Math.max(1, Math.min(5, Math.round(v)));
    const qs = (mine.match(/\?/g) || []).length, asked = asks(p).filter((x) => CK.overlap(mine, x.q) >= 2).length;
    const d = CK.describe(p, mine), said = Object.keys(d.said).length, edges = dataOf(p).edge.filter((e) => CK.caseSaid(p, e.label, mine)).length, named = d.edge || edges > 0;
    const rows = [
      ["Clarify", sc(1 + Math.min(qs, 2) + Math.min(asked, 2)), qs ? `${qs} question${qs > 1 ? "s" : ""} asked` : "no clarifying questions yet"],
      ["Plan", sc(1 + (d.known ? 1.5 + 1.5 * (d.need.length ? (d.hit.length + (d.hit.length ? 0.7 * d.miss.filter((k) => k === "map" || k === "set").length : 0)) / d.need.length : 1) : d.named.length ? 1 : 0) + (d.why ? 1 : 0)), d.known ? `you named ${CK.list(d.hit.length ? d.hit.map(CK.techName) : ["the idea"])}${d.why ? " and gave a reason" : ""}` : "no clear approach in your messages yet"],
      ["Correctness", last ? (passed(last.check) ? 5 : last.check.ok ? 4 : last.check.load ? 1 : 2) : 1, last ? (passed(last.check) ? "passed every test" : last.check.ok ? "right, but too slow" : last.check.load ? "the code doesn't run" : "some tests fail") : "code not checked yet"],
      ["Communication", sc(1 + Math.min(mine.split(/\s+/).length, 180) / 60 + (d.why ? 1 : 0)), d.why ? "explained, with reasons" : "say why, not only what (“because …”)"],
      ["Testing", sc(1 + (named ? 1 : 0) + (edges > 1 ? 1 : 0) + (checks.length ? 2 : 0)), checks.length ? (named ? "named awkward inputs and ran the tests" : "ran the tests, but named no awkward input") : named ? "named an awkward input, but ran no tests" : "no tests yet"],
      ["Optimisation", sc(1 + said * 1.5 + (/faster|slower|instead|trade.?off|another way|alternativ|better/i.test(mine) ? 1 : 0)), said === 2 ? "time and memory named" : said ? `only the ${d.said.time ? "time" : "memory"} named` : "say the time and the memory in Big-O"],
    ];
    const vs = room.msgs.filter((m) => m.r === "user" && m.voice && m.voice.wpm);
    if (vs.length) {
      const sec = vs.reduce((a, m) => a + m.voice.sec, 0), w = vs.reduce((a, m) => a + m.voice.words, 0), wpm = Math.round(w / (sec / 60));
      const nf = vs.reduce((a, m) => a + Object.values(m.voice.fillers || {}).reduce((x, y) => x + y, 0), 0), per = nf / Math.max(1, w / 100);
      rows.push(["Delivery", sc(5 - (wpm > 175 || wpm < 100 ? 1 : 0) - (per > 6 ? 2 : per > 3 ? 1 : 0)), `${wpm} words a minute over ${vs.length} spoken answer${vs.length > 1 ? "s" : ""}, ${nf} filler word${nf === 1 ? "" : "s"}`]);
    }
    return rows;
  }
  const DELIVERY = "Aim for 120 to 160 words a minute, and use a short pause instead of a filler word.";
  // keep every score, so the profile can show progress over time
  function recordScore(p, room) {
    const rows = scoreRows(p, room);
    room.scores = (room.scores || []).concat({ at: Date.now(), rows: rows.map((r) => [r[0], r[1]]) }).slice(-20);
    return rows;
  }
  function offlineScore(p, room) {
    const rows = scoreRows(p, room), low = rows.slice().sort((a, b) => a[1] - b[1]).filter((r) => r[1] < 5).slice(0, 2);
    return `**Your score (an estimate from what you wrote, said and checked):**\n${rows.map((r) => `- **${r[0]}:** ${"★".repeat(r[1])}${"☆".repeat(5 - r[1])} ${r[2]}`).join("\n")}\n\n${statsLine(p, room)}${low.length ? `\n\n**Work on next:**\n${low.map((r) => `- **${r[0]}:** ${(RUBRIC.find((x) => x[0] === r[0]) || [0, DELIVERY])[1]}`).join("\n")}` : ""}`;
  }
  function stats(room) {
    const checks = checksOf(room), firstOk = checks.findIndex((m) => passed(m.check));
    const hints = room.msgs.filter((m) => m.r === "user" && /^hint/.test(m.intent || "")).length;
    const okAt = firstOk < 0 ? Infinity : checks[firstOk].at;
    const sol = room.msgs.some((m) => m.intent === "solution" && m.at < okAt);
    let mins = null;
    if (room.ivStart) { const ok = checks.find((m) => m.at >= room.ivStart && passed(m.check)); if (ok) mins = (ok.at - room.ivStart) / 60000; }
    return { attempts: checks.length, firstOk: firstOk < 0 ? null : firstOk + 1, hints, sol, mins };
  }
  function statsLine(p, room) {
    const st = stats(room), L = [`checks: ${st.attempts}${st.firstOk ? ` (right on #${st.firstOk})` : ""}`, `hints: ${st.hints}`];
    if (st.sol) L.push("solution opened before solving");
    if (st.mins != null) L.push(`time to working code: ${st.mins.toFixed(1)} min (target for ${p.diff}: ${minutes(p)} min)`);
    const bar = lvl() === "expert" ? (st.firstOk === 1 && !st.hints && !st.sol ? "\n**Expert bar met:** right on the first check, without hints." : "\n**Expert bar:** right on the first check, without hints, explained out loud.") : "";
    return `**Your numbers:** ${L.join(" · ")}${bar}`;
  }

  /* ---- "how big can the input be?" ---- */
  const SIZE = /\bhow (big|large|long|small)\b|\bhow many (numbers|items|elements|nodes|characters|values|letters|words|lists)\b|\bconstraints?\b|\blimits?\b|\b(input|list|array|string|tree|maximum|max) (size|length)\b|\bsize of (the|n)\b|\brange of\b/i;
  const limitsLine = (p) => `${p.limits.join("; ")}.`;
  const offlineLimits = (p) => `**Limits on LeetCode:** ${limitsLine(p)}\n\n**What they tell you:** ${p.means}\n\nIn an interview nobody shows you these numbers. Ask: “How big can the input be?” The answer tells you how fast your code must be.`;

  /* ---- a question in free words: what we know about the problem answers it, or we say that we can't ---- */
  const CANT = (p) => `I'm the built-in coach, so I can't answer every question. For **${p.title}** I can explain the problem, give you hints, and check your code. The **▶ Visualize** tab shows every step of the solution. Or ask about a word (“what is a hash map?”), or tell me your idea in one or two sentences.`;
  const WATCH = "I don't have an answer ready for that input, but you can watch it: open **▶ Visualize**, press **Your own…** next to the examples, and see what the solution does with it, step by step.";
  // what the problem's own questions, LeetCode's limits and the tested special cases say about it
  const PLAIN = /\b(numbers?|lists?|arrays?|characters?|letters?|strings?|texts?|words?|nodes?|trees?|values?|items?|elements?|input|always|given)\b/gi;
  function answersFor(p, text) {
    const t = text.replace(/\b(best|worst|average|edge|test|corner|special|base) cases?\b/gi, " "), kind = /\b(?:which|what)(?: kinds? of| types? of)? (\w+)/i.exec(t);
    // a word like "numbers" alone doesn't make it the same question
    const same = (q) => CK.overlap(t, q.replace(PLAIN, " ")) >= 1 || CK.overlap(t, q) >= 2 || (kind && new RegExp(`^(which|what) (kinds? of |types? of )?${kind[1]}\\b`, "i").test(q));
    const hit = asks(p).filter((x) => x.a && same(x.q)), more = CK.aboutInput(p, dataOf(p).edge || [], text);
    const L = (hit.length ? hit : more.facts).map((x) => `- *${x.q}* ${x.a}`);
    if (more.back && !L.length) L.push(`- *The task says:* ${p.task}`);
    (hit.length ? more.cases.slice(0, more.firm) : more.cases).forEach((e) => { const [a, b] = io(p, e, 110); L.push(`- One of the tests, *${e.label}*: \`${a}\` → \`${b}\``); });
    return L.join("\n");
  }
  // questions about learning and interviews that come up with every problem
  const patternOf = (p) => {
    if (practiceLocked(p)) return null;                  // its name would give the idea away
    const n = (id) => APP().LC.filter((x) => (x.patterns || []).includes(id)).length;
    const id = (p.patterns || []).filter((k) => (APP().PAT_BY_ID || {})[k]).sort((a, b) => n(b) - n(a))[0];
    return id ? { title: APP().PAT_BY_ID[id].title, n: n(id) } : null;
  };
  const META = [
    [/\bmemori[sz]e\b|\bby heart\b|\bremember (this|it|all( of (it|this))?|everything|the (code|solution))[\s?.!]*$/i, (p) => { const t = patternOf(p); return `Not the code itself. Learn the pattern behind it${t ? `, here **${t.title}**,` : ""} and the words in a task that point to it: you find both under **Code to Remember**. Then write the solution again from memory in a few days. The **Review** page tells you when.`; }],
    [/^(?!.*\b(run|runs|running|code|execute|program|algorithm|loop)\b).*\bhow (long|much time|many minutes)\b(?=.*\b(take|need|have|spend|get)\b)/i, (p) => `In an interview you'd have about **${minutes(p)} minutes** for ${p.diff === "Easy" ? "an easy" : `a ${p.diff.toLowerCase()}`} problem, with talking and testing. The ⏱ button on the problem's page counts for you.\n\nWhile you're learning it may take longer. No idea after 20 minutes? Then ask for a hint.`],
    [/^(?=.*\binterviewers?\b)(?=.*\b(want|expect|hear|look|care|say|tell|ask|like)\b)/i, () => "Interviewers want to hear how you think, in this order: your questions about the input, your plan and what it costs, the code, then two awkward inputs.\n\n**Talk track** (at the top) has the words for this problem. In **Interviewer** you can practise it."],
    [/^(?=.*\b(can|may|could|should|allowed|okay|ok|fine)\b).*(\bbuilt[- ]?ins?\b|\blibrar(y|ies)\b|\bimports?\b)/i, () => "LeetCode accepts everything from Python's standard library (`collections`, `heapq`, `bisect`, `math`…). In an interview, ask first. If one function does the whole job for you, be ready to explain how it works."],
    [/\b(compan(y|ies)|google|amazon|microsoft|faang)\b|\b(problem|question|one) (really |that |so |very )*(important|common|popular|likely|asked)\b|\bis (this|it) (really |that |so |very )*(important|popular|likely|asked)\b/i, (p) => { const t = patternOf(p); return `I don't know who asks it.${t && t.n > 3 ? ` What I do know: its pattern, **${t.title}**, is used by ${t.n} problems of this roadmap, so it's worth knowing well.` : " But every problem of this roadmap practises something that you can use again."}`; }],
  ];
  // "how do I loop backwards?": a question about Python. The template that shows it, unless the word is the task itself
  const HOWTO = [
    ["py-loops", /\b(loop|loops|iterate|enumerate|zip|range|backwards?)\b/i],
    ["py-sort", /\b(sort|sorted|sorting|descending|ascending|largest first)\b/i],
    ["py-collections", /\b(counter|defaultdict|count)\b/i],
    ["py-strings", /\b(slice|slicing|reverse|join|split|convert|ord|chr|upper ?case|lower ?case|2d (list|array)|grid of)\b/i],
  ];
  function howto(p, text) {
    if (!/^(so |but |and |ok |okay )*(how (do|can|could|should|would) (i|we|you|one)|how to|what('?s| is) the (python )?(syntax|command|function|method))\b|\bin python\b/i.test(text) || /\b(here|this (problem|one|question)|for this|nodes?|linked list|tree|graph)\b/i.test(text)) return null;
    const own = `${p.title} ${p.task}`.toLowerCase();
    const x = HOWTO.find(([, re]) => { const w = re.exec(text); return w && !own.includes(w[0].toLowerCase()); });
    return x ? (APP().PAT_BY_ID || {})[x[0]] : null;
  }
  function offlineAnswer(p, room, text, ctx = {}) {
    const about = META.find(([re]) => re.test(text)); if (about) return about[1](p);
    const d = CK.describe(p, text), why = /^(so |but |and |ok )*(?:(why|when|where) (does|do|is|are|would|can|did|should) (?!i know (if|whether|that)\b)|(how) (does|is|did|can|would) (it|this|that|the (?!input|output)\w+) |how do (i|we|you) know (when|where|which)\b)/i.exec(text);
    const seen = d.known || !practiceLocked(p) || room.msgs.some((m) => m.intent === "solution" || (m.r === "check" && passed(m.check))) || (room.hint || 0) > 1;
    if (why && seen && !d.slower && !/\b(slow|wrong|fail\w*)\b/i.test(text)) {
      const cost = /\bO\(|\bbig.?o\b|complexity|\bfast\b|\blinear\b/i.test(text) ? blocksOf(p).slice(0, 2).map((k) => CK.TECH[k].cost) : [];
      if (cost.length) return `**${timeOf(p.sols[0])}:** ${cost.join("; ")}.\n\n**The key idea:** ${p.idea}`;
      return `**${/^(why|how)$/i.test(why[2] || why[5] || "") ? "Why it works" : "The key idea"}:** ${p.idea}`;
    }
    // "is the list sorted?" is about the input, "can I sort it?" is an approach
    const input = !/\b(i|we|you)\b/i.test(text) || /\b(sorted|assume|given|guaranteed|sure)\b/i.test(text) || !d.named.length;
    if (input && p.limits && SIZE.test(text)) return offlineLimits(p);
    const a = input && answersFor(p, text);
    if (a) return `Good question, ask it in the interview too.\n${a}`;
    if (d.known) return "";
    const named = d.named.filter((k) => !CK.EXPLICIT[k] || CK.EXPLICIT[k].test(text));
    if (named.length) return `None of the ways I know for this problem uses ${CK.list(named.map(CK.techName))}. That doesn't make it wrong: write it down and press **Check my code**, the tests will tell.\n\n**To think about:** ${firstQ(p)}`;
    if (/^(and |but |so |ok |okay )*what (if|happens|would happen)\b/i.test(text)) { ctx.acts = [["tab:viz", "▶ Visualize"]]; return WATCH; }
    if (HOW_DO.test(text) || /^how to\b/i.test(text)) return `I can't answer that exactly, but this may help.\n\n${offlineHint(p, room)}`;
    ctx.acts = [["do:explain", "Explain the problem"], ["do:hint", "Give me a hint"], ["do:check", "Check my code"]];
    return CANT(p);
  }

  /* ---- mock interview ---- */
  // answer the clarifying questions they asked, and name the ones they forgot
  function answerAsked(p, text) {
    const all = asks(p), hit = all.filter((x) => CK.overlap(text, x.q) >= 1), rest = all.filter((x) => !hit.includes(x));
    if (p.limits && SIZE.test(text)) hit.push({ q: "How big can the input be?", a: limitsLine(p) });
    const line = (x) => `- *${x.q}* ${x.a}`;
    const L = [];
    if (!hit.length) hit.push(...CK.aboutInput(p, dataOf(p).edge || [], text).facts);
    if (hit.length) L.push(`Good question${hit.length > 1 ? "s" : ""}.\n${hit.map(line).join("\n")}`);
    else L.push(/\?/.test(text) ? "Good question. Assume the friendliest case that fits the examples." : "You didn't ask anything yet, so let me help.");
    if (rest.length) L.push(`${hit.length ? "**You could also have asked:**" : "**Worth asking here:**"}\n${rest.map(line).join("\n")}`);
    return L.join("\n\n");
  }
  const LOST = /^(sorry,? )?(i )?(really |honestly |just |still )*(don'?t|do not|have no|no) (know|idea|clue|understand|get (it|this|that))\b.{0,40}$|^(idk|not sure|((i'?m|i am) )?(really |still |totally |completely )*(lost|stuck|confused)|(this|it)('s| is) (too |very |so )?(hard|difficult))\b.{0,30}$/i;
  const isLost = (text) => LOST.test(CK.spell(text));
  function smallTalk(p, room, text) {
    const lc = lastCheckMsg(room), hi = /^(hi|hello|hey|good [mae])/i.test(text), ta = /^(many )?(thank|thx|ty\b|cheers)/i.test(text);
    const next = room.mode === "interviewer" ? "For another round, press **Start the interview**. For one more question, press **Ask me a follow-up**."
      : room.mode === "talk" ? "Explain your approach as you'd say it in an interview, and I'll make it clearer. Or press **Script for this problem**."
      : lc && passed(lc.check) ? "Your last check passed. Say the idea and the cost once out loud, then go on to the next problem." : "Tell me your idea in one or two sentences, or press **Check my code** when you've written something.";
    return `${hi ? "Hello!" : ta ? "You're welcome." : "OK."} ${next}`;
  }
  function offlineInterview(p, room, text, intent) {
    const d = dataOf(p), follow = p.follow && p.follow.length ? p.follow : ["How would you solve it another way?"];
    if (intent === "iv-score") { room.iv = 0; return offlineScore(p, room); }
    if (intent === "iv-follow") { room.fi = ((room.fi || 0) % follow.length) + 1; return `**Interviewer:** ${follow[room.fi - 1]}`; }
    if (!intent && !room.iv && room.ivEnd && CK.isSmall(text)) return smallTalk(p, room, text);
    if (intent === "iv-repeat" && room.iv) return `**Interviewer:** Of course. ${room.iv < 5 ? `${p.task}\n\n` : ""}${["", "What questions do you have before you start?", "Tell me your approach before you write any code.", "Write it, here or in the **Try it** tab. Then press **Check my code**.", "How would you test this? Give me two awkward inputs, and what your code returns for them.", follow[0]][room.iv]}`;
    if (intent === "iv-start" || !room.iv) {
      room.iv = 1; room.ivStart = Date.now(); room.ivEnd = null;
      const [a, b] = d.ex[0] ? io(p, d.ex[0]) : ["", ""];
      return `**Interviewer:** Here's the problem. ${p.task}${a ? `\n\nFor example: \`${a}\` → \`${b}\`.` : ""}\n\nTake a moment. What questions do you have before you start?`;
    }
    if (room.iv > 1 && p.limits && text.length < 90 && /\?\s*$/.test(text) && SIZE.test(text)) return `**Interviewer:** ${limitsLine(p)} Now go on where you were.`;
    if (room.iv === 1) { room.iv = 2; return `**Interviewer:** ${answerAsked(p, text)}\n\nNow tell me your approach before you write any code.`; }
    if (room.iv === 2 && isLost(text)) return `**Interviewer:** That's fine. Say the simplest way that works first, even if it's slow. Then we'll make it faster.\n\n**To think about:** ${firstQ(p)}`;
    if (room.iv === 2) { room.iv = 3; return `${offlineApproach(p, text)}\n\n**Interviewer:** OK, go ahead and write it, here or in the **Try it** tab. Then press **Check my code**.`; }
    if (room.iv === 3) { room.iv = 4; return "**Interviewer:** How would you test this? Give me two awkward inputs, and what your code returns for them."; }
    if (room.iv === 4) {
      room.iv = 5;
      const covered = d.edge.filter((e) => CK.overlap(text, e.label) >= 1).length;
      return `${covered || CK.EDGE_WORDS.test(text) ? "Good, that's on my list too. This is all of it:" : "This is what I'd want to see:"}\n${d.edge.map((e) => `- ${e.label}: \`${io(p, e, 90).join("` → `")}\``).join("\n")}\n\n**Interviewer:** Last question. ${follow[0]}`;
    }
    room.iv = 0; if (!room.ivEnd) room.ivEnd = Date.now();
    return `Thanks, that's the end of the mock interview.\n\n${offlineScore(p, room)}`;
  }

  /* ---- beginner: explain the problem, explain words ---- */
  const BACK = { "str[][]": "a list of lists of texts", "str[]": "a list of texts", node: "one node of the tree (or `None`)", list: "the first node of the new list", tree: "the root of the tree", graph: "the copy of that node", "prefix@0": "`k`, how many items count. The first `k` places of the list are checked too" };
  const TYPE = { int: "a whole number", float: "a number with decimals", str: "a text", bool: "`True` or `False`", "int[]": "a list of whole numbers", "str[]": "a list of texts", "int[][]": "a list of lists of whole numbers", "str[][]": "a grid of characters", list: "the first node of a linked list",
    "list[]": "a list of linked lists", tree: "the root of a binary tree", node: "a node of the tree", graph: "a node of a graph", "void@0": "nothing: you change the list itself" };
  function offlineExplain(p) {
    const d = dataOf(p), e = d.ex[0], L = [`**In plain words:** ${p.task}`], m = /\((.*)\)->(.*)/.exec(p.sig.replace(/\s/g, ""));
    if (m) {
      L.push(`**What you get:**\n${m[1].split(",").map((x) => x.split(":")).filter((x) => x[1]).map(([n, t]) => `- \`${n}\`: ${TYPE[t] || t}`).join("\n")}`);
      L.push(`**What you give back:** ${BACK[m[2]] || TYPE[m[2]] || m[2]}.`);
    } else L.push("**What you write:** a class. LeetCode makes one object and then calls its methods, one after the other.");
    if (e) { const [a, b] = io(p, e, 320); L.push(`**Example 1:** \`${a}\` → \`${b}\`${e.why ? `\n${e.why.replace(/^./, (c) => (/^[a-z] /.test(e.why) ? c : c.toUpperCase()))}.` : ""}`); }
    if (p.limits) L.push(`**How big it gets on LeetCode:** ${limitsLine(p)} ${p.means}`);
    L.push("**How to start:**\n1. Cover the answer and solve Example 1 by hand, slowly.\n2. Notice what you look at, and what you have to remember.\n3. Say it in one sentence. That sentence is nearly your code.\n4. Stuck? **▶ Visualize** plays the solution step by step.");
    if (p.note) L.push(`**Good to know:** ${p.note}`);
    return L.join("\n\n");
  }
  function offlineTerm(p, text) {
    const hits = termsIn(text).slice(0, 2);
    if (hits.length) return hits.map((g) => glossLine(g, true)).join("\n\n");
    return "Which word? Tap one, or type your own question, such as “what's the difference between BFS and DFS?”";
  }
  const TERM_ACTS = ["bigo", "dict", "set", "pointers", "window", "binary", "stack", "queue", "heap", "recursion", "linked", "tree", "graph", "dp"];

  /* ---- speed, another way, follow-ups, trade-offs ---- */
  const X = (n) => (n >= 9.5 ? Math.round(n) : n.toFixed(1));
  const FITS = (per) => (per < 0.3 ? "It hardly grows: that fits O(1) or O(log n)." : per < 1.35 ? "That fits O(n) or O(n log n)." : per < 1.7 ? "That's between O(n) and O(n²)." : per < 2.4 ? "That fits O(n²)." : "That's O(n³) or worse.");
  // how the running time grew in the measurement (coach.py)
  function growText(g) {
    if (!g) return "";
    const pts = g.points || [], a = pts[0], b = pts[pts.length - 1];
    if (g.deep) return `With ${g.deep} the recursion gets deeper than Python allows (about 1000 calls). Say that in an interview, and offer a loop or your own stack.`;
    if (g.err) return `On a larger input your code stops with **${g.err.type}**: ${g.err.msg}.`;
    if (pts.length < 2) return "Even a small input took too long to measure how the time grows.";
    if (g.factor) return `One more item makes it about **${X(g.factor)} times** slower. That's normal here: the number of results grows just as fast.`;
    const ours = a.ref && b.ref ? 2 ** (Math.log(b.ref / a.ref) / Math.log(b.n / a.n)) : 0;
    return `Twice the input takes your code about **${X(2 ** g.power)} times** as long${ours ? ` (our solution: ${X(ours)} times)` : ""}. ${g.per !== g.power ? "" : FITS(g.per)}`.trim();
  }
  // the growth as a cost: from the measurement, or from the loops in the code
  const GROWN = (g, tech) => { const per = g && g.power && g.per === g.power ? g.per : null; return per >= 2.4 ? "O(n³)" : per >= 1.7 || (per == null && (tech || []).includes("nested")) ? "O(n²)" : ""; };
  // the known solution that is closest to their code (the text decides between two that use the same techniques)
  function closest(p, tech, code) {
    const t = new Set(tech || []);
    return p.sols.map((s, i) => { const S = s.tech || [], both = S.filter((k) => t.has(k)).length; return { s, v: (S.length || t.size ? both / Math.max(1, new Set([...S, ...t]).size) : 1) + (code ? 0.3 * CK.similarity(code, s.code) : 0) - i * 0.01 }; }).sort((x, y) => y.v - x.v)[0].s;
  }
  function offlinePerf(p, m) {
    const c = m && m.check;
    if (!c || c.load || !c.ok) return "**First make it right, then make it fast.** Fix the problem above, then press **Speed review** again.";
    const s = closest(p, c.tech, m.code), L = [], slow = (c.lint || []).filter((l) => l.sev === "slow"), best = p.sols[0];
    // too slow, but the closest known solution is a fast one: then it isn't that solution
    const other = c.speed === "slow" && CK.costRank(s.time) <= CK.costRank(best.time), grown = GROWN(m.grow, c.tech);
    if (m.grow) L.push(`**Measured:** ${growText(m.grow)}`);
    const why = (other && c.tech.includes("nested") ? ["nested"] : CK.blocks({ sols: [{ tech: c.tech }] })).map((k) => CK.TECH[k].cost).slice(0, 2);
    const reasons = why.length ? `\n${why.map((x) => `- ${x[0] === "`" ? x : x[0].toUpperCase() + x.slice(1)}.`).join("\n")}` : "";
    L.push(other ? `**The theory:** your code does much more work than it has to${grown ? `, about ${grown}` : ""}.${reasons}` : `**The theory:** your code looks like “${lower(s.label)}”: ${costOf(s)}.${reasons}`);
    if (slow.length) L.push(`**What costs time:**\n${slow.map((l) => `- Line ${l.line}: ${l.msg}`).join("\n")}`);
    if (c.speed === "slow" || CK.costRank(s.time) > CK.costRank(best.time)) L.push(`**There's a faster way:** ${best.time}. ${firstQ(p)}`);
    else if (!slow.length) L.push("**That's as fast as it gets** for this problem.");
    L.push(other ? `**Say it in the interview:** “This works, but it takes ${grown || "too long"}, because … I think I can get to ${best.time} if I …”` : `**Say it in the interview:** “The time is ${s.time}, because … The extra memory is ${s.space}, because I store …”`);
    return L.join("\n\n");
  }
  // techniques that need memory for what they store
  const MEM = ["map", "set", "heap", "queue", "stack", "memo", "table", "recursion", "prefix"];
  // the next challenge, asked the way an interviewer asks: faster, with less memory, or with other tools
  function pickChallenge(p, room, c, code) {
    const tech = c.tech || [], best = p.sols[0], cost = CK.costRank;
    if (c.speed === "slow") return { label: best.label, need: [], ban: [], fast: true, text: `**in ${timeOf(best)}**`, gain: "Your first version is right, but too slow for large inputs." };
    const mine = new Set(tech), at = closest(p, tech, code), done = room.doneCh || [], all = [];
    p.sols.forEach((s) => {
      if (s === at || done.includes(s.label)) return;
      const S = s.tech || [], need = S.filter((k) => !mine.has(k) && k !== "nested"), ban = tech.filter((k) => !S.includes(k) && k !== "nested");
      const faster = cost(s.time) < cost(at.time), slower = cost(s.time) > cost(at.time), leaner = cost(s.space) < cost(at.space);
      if ((!need.length && !ban.length) || (slower && !leaner)) return;
      if (faster) return all.push({ v: 4, label: s.label, need: ban.length ? [] : need, ban, text: `**in ${timeOf(s)}**`, gain: `Yours takes ${at.time}.` });
      if (leaner) {
        const no = MEM.filter((k) => !S.includes(k)), useful = no.some((k) => mine.has(k));
        return all.push({ v: slower ? 1 : 3, label: s.label, need: useful ? [] : need, ban: no, lean: true, text: `**with only ${s.space} extra memory**`, gain: `Yours needs ${at.space}.${slower ? ` It may take more time: ${s.time}.` : ""}` });
      }
      // same cost, other tools
      const w = ban.includes("recursion") ? ["without", "recursion"] : ["memo", "path", "recursion", "union", "binary", "queue", "stack", "heap", "table", "set", "map", "prefix", "window", "pointers", "sort", "bits"].filter((k) => need.includes(k)).map((k) => ["with", k])[0] || ["without", ban[0]];
      if (w[1] === "table" && cost(s.space) > cost(at.space)) return;          // a bigger table for nothing isn't a challenge
      all.push({ v: 2, label: s.label, need: w[0] === "with" ? [w[1]] : [], ban: w[0] === "with" ? [] : [w[1]], text: `**${w[0]} ${CK.techName(w[1])}**`, gain: `It costs ${costOf(s)}.` });
    });
    return all.sort((x, y) => y.v - x.v)[0] || null;
  }
  function offlineAlt(p, room) {
    const lc = lastCheckMsg(room), ok = lc && lc.check.ok ? lc : null, follow = p.follow || [];
    if (!ok) return `Solve it first (press **Check my code** until it's ✓). Then I'll ask you to solve it a different way.${p.sols.length > 1 && !practiceLocked(p) ? `\n\nI know ${p.sols.length} ways for this one: ${p.sols.map((s) => `**${lower(s.label)}** (${s.time})`).join(", ")}.` : ""}`;
    const ch = pickChallenge(p, room, ok.check, ok.code);
    if (!ch) return `You've used the ways that I know for this problem. To go further:\n${follow.slice(0, 2).map((f) => "- " + f).join("\n")}`;
    room.challenge = ch;
    return `**Challenge:** solve it again ${ch.text}. ${ch.gain}${ch.fast ? ` ${firstQ(p)}` : lvl() !== "expert" ? ` (One way: *${lower(ch.label)}*.)` : ""}\n\nWrite it in **Try it** and press **Check my code**. ${ch.fast ? "I'll check that it's right AND that a large input is quick." : ch.lean ? "I'll check that it's right AND that it uses nothing that grows, such as a dict, a set or recursion. (I can't see every list, so look at that yourself.)" : "I'll check that it's right AND that it does it the other way."}\n\nThen compare the two out loud: which one is easier to explain, and which one would you choose?`;
  }
  // after a check during a challenge
  function challengeNote(room, c) {
    const ch = room.challenge;
    if (!ch || !c.ok) return "";
    const has = new Set(c.tech || []), fail = ch.fast ? !passed(c) : ch.ban.some((k) => has.has(k)) || !ch.need.every((k) => has.has(k));
    if (fail) return `It's right, but the challenge is to solve it ${ch.text}.`;
    room.doneCh = (room.doneCh || []).concat(ch.label);
    room.challenge = null;
    return `🎯 **Challenge done:** right on every test, ${ch.text.replace(/\*/g, "")}. Now say which version you'd choose, and why.`;
  }
  function offlineFollow(p, room) {
    const u = p.follow && p.follow.length ? p.follow : ["The input no longer fits into memory. What changes?"];
    room.fu = ((room.fu || 0) % u.length) + 1;
    return `**Follow-up:** ${u[room.fu - 1]}\n\nAnswer out loud first: what changes, which part of your code changes with it, and what does it cost now?`;
  }
  function offlineTradeoffs(p) {
    const L = ["**Trade-offs worth saying out loud:**"], S = p.sols, a = S[0], b = S[1];
    if (b) L.push(`- “I see more than one way:” ${S.map((s) => `*${lower(s.label)}* (${costOf(s)})`).join(", or ")}.`);
    if (b && CK.costRank(b.space) < CK.costRank(a.space)) L.push(CK.costRank(b.time) > CK.costRank(a.time) ? "- “I spend more memory to save time. If memory were short, I'd choose the other way.”" : `- “Both take the same time, but the second way needs only ${b.space} extra memory. I'd choose the one that I can explain better.”`);
    else if (b && CK.costRank(b.time) > CK.costRank(a.time)) L.push(`- “${b.label} is easier to get right, but it costs ${b.time}. For a small input that would be fine.”`);
    blocksOf(p).slice(0, 2).forEach((k) => L.push(`- “${CK.TECH[k].cost.replace(/^./, (c) => c.toUpperCase())}.”`));
    if (blocksOf(p).includes("recursion")) L.push("- “Recursion is short to write. For very deep inputs I'd use a loop with my own stack.”");
    L.push(`- “An input I'd test because of this choice: ${(dataOf(p).edge[0] || {}).label || "the smallest one"}.”`);
    return L.join("\n");
  }

  /* ---- quiz: which word matches this description? ---- */
  const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const reEsc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function quizQuestion(p, room) {
    const asked = room.quizAsked || [];
    const near = blocksOf(p).map((k) => gloss(CK.TECH[k].g)).filter(Boolean);
    const pool = [...new Set(near.concat(shuffle(GLOSS)))].filter((g) => !asked.includes(g.k));
    const g = pool[0] || shuffle(GLOSS)[0];
    room.quizAsked = asked.concat(g.k).slice(-24);
    // hide the word's own name in its description
    const SKIP = /^(first|search|with|names?|that|list|average|bits|memory|extra)$/i;
    const names = g.n.split(/\s*[/()]\s*/).map((x) => x.trim()).filter((x) => x.length > 1).concat(g.n.split(/[\s/()…,]+/).filter((w) => w.length > 3 && !SKIP.test(w)));
    let d = g.d.replace(/`/g, "");
    names.sort((a, b) => b.length - a.length).forEach((n) => { d = d.replace(new RegExp(`(^|\\W)${reEsc(n)}(?:e?s)?(?!\\w)`, "gi"), "$1___"); });
    const words = (x) => x.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
    const others = shuffle(GLOSS.filter((o) => o.k !== g.k && !words(o.n).some((w) => words(g.n).includes(w)))).slice(0, 3);
    const opts = shuffle([g].concat(others));
    return { t: `**Quick quiz:** which word is this?\n“${d}”`, acts: opts.map((o) => [`quiz:${g.k}:${o.k}`, o.n]), quiz: g.k };
  }
  function quizAnswer(room, right, pick) {
    const g = gloss(right), o = gloss(pick), ok = right === pick;
    const q = room.quizScore || { r: 0, t: 0 };
    q.t++; if (ok) q.r++;
    room.quizScore = q;
    return `${ok ? `✓ **Right: ${g.n}.**` : `✗ Not quite. The answer is **${g.n}**. *${o.n}* is something else: ${((/^(.*?[.:?])(?:\s|$)/.exec(o.d) || [0, o.d])[1]).replace(/[.:]$/, "")}.`}\n\n${glossLine(g, true)}\n\nScore so far: ${q.r} of ${q.t}. Press **Quiz me** for another one.`;
  }

  /* ---- spot the bug: the solution with one tested mistake in it ---- */
  const plantBug = (p, b) => { const l = p.sols[0].code.split("\n"); return l.slice(0, b.at).concat(b.put, l.slice(b.at + b.cut)).join("\n"); };
  function bugReveal(p, room, b, how) {
    room.bug = null;
    room.bugsDone = (room.bugsDone || []).concat(b.at + ":" + b.id);
    room.bugScore = room.bugScore || { r: 0, t: 0 };
    room.bugScore.t++; if (how !== "reveal") room.bugScore.r++;
    const head = how === "fixed" ? "✓ **You fixed it.** Your version passes every test." : how === "found" ? "✓ **Yes, that's it.**" : "**Here's the bug:**";
    const a = `\`${LAB.argsText(p, b.args, 200)}\``, want = `\`${LAB.resultText(p, b.want, b.args, 120)}\``;
    const got = b.endless ? "it never stops" : b.err ? `it stops with **${b.err}**` : `it returns \`${LAB.resultText(p, b.got, b.args, 120)}\``;
    const cause = b.what.replace(/^`[^`]*` became `[^`]*`: /, "").replace(/`/g, "");
    return [head, `**What changed (line ${b.line}):** ${b.what.replace(/^./, (c) => c.toUpperCase())}.`, `**An input that shows it:** ${a}. The answer is ${want}, but ${got}.`,
      `**Say it like this:** “${b.subtle ? "The examples still pass, but another input breaks it." : "One of the examples already fails."} The cause: ${cause}. I'd fix it and keep that input as a test.”`,
      `Bugs found: ${room.bugScore.r} of ${room.bugScore.t}. Press **Spot the bug** for another one.`].join("\n\n");
  }
  // help: a question about the puzzle, not an answer to it
  function bugJudge(p, room, text, help) {
    const b = room.bug;
    if (!help && CK.foundBug(b, text)) return { t: bugReveal(p, room, b, "found") };
    b.tries = (b.tries || 0) + 1;
    if (b.tries < 3) return { t: b.tries === 1 ? `${help ? "" : "Not quite. "}Look closely at **${CK.BUG_AREA[b.id] || "each line"}**, and try the input \`${LAB.argsText(p, b.args, 120)}\` by hand.` : `${help ? "" : "Still not it. "}It's near **line ${b.line}**. What should that part do?`, acts: [["bug:reveal", "Show me the bug"]] };
    return { t: bugReveal(p, room, b, "reveal") };
  }

  /* ---- spoken answers: pace and filler words ---- */
  const FILLERS = /\b(um+|uh+|erm|you know|basically|actually|sort of|kind of|i mean)\b|\blike,/gi;
  function voiceStats(text, sec) {
    const n = (String(text).match(/\S+/g) || []).length, f = {};
    (String(text).match(FILLERS) || []).forEach((x) => { const k = x.toLowerCase().replace(/,$/, ""); f[k] = (f[k] || 0) + 1; });
    return { sec: Math.round(sec), words: n, wpm: sec > 2 ? Math.round(n / (sec / 60)) : 0, fillers: f };
  }
  function deliveryNote(v, always) {
    if (!v || !v.wpm) return "";
    const fl = Object.entries(v.fillers || {}), nf = fl.reduce((a, x) => a + x[1], 0);
    const pace = v.wpm > 175 ? "fast: pause between the steps, aim for 120 to 160" : v.wpm < 100 ? "slow: thinking is fine, but keep talking, aim for 120 to 160" : "a good pace";
    if (!always && v.wpm >= 100 && v.wpm <= 175 && nf < 2) return "";
    return `**Delivery:** ${v.sec} s, ${v.wpm} words a minute (${pace})${nf ? ` · filler words: ${fl.map(([k, n]) => `“${k}” ×${n}`).join(", ")}` : ""}.`;
  }

  /* ---- weak spots over all rooms (cached in localStorage) ---- */
  const WEAK = CK.WEAK;
  function drillFor(k, skip) {
    const A = APP(), all = A.LC || [], done = (A.state && A.state.done) || {}, want = CK.WEAK_TAGS[k] || [];
    let best = null, bs = 0;
    all.forEach((x, i) => {
      if (done[x.id] || (skip || []).includes(x.id)) return;
      const sc = (x.tags || []).filter((t) => want.includes(t)).length * 10 - i / 1000;
      if (sc > bs) { bs = sc; best = x; }
    });
    return best;
  }
  function buildProfile(rooms) {
    const P = { at: Date.now(), tried: 0, solved: 0, firstTry: 0, hints: 0, solEarly: 0, bugs: { r: 0, t: 0 }, quiz: { r: 0, t: 0 }, weak: {}, revisit: [], due: dueList(), scores: [] };
    rooms.forEach((r) => {
      const checks = checksOf(r);
      if (r.bugScore) { P.bugs.r += r.bugScore.r; P.bugs.t += r.bugScore.t; }
      if (r.quizScore) { P.quiz.r += r.quizScore.r; P.quiz.t += r.quizScore.t; }
      (r.scores || []).forEach((x) => P.scores.push({ id: r.id, at: x.at, rows: x.rows }));
      if (!checks.length) return;
      P.tried++;
      const st = stats(r), seen = new Set();
      if (st.firstOk) P.solved++;
      if (st.firstOk === 1) P.firstTry++;
      P.hints += st.hints; if (st.sol) P.solEarly++;
      checks.forEach((m) => CK.kindsOf(m.check, m.fix).forEach((k) => WEAK[k] && seen.add(k)));
      seen.forEach((k) => { (P.weak[k] = P.weak[k] || []).push(r.id); });
      if (!st.firstOk || st.sol || st.hints >= 3 || st.attempts >= 5) P.revisit.push({ id: r.id, why: !st.firstOk ? "not solved yet" : st.sol ? "solved after opening the solution" : st.hints >= 3 ? `${st.hints} hints` : `${st.attempts} checks` });
    });
    P.top = Object.entries(P.weak).map(([k, ids]) => ({ k, n: ids.length, ids })).sort((a, b) => b.n - a.n);
    P.scores.sort((a, b) => a.at - b.at);
    P.rubric = rubricSummary(P.scores);
    return P;
  }
  /* spaced review: 1, 3, 7, 14, then 30 days after each day you solved it */
  const GAPS = [1, 3, 7, 14, 30];
  function dueInfo(id) {
    const at = ((APP().state || {}).done || {})[id]; if (!at) return null;       // not ticked
    const t = (solves[id] || []).slice();
    if (at > 1e12 && !t.some((x) => dayOf(x) === dayOf(at))) t.push(at);
    if (!t.length) return null;                                                   // solved on another device, date unknown
    const reps = t.length, ago = dayOf(Date.now()) - dayOf(Math.max(...t)), gap = GAPS[Math.min(reps, GAPS.length) - 1];
    return { reps, ago, gap, due: ago >= gap, over: ago - gap };
  }
  const dueList = () => (APP().LC || []).map((p) => ({ id: p.id, ...dueInfo(p.id) })).filter((x) => x.due).sort((a, b) => b.over - a.over);
  // per-rubric averages: latest score per problem, plus first vs recent trend
  function rubricSummary(scores) {
    if (!scores.length) return null;
    const avg = (list) => { const t = {}, n = {}; list.forEach((x) => x.rows.forEach(([k, v]) => { t[k] = (t[k] || 0) + v; n[k] = (n[k] || 0) + 1; })); const o = {}; Object.keys(t).forEach((k) => { o[k] = +(t[k] / n[k]).toFixed(1); }); return o; };
    const latest = {}; scores.forEach((x) => { latest[x.id] = x; });
    const now = avg(Object.values(latest));
    const trend = scores.length >= 4 ? { from: avg(scores.slice(0, 3)), to: avg(scores.slice(-3)) } : null;
    const weakest = Object.entries(now).sort((a, b) => a[1] - b[1])[0];
    return { now, trend, weakest: weakest ? { k: weakest[0], v: weakest[1] } : null, n: scores.length };
  }
  const profile = () => { try { return JSON.parse(LS.get("pydsa.coach.profile", "null")); } catch (e) { return null; } };
  async function refreshProfile() {
    const rooms = (await allRooms()).filter((r) => !room || r.id !== room.id);
    if (room) rooms.push(room);
    const P = buildProfile(rooms);
    LS.set("pydsa.coach.profile", JSON.stringify({ ...P, weak: undefined, scores: undefined, due: undefined, top: P.top.slice(0, 8), revisit: P.revisit.slice(0, 20) }));
    return P;
  }
  // "X tripped you up in N other problems": only for things seen in 2+ rooms
  function repeatNote(kinds, pid) {
    const P = profile(); if (!P || !P.top) return "";
    const hit = P.top.find((w) => kinds.has(w.k) && WEAK[w.k] && w.ids.filter((x) => x !== pid).length >= 2);
    if (!hit) return "";
    return `**This happened before:** ${WEAK[hit.k][0]} tripped you up in ${hit.ids.filter((x) => x !== pid).length} other problems too. ${WEAK[hit.k][1]}`;
  }
  function historyLine() {
    const P = profile(); if (!P) return "";
    const me = cur && cur.id, plainText = (s) => s.replace(/`/g, "");
    const top = (P.top || []).map((w) => ({ ...w, n: w.ids.filter((x) => x !== me).length })).filter((w) => w.n >= 2 && WEAK[w.k]).sort((a, b) => b.n - a.n).slice(0, 3);
    const L = [], R = P.rubric;
    if (top.length) L.push(`their code most often broke on ${top.map((w) => `${plainText(WEAK[w.k][0])} (${w.n} problems)`).join(", ")}. First-try correct: ${P.firstTry}/${P.tried}`);
    if (R && R.weakest && R.n >= 2) L.push(`their weakest interview skill so far is ${R.weakest.k} (${R.weakest.v}/5 over ${R.n} scored sessions)`);
    return L.length ? `LEARNER HISTORY (from their other problems): ${L.join("; ")}. When relevant, nudge them on these.` : "";
  }

  /* ---- which rule answers this message? ---- */
  function offlineReply(p, room, text, intent, m, ctx) {
    const r = offlineReplyCore(p, room, text, intent, m, ctx);
    const v = ctx && ctx.voice ? deliveryNote(ctx.voice, room.mode === "talk") : "";
    return v ? `${r}\n\n${v}` : r;
  }
  function offlineReplyCore(p, room, text, intent, m, ctx = {}) {          // ctx.acts: buttons under the answer
    if (intent === "explain") return offlineExplain(p);
    if (intent === "limits") return offlineLimits(p);
    if (intent === "term" || (room.mode !== "interviewer" && !intent && isTermQ(text))) return offlineTerm(p, text);
    if (intent === "perf") return offlinePerf(p, m || lastCheckMsg(room));
    if (intent === "alt") return offlineAlt(p, room);
    if (intent === "follow") return offlineFollow(p, room);
    if (intent === "tradeoffs") return offlineTradeoffs(p);
    if (intent && /^hint/.test(intent)) return (room.mode === "interviewer" ? "**Interviewer:** Sure, here's a nudge. Tell me how it changes your plan.\n\n" : text && isLost(text) ? "That's fine, most people start there. Take it step by step.\n\n" : "") + offlineHint(p, room);
    if (room.mode === "interviewer" || /^iv-/.test(intent || "")) {
      const r = offlineInterview(p, room, text, intent);
      return m ? `${nextAfterCheck(p, m)}\n\n${r}` : r;
    }
    if (intent === "edges") return offlineEdges(p);
    if (intent === "score") return offlineScore(p, room);
    if (m) return nextAfterCheck(p, m);
    if (!intent && CK.isSmall(text)) return smallTalk(p, room, text);
    if (room.mode === "talk" || ["script", "opening", "stuck", "rewrite"].includes(intent)) {
      if (intent === "rewrite" || (room.mode === "talk" && text && !intent)) return `${offlineApproach(p, text)}\n\n${offlineTalk(p, "script")}`;
      return offlineTalk(p, intent === "opening" ? "opening" : intent === "stuck" ? "stuck" : "script");
    }
    if (intent === "mine") { const a = lastApproach(room); return a ? offlineApproach(p, a) : "Tell me your idea first, in one or two sentences: what do you store, what happens in each round, and what do you return at the end?"; }
    if (isLost(text)) return `That's fine, most people start there. Take it step by step.\n\n${offlineHint(p, room)}`;
    return (CK.isQuestion(text) && offlineAnswer(p, room, text, ctx)) || offlineApproach(p, text);
  }
  // the next step after a check (the card above it already shows the verdict)
  function nextAfterCheck(p, m) {
    const c = m.check, f = c.fail, L = [], lv = lvl();
    if (c.load) {
      L.push(c.load.type === "Missing" ? "**Next:** keep the `class Solution` line and the name of the function as LeetCode gives them. Everything else is up to you." : "**Next:** read the message above, look at that line and the line before it, and check again. In an interview, just say: “that's a typo, let me fix it.”");
    } else if (f) {
      if (f.timeout) L.push("**Next:** find the loop that never ends. Which variable should change in every round, and does it change in EVERY branch?");
      else if (f.err && f.err.type === "WrongKind") L.push("**Next:** look at your `return` lines. What kind of value does each of them give back, and what does the problem ask for?");
      else if (f.err) L.push(`**Next:** press **▶ Step through it** and stop just before line ${f.err.line || "…"}. What are the values there?`);
      else L.push(`**Next:** go through \`${LAB.argsText(p, f.args, 120)}\` by hand, or press **▶ Step through it**. At which step do you expect something else?`);
      const trap = (p.traps || []).map((t) => [t, CK.overlap(t, f.label + " " + (f.err ? f.err.type : ""))]).sort((a, b) => b[1] - a[1])[0];
      if (!m.fix && trap && trap[1] > 0) L.push(`**A common trap here:** ${trap[0]}`);
      else if (!m.fix && lv === "beginner") L.push(`**Think about it this way:** ${firstQ(p)}`);
    } else if (c.speed === "slow") {
      L.push(`**The answers are right, but it's too slow.** There's a way with ${p.sols[0].time}. ${firstQ(p)}`);
      const s = (c.lint || []).find((l) => l.sev === "slow"); if (s) L.push(`**Start with line ${s.line}:** ${s.msg}`);
    } else if (c.speed === "wrong") {
      L.push("**It works on small inputs, but a large one fails.** Look for a fixed limit, such as a start value of 1000 or a list of a fixed size.");
    } else {
      const s = closest(p, c.tech, m.code), slower = CK.costRank(s.time) > CK.costRank(p.sols[0].time);
      L.push("**Nice.** Now say it out loud in three sentences: the idea, the cost, and one awkward input that you handled.");
      if (c.speed === "deep") L.push("**One detail:** on a very large input the recursion gets too deep for Python. Mention it, and say you could use a loop or your own stack.");
      if (slower) L.push(`**Can you beat it?** Yours looks like “${lower(s.label)}”, ${s.time}. There's a way with ${p.sols[0].time}. ${firstQ(p)}`);
      if (lv === "expert") L.push("**Push further:** **Speed review**, **Solve it another way**, or a **Harder follow-up**.");
      else if ((p.follow || [])[0]) L.push(`Be ready for the follow-up: *${p.follow[0]}*`);
      if (lv === "beginner") L.push("Tomorrow, write it once more from memory. That's what makes it stick.");
    }
    if (!passed(c)) L.push(repeatNote(CK.kindsOf(c, m.fix), p.id));
    return L.filter(Boolean).join("\n\n");
  }

  /* =====================================================================
     SAFE MARKDOWN (subset; two spaces in front of a dash make a sub-item)
     ===================================================================== */
  function mdToHTML(src) {
    const blocks = [];
    const keep = (code, lang) => { blocks.push({ code: code.replace(/\n+$/, ""), eg: lang === "eg", spoiler: lang === "spoiler", diff: lang === "diff" }); return `\u0000${blocks.length - 1}\u0000`; };
    let s = String(src || "").replace(/\u0000/g, "")
      // fenced blocks need a newline after the opening fence (an unclosed one runs to the end while streaming)
      .replace(/```[ \t]*(\w+)?[ \t]*\n([\s\S]*?)(?:\n?[ \t]*```|$)/g, (m, lang, code) => "\n" + keep(code, lang) + "\n")
      // one-line fences: ```python x = 1 ```
      .replace(/```(?:python|py)?[ \t]+([^`\n]+?)[ \t]*```/gi, (m, code) => keep(code));
    s = esc(s)
      .replace(/`([^`\n]+)`/g, (m, c) => `<code>${c.replace(/\*/g, "&#42;").replace(/_/g, "&#95;")}</code>`) // a * or _ in code is never bold or italic
      .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1<i>$2</i>")
      .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, "$1<i>$2</i>");
    const lines = s.split("\n"), out = [];
    let list = null;
    const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
    for (const ln of lines) {
      let m;
      if ((m = /^( *)[-•*]\s+(.*)/.exec(ln))) { if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; } const d = Math.min(m[1].length >> 1, 5); out.push(`<li${d ? ` class="l${d}"` : ""}>${m[2]}</li>`); }
      else if ((m = /^\s*\d+[.)]\s+(.*)/.exec(ln))) { if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; } out.push(`<li>${m[1]}</li>`); }
      else if ((m = /^#{1,4}\s+(.*)/.exec(ln))) { close(); out.push(`<p><b>${m[1]}</b></p>`); }
      else if (!ln.trim()) close();
      else { close(); out.push(`<p>${ln}</p>`); }
    }
    close();
    const acts = '<button type="button" class="btn small ghost" data-cm="copy">Copy</button><button type="button" class="btn small ghost" data-cm="try">Put in Try it</button><button type="button" class="btn small ghost" data-cm="check">Check this</button>';
    return out.join("").replace(/<p>\u0000(\d+)\u0000<\/p>|\u0000(\d+)\u0000/g, (m, a, b) => {
      const { code, eg, spoiler, diff } = blocks[a != null ? a : b], pre = `<pre class="py" tabindex="0"><code>${hl(code)}</code></pre>`;
      if (diff) return `<div class="cm-code eg cfix"><pre class="py">${code.split("\n").map((l) => `<span class="dl${l[0] === "-" ? " d-del" : l[0] === "+" ? " d-ins" : ""}">${esc(l[0] || " ")}${hl(l.slice(1))}</span>`).join("")}</pre></div>`;
      if (eg) return `<div class="cm-code eg">${pre}</div>`;
      const box = `<div class="cm-code">${pre}<div class="cm-code-act">${acts}</div></div>`;
      return spoiler ? `<details class="cm-spoiler"><summary>This looks like the full solution. Show it anyway?</summary>${box}</details>` : box;
    });
  }
  const plain = (s) => String(s || "").replace(/```[\s\S]*?(```|$)/g, " (code on screen) ").replace(/[*`#_>]/g, "").replace(/\s+/g, " ").trim();
  // Python code in a message: a fenced block, or everything from the first `class` / `def` line on
  function extractCode(t) {
    t = LAB.tidy(t);
    const f = /```(?:python|py)?[ \t]*\n?([\s\S]*?)```/i.exec(t);
    if (f) return /\bdef\b|\bclass\b/.test(f[1]) ? f[1].replace(/^\n+|\s+$/g, "") : "";
    const m = /(^|\n)((?:from|import) [^\n]+\n[\s\S]*?)?((?:class|def) +\w+[^\n]*:[ \t]*(?:\n|$|return\b)[\s\S]*)$/.exec(t);
    return m ? ((m[2] || "") + m[3]).replace(/\s+$/, "") : "";
  }


  /* =====================================================================
     UI
     ===================================================================== */
  let speakOn = LS.get("pydsa.coach.speak", "0") === "1", autoSend = LS.get("pydsa.coach.autosend", "0") === "1";
  let offlineChosen = false, askedDownload = false;

  const ICON = {
    mic: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    send: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z" fill="currentColor"/></svg>',
    stop: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
  };
  const MODES = [["coach", "Coach"], ["interviewer", "Interviewer"], ["talk", "Talk track"]];
  const CHIPS = {
    coach: {
      beginner: [["explain", "Explain the problem"], ["approach", "Here's my idea…"], ["hint", "Give me a hint"], ["check", "Check my code"], ["read", "Read my code"], ["term", "Explain a word"], ["quiz", "Quiz me"], ["solution", "Show solution"]],
      intermediate: [["approach", "Here's my approach…"], ["check", "Check my code"], ["hint", "Give me a hint"], ["edges", "Awkward inputs"], ["bug", "Spot the bug"], ["alt", "Solve it another way"], ["solution", "Show solution"]],
      expert: [["approach", "Here's my approach…"], ["check", "Check my code"], ["perf", "Speed review"], ["bug", "Spot the bug"], ["alt", "Solve it another way"], ["follow", "Harder follow-up"], ["solution", "Show solution"]],
    },
    interviewer: {
      beginner: [["iv-start", "Start the interview"], ["check", "Check my code"], ["hint", "I'm stuck: hint"], ["iv-score", "I'm done: score me"]],
      intermediate: [["iv-start", "Start the interview"], ["check", "Check my code"], ["iv-follow", "Ask me a follow-up"], ["iv-score", "I'm done: score me"]],
      expert: [["iv-start", "Start the interview"], ["check", "Check my code"], ["iv-follow", "Ask me a follow-up"], ["perf", "Discuss the speed"], ["iv-score", "I'm done: score me"]],
    },
    talk: {
      beginner: [["script", "Script for this problem"], ["read", "Narrate my code"], ["opening", "Opening lines"], ["stuck", "What to say when stuck"], ["rewrite", "Rewrite my explanation"], ["term", "Explain a word"]],
      intermediate: [["script", "Script for this problem"], ["read", "Narrate my code"], ["rewrite", "Rewrite my explanation"], ["opening", "Opening lines"], ["stuck", "What to say when stuck"], ["score", "Score my explanation"]],
      expert: [["rewrite", "Rewrite my explanation"], ["read", "Narrate my code"], ["tradeoffs", "Trade-offs to mention"], ["script", "Script for this problem"], ["score", "Score my explanation"]],
    },
  };
  const chipsFor = (mode) => (CHIPS[mode] || CHIPS.coach)[lvl()];
  const CHIP_TEXT = {
    check: "Check my code.", read: "Read my code back to me in plain English.",
    hint: "Can I get a hint?", edges: "Which awkward inputs should I test?", "iv-start": "Let's start the mock interview.", "iv-follow": "Ask me a follow-up question.",
    "iv-score": "I'm done. How did I do?", script: "Give me a script for how to talk through this problem.", opening: "How should I open when I get this problem?",
    stuck: "What should I say if I get stuck on this one?", score: "Score my explanation so far.", rewrite: "Rewrite my last explanation so it sounds clear and confident.",
    explain: "Explain this problem in simple words.", term: "Can you explain a word?", perf: "How fast is my code?", alt: "Challenge me to solve it another way.",
    follow: "Give me a harder follow-up.", tradeoffs: "Which trade-offs should I mention?", quiz: "Quiz me on a word.", bug: "Give me code with a bug to find.",
  };

  function ensureRoot() {
    if (root) return root;
    root = document.createElement("div");
    root.id = "coach"; root.className = "coach"; root.hidden = true;
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "false"); root.setAttribute("aria-labelledby", "coach-title");
    root.innerHTML = `
      <div class="coach-head">
        <div class="coach-titles"><div class="coach-kicker">Coach chat</div><h2 id="coach-title" class="coach-title"></h2></div>
        <button type="button" class="coach-status" data-c="models" title="AI model and downloads"></button>
        <button type="button" class="icon-btn" data-c="menu" aria-label="More options" aria-haspopup="true" aria-expanded="false">⋯</button>
        <button type="button" class="icon-btn" data-c="close" aria-label="Close coach chat">✕</button>
        <div class="coach-menu" role="menu" hidden>
          <button type="button" role="menuitem" data-c="models">AI model & downloads</button>
          <button type="button" role="menuitem" data-c="voice">Voice model & downloads</button>
          <button type="button" role="menuitem" data-c="profile">My progress & weak spots</button>
          <button type="button" role="menuitem" data-c="rooms">All chat rooms</button>
          <button type="button" role="menuitem" data-c="export">Export this chat (.md)</button>
          <button type="button" role="menuitem" data-c="clear" class="danger">Clear this chat</button>
        </div>
      </div>
      <div class="coach-bar">
        <div class="coach-modes seg small" role="radiogroup" aria-label="Coach mode">${MODES.map(([k, t]) => `<button type="button" role="radio" data-mode="${k}">${t}</button>`).join("")}</div>
        <span class="coach-timer" role="timer" aria-label="Interview time" hidden></span>
        <label class="coach-level" title="How much I explain"><span>Level</span><select data-c="level">${LEVELS.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label>
      </div>
      <div class="coach-log" aria-live="polite" aria-relevant="additions"></div>
      <div class="coach-chips"></div>
      <form class="coach-form" autocomplete="off">
        <div class="coach-rec" hidden><span class="dot"></span><span class="rec-t">0:00</span><span class="rec-meter"><i></i></span><span class="rec-msg">Listening… click the mic or press Ctrl/⌘+M to stop · Esc cancels</span></div>
        <div class="coach-row">
          <label class="sr-only" for="coach-input">Message</label>
          <textarea id="coach-input" rows="2" placeholder="Type or press the mic and explain your approach…"></textarea>
          <button type="button" class="coach-mic" data-c="mic" aria-label="Speak (Ctrl/⌘+M)" title="Speak (Ctrl/⌘+M), hold to talk">${ICON.mic}</button>
          <button type="submit" class="coach-send btn primary" aria-label="Send">${ICON.send}</button>
        </div>
        <div class="coach-opts">
          <label><input type="checkbox" data-c="autosend" ${autoSend ? "checked" : ""}> Send voice automatically</label>
          <label><input type="checkbox" data-c="speak" ${speakOn ? "checked" : ""}> Read replies aloud</label>
          <span class="coach-kbd">Enter sends · Shift+Enter new line</span>
        </div>
      </form>`;
    document.body.appendChild(root);
    wire();
    clockT = setInterval(tickClock, 1000);
    // typing anywhere (the Try it box too) counts as activity
    document.addEventListener("input", () => { lastAct = Date.now(); }, true);
    return root;
  }

  async function open(p, opts = {}) {
    if (!p || p.revision) return;
    ensureRoot();
    if (rec) cancelRec();
    if (cur && cur.id !== p.id) { room = null; $(".coach-log", root).innerHTML = ""; }
    cur = p;
    $(".coach-title", root).textContent = label(p);
    root.hidden = false;
    document.body.classList.add("coach-open");
    // the examples, puzzles and hints of this problem are in its own small file
    const [rm] = await Promise.all([loadRoom(p.id), LAB.data(p.id).catch(() => toast("Couldn't load this problem's examples. Some answers will be short."))]);
    if (cur !== p || root.hidden) return;
    room = rm;
    if (opts.mode) room.mode = opts.mode;
    renderModes(); renderChips(); renderLog(); updateStatus();
    const ta = $("#coach-input", root);
    if (!opts.noFocus) setTimeout(() => ta.focus(), 30);
    if (!room.msgs.some((m) => m.r !== "check")) welcome();
    else reviewPrompt();
    lastAct = Date.now(); nudged = 0; tickClock();
    prewarm();
  }
  function close() {
    if (!root) return;
    if (rec) cancelRec();
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* none */ }
    root.hidden = true;
    document.body.classList.remove("coach-open");
    const b = cur && document.querySelector(`[data-coach="${CSS.escape(cur.id)}"]`); // back to where the learner was
    if (b) b.focus();
  }
  // this problem is due for a spaced review: offer to solve it again from memory (once a day)
  function reviewPrompt() {
    const d = dueInfo(cur.id), today = new Date().toDateString();
    if (!d || !d.due || room.reviewAsked === today) return;
    room.reviewAsked = today;
    addMsg({ r: "assistant", local: true, ui: true, acts: [["recall:start", "Start from memory"]], t: `**Review time.** You solved this ${d.ago} day${d.ago === 1 ? "" : "s"} ago. Solving it again from memory now is what makes it stick (review ${d.reps}). Close the Solution tab, start the clock, and talk while you write.` });
  }
  const LEVEL_ACTS = [["level:beginner", "I'm new to this"], ["level:intermediate", "I know the basics"], ["level:expert", "I'm interview-ready: push me"]];
  function welcome() {
    const ai = aiState();
    const lines = [
      `Hi! This is your room for **${cur.title}**. It stays in this browser until you clear its site data.`,
      "- **Coach:** explain your approach (type or press the mic) and I'll say what works and what's missing. Or just ask: “give me a hint”, “why is my code wrong?”",
      "- **Interviewer:** a mock interview with questions, a follow-up and a score.",
      "- **Talk track:** how to say each step out loud.",
      "",
      "Write your code in **Try it** (or paste it here) and press **Check my code**: I run it on the examples, awkward inputs, random inputs and one large input, and you can step through it line by line.",
      ai === "none" ? "\n_Your browser can't run the AI model (no WebGPU), so I'm the built-in offline coach. Voice still works._" : "",
    ];
    const P = profile(), w = P && P.top && P.top.find((x) => x.n >= 2 && !x.ids.includes(cur.id) && WEAK[x.k]);
    if (w) lines.push(`\n**From your other problems:** ${WEAK[w.k][0]} tripped you up in ${w.n} of them. ${WEAK[w.k][1]}`);
    const today = new Date().toDateString(), due = dueList().filter((d) => d.id !== cur.id);
    let acts = level ? null : LEVEL_ACTS;
    if (due.length && LS.get("pydsa.coach.dueSeen", "") !== today) {
      LS.set("pydsa.coach.dueSeen", today);
      lines.push(`\n**${due.length} problem${due.length > 1 ? "s are" : " is"} due for review** (you solved ${due.length > 1 ? "them" : "it"} a while ago: write ${due.length > 1 ? "them" : "it"} again from memory so it sticks).`);
      if (level) acts = [["open:profile", "See what's due"]];
    }
    if (!level) lines.push("\n**How much do you know already?** I'll adjust how I explain things (change it any time with **Level** at the top).");
    addMsg({ r: "assistant", t: lines.join("\n"), local: true, ui: true, acts }, false);
  }
  const LEVEL_INTRO = {
    beginner: "**Beginner level.** I use plain words, explain every technical one, and go in small steps. Start with **Explain the problem**.",
    intermediate: "**Intermediate level.** Direct feedback on your approach, awkward inputs and interview habits.",
    expert: "**Expert level.** I hold you to a senior bar: awkward inputs, exact costs, why it's right, other approaches, follow-ups and time. Once your code passes, try **Solve it another way**.",
  };
  function setLevel(k) {
    if (!LEVELS.some((x) => x[0] === k)) return;
    const changed = k !== level;
    level = k; LS.set("pydsa.coach.level", k);
    if (!root || !room) return;
    $("[data-c=level]", root).value = k;
    renderChips();
    root.querySelectorAll('[data-act^="level:"]').forEach((b) => { b.disabled = true; b.classList.toggle("on", b.dataset.act === "level:" + k); });
    renderLog(); // cards show more or less detail per level
    if (changed || !room.msgs.some((m) => m.lvl)) addMsg({ r: "assistant", t: LEVEL_INTRO[k], local: true, ui: true, lvl: k }, false);
  }
  function renderModes() {
    root.querySelectorAll("[data-mode]").forEach((b) => { const on = b.dataset.mode === room.mode; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
  }
  function renderChips() {
    $(".coach-chips", root).innerHTML = chipsFor(room.mode).map(([k, t]) => `<button type="button" class="cchip${k === "check" ? " main" : ""}" data-chip="${k}">${t}</button>`).join("");
    const sel = $("[data-c=level]", root); if (sel) sel.value = lvl();
  }
  // "LeetCode 15" in an answer is a link
  const bodyHTML = (t) => { const h = mdToHTML(t); return APP().lcLinks ? APP().lcLinks(h) : h; };
  function msgHTML(m, i) {
    if (m.r === "check") return `<div class="cm cm-check ${passed(m.check) ? "ok" : m.check && m.check.ok ? "mid" : "bad"}" data-i="${i}">${checkCardHTML(m)}</div>`;
    const who = m.r === "user" ? "You" : m.offline ? "Offline coach" : m.r === "assistant" ? "Coach" : "";
    if (m.work) return `<div class="cm cm-work" data-i="${i}"><span class="spin"></span><div class="cm-body">${mdToHTML(m.t)}</div></div>`;
    const pic = m.pic != null && dataOf(cur).pics && dataOf(cur).pics[m.pic] ? `<div class="dv-pic cm-pic">${VIZ.draw(dataOf(cur).pics[m.pic], 0)}</div>` : "";
    const acts = m.acts ? `<div class="cm-acts">${m.acts.map(([k, t]) => {
      const on = k === "level:" + level, q = /^quiz:/.test(k) && m.answered ? k.split(":") : null;
      const cls = on ? " on" : q ? (q[2] === q[1] ? " right" : q[2] === m.answered ? " wrong" : "") : "";
      return `<button type="button" class="btn small${cls}" data-act="${esc(k)}"${(/^level:/.test(k) && level) || q ? " disabled" : ""}>${esc(t)}</button>`;
    }).join("")}</div>` : "";
    return `<div class="cm cm-${m.r}${m.offline ? " off" : ""}" data-i="${i}"><div class="cm-who">${who}${m.via === "voice" ? ` <span class="cm-via" title="Spoken${m.voice ? `: ${m.voice.words} words in ${m.voice.sec} s` : ""}">🎙${m.voice ? ` ${Math.floor(m.voice.sec / 60)}:${String(m.voice.sec % 60).padStart(2, "0")} · ${m.voice.wpm} wpm` : ""}</span>` : ""}</div><div class="cm-body">${m.r === "user" ? mdToHTML(m.t) : bodyHTML(m.t)}</div>${pic}${acts}</div>`;
  }
  const inlineMD = (x) => mdToHTML(x).replace(/^<p>|<\/p>$/g, "");
  const msText = (x) => (x == null ? "–" : x >= 1000 ? (x / 1000).toFixed(1) + " s" : x >= 10 ? Math.round(x) + " ms" : x >= 0.1 ? x.toFixed(1) + " ms" : x.toFixed(2) + " ms");
  // sizes, your time and our time, with a bar for each
  function growHTML(g) {
    const pts = (g && g.points) || []; if (pts.length < 2) return "";
    const top = Math.max(...pts.map((x) => Math.max(x.ms, x.ref || 0))), bar = (v, k) => `<span class="gr-bar ${k}"><i style="width:${Math.max(1.5, (100 * v) / top).toFixed(1)}%"></i></span>`;
    return `<table class="cc-grow"><thead><tr><th>Input</th><th>Your code</th><th>Our solution</th></tr></thead><tbody>${pts.map((x) => `<tr><td>${esc(x.size)}</td><td>${bar(x.ms, "me")}${msText(x.ms)}</td><td>${x.ref != null ? bar(x.ref, "ref") + msText(x.ref) : "–"}</td></tr>`).join("")}</tbody></table>`;
  }
  function checkHead(c) {
    const f = c.fail;
    if (c.load) return "✗ Your code doesn't run yet";
    if (f) return `✗ ${f.timeout ? "Endless loop?" : f.err ? (f.err.type === "WrongKind" ? "Wrong kind of answer" : "It crashes") : "Wrong answer"} on ${/^Example|^a |^random/.test(f.label) ? esc(f.label.replace(/^random/, "a random")) : `“${esc(f.label)}”`}`;
    if (c.speed === "slow") return "◐ Right answers, but too slow";
    if (c.speed === "wrong") return "◐ Right on small inputs, wrong on a large one";
    return `✓ Accepted · ${c.tests.length} tests${c.random ? ` + ${c.random} random inputs` : ""}`;
  }
  function checkCardHTML(m) {
    const p = byId(m.pid) || cur, c = m.check || {}, f = c.fail, rows = [], tests = c.tests || [], good = tests.filter((t) => t.ok).length;
    if (c.load) rows.push(LAB.errorHTML(c.load, p));
    if (f) {
      rows.push(`<dl class="ex-io"><dt>input</dt><dd><code>${esc(LAB.argsText(p, f.args, 420))}</code></dd><dt>expected</dt><dd><code>${esc(LAB.resultText(p, f.want, f.args, 300))}</code></dd>${"out" in f ? `<dt class="b">yours</dt><dd class="b"><code>${esc(LAB.resultText(p, f.out, f.args, 300))}</code></dd>` : ""}</dl>`);
      if (f.timeout) rows.push(`Still running after ${f.seconds} seconds, so I stopped it.`);
      else if (f.err) rows.push(LAB.errorHTML(f.err, p, true));
      else if (f.out === null && f.want !== null) rows.push("Your function returned <code>None</code>. Is a <code>return</code> missing on this path?");
      else { const h = CK.diffHint(p, f.want, f.out, f.args); if (h) rows.push(`<div class="cc-vdiff">${inlineMD(h)}</div>`); }
      if (f.print) rows.push(`<details><summary>What your code printed</summary><pre tabindex="0">${esc(LAB.cut(f.print, 1500))}</pre></details>`);
    }
    const b = c.big;
    if (b && c.speed === "fine") rows.push(`<span class="muted">Large input (${esc(b.size)}): ${msText(b.ms)}, our solution ${msText(b.ref_ms)}.</span>`);
    else if (b && c.speed === "slow") rows.push(`Large input (${esc(b.size)}): ${b.timeout ? `not finished after ${b.seconds} seconds` : msText(b.ms)}. Our solution needs ${msText(b.ref_ms)}. ${LAB.slowThere(p)}`);
    else if (b && c.speed === "deep") rows.push(`<span class="muted">Large input (${esc(b.size)}): the recursion goes deeper than Python's normal limit of 1000 calls. LeetCode allows more.</span>`);
    else if (b && c.speed === "wrong") rows.push(`Large input (${esc(b.size)})${b.err ? `: ${esc(b.err.type)}: ${esc(b.err.msg)}` : ` gives a wrong answer${b.want ? `: <code>${esc(b.out)}</code> instead of <code>${esc(b.want)}</code>` : ""}`}.`);
    if (m.grow) rows.push(growHTML(m.grow));
    (c.lint || []).forEach((l) => rows.push(`⚠ ${l.line ? `<b>Line ${l.line}:</b> ` : ""}${inlineMD(l.msg)}`));
    if (tests.length) rows.push(`<details><summary>Tests (${good} of ${tests.length} passed${c.random ? `, and ${c.random} random inputs` : ""})</summary><div class="tc-row">${tests.map((t) => `<span class="tc ${t.ok ? "ok" : "bad"}"${t.args ? ` title="${esc(LAB.argsText(p, t.args, 300))}"` : ""}>${t.ok ? "✓" : "✗"} ${esc(t.label)}</span>`).join("")}</div></details>`);
    if (!c.load && !(f && f.timeout)) rows.push(`<button type="button" class="btn small" data-steps="${m.at}">▶ Step through it</button>`);
    const who = `<div class="cm-who">Code check${m.n ? ` <span class="muted">· number ${m.n}</span>` : ""}${m.from === "try" ? ' <span class="muted">· in the Try it tab</span>' : ""}</div>`;
    const body = `${rows.map((r) => `<div class="cc-row">${r}</div>`).join("")}<details class="cc-code"><summary>The code I checked</summary><pre class="py" tabindex="0"><code>${hl(m.code || "")}</code></pre></details>`;
    return m.from === "try" ? `<details class="cc-try">${`<summary><span class="cc-head">${checkHead(c)}</span>`}${who}</summary>${body}</details>` : `${who}<div class="cc-head">${checkHead(c)}</div>${body}`;
  }
  function renderLog() {
    const log = $(".coach-log", root);
    log.innerHTML = room.msgs.map(msgHTML).join("");
    log.scrollTop = log.scrollHeight;
  }
  // the list of messages changed behind our back: draw it again, but never while an answer is being written
  function repaint(rm) {
    if (rm !== room || !root || root.hidden) return;
    stale = busy || streaming;
    if (!stale) renderLog();
  }
  // rm: the room the answer belongs to (the learner may have opened another one meanwhile)
  function addMsg(m, persist = true, rm = room) {
    m.at = m.at || Date.now();
    while (rm.msgs.some((x) => x.at === m.at)) m.at++;   // also used as the message's id
    rm.msgs.push(m);
    if (persist) saveRoom(rm);
    if (rm !== room || !root) return null;
    const log = $(".coach-log", root);
    log.insertAdjacentHTML("beforeend", msgHTML(m, room.msgs.length - 1));
    log.scrollTop = log.scrollHeight;
    if (persist && m.r === "user") AI().persist();
    return log.lastElementChild;
  }
  function updateMsgEl(el, m) {
    const b = el.querySelector(".cm-body"); if (b) b.innerHTML = bodyHTML(m.t) || '<span class="typing"><i></i><i></i><i></i></span>';
    const log = $(".coach-log", root);
    if (log.scrollHeight - log.scrollTop - log.clientHeight < 160) log.scrollTop = log.scrollHeight;
  }

  /* ---------------- AI state ---------------- */
  let gpuOK = null;
  function aiState() {
    if (ENGINE()) return "ready";
    if (gpuOK === false) return "none";
    const L = AI().llm;
    if (L.loadedId) return "ready";
    if (L.busy) return "loading";
    return "off";
  }
  async function updateStatus(text) {
    if (!root) return;
    if (gpuOK === null && !ENGINE()) { const g = await AI().gpu(); gpuOK = g.ok; }
    const st = aiState(), b = $(".coach-status", root), m = AI().llm.chosen();
    b.className = "coach-status " + st;
    b.innerHTML = text ? esc(text) : st === "ready" ? `<i></i>${esc(ENGINE() ? "Test model" : m.name)}` : st === "loading" ? `<i></i>Loading ${esc(m.name)}…` : st === "none" ? "<i></i>Offline coach" : offlineChosen ? "<i></i>Offline coach · set up AI" : "<i></i>Set up AI coach";
  }
  // load the model in the background if it's already downloaded
  async function prewarm() {
    if (ENGINE() || offlineChosen) return;
    const g = await AI().gpu(); gpuOK = g.ok;
    if (!g.ok) { updateStatus(); return; }
    const m = AI().llm.chosen();
    if (AI().llm.loadedId || AI().llm.busy) return updateStatus();
    if (await AI().llm.isCached(m)) loadLLM(m).catch(() => {});
    else updateStatus();
  }
  let loadPromise = null;
  function loadLLM(m, onProgress) {
    if (loadPromise) return loadPromise;
    updateStatus();
    loadPromise = AI().llm.load(m, (p) => { updateStatus(`${Math.round(p.progress * 100)}% ${m.name}`); onProgress && onProgress(p); })
      .then((x) => { loadPromise = null; updateStatus(); return x; }, (e) => { loadPromise = null; updateStatus(); throw e; });
    return loadPromise;
  }
  /* ---------------- sending ---------------- */
  // Python takes a moment to start: show what is going on in a small message
  async function working(rm, text, fn) {
    const m = { r: "assistant", t: text, local: true, ui: true, work: true, at: Date.now() };
    rm.msgs.push(m);
    let el = null;
    if (rm === room) { const log = $(".coach-log", root); log.insertAdjacentHTML("beforeend", msgHTML(m, rm.msgs.length - 1)); log.scrollTop = log.scrollHeight; el = log.lastElementChild; }
    const set = (t) => { m.t = t; if (el && el.isConnected) updateMsgEl(el, m); };
    let mine = text;
    const off = PY.on((s, t) => set(s === "loading" && t ? t : mine));
    if (PY.state !== "ready") set(PY.text || "Starting Python…");
    try { return await fn((t) => { mine = t; set(t); }); }
    finally { off(); if (el) el.remove(); const k = rm.msgs.indexOf(m); if (k >= 0) rm.msgs.splice(k, 1); if (el && rm === room) renumber(); }
  }
  // message numbers on the page follow the list after one was taken out
  const renumber = () => root.querySelectorAll(".coach-log > [data-i]").forEach((b, i) => { b.dataset.i = i; });
  const cutArgs = (a) => (JSON.stringify(a || null).length < 2500 ? a : null);
  // what is kept of a check
  function slim(r) {
    const f = r.fail;
    return {
      ok: !!r.ok, ...(r.speed ? { speed: r.speed } : {}), random: r.random || 0, ...(r.load ? { load: r.load } : {}), tests: (r.tests || []).map((t) => ({ label: t.label, ok: t.ok, args: cutArgs(t.args) })),
      ...(f ? { fail: { label: f.label, args: f.args, want: f.want, ...("out" in f ? { out: f.out } : {}), ...(f.err ? { err: f.err } : {}), ...(f.timeout ? { timeout: true, seconds: f.seconds } : {}), ...(f.print ? { print: String(f.print).slice(0, 1500) } : {}) } } : {}),
      ...(r.big ? { big: r.big } : {}), lint: r.lint || [], tech: r.tech || [],
    };
  }
  const STAGE = (t) => (t.stage === "tests" ? `Testing: ${t.label}…` : t.stage === "random" ? `Random inputs: ${t.done} of ${t.of}…` : t.stage === "big" ? `Large input (${t.size})…` : "");
  // run the tests and collect the warnings
  async function checkCode(p, rm, code, say) {
    const r = await LAB.runCheck(p, code, (t) => { const s = STAGE(t); if (s) say(s); });
    if (!r.load) { try { Object.assign(r, await PY.ask({ kind: "review", code, sig: p.sig }, { ms: 6000 })); } catch (e) { /* only the warnings are missing */ } }
    return { r: "check", code, check: slim(r), facts: CK.facts(p, r), n: checksOf(rm).length + 1, pid: p.id };
  }
  // wrong: is it one small change away from passing every test?
  async function findFix(p, m) {
    const d = dataOf(p), f = m.check.fail;
    const q = { kind: "fix", code: m.code, sig: p.sig, how: p.cmp, ref: p.sols[0].code, ex: d.ex.map((e) => ({ args: e.args, out: e.out })), edge: d.edge, gen: d.gen, fail: { args: f.args, want: f.want } };
    try { return (await PY.ask(q, { ms: 12000 })).fix || undefined; } catch (e) { return undefined; }
  }
  // draw one message again after it got more details
  function redraw(rm, m) {
    const el = rm === room && root && $(`.coach-log > [data-i="${rm.msgs.indexOf(m)}"]`, root); if (!el) return;
    el.insertAdjacentHTML("beforebegin", msgHTML(m, rm.msgs.indexOf(m))); el.remove();
  }
  const growFacts = (g, p, c, code) => { const s = closest(p, c.tech, code); return `SPEED: ${growText(g).replace(/\*\*/g, "")} Measured: ${(g.points || []).map((x) => `${x.size}: ${msText(x.ms)}${x.ref != null ? ` (reference ${msText(x.ref)})` : ""}`).join("; ")}. ${c.speed === "slow" && CK.costRank(s.time) <= CK.costRank(p.sols[0].time) ? `The code is slower than the known solutions${GROWN(g, c.tech) ? `, about ${GROWN(g, c.tech)}` : ""}` : `The code looks like the known solution "${s.label}" (${costOf(s)})`}; the best known is ${costOf(p.sols[0])}.`; };
  const NO_CODE = { check: ["check", "Check my code"], perf: ["review", "Speed review"], read: ["read", "Read my code"] };
  // the chat is narrow: a comment at the end of a long line goes above it, or nobody would see it
  const narrow = (code) => code.replace(/^( *)(\S.*?) {2,}(#.*)$/gm, (line, ind, a, note) => (line.length > 44 ? `${ind}${note}\n${ind}${a}` : line));
  // short answers that need no check and no model
  const QUICK = {
    viz: () => ({ t: "The **▶ Visualize** tab runs the solution line by line, on an example or on an input of your own. To step through **your** code, press **Visualize my code** in **Try it**.", acts: [["tab:viz", "▶ Visualize"], ["tab:try", "Open Try it"]] }),
    next: (p) => nextNote(p) || { t: "You've solved everything that practises the same ideas. The **Review** page shows what's due next." },
    howto: (p, text) => { const t = howto(p, text); return { t: `**${t.title}**, from **Code to Remember**:\n\`\`\`python\n${narrow(t.blocks[0].code)}\n\`\`\``, acts: [["pat:" + t.id, "Open the whole template"]] }; },
    about: (p) => ({ t: `I'm the coach for **${p.title}**. ${aiState() === "ready" ? "The answers come from an AI model that runs in your browser; what I say about your code comes from really running it." : "I work with rules, not with an AI model: I'm quick and I work offline, but I can't answer every question."} Ask in your own words, for example:\n- “explain the problem”\n- “give me a hint”\n- “why is my code wrong?”\n- “how fast is my code?”\n- “is there another way?”\n- “what is a hash map?”` }),
  };
  const argNames = (p) => (String(p.sig).match(/\w+(?=\s*:)/g) || []).map((x) => x.toLowerCase());
  // the puzzle is what we're talking about right now: the last message still offers its answer
  const puzzling = (rm) => { const m = rm.bug && rm.msgs.slice().reverse().find((x) => x.r !== "user"); return !!(m && (m.acts || []).some(([k]) => k === "bug:reveal")); };
  // the last approach the learner described here
  const lastApproach = (rm) => { const m = rm.msgs.slice().reverse().find((x) => x.r === "user" && !x.ui && (!x.intent || x.intent === "approach") && !CK.isSmall(x.t) && !isLost(x.t) && !CK.isQuestion(x.t) && !extractCode(x.t)); return m ? m.t : ""; };
  // the wish behind a typed or spoken message; "it" only means the code when there is some
  function wanted(p, rm, text) {
    const w = CK.wish(text, rm.mode, argNames(p)), code = LAB.savedCode(p) || lastCheckMsg(rm);
    if (puzzling(rm) && (w === "hint" || w === "more" || ((w === "check" || w === "bug") && !/\bmy\b/i.test(text) && CK.isQuestion(text)) || isLost(text))) return "bug-hint";
    if (!w && rm.mode !== "interviewer" && howto(p, text)) return "howto";
    // "how does it work?": at the start it's about this chat, later about the solution
    if (w === "about" && /\bwork\b/i.test(text) && !/\b(coach|chat|bot|you)\b/i.test(text) && rm.msgs.some((m) => m.r === "assistant" && !m.ui)) return null;
    if (w === "mine") return !lastApproach(rm) && code ? "check" : w;
    if ((w === "check" || w === "perf") && !code && !CK.namesCode(text)) return rm.mode !== "coach" ? null : lastApproach(rm) ? "mine" : w;
    if (w === "more") {                                 // the same again; otherwise an AI model goes on with its answer
      const last = (rm.msgs.slice().reverse().find((x) => x.r === "user") || {}).intent;
      return /^(hint|quiz|bug|follow|alt|next)$/.test(last || "") ? last : aiState() === "ready" ? "more" : "hint";
    }
    return w === "small" ? null : w;
  }

  async function send(text, opts = {}) {
    if (!cur || !room) return false;
    if (busy || streaming) { toast("One moment: I'm still answering."); return false; }
    const p = cur, rm = room, post = (m, keep) => addMsg(m, keep, rm);
    let intent = opts.intent || null;
    text = (text || "").trim();
    let code = opts.code || (text ? extractCode(text) : "");
    if (!intent && text && !opts.code) {
      // with code in the message, only the words around it count
      const w = wanted(p, rm, code ? LAB.tidy(text).replace(code, " ").replace(/```\w*/g, " ") : text);
      if (!code || /^(check|perf|read)$/.test(w || "")) intent = w;
    }
    if (intent === "solution") return showSolution(text);
    lastAct = Date.now(); nudged = 0;
    if (intent === "quiz") {
      post({ r: "user", t: text || CHIP_TEXT.quiz, intent });
      const q = quizQuestion(p, rm);
      post({ r: "assistant", t: q.t, local: true, acts: q.acts });
      return;
    }
    if (intent === "bug") return bugStart(text);
    if (intent === "bug-hint") {
      post({ r: "user", t: text, intent });
      const r = bugJudge(p, rm, text, true);
      post({ r: "assistant", t: r.t, local: true, acts: r.acts });
      if (!rm.bug) refreshProfile();
      return;
    }
    if (QUICK[intent]) {
      const r = QUICK[intent](p, text);
      post({ r: "user", t: text, intent }); post({ r: "assistant", t: r.t, local: true, acts: r.acts });
      return speak(r.t);
    }
    if (NO_CODE[intent] && !code) {
      code = LAB.savedCode(p) || "";
      if (!code && intent !== "check") { const lc = lastCheckMsg(rm); if (lc) code = lc.code; }
      if (!code && intent === "read" && text && !/\bmy\b/i.test(text)) return showSolution(text);      // "explain the solution"
      if (!code) {
        const [verb, chip] = NO_CODE[intent];
        if (text) post({ r: "user", t: text, intent, ui: true }, false);
        post({ r: "assistant", t: `There's no code to ${verb} yet. Write it in the **Try it** tab (or paste it here), then press **${intent === "read" && rm.mode === "talk" ? "Narrate my code" : chip}** again.`, local: true, ui: true, acts: [["tab:try", "Open Try it"]] }, false);
        return;
      }
    }
    if (!text && !intent) return;
    if (intent === "read") {
      post({ r: "user", t: text || CHIP_TEXT.read, intent });
      busy = true; setBusy(true);
      try {
        const r = await working(rm, "Reading your code…", () => PY.ask({ kind: "read", code, sig: p.sig }, { ms: 8000 }));
        const talk = rm.mode === "talk";
        const t = r.load ? `I can't read it yet: **${r.load.type}**${r.load.line ? ` on line ${r.load.line}` : ""}: ${r.load.msg}. ${LAB.errorHelp(r.load, p) || ""}`
          : `**${talk ? "Your code, as you'd say it" : "Your code in plain English"}:**\n${readText(r.steps || [], talk)}\n\n${talk ? "Say it once with your own words, and add a “because” to the two most important lines." : "Does it say what you meant? If a line surprises you, that's the one to look at."}`;
        post({ r: "assistant", t, local: true });
        speak(t);
      } catch (e) { post({ r: "assistant", t: `I couldn't read the code: ${LAB.failText(e)}`, local: true, ui: true }, false); }
      finally { busy = false; setBusy(false); }
      return;
    }
    // a question about a word ("what's a heap?") outside the interview
    if (!intent && rm.mode !== "interviewer" && !code && isTermQ(text)) intent = "term";
    const voice = opts.via === "voice" && opts.voice && opts.voice.wpm ? opts.voice : undefined;
    post({ r: "user", t: text || CHIP_TEXT[intent] || "Check my code.", via: opts.via || "text", intent, voice });
    // an answer to an open "spot the bug" puzzle is judged here, by rules
    if (rm.bug && !intent && !code && text && (!/\?\s*$/.test(text) || CK.foundBug(rm.bug, text))) {
      const r = bugJudge(p, rm, text);
      post({ r: "assistant", t: r.t, local: true, acts: r.acts });
      if (!rm.bug) refreshProfile();
      return;
    }
    // "explain a word" with nothing specific: offer the common ones as buttons
    if (intent === "term" && !termsIn(text).length) {
      post({ r: "assistant", t: offlineTerm(p, ""), local: true, acts: TERM_ACTS.map((k) => ["term:" + k, gloss(k).n]) });
      return;
    }
    busy = true; setBusy(true);
    try {
      let m = null;
      const ctx = { voice };
      if (voice) {
        const f = Object.entries(voice.fillers || {}).map(([k, n]) => `"${k}" x${n}`).join(", ");
        ctx.extra = `VOICE STATS (the learner SPOKE this message): ${voice.sec} s, ${voice.wpm} words/min, filler words: ${f || "none"}. ${rm.mode === "talk" ? "End with one line of delivery feedback (aim for 120-160 words/min, fewer fillers)." : "Mention delivery in one line only if the pace is outside 100-175 words/min or there are 3+ filler words."}`;
      }
      if (intent === "explain") { const e = dataOf(p).ex[0]; if (e) ctx.extra = `EXAMPLE 1: ${io(p, e, 400).join("  →  ")}${e.why ? ` because ${e.why}` : ""}`; ctx.pic = 0; }
      if (intent === "term") {
        const g = termsIn(text).slice(0, 3);
        if (g.length) ctx.extra = "DEFINITIONS (ground your answer in these):\n" + g.map((x) => `${x.n}: ${x.d} Example: ${x.x} Tip: ${x.t}`).join("\n");
      }
      if (code) {
        const prevFix = (lastCheckMsg(rm) || {}).fix;
        try {
          m = await working(rm, "Running your code…", (say) => checkCode(p, rm, code, say));
        } catch (e) { post({ r: "assistant", t: `I couldn't run it: ${LAB.failText(e)}`, local: true, ui: true }, false); return; }
        post(m);
        if (m.check.fail) { m.fix = await working(rm, "Looking for one small change that fixes it…", () => findFix(p, m)); saveRoom(rm); }
        if (intent === "perf" && m.check.ok) {
          try {
            m.grow = await working(rm, "Timing it on inputs of different sizes…", () => PY.ask({ kind: "grow", code, sig: p.sig, big: dataOf(p).big, ref: p.sols[0].code }, { ms: 15000 }));
            m.perfFacts = growFacts(m.grow, p, m.check, code);
            redraw(rm, m); saveRoom(rm);
          } catch (e) { /* the review works without the times */ }
        }
        const c = m.check;
        if (m.fix) { const n = fixNote(m.fix, prevFix); post({ r: "assistant", t: n.t, local: true, acts: n.acts && n.acts.map(([k, t]) => [`${k}:${m.at}`, t]) }); }
        if (rm.bug && c.ok && CK.similarity(code, plantBug(p, rm.bug)) >= 0.7) {
          post({ r: "assistant", t: bugReveal(p, rm, rm.bug, "fixed"), local: true });
          refreshProfile();
          return;
        }
        const cn = challengeNote(rm, c);
        if (cn) post({ r: "assistant", t: cn, local: true });
        if (passed(c)) {
          const first = checksOf(rm).filter((x) => passed(x.check)).length === 1;
          if (APP().solved) APP().solved(p);
          if (first) { const nx = nextNote(p); if (nx) post({ r: "assistant", t: nx.t, local: true, ui: true, acts: nx.acts }); }
        }
        await refreshProfile().catch(() => null);
      }
      await reply(p, rm, text, intent, m, ctx);
    } finally { busy = false; setBusy(false); }
  }

  // "Spot the bug": the solution with one tested mistake in it (made when the site was built)
  async function bugStart(said) {
    const p = cur, rm = room;
    if (practiceLocked(p) && !checksOf(rm).some((m) => m.check.ok)
      && !(await confirmDialog("Practice mode is on", "The puzzle is the solution with one small bug in it, so it gives most of the answer away. Solve the problem first, or show it anyway?", "Show the puzzle", "Not yet"))) return;
    addMsg({ r: "user", t: said || CHIP_TEXT.bug, intent: "bug" }, true, rm);
    const all = dataOf(p).bugs || [], key = (b) => b.at + ":" + b.id;
    if (!all.length) { addMsg({ r: "assistant", t: "There's no puzzle for this problem. Try **Awkward inputs** or **Solve it another way** instead.", local: true }, true, rm); return; }
    let left = all.filter((b) => !(rm.bugsDone || []).includes(key(b))), again = false;
    if (!left.length) { rm.bugsDone = []; left = all; again = true; }
    // experts first get the ones that still pass the examples
    const b = lvl() === "expert" ? left.find((x) => x.subtle) || left[0] : left.find((x) => !x.subtle) || left[0];
    rm.bug = { ...b, tries: 0 };
    addMsg({ r: "assistant", local: true, acts: [["bug:reveal", "Show me the bug"]], t: `**Spot the bug.** This solution is *almost* right: one small change breaks it${b.subtle ? ", although the examples still pass" : ""}.\n\`\`\`python\n${plantBug(p, b)}\n\`\`\`\n**What's wrong, and which input shows it?** Answer in a sentence, or paste the fixed code and I'll check it. ${again ? "(You've seen every puzzle for this problem, so this one is a repeat.)" : `(${left.length} puzzle${left.length > 1 ? "s" : ""} left for this problem.)`}` }, true, rm);
  }

  async function reply(p, rm, text, intent, m, ctx = {}) {
    // hints go one step further with every request
    let aiIntent = intent;
    if (intent === "iv-start") { rm.ivStart = Date.now(); rm.ivEnd = null; rm.iv = 0; }
    if (intent === "iv-score" && rm.ivStart && !rm.ivEnd) rm.ivEnd = Date.now();
    // the clock also starts on the first message of an interview the learner just begins talking in
    if (rm.mode === "interviewer" && !rm.ivStart && intent !== "iv-score") { rm.ivStart = Date.now(); rm.ivEnd = null; }
    if (intent === "iv-score" || intent === "score") { recordScore(p, rm); refreshProfile(); }
    tickClock();
    if (intent === "mine") aiIntent = "approach";
    else if (!intent && rm.mode === "coach" && text && !CK.isSmall(text) && !isLost(text)) aiIntent = CK.isQuestion(text) && !CK.describe(p, text).known ? "ask" : "approach";
    // tools with a fixed answer: the rules decide, the model (if any) only presents it
    if (intent === "alt") {
      const t = offlineAlt(p, rm);
      if (aiState() !== "ready") { addMsg({ r: "assistant", t, local: true }, true, rm); return speak(t); }
      ctx.extra = (ctx.extra ? ctx.extra + "\n" : "") + "CHALLENGE (present this; don't change it):\n" + t;
    }
    const st = aiState();
    if (st !== "ready" && st !== "loading" && st !== "none" && !offlineChosen && !askedDownload) {
      askedDownload = true;
      await modelDialog({ fromSend: true }); // "loaded" falls through to the AI reply below
    }
    if (aiState() === "loading") await working(rm, "Loading the AI model…", () => (loadPromise || Promise.resolve()).catch(() => { /* falls back below */ }));
    if (aiState() === "ready") {
      if (intent === "hint") {
        rm.hint = (rm.hint || 0) + 1;
        aiIntent = "hint" + Math.min(rm.hint, 4);
        if (rm.hint >= 4) {
          const sk = dataOf(p).skel;
          if (sk) ctx.extra = (ctx.extra ? ctx.extra + "\n" : "") + "SKELETON:\n" + sk; else aiIntent = "hint3";
        }
      }
      return aiReply(p, rm, aiIntent, ctx);
    }
    const t = offlineReply(p, rm, text, intent, m, ctx);
    addMsg({ r: "assistant", t, offline: true, acts: ctx.acts, ...(ctx.pic != null ? { pic: ctx.pic } : {}) }, true, rm);
    speak(t);
  }
  async function aiReply(p, rm, intent, ctx = {}) {
    const msgs = buildMessages(p, rm, intent, ctx.extra); // before the empty reply bubble exists
    const m = { r: "assistant", t: "", ...(ctx.pic != null ? { pic: ctx.pic } : {}) };
    const el = addMsg(m, false, rm) || document.createElement("div");
    updateMsgEl(el, m);
    streaming = true; setBusy(true);
    const eng = ENGINE() || AI().llm;
    let raf = 0;
    try {
      const asked = lastUserText(rm);
      const final = await eng.chat(msgs, { onToken: (t) => { m.t = guardSpoilers(p, rm, t, intent, asked); if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateMsgEl(el, m); }); } });
      m.t = guardSpoilers(p, rm, final || m.t || "(no reply)", intent, asked);
    } catch (e) {
      if (/^hint/.test(intent || "")) rm.hint = Math.max(0, (rm.hint || 1) - 1); // offlineHint counts it again
      m.t = (m.t ? m.t + "\n\n" : "") + `_The model stopped: ${e.message}. The built-in coach answers this one._\n\n` + offlineReply(p, rm, lastUserText(rm), intent && (/^(approach|ask)$/.test(intent) ? null : intent === "more" ? "hint" : intent.replace(/\d$/, "")), null, ctx);
      if (ctx.acts) m.acts = ctx.acts;
      m.offline = true;
      updateStatus();
    } finally {
      streaming = false;
      cancelAnimationFrame(raf);
      updateMsgEl(el, m);
      setBusy(busy);
      saveRoom(rm);
      if (!gone.has(rm)) speak(m.t);
    }
  }
  // Hints first: if the model writes (nearly) the whole solution without being
  // asked, fold that block behind a "show it anyway?".
  function guardSpoilers(p, rm, t, intent, asked) {
    if (intent === "solution" || /\b(solution|full (code|answer)|show me the (code|answer))\b/i.test(asked || "")) return t;
    const refs = (p.sols || []).map((s) => s.code);
    // the learner's own code isn't a spoiler, even when it's right
    const mine = rm.msgs.filter((x) => x.r === "check").map((x) => x.code);
    return t.replace(/```[ \t]*(\w+)?[ \t]*\n([\s\S]*?)\n?[ \t]*```/g, (m, lang, code) =>
      lang !== "eg" && !/___/.test(code) && refs.some((r) => CK.similarity(code, r) >= 0.75) && !mine.some((q) => CK.similarity(code, q) >= 0.75) ? "```spoiler\n" + code + "\n```" : m);
  }
  const lastUserText = (rm = room) => { for (let i = rm.msgs.length - 1; i >= 0; i--) if (rm.msgs[i].r === "user") return rm.msgs[i].t; return ""; };
  const lastCheckMsg = (rm = room) => { for (let i = rm.msgs.length - 1; i >= 0; i--) if (rm.msgs[i].r === "check") return rm.msgs[i]; return null; };

  async function showSolution(said) {
    const p = cur, rm = room;
    if (practiceLocked(p) && !(await confirmDialog("Practice mode is on", "This shows the full solution. Try a hint first, or show it anyway?", "Show solution", "Give me a hint"))) return send("", { intent: "hint" });
    addMsg({ r: "user", t: said || "Show me the solution.", intent: "solution" }, true, rm);
    const s = p.sols[0];
    addMsg({ r: "assistant", local: true, t: `**${s.label}** (${costOf(s)}):\n\`\`\`python\n${s.code}\n\`\`\`\n**Why it works:** ${p.idea}\n\n${p.sols.length > 1 ? `The **Solution** tab also has: ${p.sols.slice(1).map((x) => lower(x.label)).join(", ")}. ` : ""}Now close this, wait a minute, and write it again from memory while you explain each line out loud.`, acts: [["tab:viz", "▶ Watch it run"]] }, true, rm);
  }

  function setBusy(on) {
    const s = $(".coach-send", root);
    $(".coach-log", root).setAttribute("aria-busy", String(streaming)); // screen readers wait for the whole answer
    if (stale && room) repaint(room);
    if (streaming) { s.innerHTML = ICON.stop; s.setAttribute("aria-label", "Stop generating"); s.classList.add("stop"); s.type = "button"; s.dataset.c = "stop"; }
    else { s.innerHTML = ICON.send; s.setAttribute("aria-label", "Send"); s.classList.remove("stop"); s.type = "submit"; delete s.dataset.c; }
    s.disabled = on && !streaming;
    root.querySelectorAll(".cchip").forEach((b) => { b.disabled = on; });
  }

  /* ---------------- speech output ---------------- */
  function speak(t) {
    if (!speakOn || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(plain(t).slice(0, 1500)); u.rate = 1.05; speechSynthesis.speak(u); } catch (e) { /* no voices */ }
  }

  /* ---------------- voice input ---------------- */
  async function micToggle() {
    if (rec) return stopRec();
    if (starting) return;   // the browser is still asking for permission
    if (!(window.MediaRecorder && navigator.mediaDevices)) return toast("This browser can't record audio.");
    starting = true;
    try { await startRec(cur); } finally { starting = false; }
  }
  async function startRec(p) {
    const A = AI().asr, m = A.chosen();
    if (A.loadedId !== m.id) {
      if (!(await A.isCached(m))) { const ok = await voiceDialog(); if (!ok) return; }
      else {
        micState("loading");
        try { await A.load(m); } catch (e) { micState(""); return toast("Couldn't load the speech model: " + e.message); }
      }
    }
    if (cur !== p || root.hidden) return micState("");   // the chat was closed meanwhile
    try {
      const r = await AI().record({ onAuto: () => stopRec() });
      if (cur !== p || root.hidden) { r.cancel(); return micState(""); }
      rec = r;
    } catch (e) {
      micState("");
      return toast(/denied|NotAllowed|Permission/i.test(e.name + e.message) ? "Microphone blocked. Allow it from the address bar's site settings." : "Couldn't start the microphone: " + e.message);
    }
    micState("rec"); lastAct = Date.now();
    const meter = $(".rec-meter i", root), t = $(".rec-t", root);
    recTimer = setInterval(() => {
      if (!rec) return;
      meter.style.transform = `scaleX(${rec.level().toFixed(2)})`;
      const s = Math.floor((Date.now() - rec.started) / 1000);
      t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    }, 80);
  }
  async function stopRec() {
    if (!rec) return;
    const r = rec; rec = null; clearInterval(recTimer);
    micState("busy");
    try {
      const audio = await r.stop();
      const text = await AI().asr.transcribe(audio);
      micState("");
      lastAct = Date.now(); nudged = 0;
      if (!text.trim()) return toast("Didn't catch that. Try again a bit closer to the mic.");
      const ta = $("#coach-input", root);
      const wasVoice = ta.dataset.via === "voice";
      ta.value = (ta.value.trim() ? ta.value.trim() + " " : "") + text.trim();
      ta.dataset.via = "voice";
      // speaking time and the spoken words, for pace and filler-word feedback
      ta.dataset.vsec = String((wasVoice ? +ta.dataset.vsec || 0 : 0) + (audio && audio.length ? audio.length / 16000 : 0));
      ta.dataset.vtext = (wasVoice ? (ta.dataset.vtext || "") + " " : "") + text.trim();
      if (autoSend && !busy && !streaming) { const v = ta.value, vo = voiceStats(ta.dataset.vtext, +ta.dataset.vsec); ta.value = ""; clearVia(ta); send(v, { via: "voice", voice: vo }); } else { ta.focus(); autosize(ta); }
    } catch (e) { micState(""); toast("Transcription failed: " + e.message); }
  }
  const clearVia = (ta) => { delete ta.dataset.via; delete ta.dataset.vsec; delete ta.dataset.vtext; };
  function cancelRec() { if (!rec) return; rec.cancel(); rec = null; clearInterval(recTimer); micState(""); }
  function micState(s) {
    const b = $(".coach-mic", root), bar = $(".coach-rec", root);
    b.classList.toggle("rec", s === "rec"); b.classList.toggle("busy", s === "busy" || s === "loading");
    b.setAttribute("aria-pressed", String(s === "rec"));
    bar.hidden = !s;
    bar.classList.toggle("busy", s !== "rec");
    $(".rec-msg", bar).textContent = s === "rec" ? "Listening… click the mic or press Ctrl/⌘+M to stop · Esc cancels" : s === "loading" ? "Loading the speech model…" : "Transcribing on your device…";
    if (s !== "rec") { $(".rec-t", bar).textContent = ""; }
  }
  /* ---------------- dialogs (download pop-ups) ---------------- */
  function dialog(html, { label, wide }) {
    const prev = document.activeElement;
    const wrap = document.createElement("div");
    wrap.className = "cdlg-wrap";
    wrap.innerHTML = `<div class="cdlg${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}</div>`;
    document.body.appendChild(wrap);
    const d = wrap.firstElementChild;
    const focusables = () => [...d.querySelectorAll("button:not([disabled]), input:not([disabled]), a[href]")];
    d.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.stopPropagation(); d.dispatchEvent(new CustomEvent("cancel")); }
      if (e.key === "Tab") {
        const f = focusables(); if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    setTimeout(() => { const f = d.querySelector("[data-primary]") || focusables()[0]; f && f.focus(); }, 20);
    return { el: d, close() { wrap.remove(); if (prev && prev.focus) prev.focus(); } };
  }
  function confirmDialog(title, text, yes, no) {
    return new Promise((res) => {
      const D = dialog(`<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="cdlg-act"><button type="button" class="btn primary" data-primary data-a="y">${esc(yes)}</button><button type="button" class="btn" data-a="n">${esc(no)}</button></div>`, { label: title });
      D.el.addEventListener("click", (e) => { const a = e.target.closest("[data-a]"); if (a) { D.close(); res(a.dataset.a === "y"); } });
      D.el.addEventListener("cancel", () => { D.close(); res(false); });
    });
  }
  const fmtGB = (b) => (b / 1e9 >= 1 ? (b / 1e9).toFixed(1) + " GB" : Math.round(b / 1e6) + " MB");

  async function modelDialog({ fromSend } = {}) {
    const A = AI(), g = await A.gpu(), st = await A.storage();
    const models = A.llm.MODELS, chosen = A.llm.chosen();
    const cached = await Promise.all(models.map((m) => (g.ok ? A.llm.isCached(m) : false)));
    const free = st.quota ? st.quota - st.usage : 0;
    return new Promise((resolve) => {
      const D = dialog(`
        <h3>AI coach on your device</h3>
        <p class="cdlg-sub">The model runs entirely in this browser on your GPU. It's downloaded once and kept in the browser's storage; nothing you say or type leaves your device.</p>
        <div class="cdlg-gpu ${g.ok ? "ok" : "bad"}">${g.ok ? `✓ WebGPU ready${g.vendor ? ` · ${esc(g.vendor)} ${esc(g.arch)}` : ""}${g.f16 === false ? " · using f32 weights" : ""}` : "✗ " + esc(g.reason)}</div>
        ${g.ok ? `<fieldset class="cdlg-models"><legend class="sr-only">Model</legend>${models.map((m, i) => `
          <label class="cdlg-model"><input type="radio" name="cm" value="${m.id}" ${m.id === chosen.id ? "checked" : ""}>
            <span class="cdm-main"><b>${esc(m.label)}</b> · ${esc(m.name)} <span class="cdm-size">${cached[i] ? "✓ downloaded" : m.gb.toFixed(1) + " GB"}</span><span class="cdm-note">${esc(m.note)} Needs ~${m.vram} GB GPU memory.</span></span>
            ${cached[i] ? `<button type="button" class="btn small ghost" data-rm="${m.id}">Remove</button>` : ""}
          </label>`).join("")}</fieldset>
          <div class="cdlg-meta">${free ? `Free browser storage: about ${fmtGB(free)}.` : ""} ${st.persisted ? "Storage is marked persistent." : ""}</div>` : `<p>You can still use the <b>offline coach</b>: it runs your code on examples, awkward and random inputs, gives hints, holds mock interviews and writes talk-track scripts. Voice input works too.</p>`}
        <div class="cdlg-prog" hidden><div class="bar"><i></i></div><div class="txt"></div></div>
        <div class="cdlg-err" role="alert" hidden></div>
        <div class="cdlg-act">
          ${g.ok ? `<button type="button" class="btn primary" data-primary data-a="go"></button>` : ""}
          <button type="button" class="btn" data-a="offline">${g.ok ? "Use offline coach for now" : "OK"}</button>
        </div>`, { label: "AI coach setup" });
      const d = D.el;
      const sel = () => models.find((m) => m.id === (d.querySelector('input[name="cm"]:checked') || {}).value) || chosen;
      const go = d.querySelector('[data-a="go"]');
      const label = () => { if (!go) return; const m = sel(), i = models.indexOf(m); go.textContent = cached[i] ? `Start ${m.name}` : `Download & start (${m.gb.toFixed(1)} GB)`; };
      label();
      d.addEventListener("change", label);
      let done = false;
      const finish = (v) => { if (done) return; done = true; D.close(); resolve(v); };
      d.addEventListener("cancel", () => { if (!d.classList.contains("loading")) finish("cancel"); });
      d.addEventListener("click", async (e) => {
        const rm = e.target.closest("[data-rm]");
        if (rm) {
          e.preventDefault();
          const m = models.find((x) => x.id === rm.dataset.rm);
          rm.disabled = true; rm.textContent = "Removing…";
          try { await A.llm.remove(m); cached[models.indexOf(m)] = false; rm.closest(".cdlg-model").querySelector(".cdm-size").textContent = m.gb.toFixed(1) + " GB"; rm.remove(); label(); updateStatus(); }
          catch (x) { rm.textContent = "Failed"; }
          return;
        }
        const a = e.target.closest("[data-a]"); if (!a) return;
        if (a.dataset.a === "offline") { offlineChosen = true; updateStatus(); return finish("offline"); }
        if (a.dataset.a === "go") {
          const m = sel(); A.llm.choose(m.id);
          d.classList.add("loading"); go.disabled = true;
          d.querySelectorAll("input").forEach((x) => { x.disabled = true; });
          const pr = d.querySelector(".cdlg-prog"), bar = pr.querySelector("i"), txt = pr.querySelector(".txt"), err = d.querySelector(".cdlg-err");
          pr.hidden = false; err.hidden = true;
          await A.persist();
          try {
            if (A.llm.loadedId && !A.llm.loadedId.startsWith(m.id + "-")) await A.llm.unload();
            await loadLLM(m, (p) => { bar.style.width = (p.progress * 100).toFixed(1) + "%"; txt.textContent = p.text.replace(/\[.*?\]\s*/, ""); });
            offlineChosen = false;
            finish("loaded");
            toast(`${m.name} is ready`);
          } catch (x) {
            d.classList.remove("loading"); go.disabled = false;
            d.querySelectorAll("input").forEach((y) => { y.disabled = false; });
            err.hidden = false; err.textContent = x.message;
          }
        }
      });
      if (fromSend) d.querySelector(".cdlg-sub").insertAdjacentHTML("afterbegin", "<b>Want AI feedback on this?</b> ");
    });
  }
  async function voiceDialog() {
    const A = AI().asr, models = A.MODELS, chosen = A.chosen();
    const cached = await Promise.all(models.map((m) => A.isCached(m)));
    return new Promise((resolve) => {
      const D = dialog(`
        <h3>Talk instead of typing</h3>
        <p class="cdlg-sub">Speech is turned into text by Whisper running in this browser. The model downloads once; your voice never leaves your device. You'll be asked for microphone access.</p>
        <fieldset class="cdlg-models"><legend class="sr-only">Speech model</legend>${models.map((m, i) => `
          <label class="cdlg-model"><input type="radio" name="vm" value="${m.id}" ${m.id === chosen.id ? "checked" : ""}>
            <span class="cdm-main"><b>${esc(m.label)}</b> · ${esc(m.name)} <span class="cdm-size">${cached[i] ? "✓ downloaded" : m.mb + " MB"}</span><span class="cdm-note">${esc(m.note)}</span></span>
            ${cached[i] ? `<button type="button" class="btn small ghost" data-rm="${m.id}">Remove</button>` : ""}
          </label>`).join("")}</fieldset>
        <div class="cdlg-prog" hidden><div class="bar"><i></i></div><div class="txt"></div></div>
        <div class="cdlg-err" role="alert" hidden></div>
        <div class="cdlg-act"><button type="button" class="btn primary" data-primary data-a="go"></button><button type="button" class="btn" data-a="cancel">Not now</button></div>`, { label: "Voice input setup" });
      const d = D.el, go = d.querySelector('[data-a="go"]');
      const sel = () => models.find((m) => m.id === (d.querySelector('input[name="vm"]:checked') || {}).value) || chosen;
      const label = () => { const m = sel(), i = models.indexOf(m); go.textContent = cached[i] ? "Start talking" : `Download (${m.mb} MB) & start`; };
      label(); d.addEventListener("change", label);
      let done = false;
      const finish = (v) => { if (done) return; done = true; D.close(); resolve(v); };
      d.addEventListener("cancel", () => { if (!d.classList.contains("loading")) finish(false); });
      d.addEventListener("click", async (e) => {
        const rm = e.target.closest("[data-rm]");
        if (rm) { e.preventDefault(); const m = models.find((x) => x.id === rm.dataset.rm); rm.disabled = true; try { await A.remove(m); cached[models.indexOf(m)] = false; rm.closest(".cdlg-model").querySelector(".cdm-size").textContent = m.mb + " MB"; rm.remove(); label(); } catch (x) { rm.textContent = "Failed"; } return; }
        const a = e.target.closest("[data-a]"); if (!a) return;
        if (a.dataset.a === "cancel") return finish(false);
        const m = sel(); A.choose(m.id);
        d.classList.add("loading"); go.disabled = true;
        const pr = d.querySelector(".cdlg-prog"), bar = pr.querySelector("i"), txt = pr.querySelector(".txt"), err = d.querySelector(".cdlg-err");
        pr.hidden = false; err.hidden = true; txt.textContent = "Starting…";
        await AI().persist();
        try {
          await A.load(m, (p) => { bar.style.width = (p.progress * 100).toFixed(1) + "%"; txt.textContent = p.text; });
          finish(true);
        } catch (x) { d.classList.remove("loading"); go.disabled = false; err.hidden = false; err.textContent = "Download failed: " + x.message; }
      });
    });
  }
  // the step-through player, on the learner's own code
  function stepsDialog(m) {
    const p = byId(m.pid) || cur, c = m.check, d = dataOf(p), t = c.fail || (d.ex[0] && { label: "Example 1", args: d.ex[0].args, want: d.ex[0].out }); if (!t) return;
    const D = dialog(`<h3>Your code, step by step</h3><p class="cdlg-sub">${esc(t.label)}: <code>${esc(LAB.argsText(p, t.args, 200))}</code>. Keys: ← → step, space plays.</p><div class="cdlg-steps"><div class="lab-loading"><span class="spin"></span><span class="bt">Recording every step…</span></div></div><div class="cdlg-act"><button type="button" class="btn" data-primary data-a="x">Close</button></div>`, { label: "Your code step by step", wide: true });
    const host = D.el.querySelector(".cdlg-steps");
    let player = null, open = true;
    const shut = () => { open = false; if (player) player.destroy(); D.close(); };
    PY.ask({ kind: "trace", code: m.code, sig: p.sig, args: t.args, view: null, max: 600, how: p.cmp, want: [t.want] }, { ms: 12000 }).then((tr) => {
      if (!open) return;
      if (tr.load) { host.innerHTML = LAB.errorHTML(tr.load, p); return; }
      host.innerHTML = '<div class="vz-play"></div>';
      player = VIZ.mountPlayer(host.firstElementChild, { code: m.code, trace: tr, want: tr.want, good: tr.good, show: (x) => LAB.resultText(p, x, t.args) });
      const next = host.querySelector('[data-go="1"]'); if (next) next.focus();   // so the arrow keys work at once
    }, (e) => { if (open) host.innerHTML = `<div class="lab-err">${esc(LAB.failText(e))}</div>`; });
    D.el.addEventListener("cancel", shut);
    D.el.addEventListener("click", (e) => { if (e.target.closest('[data-a="x"]')) shut(); });
  }
  async function roomsDialog() {
    const rooms = (await allRooms()).filter((r) => r.msgs && r.msgs.some((m) => m.r === "user") && byId(r.id)).sort((a, b) => b.updated - a.updated);
    const D = dialog(`<h3>Chat rooms</h3>
      ${rooms.length ? `<ul class="cdlg-rooms">${rooms.map((r) => { const n = r.msgs.filter((m) => m.r === "user").length; return `<li><button type="button" class="linklike" data-open="${esc(r.id)}">${esc(label(byId(r.id)))}</button> <span class="muted">${n} message${n === 1 ? "" : "s"} · ${new Date(r.updated).toLocaleDateString()}</span></li>`; }).join("")}</ul>` : "<p>No conversations yet.</p>"}
      <p class="cdlg-sub">Rooms are stored in this browser (IndexedDB) and stay until you clear this site's data.</p>
      <div class="cdlg-act"><button type="button" class="btn" data-primary data-a="x">Close</button></div>`, { label: "Chat rooms" });
    D.el.addEventListener("cancel", () => D.close());
    D.el.addEventListener("click", (e) => {
      const o = e.target.closest("[data-open]");
      if (o) { D.close(); const p = byId(o.dataset.open); if (p) open(p); return; }
      if (e.target.closest("[data-a]")) D.close();
    });
  }

  async function profileDialog() {
    const P = await refreshProfile();
    const link = (id) => (byId(id) ? `<button type="button" class="linklike" data-open="${esc(id)}">${esc(label(byId(id)))}</button>` : "");
    const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "–");
    const drill = (w) => { const d = drillFor(w.k, w.ids); return d ? `<div class="cprof-drill">Practise it: <button type="button" class="btn small" data-open="${esc(d.id)}">${esc(label(d))}</button></div>` : ""; };
    const D = dialog(`<h3>My progress & weak spots</h3>
      <p class="cdlg-sub">From every chat room in this browser: your code checks, hints, quizzes and bug hunts.</p>
      <div class="cprof-stats">
        <div><b>${P.tried}</b><span>problems checked</span></div>
        <div><b>${P.solved}</b><span>solved</span></div>
        <div><b>${pct(P.firstTry, P.tried)}</b><span>right on the first check</span></div>
        <div><b>${P.hints}</b><span>hints used</span></div>
        ${P.bugs.t ? `<div><b>${P.bugs.r}/${P.bugs.t}</b><span>bugs spotted</span></div>` : ""}
        ${P.quiz.t ? `<div><b>${P.quiz.r}/${P.quiz.t}</b><span>quiz answers right</span></div>` : ""}
      </div>
      ${P.top.length ? `<h4>What trips you up most</h4><ul class="cprof-weak">${P.top.slice(0, 6).map((w) => `<li><b>${inlineMD(WEAK[w.k][0])}</b> <span class="muted">in ${w.n} problem${w.n > 1 ? "s" : ""}</span><div>${inlineMD(WEAK[w.k][1])}</div><div class="cprof-links">${w.ids.slice(0, 6).map(link).filter(Boolean).join(" · ")}</div>${drill(w)}</li>`).join("")}</ul>` : `<p>${P.tried ? "No repeated weak spots yet. Nice." : "Check your code a few times, here or in the Try it tab, and your weak spots will show up here."}</p>`}
      ${P.due.length ? `<h4>Due for review</h4><p class="cdlg-sub">You solved these before. Write them again from memory today: reviews after 1, 3, 7, 14 and 30 days make a pattern stick.</p><ul class="cdlg-rooms">${P.due.slice(0, 10).map((d) => `<li>${link(d.id)} <span class="muted">solved ${d.ago} day${d.ago === 1 ? "" : "s"} ago · review ${d.reps}</span></li>`).join("")}</ul>` : ""}
      ${P.rubric ? `<h4>Interview scores</h4><ul class="cprof-rub">${Object.entries(P.rubric.now).map(([k, v]) => { const t = P.rubric.trend, f = t && t.from[k], to = t && t.to[k]; return `<li><span class="rk">${esc(k)}</span><span class="rbar" role="img" aria-label="${v} out of 5"><i style="width:${(v / 5) * 100}%"></i></span><b>${v}</b>${f != null && to != null && f !== to ? `<span class="muted">${f} → ${to}</span>` : ""}</li>`; }).join("")}</ul>${P.rubric.weakest ? `<p><b>Work on:</b> ${esc((RUBRIC.find((x) => x[0] === P.rubric.weakest.k) || [0, DELIVERY])[1])}</p>` : ""}<p class="cdlg-sub">Bars: your latest score on each problem (out of 5). Arrows: your first 3 scored sessions → your last 3. From ${P.rubric.n} session${P.rubric.n > 1 ? "s" : ""} of Score me / Score my explanation, estimated from what you said and checked.</p>` : ""}
      ${P.revisit.length ? `<h4>Worth another go</h4><ul class="cdlg-rooms">${P.revisit.slice(0, 10).map((r) => `<li>${link(r.id)} <span class="muted">${esc(r.why)}</span></li>`).join("")}</ul>` : ""}
      <div class="cdlg-act"><button type="button" class="btn" data-primary data-a="x">Close</button></div>`, { label: "My progress and weak spots", wide: true });
    D.el.addEventListener("cancel", () => D.close());
    D.el.addEventListener("click", (e) => {
      const o = e.target.closest("[data-open]");
      if (o) { D.close(); const p = byId(o.dataset.open); if (p) open(p); return; }
      if (e.target.closest("[data-a]")) D.close();
    });
  }

  /* ---------------- interview clock + silence nudge ---------------- */
  let lastAct = Date.now(), nudged = 0, clockT = 0;
  const fmtT = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const NUDGES = [
    "**Interviewer:** You've gone quiet. Tell me what you're thinking right now, even if it isn't finished.",
    "**Interviewer:** Where are you at? Tell me which part you're working on, and what's in your way.",
    "**Interviewer:** Let's keep moving. If you're stuck, tell me the simplest version you could write first.",
  ];
  function tickClock() {
    if (!root || root.hidden || !room || !cur) return;
    const el = $(".coach-timer", root);
    const on = room.mode === "interviewer" && room.ivStart;
    el.hidden = !on;
    if (!on) return;
    const ok = room.msgs.find((m) => m.r === "check" && m.at >= room.ivStart && passed(m.check));
    const end = (ok && ok.at) || room.ivEnd, t = minutes(cur) * 60000, ms = (end || Date.now()) - room.ivStart;
    el.textContent = `${ok ? "✓ " : "⏱ "}${fmtT(ms)} / ${fmtT(t)}`;
    el.classList.toggle("warn", ms >= 0.75 * t && ms < t);
    el.classList.toggle("over", ms >= t);
    el.classList.toggle("done", !!end);
    el.title = end ? (ok ? "Time to working code" : "Interview ended") : `Target for a ${cur.diff} problem: ${minutes(cur)} min`;
    // nudge after a silence, as an interviewer would (at most 3 per interview)
    const quiet = window.PYDSA_COACH_NUDGE_MS || (lvl() === "expert" ? 75000 : 120000);
    if (!end && !busy && !streaming && !rec && document.visibilityState === "visible" && nudged < 3 && Date.now() - lastAct > quiet * (nudged + 1)) {
      addMsg({ r: "assistant", local: true, ui: true, t: NUDGES[nudged] + (nudged === 0 ? "\n\n_Coach tip: silence is what interviewers notice first. Say what you're trying, even “I'm deciding between a hash map and two pointers”._" : "") }, false);
      nudged++;
    }
  }

  /* ---------------- misc actions ---------------- */
  function toast(m) { if (APP().toast) APP().toast(m); }
  function exportRoom() {
    const lines = [`# Coach chat: ${label(cur)}`, `_LeetCode · ${cur.diff} · level: ${lvl()} · exported ${new Date().toLocaleString()}_`, "", statsLine(cur, room).replace(/\n/g, " "), ""];
    room.msgs.forEach((m) => {
      if (m.ui) return;
      if (m.r === "check") lines.push(`**Code check #${m.n || "?"}:** ${passed(m.check) ? "correct" : m.check.ok ? "right, but too slow" : "issues found"}\n\n\`\`\`python\n${m.code}\n\`\`\`\n${(m.facts || "").split("\n").map((x) => "> " + x).join("\n")}`);
      else lines.push(`**${m.r === "user" ? "You" : "Coach"}:** ${m.t.replace(/```eg\n/g, "```python\n")}`);
      lines.push("");
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/markdown" }));
    a.download = `coach-${cur.id}-${cur.slug}.md`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function clearRoom() {
    if (!(await confirmDialog("Clear this chat?", `Delete every message in the ${cur.title} room. This can't be undone.`, "Clear chat", "Keep it"))) return;
    gone.add(room);
    if (streaming) (ENGINE() || AI().llm).stop();
    await deleteRoom(cur.id);
    emptyRoom(cur.id);
    refreshProfile().catch(() => { /* next time */ });
  }
  function emptyRoom(id) {
    room = newRoom(id); known.set(room, new Set());
    renderModes(); renderChips(); renderLog(); welcome(); tickClock();
  }
  const tryBox = (id) => document.querySelector(`.ptab-panel[data-panel="try"][data-pid="${CSS.escape(id)}"] textarea`);
  async function putInTry(code) {
    const p = cur, old = LAB.savedCode(p);
    if (old && old.trim() !== code.trim() && !checksOf(room).some((m) => m.code.trim() === old.trim())
      && !(await confirmDialog("Replace your code?", "There's other code in the Try it tab for this problem. It would be replaced.", "Replace it", "Keep mine"))) return;
    LAB.store.set(LAB.tryKey(p.id), code);
    const ta = tryBox(p.id);
    if (ta) { ta.value = code; ta.dispatchEvent(new Event("input")); }
    if (APP().openTab) APP().openTab(p.id, "try");
    toast("Copied into the Try it tab");
  }
  const autosize = (ta) => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 200) + "px"; };

  function menuShow(on) { $(".coach-menu", root).hidden = !on; $('.coach-head [data-c="menu"]', root).setAttribute("aria-expanded", String(on)); }
  function wire() {
    const form = $(".coach-form", root), ta = $("#coach-input", root);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = ta.value, via = ta.dataset.via || "text";
      if (!v.trim() || !room) return;
      if (busy || streaming) { toast("One moment: I'm still answering. Your message is kept."); return; }
      const voice = via === "voice" ? voiceStats(ta.dataset.vtext || v, +ta.dataset.vsec || 0) : undefined;
      ta.value = ""; clearVia(ta); autosize(ta);
      send(v, { via, voice });
    });
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
    });
    ta.addEventListener("input", () => { autosize(ta); if (!ta.value.trim()) clearVia(ta); });
    root.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "m" || e.key === "M")) { e.preventDefault(); micToggle(); return; }
      if (e.key === "Escape") {
        if (rec) { cancelRec(); return; }
        if (!$(".coach-menu", root).hidden) { menuShow(false); $('.coach-head [data-c="menu"]', root).focus(); return; }
        close();
      }
      // arrow keys move between mode radios
      const at = (sel) => { const all = [...root.querySelectorAll(sel)], i = all.indexOf(e.target.closest(sel)), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; return i < 0 ? null : e.key === "Home" ? all[0] : e.key === "End" ? all[all.length - 1] : d ? all[(i + d + all.length) % all.length] : null; };
      const mb = at("[data-mode]"), mi = at(".coach-menu [role=menuitem]");
      if (mb) { e.preventDefault(); setMode(mb.dataset.mode); mb.focus(); }
      if (mi) { e.preventDefault(); mi.focus(); }
      if (e.key === "Tab" && e.target.closest(".coach-menu")) menuShow(false);
    });
    // hold-to-talk: press and hold the mic for > 350 ms, release to stop
    const mic = $(".coach-mic", root);
    let holdT = 0, holding = null, suppressClick = false;
    mic.addEventListener("pointerdown", (e) => {
      if (rec || e.button) return;
      try { mic.setPointerCapture(e.pointerId); } catch (x) { /* old browser */ }
      holdT = setTimeout(() => { holdT = 0; holding = micToggle(); }, 350);
    });
    const release = async () => {
      if (holdT) { clearTimeout(holdT); holdT = 0; return; }
      if (!holding) return;
      const h = holding; holding = null; suppressClick = true;
      await h; setTimeout(() => stopRec(), 120); // keep the last syllable
    };
    mic.addEventListener("pointerup", release);
    mic.addEventListener("pointercancel", release);
    mic.addEventListener("click", () => { if (suppressClick) { suppressClick = false; return; } micToggle(); });

    root.addEventListener("click", async (e) => {
      const c = e.target.closest("[data-c]"), menu = $(".coach-menu", root);
      if (e.target.closest('a[href^="#"]') && window.innerWidth < 1180) close();   // the page is behind the chat
      if (!room && !(c && c.dataset.c === "close")) return;   // still opening
      if (!e.target.closest('[data-c="menu"]') && !e.target.closest(".coach-menu")) menuShow(false);
      const mode = e.target.closest("[data-mode]");
      if (mode) return setMode(mode.dataset.mode);
      const chip = e.target.closest("[data-chip]");
      if (chip) {
        const k = chip.dataset.chip;
        if (k === "approach") { ta.value = "My approach: "; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); return; }
        if (k === "rewrite" && !lastUserText()) { ta.value = "Here's how I'd explain it: "; ta.focus(); return; }
        return send("", { intent: k });
      }
      const act = e.target.closest("[data-act]");
      if (act) {
        const k = act.dataset.act;
        if (k.startsWith("level:")) return setLevel(k.slice(6));
        if (k.startsWith("do:")) return send("", { intent: k.slice(3) });
        if (k.startsWith("pat:")) { if (window.innerWidth < 1180) close(); location.hash = "#patterns/pat-" + k.slice(4); return; }
        if (k.startsWith("tab:")) { const t = k.slice(4), p = cur; if (window.innerWidth < 1180) close(); if (APP().openTab) APP().openTab(p.id, t); return; }
        if (k.startsWith("term:")) {
          const g = gloss(k.slice(5)); if (!g || busy || streaming) return;
          addMsg({ r: "user", t: g.n + "?", intent: "term" });
          const t = glossLine(g, true); addMsg({ r: "assistant", t, local: true }); speak(t);
          return;
        }
        if (k.startsWith("quiz:")) {
          if (busy || streaming) return;
          const [, right, pick] = k.split(":"), mi = +act.closest(".cm").dataset.i, qm = room.msgs[mi];
          if (!qm || qm.answered) return;
          qm.answered = pick;
          act.closest(".cm-acts").querySelectorAll("button").forEach((b) => { b.disabled = true; const bk = b.dataset.act.split(":")[2]; b.classList.toggle("right", bk === right); b.classList.toggle("wrong", bk === pick && pick !== right); });
          addMsg({ r: "user", t: gloss(pick).n, intent: "quiz-answer" });
          addMsg({ r: "assistant", t: quizAnswer(room, right, pick), local: true });
          refreshProfile();
          return;
        }
        if (k.startsWith("fix:")) {
          const [, what, ci] = k.split(":"), cm = room.msgs.find((x) => x.r === "check" && String(x.at) === ci);
          if (!cm || !cm.fix || busy || streaming) return;
          if (what === "try") return putInTry(cm.fix.code);
          act.disabled = true;
          addMsg({ r: "user", t: "Show me the change.", intent: "fix-show" });
          cm.fixShown = true;
          addMsg({ r: "assistant", t: fixShow(cm.fix), local: true, acts: [[`fix:try:${ci}`, "Put the fixed code in Try it"]] });
          return;
        }
        if (k === "recall:start") {
          addMsg({ r: "assistant", t: "**From memory.** Close the Solution tab and don't peek. Talk through it out loud as you go; the clock is running.", local: true, ui: true }, false);
          setMode("interviewer");
          return send("", { intent: "iv-start" });
        }
        if (k === "open:profile") return profileDialog();
        if (k.startsWith("open:")) { const p = (APP().BY_ID || {})[k.slice(5)]; if (p) open(p); return; }
        if (k === "bug:reveal") {
          if (!room.bug || busy || streaming) return toast(room.bug ? "One moment." : "That puzzle is already finished. Press Spot the bug for a new one.");
          addMsg({ r: "user", t: "Show me the bug.", intent: "bug-reveal" });
          addMsg({ r: "assistant", t: bugReveal(cur, room, room.bug, "reveal"), local: true });
          refreshProfile();
          return;
        }
        return;
      }
      const stp = e.target.closest("[data-steps]");
      if (stp) { const m = room.msgs.find((x) => x.r === "check" && String(x.at) === stp.dataset.steps); if (m) stepsDialog(m); return; }
      const cm = e.target.closest("[data-cm]");
      if (cm) {
        const code = cm.closest(".cm-code").querySelector("pre").textContent;
        if (cm.dataset.cm === "copy") window.PYDSA_APP.copyText(code).then(() => toast("Copied to clipboard"), () => toast("Copy failed"));
        if (cm.dataset.cm === "try") putInTry(code);
        if (cm.dataset.cm === "check") send("Check this code:\n```python\n" + code + "\n```", { code });
        return;
      }
      if (!c || c.matches("input, select")) return;
      const k = c.dataset.c;
      if (k === "close") return close();
      if (k === "mic") return; // handled by its own pointer/click listeners
      if (k === "menu") { menuShow(menu.hidden); if (!menu.hidden) menu.querySelector("button").focus(); return; }
      menuShow(false);
      if (k === "models") { askedDownload = true; await modelDialog(); updateStatus(); return; }
      if (k === "voice") { await voiceDialog(); return; }
      if (k === "rooms") return roomsDialog();
      if (k === "profile") return profileDialog();
      if (k === "export") return exportRoom();
      if (k === "clear") return clearRoom();
      if (k === "stop") { (ENGINE() || AI().llm).stop(); return; }
    });
    root.addEventListener("change", (e) => {
      const k = e.target.dataset.c;
      if (k === "speak") { speakOn = e.target.checked; LS.set("pydsa.coach.speak", speakOn ? "1" : "0"); if (!speakOn) try { speechSynthesis.cancel(); } catch (x) { /* none */ } }
      if (k === "autosend") { autoSend = e.target.checked; LS.set("pydsa.coach.autosend", autoSend ? "1" : "0"); }
      if (k === "level") setLevel(e.target.value);
    });
  }
  function setMode(k) {
    if (!room || room.mode === k) return;
    if (room.mode === "interviewer" && room.ivStart && !room.ivEnd) room.ivEnd = Date.now();
    // coming back to the interview starts a new clock on the first message
    if (k === "interviewer" && room.ivEnd) { room.ivStart = null; room.ivEnd = null; }
    room.mode = k; room.iv = 0;
    renderModes(); renderChips(); saveRoom(room); tickClock();
    const intro = { coach: "**Coach mode.** Tell me how you'd solve it, or press **Check my code**.", interviewer: "**Interviewer mode.** Press **Start the interview** when you're ready. Answer out loud with the mic for real practice.", talk: "**Talk track.** Ask for a script, or explain your approach and I'll rewrite it the way you'd say it in an interview." }[k];
    addMsg({ r: "assistant", t: intro, local: true, ui: true }, false);
  }

  /* =====================================================================
     public API
     ===================================================================== */
  // checks from the Try it tab land in the problem's room too, so the coach knows them
  const KEEP_TRY = 40;
  async function onCheck(p, r, code) {
    const here = room && cur && cur.id === p.id, rm = here ? room : await loadRoom(p.id);
    let more = {};
    if (!r.load) { try { more = await PY.ask({ kind: "review", code, sig: p.sig }, { ms: 6000 }); } catch (e) { /* only the warnings are missing */ } }
    const c = { ...r, ...more }, last = lastCheckMsg(rm);
    if (!(last && last.code === code && last.check.ok === !!r.ok)) {
      addMsg({ r: "check", from: "try", code, check: slim(c), facts: CK.facts(p, c), n: checksOf(rm).length + 1, pid: p.id }, true, rm);
      const mine = rm.msgs.filter((m) => m.from === "try");
      if (mine.length > KEEP_TRY) { const drop = new Set(mine.slice(0, mine.length - KEEP_TRY)); rm.msgs = rm.msgs.filter((m) => !drop.has(m)); saveRoom(rm); if (rm === room && root && !root.hidden) renderLog(); }
      if (rm === room) tickClock();
    }
    await refreshProfile().catch(() => null);
  }
  function onSolved(id) { addSolve(id); refreshProfile().catch(() => { /* next time */ }); }
  function reviewHTML() {
    const P = profile(), due = dueList(), top = ((P && P.top) || []).filter((w) => WEAK[w.k]).slice(0, 3);
    const chip = (id, note) => (byId(id) ? `<a class="btn small" href="#p/${esc(id)}/try">${esc(label(byId(id)))}${note ? ` <span class="muted">${esc(note)}</span>` : ""}</a>` : "");
    const days = (n) => (n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);
    return `<div class="rev-card">
      <h2>From the coach</h2>
      ${due.length ? `<p><b>${due.length} due today.</b> You solved these before. Write them again from memory: reviews after 1, 3, 7, 14 and 30 days make them stick.</p><div class="rev-chips">${due.slice(0, 8).map((d) => chip(d.id, days(d.ago))).join("")}${due.length > 8 ? `<span class="muted">+ ${due.length - 8} more</span>` : ""}</div>`
        : "<p>Nothing is due today. A problem comes back 1, 3, 7, 14 and 30 days after you solve it.</p>"}
      ${top.length ? `<h3>What trips you up most</h3><ul class="rev-weak">${top.map((w) => `<li><b>${inlineMD(WEAK[w.k][0])}</b> <span class="muted">in ${w.n} problem${w.n > 1 ? "s" : ""}</span><br>${inlineMD(WEAK[w.k][1])}</li>`).join("")}</ul>` : ""}
      <button type="button" class="btn" data-coach-profile>My progress & weak spots</button>
    </div>`;
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-coach-profile]")) { ensureRoot(); profileDialog(); } });

  window.PYDSA_COACH = {
    open, close, count: (id) => counts[id] || 0,
    isDue: (id) => { const d = dueInfo(id); return !!(d && d.due); }, reviewHTML, onSolved, onCheck, solves: () => solves,
    nextIn: (id) => { const d = dueInfo(id); return d ? Math.max(0, d.gap - d.ago) : null; },
    setSolves(o) { Object.keys(solves).forEach((k) => delete solves[k]); Object.assign(solves, cleanSolves(o)); savedSolves.save(); }, asks,
    mergeSolves(o) { Object.entries(o || {}).forEach(([id, t]) => (Array.isArray(t) ? t : []).forEach((x) => { if (byId(id) && x > 1e12) addSolve(id, x); })); },
    // for tests
    _: { guardSpoilers, extractCode, mdToHTML, buildMessages, systemPrompt, sessionLine, historyLine, offlineReply, offlineApproach, offlineHint, offlineExplain, offlineTerm, offlinePerf, offlineAlt, offlineTalk, offlineTradeoffs, offlineScore, offlineInterview, nextAfterCheck, wanted, offlineAnswer, termsIn, isTermQ, quizQuestion, quizAnswer, bugJudge, plantBug, voiceStats, deliveryNote, buildProfile, refreshProfile,
      tickClock, fixNote, fixShow, nextProblem, nextNote, drillFor, dueInfo, dueList, rubricSummary, scoreRows, pickChallenge, closest, challengeNote, growText, readText, slim, loadRoom, saveRoom, deleteRoom, setLevel, working, lvl, room: () => room, solves },
  };
})();
