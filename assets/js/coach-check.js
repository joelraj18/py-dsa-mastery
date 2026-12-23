/* =========================================================================
   Coach rules that need no AI model:
     - which approach is somebody describing, and is the cost they name right?
     - how does a wrong answer differ from the right one?
     - guiding questions for one-change fixes, judging "spot the bug" answers
     - which weak spot does a failed check point at?
     - what does the learner want? ("another hint pls", "why is it wrong?"), and questions about the input
   Pure functions: no page, no storage. The checks of the code itself (warnings,
   fixes, plain-English reading, growth) are in assets/py/coach.py.
   ========================================================================= */
(function () {
  "use strict";

  /* ---------------- techniques (the names coach.py finds in code) ---------------- */
  // n: in a sentence, say: how people describe it, q: guiding question, g: glossary key, cost: a line about its cost
  const TECH = {
    map: { n: "a hash map", g: "dict", say: /hash ?map|\bmap\b|\bdict|hash ?table|\bcounter\b|count(s|ing)? (of|how|each|the|every|all|letters?|characters?|numbers?|words?)|frequenc|look ?up|look it up|remember (it|them|each|every|the|what|which|where)|store .{0,30}(index|position|count|seen)|\bkeys?\b/i,
      q: "What could you remember while you go through the input, so that you can look it up in one step later?", cost: "looking something up in a dict is O(1) on average, and the dict can hold up to n items: O(n) memory" },
    set: { n: "a set", g: "set", say: /\bsets?\b|hash ?set|\bseen\b|visited|unique|distinct|already (saw|seen|met|been|used)|duplicates?/i,
      q: "Which yes/no question do you ask again and again, and what can answer it in one step?", cost: "`x in some_set` is O(1) on average, but `x in some_list` looks at every item" },
    sort: { n: "sorting", g: "sort", say: /\bsort(s|ed|ing)?\b|put .{0,20}in order|\bordered\b/i,
      q: "What would be easier if the items were in order?", cost: "sorting costs O(n log n), so it decides the total when the rest is one pass" },
    heap: { n: "a heap", g: "heap", say: /\bheaps?\b|priority queue|heapq|keep .{0,25}(k|largest|smallest|best|closest)|more than .{0,4}\bk\b|push .{0,60}\bpop|\bk .{0,12}(best|closest|largest|smallest|most)/i,
      q: "Which single item do you need next, the smallest or the largest? What hands it to you quickly?", cost: "each push or pop on a heap of size k costs O(log k)" },
    binary: { n: "binary search", g: "binary", say: /binary ?search|\bhal(f|ves|ve)\b|\bmiddle\b|\bmid\b|\blog ?n\b|bisect|lower ?bound|first (index|position|place) (where|with|that)/i,
      q: "How can you tell from one item that a whole half can't contain the answer?", cost: "halving the range every time needs about log n steps" },
    queue: { n: "a queue", g: "queue", say: /\bqueue\b|\bbfs\b|breadth|level by level|layer|\bdeque\b|popleft|wave|spread|minute by minute/i,
      q: "In which order do you handle things: the ones that came first go first?", cost: "every item goes into the queue once and comes out once: O(n) in total" },
    stack: { n: "a stack", g: "stack", say: /\bstacks?\b|last in|most recent|\bpush|\bpop\b/i,
      q: "Do you need the most recent open item first?", cost: "every item is pushed once and popped at most once: O(n) in total" },
    path: { n: "backtracking", g: "backtracking", say: /back ?track|\bundo\b|un-?choose|take .{0,20}back|try (every|each|all)|every (choice|option|combination)|\bchoices?\b|\bchoose\b|explore/i,
      q: "Which choice do you make at each step, and how do you undo it afterwards?", cost: "the cost follows from the number of results, and saving one result costs its length" },
    recursion: { n: "recursion", g: "recursion", say: /recurs|calls? itself|\bdfs\b|depth.?first|(left|right|each|both|every) (sub ?tree|child|side)|smaller (problem|version|part|input)|base case|stopping case|children|go (to the )?(left|right)|neighbou?rs?|half the power|square (it|the half|the result)|(depth|height) of (a|each|every|the|its|both)|to (the|its) parent|(insert|search|look|put it|go down) (it )?(on|in|to) the (left|right)|(left|right|each|both) hal(f|ves)|connected (to|cit|cell|node)|and so on|(left|right) (side|part|one) first|left first|visit .{0,14}(left|right)/i,
      q: "What is the same question for a smaller input, and when do you stop?", cost: "calls that wait for each other cost memory too: as much as they go deep" },
    memo: { n: "memoization", g: "memo", say: /memo|\bcach|(remember|store|save|keep) .{0,20}(results?|answers?)|already (worked|computed|calculated|solved)|overlap/i,
      q: "Which question do you answer more than once?", cost: "with a cache, every different question is worked out only once" },
    links: { n: "changing the links", g: "linked", say: /\bnext\b|\bprev(ious)?\b|\bnodes?\b|\blinks?\b|\bdummy\b|\bpointers?\b|\btail\b|\bhead\b/i,
      q: "Which pointers do you have to save before you change a link?", cost: "walking along the list is O(n), and a few pointers are O(1) memory" },
    pointers: { n: "two pointers", g: "pointers", say: /two pointers?|\bpointers?\b|both (ends|sides)|(left|start|front) (and|to) (the )?(right|end|back)|inwards?|towards? each other|meet in|slow|fast|read .{0,15}write|from (each|either) (end|side)|move (both |only )?\W?\w{1,6}\W? ?(right|left|and|on\b|up|down|one|inwards?|forward)|outwards?|swap (it |them )?with|start writing|write (it |them )?(at|to|in) |\battach|from (the|each|every) (middle|cent)|expand/i,
      q: "Where do the two positions start, and what tells you which one to move?", cost: "every step moves one pointer, and they never turn back: O(n)" },
    window: { n: "a sliding window", g: "window", say: /\bwindows?\b|\bslid(e|es|ing)\b|\bshrink|\bexpand|left edge|right edge|grow .{0,20}(right|until)/i,
      q: "When is the window valid, and when does its left edge have to move?", cost: "each item enters the window once and leaves it once: O(n), although it looks like two loops" },
    prefix: { n: "running totals", g: "prefix", say: /prefix|suffix|running (sum|total|product)|cumulative|(sum|total|product|add .{0,12}up) .{0,20}(so far|up to|before|until)|so far/i,
      q: "What could you add up once, so that you don't have to add it up again for every position?", cost: "building the totals is one pass, and each one is then read in one step" },
    nested: { n: "a loop inside a loop", g: "brute", say: /brute|two loops|nested|double loop|(every|all|each) (possible )?(pairs?|combinations?|sub ?arrays?|sub ?strings?|windows?|triplets?)|for each .{0,40}(for each|all the others?|every other|the rest)|compare (each|every) .{0,20}with (each|every|all)/i,
      q: "The simple way looks at every pair. What does it do again and again?", cost: "a full loop inside a full loop is O(n²): fine for 1,000 items, too slow for 100,000" },
    table: { n: "dynamic programming", g: "dp", say: /\bdp\b|dynamic|\btable\b|sub ?problems?|bottom.?up|recurrence|best (answer )?(for|up to|until|ending)|(from|using|with) the (previous|last|earlier|smaller)|ways to (reach|get)|smaller (amounts?|problems?|answers?)|longest .{0,25}(ending|up to)|all (the )?earlier|(above|top) .{0,20}left|left .{0,20}(above|top)|\w+\[\w\] ?=|all .{0,14}(before|earlier)|(possible|reachable) (sums?|if)|sums? .{0,12}(possible|reachable)|can (i|we|you) (make|reach|build)/i,
      q: "What is the answer for a smaller part of the input, and how do you get the next answer from it?", cost: "number of small problems × the work for each one" },
    bits: { n: "XOR", g: "xor", say: /\bxor\b|\bbits?\b|\^|cancel/i,
      q: "What do you get when you XOR a number with itself?", cost: "one pass and one variable: O(n) time, O(1) memory" },
    union: { n: "union-find", g: "union", say: /union|\bfind\b|\bgroups?\b|\bleaders?\b|\bparent\b|\bmerge\b|disjoint/i,
      q: "How can you tell quickly that two items are in the same group?", cost: "with short paths, each find or union takes nearly O(1)" },
  };
  // ideas without a data structure of their own, by pattern
  const IDEA = {
    kadane: { n: "the best sum that ends here", g: "dp", say: /so far|running|reset|start(ing|s)? (again|over|new|fresh|from)|\bextend|kadane|ends? (here|at)|drop (it|the)|throw .{0,12}away|\bcurrent (run|sum|total)|\w+ \+ (x|num|nums\[i\])\)/i, q: "When is it better to start again than to extend what you have?", cost: "one pass and two variables: O(n) time, O(1) memory" },
    "best-so-far": { n: "the best value so far", g: "invariant", say: /so far|(lowest|smallest|cheapest|minimum|min|best) .{0,25}(before|until|yet|seen|price)|keep track|remember/i, q: "Which single value from the past do you need at each step?", cost: "one pass and two variables: O(n) time, O(1) memory" },
    "prefix-suffix": { n: "one pass from each side", g: "prefix", say: /prefix|suffix|(from|on|to) the (left|right)|(left|right) (side|pass|product)|before (it|and after)|both (sides|directions)|running product/i, q: "What do you need from the left of each position, and what from the right?", cost: "two passes: O(n), and the output list doesn't count as extra memory" },
    "split-join": { n: "splitting the text into words", g: "string", say: /split|\bwords?\b|\bjoin|revers/i, q: "How do you get a list of the words without the extra spaces?", cost: "one pass: O(n) time, and O(n) memory for the words" },
    "char-scan": { n: "one index that moves through the text", g: "pointer", say: /index|(character|letter|digit) (by|at a)|one (character|letter) at a time|\bskip|\bscan|pointer|step by step|stages?/i, q: "Which parts can the text have, and in which order?", cost: "every character is looked at once: O(n)" },
    "merge-intervals": { n: "comparing starts and ends", g: "sort", say: /overlap|\bmerge|\bstarts?\b|\bends?\b|before|after/i, q: "When do two intervals overlap? Say it with their starts and ends.", cost: "every interval is looked at once: O(n)" },
    "dp-line": { n: "building each answer from the ones before it", g: "dp", say: /\bdp\b|dynamic|(two|last|previous) (before|previous|answers?|values?|numbers?|steps?|ones?)|fibonacci|(from|add|sum of) the (last|previous|two)|smaller/i, q: "Where can you come from in the last move, and how many ways are there to get to those places?", cost: "one pass and two variables: O(n) time, O(1) memory" },
    "dp-take-skip": { n: "taking it or skipping it", g: "dp", say: /\btake|\bskip|\brob\b|\bleave|\bdp\b|dynamic|(best|most|max) .{0,25}(so far|up to|until|before|without)|i ?- ?2|two (houses )?before|earlier (values|results|answers)|neighbou?r/i, q: "What do you get if you take this one, and what if you skip it?", cost: "one pass and two variables: O(n) time, O(1) memory" },
    "greedy-reach": { n: "the farthest place you can reach", g: "greedy", say: /far(th|the)?est|\bfurthest|\breach|backwards?|from the (end|back)|\bgoal/i, q: "What is the farthest position you can reach so far?", cost: "one pass and one variable: O(n) time, O(1) memory" },
    "dummy-tail": { n: "a dummy node with a tail", g: "dummy", say: /\bdummy|\btail\b|\battach|\bcarry|(smaller|next) (one|node|value|digit)/i, q: "Where do you hang the next node, and how do you avoid a special case for the first one?", cost: "one pass over both lists: O(n + m) time, O(1) extra memory" },
    sieve: { n: "crossing out multiples", g: "list", say: /multiples?|cross|sieve|\bmark|eratosthenes/i, q: "Once you know that 2 is a prime, which numbers can you rule out at once?", cost: "crossing out costs n/2 + n/3 + n/5 + …, which is about n log log n" },
    "bt-subsets": { n: "adding to what you have", g: "backtracking", say: /add|copy|each|every|double/i, q: "What happens to the list of answers when one more number comes in?", cost: "the number of results decides the cost" },
  };
  Object.keys(IDEA).forEach((k) => (TECH[k] = IDEA[k]));
  // the learner says the name itself (and doesn't just use a word that hints at it)
  const EXPLICIT = { map: /hash|\bdict|\bmap\b|counter/i, set: /\bsets?\b/i, sort: /\bsort/i, heap: /\bheap|priority/i, binary: /binary ?search|bisect/i, queue: /queue|\bbfs\b|breadth/i, stack: /\bstack/i, path: /back ?track/i, recursion: /recurs|\bdfs\b|depth.?first/i, memo: /memo|\bcach/i,
    pointers: /two pointers|\bpointers\b/i, window: /\bwindow/i, prefix: /prefix|running (sum|total)/i, table: /\bdp\b|dynamic/i, bits: /\bxor\b/i, union: /union/i, nested: /brute|two loops|nested/i };
  // the building blocks of a known solution (loops over a grid or helpers don't count)
  function blocks(p, i = 0) {
    const s = (p.sols || [])[i]; if (!s) return [];
    let t = (s.tech || []).filter((k) => TECH[k]);
    if (t.includes("links") && t.includes("pointers") && (p.patterns || []).includes("dummy-tail") && !p.patterns.includes("nth-gap")) t = t.filter((k) => k !== "links" && k !== "pointers").concat("dummy-tail");
    if (t.includes("pointers")) t = t.filter((k) => k !== "window");      // s[l + 1:r] is only the slice at the end
    if (t.length > 1) t = t.filter((k) => k !== "nested" && !(k === "map" && t.includes("memo")) && !(k === "links" && t.includes("pointers")));
    return t.length || i ? t : (p.patterns || []).filter((k) => IDEA[k]).slice(0, 1);
  }
  const techName = (k) => (TECH[k] ? TECH[k].n : k);
  const list = (a, word) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + ` ${word || "and"} ` + a[a.length - 1]);

  /* ---------------- costs ---------------- */
  const SUP = { "²": "^2", "³": "^3", "ⁿ": "^n" };
  // "O(n · log n) on average" -> "nlogn"
  function normCost(s) {
    const m = /o\s*\(((?:[^()]|\([^()]*\))*)\)/i.exec(String(s || "")); if (!m) return "";
    return m[1].toLowerCase().replace(/[²³ⁿ]/g, (c) => SUP[c]).replace(/\*\*/g, "^").replace(/squared|square/g, "^2").replace(/[\s·*×]/g, "").replace(/^n\^?2$/, "n^2").replace(/^n\^?3$/, "n^3");
  }
  const RANK = { 1: 0, h: 2, logn: 1, nloglogn: 3.2, logm: 1, logk: 1, "log(m*n)": 1, k: 2.5, n: 3, m: 3, "max(n,m)": 3, "min(m,n)": 3, "26n": 3.1, "n^2α(n)": 7, "n+m": 3, "m+n": 3, "n+e": 3, "v+e": 3, nlogk: 4, nlogm: 4, nlogn: 5, nk: 5.5, mn: 6, nm: 6, "n^2": 7, "n^3": 8, "2^n": 9, "n!": 10 };
  const costRank = (s) => { const c = normCost(s); return c in RANK ? RANK[c] : /\^n|!|4\^/.test(c) ? 9.5 : 6; };
  const CLASSES = ["1", "logn", "n", "nlogn", "n^2", "n^3", "2^n", "n!"];
  const NICE = { 1: "O(1)", logn: "O(log n)", n: "O(n)", nlogn: "O(n log n)", "n^2": "O(n²)", "n^3": "O(n³)", "2^n": "O(2ⁿ)", "n!": "O(n!)" };
  // the time and memory somebody names: {time, space} as normalised costs
  function saidCosts(text) {
    const t = String(text || ""), out = {}, re = /\bO\s*\((?:[^()]|\([^()]*\))*\)|\blinear\b|\bquadratic\b|\bconstant\b|\blogarithmic\b|\bcubic\b|\bexponential\b/gi;
    let m;
    while ((m = re.exec(t))) {
      const w = m[0].toLowerCase(), c = w[0] === "o" && w.includes("(") ? normCost(m[0]) : { linear: "n", quadratic: "n^2", constant: "1", logarithmic: "logn", cubic: "n^3", exponential: "2^n" }[w];
      const after = t.slice(m.index + m[0].length, m.index + m[0].length + 26), before = t.slice(Math.max(0, m.index - 26), m.index);
      const space = /^\s*(extra |additional )?(space|memory)/i.test(after) || (!/^\s*time/i.test(after) && /(space|memory)[^.,;]{0,18}$/i.test(before));
      const k = space ? "space" : "time";
      if (!out[k]) out[k] = c;
    }
    return out;
  }
  // a remark when the cost they name doesn't fit the approach they describe
  function costNote(sol, said) {
    const L = [];
    [["time", "time"], ["space", "extra memory"]].forEach(([k, w]) => {
      const right = normCost(sol[k]), s = said[k];
      if (!s || !CLASSES.includes(right) || s === right || !CLASSES.includes(s)) return;
      L.push(`You say ${NICE[s]} ${w}. For this approach I get ${NICE[right]}. ${k === "time" ? "Count again how often the innermost step runs in total." : "What do you store that grows with the input?"}`);
    });
    return L.join(" ");
  }

  /* ---------------- which approach is this? ---------------- */
  const STOP = new Set("with from then that this have each every into over your will would them they there their when what which than just like also more most least only first last next number numbers list value values item items string return find using take make start".split(" "));
  const words = (s) => new Set((String(s).toLowerCase().match(/[a-z]{4,}/g) || []).filter((w) => !STOP.has(w)));
  const overlap = (a, b) => { const A = words(a), B = words(b); let n = 0; B.forEach((w) => (A.has(w) || A.has(w.replace(/s$/, "")) || A.has(w + "s")) && n++); return n; };
  function describe(p, text) {
    const all = (p.sols || []).map((s, i) => {
      const need = blocks(p, i), hit = need.filter((k) => TECH[k].say.test(text));
      const byName = overlap(text, s.label) ? 0.6 : 0;
      return { sol: s, i, need, hit, miss: need.filter((k) => !hit.includes(k)), score: (need.length ? hit.length / need.length : 0) + hit.length * 0.05 + byName - i * 0.01 };
    });
    all.sort((a, b) => b.score - a.score);
    // two ways with the same building blocks: a word from the label isn't enough to pick the slower one
    const twin = all[0] && all.find((x) => x.i < all[0].i && String(x.need) === String(all[0].need));
    const best = twin || all[0] || { sol: {}, i: 0, need: [], hit: [], miss: [], score: 0 };
    const said = saidCosts(text), named = Object.keys(TECH).filter((k) => !IDEA[k] && TECH[k].say.test(text)), known = best.score > 0.3;
    const brute = named.includes("nested") && !best.hit.filter((k) => k !== "nested").length;
    // one loop inside another, or a full scan where halving works: right, but slower than it has to be
    const slower = known ? costRank(best.sol.time) > costRank(p.sols[0].time) : !!said.time && CLASSES.includes(said.time) && costRank(`O(${said.time})`) > costRank(p.sols[0].time);
    return { ...best, known, brute, slower, named, said, edge: edgeSaid(p, text), why: WHY.test(text), start: START.test(text), ret: /\breturn|\banswer|\bresult|\boutput/i.test(text) };
  }
  const EDGE_WORDS = /empty|\bnone\b|negative|duplicate|repeat|same (number|value|letter)|single|only one|one (item|element|node|number|letter|character)|zero|edge case|not (found|possible|there)|no (answer|solution|match)|at the (end|start)|overflow|cycle|circle/i;
  // "the stack must be empty" is a step of the plan and "no duplicates" may be the task itself: neither is a test case
  const PLAN_EMPTY = /\b(stack|queue|heap|deque|set|dict|map|window|path|row|inbox|outbox)s?\b[^.?!,]{0,22}\bempty\b|\bempty (dict|set|map|stack|queue|heap|deque|window|path|row|counter|table|place)\b|\b(start|begin|set|make|create|use|keep)\w*\b[^.?!,]{0,18}\bempty (list|string)\b|\bat the (end|start)\b/gi;
  // sentences about an input, not about a step: a question, "if the list is …", "test …", or just a few words
  const ABOUT = /\?|\bwhat (if|about)\b|\bif (the (list|array|string|text|tree|grid|input|word|head|root|number|target)|there|all|both|only|no|it'?s|n|k|s|x|nums|root|head)\b|\bcases?\b|\btest|\binputs?\b|\bexample|\be\.g|\bsuch as\b/i;
  const inputTalk = (text) => (String(text || "").replace(PLAN_EMPTY, " ").match(/[^.!?;\n]+[.!?;\n]*/g) || []).filter((x) => ABOUT.test(x) || x.trim().split(/\s+/).length <= 6).join(" ");
  function edgeSaid(p, text) {
    const task = (p.task || "").toLowerCase();
    return (inputTalk(text).match(new RegExp(EDGE_WORDS.source, "gi")) || []).some((w) => !task.includes(w.toLowerCase().slice(0, 6)));
  }
  // did they name this test case?
  function caseSaid(p, label, text) {
    const t = inputTalk(text), T = words(p.task + " " + p.title), own = [...words(label)].filter((w) => ![...T].some((x) => x.slice(0, 5) === w.slice(0, 5)));
    const few = /^(just |only )?(one|two)\b/i.exec(label);
    if (few) return new RegExp(few[2].toLowerCase() === "one" ? "\\b(one|single|1|only)\\b" : "\\b(two|2)\\b", "i").test(t);
    return own.length ? own.filter((w) => overlap(t, w)).length >= own.length / 2 : t.toLowerCase().includes(label.toLowerCase());
  }
  const WHY = /because|since|so that|that way|which means|this means|therefore|\bso i\b/i;
  const START = /\bstart|\bbegin|\binitial|\bset (it|them|\w+) to\b|\bfirst\b|\bempty (list|dict|set|map|stack|queue)/i;

  /* ---------------- how does a wrong answer differ? ---------------- */
  const isA = Array.isArray, J = JSON.stringify;
  const kind = (x) => (x === null ? "None" : isA(x) ? "a list" : typeof x === "boolean" ? "True or False" : typeof x === "number" ? "a number" : "a text");
  const py = (x) => (window.PYDSA_LAB ? window.PYDSA_LAB.val(x) : J(x));
  const short = (x) => { const s = py(x); return "`" + (s.length > 42 ? s.slice(0, 40) + "…" : s) + "`"; };
  function less(a, b) {           // the items of a that b doesn't have (with repeats)
    const left = new Map(); b.forEach((x) => left.set(J(x), (left.get(J(x)) || 0) + 1));
    return a.filter((x) => { const k = J(x), n = left.get(k) || 0; if (n) { left.set(k, n - 1); return false; } return true; });
  }
  function diffHint(p, want, got, args) {
    if (got === undefined || got === null || J(got) === J(want)) return "";
    const place = /\((.*)\)->(?:void|prefix)@(\d)$/.exec(String(p.sig).replace(/\s/g, ""));      // the answer is the list you got, changed
    if (place && isA(got) && isA(want) && got.length === want.length && J(got) === J((args[place[2]] || []).slice(0, got.length))) {
      const x = place[1].split(",")[place[2]].split(":")[0];
      return `\`${x}\` itself hasn't changed. You have to change the list that you get: a new list doesn't count, and \`${x} = …\` only makes a new one (\`${x}[:] = …\` works).`;
    }
    if (want === null) return "There's no answer for this input, so return `None`.";
    if (kind(want) !== kind(got)) return `The answer should be ${kind(want)}, but you return ${kind(got)}.`;
    if (typeof want === "boolean") return want ? "The answer is `True` here, so one of your checks says no too early." : "The answer is `False` here, so there's a case that you don't notice.";
    if (typeof want === "number") {
      const a0 = (args || []).find(isA), d = got - want;
      const once = (x) => a0.length > 2 && a0.indexOf(x) === a0.lastIndexOf(x);
      if (got === 0 && want < 0) return "Every candidate is negative here, so the start value 0 wins. Start with the first item or with `-inf`.";
      if (a0 && Number.isInteger(want) && a0[want] === got && once(got)) return "You return the value, but its position is asked.";
      if (a0 && Number.isInteger(got) && a0[got] === want && once(want)) return "You return a position, but the value there is asked.";
      if (got === 0) return "You return 0. Is the best value ever updated?";
      if (Math.abs(d) === 1) return `You're one too ${d > 0 ? "high" : "low"}. Check where you start counting, and whether the first or last item is counted.`;
      if (got === -want) return "The number is right, but the sign is wrong.";
      if (got === 2 * want) return "That's exactly twice the right answer. Is something counted from both sides?";
      if (!Number.isInteger(d) && Math.abs(d) < 1) return "You're close: check the rounding and the division (`/` or `//`).";
      if (got < want && /max|longest|largest|most|highest|best/i.test(p.task)) return "There's a better answer than yours. Which candidate do you skip?";
      if (got > want && /min|shortest|smallest|fewest|lowest|least/i.test(p.task)) return "There's a smaller answer than yours. Which candidate do you skip?";
      return `You're ${Math.abs(+d.toFixed(5))} too ${d > 0 ? "high" : "low"}.`;
    }
    if (typeof want === "string") {
      if (got === want.split("").reverse().join("")) return "It's the right text, but backwards.";
      if (got.toLowerCase() === want.toLowerCase()) return "Only upper and lower case are different.";
      if (got.replace(/\s/g, "") === want.replace(/\s/g, "")) return "Only the spaces are different.";
      if (!got) return "You return an empty text. Is the answer ever saved?";
      if (p.cmp === "pal" && got.length < want.length) return "There's a longer one. Do you try both odd and even lengths?";
      if (p.cmp === "window" && got.length > want.length) return "There's a shorter window. Keep shrinking from the left while it's still valid.";
      if (want.startsWith(got)) return "The end is missing. Does your loop stop too early, or is the slice one short?";
      if (got.startsWith(want)) return "There's too much at the end.";
      return "";
    }
    if (!isA(want)) return "";
    if (!got.length) return want.length ? "You return an empty list. Is anything ever added, or do you return too early?" : "";
    if (!want.length) return "The answer should be an empty list here.";
    if (got.every(isA) && got.length > 1) {
      const same = got.every((x) => J(x) === J(got[0])), wantSame = want.every((x) => J(x) === J(want[0]));
      if (same && !wantSame) return "Every list in your answer is the same. You save one list again and again while it keeps changing: append a copy, such as `path[:]`.";
    }
    const nums = (x) => x.every((v) => typeof v === "number"), a0 = (args || []).find((x) => isA(x) && nums(x));
    if (nums(want) && nums(got) && want.length === got.length) {
      if (got.every((v, i) => v === want[i] + 1)) return "Every number is 1 too high. Do the positions start at 0?";
      if (got.every((v, i) => v === want[i] - 1)) return "Every number is 1 too low. Do the positions start at 1?";
      if (a0 && want.every((v, i) => a0[v] === got[i]) && J(want) !== J(got)) return "You return the numbers, but their positions are asked.";
    }
    const miss = less(want, got), extra = less(got, want);
    if (!miss.length && !extra.length) return J(got.slice().reverse()) === J(want) ? "These are the right values, but backwards." : "These are the right values, but in the wrong order.";
    const L = [], some = (x) => x.slice(0, 3).map(short).join(", ") + (x.length > 3 ? " …" : "");
    if (want.length === got.length && miss.length <= 3 && !isA(want[0])) { const i = want.findIndex((v, k) => J(v) !== J(got[k])); return `The first difference is at position ${i}: you have ${short(got[i])}, it should be ${short(want[i])}.`; }
    if (miss.length) L.push(`Missing: ${some(miss)}.`);
    if (extra.length) { const twice = extra.filter((x) => want.some((y) => J(y) === J(x))); L.push(twice.length === extra.length ? `Too often: ${some(extra)}.` : `Shouldn't be there: ${some(extra)}.`); }
    return L.join(" ");
  }

  /* ---------------- one-change fixes: a question that doesn't give it away ---------------- */
  const FIX_Q = {
    bound: "what should happen when both sides are equal?", off1: "try it with the smallest example. Is this one too high or too low?", num: "what should this number be in the very first round?",
    init: "is this start value right if there's only one item, or if every number is negative?", minmax: "do you want to keep the larger or the smaller one here?", order: "which of these lines needs the old value, and which one needs the new one?",
    copy: "what happens to the lists you've already saved when this one changes later?", indent: "should this happen in every round, or once when the loop is over?", whileif: "can this be needed several times in a row?",
    elif: "can both of these be true in the same round?", add: "what has to change in every round, and does it?", equal: "read the condition out loud. Is it the right way round?", andor: "do both parts have to be true, or is one enough?",
    sign: "in which direction should this move?", aug: "does this keep the old value or throw it away?", intdiv: "should the result be a whole number here?", ends: "which end should you take from, the front or the back?",
    child: "which side of the tree does this line go to?", var: "is this the variable you meant?", dir: "which way should this comparison point?", reverse: "from small to large, or from large to small?",
    sort: "do the items have to be in order at this point?", neg: "is the sign right here?", flag: "what should the answer be when you get to this line?", next: "how many steps should this pointer move?",
    mod: "do you need the whole part of the division, or what's left over?", bits: "which bits should be kept here?", brk: "should the whole loop stop here, or only this round?", guard: "which input should be caught before you get here?",
    cond: "is there a case that this condition forgets?", drop: "is this line needed at all?",
  };

  /* ---------------- spot the bug ---------------- */
  const BUG_AREA = {
    drop: "what has to change in every round", order: "the order of the lines", indent: "the indentation", off1: "the numbers and positions", num: "the numbers", whileif: "the loops", bound: "the comparisons", init: "the start values",
    var: "the variable names", guard: "the checks at the start of a block", cond: "the conditions", equal: "the conditions", child: "left and right", minmax: "`min` and `max`", andor: "`and` and `or`", flag: "what is returned", aug: "how variables are updated",
    ends: "the end that things are taken from", copy: "what is saved in the result", next: "how far the pointers move", sign: "the direction of the steps", neg: "the signs", brk: "`break` and `continue`", mod: "the division", sort: "the order of the items",
  };
  // [enough on its own, only together with the right name or line]
  const SAY = {
    drop: [null, /missing|never|forg[oe]t|n['’]?t |not |should (also )?(be|add|have)|needs? to|has to|\bgone\b|\blost\b|without|\bno\b/i],
    order: [/(wrong|other|different) order|swap(ped)?|should (come|be|run|go|happen|stay) (before|after|first)|before (you |it |we )?(check|add|stor|sav|updat|look)|(check|look).{0,25}(first|before)|too (early|soon|late)/i, /before|after|first|order|earlier|later|already/i],
    indent: [/indent|(inside|outside|out of|in|after|within) the (for |while |inner |outer )?loop|every round|each round|each iteration|first (round|iteration)|too (early|soon)/i, /inside|outside|block|after/i],
    off1: [/off.?by.?one/i, /one (too|more|less|short|off|extra)|too (far|short|early|late|high|low|many|few|big|small|large|long)|\+ ?1|- ?1|(plus|minus) (1|one)|start|length|last|first|should|wrong/i],
    num: [/off.?by.?one/i, /one (too|more|less|off|extra)|too (far|early|late|high|low|big|small)|\b[012]\b|zero|\bone\b|start|first|last|should|wrong/i],
    whileif: [/while.{0,40}\bif\b|\bif\b.{0,40}while|only (runs?|happens?|goes|loops?|checks?)? ?once|(runs?|happens?|done) (only )?once|(not|isn'?t|no|needs? a|should be a|should) loop|at most once|just once|not repeated|doesn'?t repeat/i, /while|loop|repeat|once/i],
    bound: [/should be `?(<=?|>=?)|instead of `?(<=?|>=?)|(<=?|>=?)`? (instead|not)|strict(ly)?|inclusive|exclusive/i, /equal|same|boundar|<|>|includ|exclud|exactly|too (early|late|far)|last|first|zero/i],
    init: [/wrong (start|initial|first)|(start|initial|first)( value)?.{0,30}(wrong|should|instead)|should (start|begin)|(starts?|begins?|initiali[sz]ed) (at|with|from|to|as)/i, /start|initial|begin|should|wrong|\b[012]\b|zero|inf/i],
    var: [/wrong (variable|name|pointer|side|list|index|one)|mix(ed)?(ed)? up/i, /should|instead|wrong|twice|same|swap|not/i],
    guard: [/(missing|no|forg\w+|without|needs? an?|lost the|isn'?t an?) .{0,25}(check|guard|case|base case|condition)|never (checks?|stops?)|doesn'?t (check|stop)|base case|stopping case/i, /missing|never|empty|none|no longer|not (there|caught|checked)|check|forever|crash/i],
    cond: [/(missing|no|forg\w+|without|needs? an?|lost the) .{0,25}(check|condition|test)|doesn'?t check|never checks?|out of (range|bounds)|index ?error|half of the condition/i, /missing|empty|none|check|also|both|crash|gone/i],
    equal: [/wrong way|opposite|invert|revers|should(n'?t| not)? be (not|==|!=)|(missing|extra|no) (a )?`?not\b|negated/i, /\bnot\b|==|!=|should|wrong/i],
    child: [/(left|right).{0,40}(instead|should|not|twice|both|again)|(same|wrong|other) (child|side|branch|subtree)|twice/i, /left|right|child|side/i],
    minmax: [/\b(min|smallest|smaller|lowest)\b.{0,50}\b(max|largest|larger|highest|biggest|bigger)\b|\b(max|largest|larger|highest|biggest|bigger)\b.{0,50}\b(min|smallest|smaller|lowest)\b|should be `?(min|max)/i, /\bmin\b|\bmax\b|smallest|largest|biggest/i],
    andor: [/should be (an? )?`?(and|or)\b|instead of `?(and|or)\b|`(and|or)`|both (must|have|need|should|parts|conditions)|(one|either) (is|part is) enough/i, /\bboth\b|\beither\b|condition/i],
    flag: [/\b(true|false)\b.{0,40}(instead|should|not)|should (return|be) `?(true|false)|opposite|wrong way|returns? the wrong/i, /true|false|return/i],
    aug: [/\+=|-=|overwrit|resets?\b|throws?.{0,15}away|old value|always (1|one)|should (add|increment|increase|decrease|count)|not (adding|counting|incrementing)/i, /add|count|increment|instead|=|stays/i],
    ends: [/pop ?left|(wrong|other) (end|side)|pop\(0\)|from the (front|back|left|right|start|end|top|bottom)|(first|last|oldest|newest|most recent) (item|one|element|value|number)/i, /first|last|front|back|end|top/i],
    copy: [/cop(y|ies|ied)|same list|alias|reference|\[:\]|list\(/i, /same|changes|append/i],
    next: [/(two|2|twice|\.next\.next).{0,30}(step|instead|should|too|time)|(step|skip|jump|move)s?.{0,25}(two|twice|too far)|never moves|same speed|(doesn'?t|does not|not) move|stays? (where|in place)|skips? (a|every|one)/i, /step|move|skip|next/i],
    sign: [/wrong (direction|way|sign)|should be (plus|minus|\+|-)|(plus|minus|\+|-) instead|(moves?|goes) (left|right|backwards?|forwards?|down|up|the wrong)|counts? down/i, /direction|\+|-|plus|minus|forever|never/i],
    neg: [/wrong sign|\bsign\b|\bminus\b|(should|must|needs? to|has to|n['’]?t|not|without|instead of) .{0,18}negat|negat.{0,25}(missing|instead|should|twice)/i, /-|sign|largest|smallest/i],
    brk: [/\bbreak\b|\bcontinue\b/i, /stop|skip/i], mod: [/%|\/\/|modulo|remainder/i, /divi|half/i], sort: [/\bsort/i, /order/i],
  };
  const WORDS = new Set("if for in while and or not is return len range max min append pop self None True False int elif else def list str set dict sorted sum abs enumerate class val".split(" "));
  // does the answer point at the right place? (a name from the changed line, the line itself, or its number)
  function named(b, text) {
    const n = /\bline\s*#?\s*(\d+)/i.exec(text);
    if (n && Math.abs(+n[1] - b.line) <= (b.id === "drop" || b.id === "order" || b.id === "guard" ? 1 : 0)) return "line";
    text = text.replace(/n['’]t\b/g, "nt").replace(/(^|[^`])\ba\b(?!`)/g, "$1");      // "don't" isn't the variable t, and "a list" isn't the variable a
    const flat = (s) => String(s || "").replace(/[`\s]/g, "").toLowerCase(), t = flat(text);
    if ([b.old, b.new].some((s) => flat(s).length >= 8 && t.includes(flat(s)))) return "code";
    const ids = (String(b.old || "") + " " + String(b.new || "")).match(/[A-Za-z_]\w*/g) || [];
    return ids.some((w) => !WORDS.has(w) && new RegExp(`(^|[^A-Za-z0-9_])${w}($|[^A-Za-z0-9_])`, w.length > 2 ? "i" : "").test(text)) ? "name" : "";
  }
  function foundBug(b, text) {
    const at = named(b, text), [alone, weak] = SAY[b.id] || [null, null];
    return at === "line" || at === "code" || !!(alone && alone.test(text)) || !!(at && weak && weak.test(text));
  }

  /* ---------------- similar code ---------------- */
  const BOILER = /^(class|solution|def|self|return|list|int|str|bool|optional|none|true|false|if|for|in|while|else|not|and|or)$/;
  const tokens = (q) => new Set((String(q).toLowerCase().replace(/#[^\n]*/g, " ").match(/[a-z_][a-z0-9_]*|\d+|"[^"\n]*"|'[^'\n]*'|[-+*/%<>=!&|^]+/g) || []).filter((w) => !BOILER.test(w)));
  function similarity(a, b) {
    const A = tokens(a), B = tokens(b);
    if (!A.size || !B.size) return 0;
    let n = 0; A.forEach((w) => B.has(w) && n++);
    return n / Math.max(A.size, B.size);
  }

  /* ---------------- weak spots ---------------- */
  // [what it is, what helps]
  const WEAK = {
    empty: ["empty input", "Before you run it, ask what happens with an empty list, text or tree."],
    one: ["very small inputs", "Go through your code with one item, then with two."],
    repeats: ["repeated values", "Ask: can the same value appear twice, and what should happen then?"],
    negative: ["negative numbers", "Try only negative numbers. A start value of 0 often breaks there."],
    zero: ["zeros", "`if x:` is False for 0. Write `if x is not None:` when you mean “is there a value”."],
    ends: ["the first and the last position", "Check where the loop starts and stops. Is the last item looked at?"],
    none: ["inputs without an answer", "Decide what you return when nothing fits, and test exactly that."],
    logic: ["the main idea", "Solve one example by hand and write down every step before you type."],
    range: ["reading past the end", "Before `a[i + 1]` or `a[i - 1]`, make sure that position exists."],
    follow: ["following a pointer that is `None`", "Check `while cur` or `if node` before you use `.next`, `.left` or `.right`."],
    key: ["missing keys in a dict", "Use `d.get(key, 0)`, a `defaultdict`, or `if key in d`."],
    loop: ["loops that never end", "Every round has to move a pointer or make the problem smaller."],
    base: ["the stopping case", "Write the stopping case first, and check that every call gets a smaller problem."],
    slow: ["right, but too slow", "Look for repeated work: `in` on a list, a slice, or a full loop inside a loop."],
    syntax: ["typing mistakes", "Read the line in the error message, and then the line above it."],
    ret: ["a missing or early `return`", "Check what every path gives back, and that `return` isn't inside the loop by accident."],
    boundary: ["`<` or `<=`", "Say it out loud: does it count when both are equal?"],
    offby: ["being one off", "Test the loop by hand with 0, 1 and 2 items."],
    init: ["start values", "For a maximum, start with the first item or `-inf`, not with 0."],
    minmax: ["`min` or `max`", "Say which one you keep before you write it."],
    seq: ["the order of two lines", "Ask: does this line need the old value or the new one?"],
    copy: ["saving a list that keeps changing", "Append a copy: `res.append(path[:])`."],
    indent: ["indentation", "Ask for each line: in every round, or once after the loop?"],
    once: ["`if` or `while`", "An `if` runs once. If it can be needed several times in a row, use `while`."],
    cond: ["conditions", "Read the condition out loud. Do all parts have to be true, or is one enough?"],
    update: ["updating a variable", "`+=` changes the old value, `=` throws it away."],
    forgot: ["a forgotten step", "After writing a loop, check what has to change in every round."],
    side: ["left or right, front or back", "Say which end you take from and which way you go."],
    names: ["mixed-up names", "Use names that say what they hold, such as `left`, `lowest` or `need`."],
    links: ["pointers in linked lists", "Draw three nodes and move the arrows by hand."],
    div: ["division", "`/` gives a decimal number, `//` rounds down, `%` gives what's left over."],
    stop: ["`break` or `continue`", "`break` ends the loop. `continue` only ends this round."],
    output: ["the form of the answer", "Check what is asked: the value, its position, a count or a list?"],
  };
  const FIX_WEAK = { bound: "boundary", off1: "offby", num: "offby", init: "init", minmax: "minmax", order: "seq", copy: "copy", indent: "indent", whileif: "once", elif: "cond", add: "forgot", equal: "cond", andor: "cond", sign: "update", aug: "update",
    intdiv: "div", ends: "side", child: "side", var: "names", dir: "side", reverse: "side", sort: "side", neg: "side", flag: "ret", next: "links", mod: "div", bits: "cond", brk: "stop", guard: "cond", cond: "cond", drop: "forgot" };
  const LINT_WEAK = { print: "ret", "no-return": "ret", "none-method": "ret", copy: "copy", rows: "copy", shadow: "names", div: "div", mid: "loop", stuck: "loop", "no-base": "base", lost: "links", mutate: "loop", "eq-stmt": "update" };
  // problems that practise each weak spot (tags in the data)
  const WEAK_TAGS = { empty: ["linked list", "tree"], one: ["linked list", "binary search"], repeats: ["hash map", "hash set", "counting"], negative: ["prefix sum", "sliding window"], zero: ["hash map", "math"], ends: ["two pointers", "binary search"],
    none: ["sliding window", "binary search"], range: ["matrix", "two pointers"], follow: ["linked list", "tree"], key: ["hash map", "counting"], loop: ["binary search", "two pointers"], base: ["recursion", "backtracking"], slow: ["hash map", "sliding window", "heap"],
    ret: ["recursion"], boundary: ["binary search", "intervals"], offby: ["binary search", "sliding window"], init: ["dynamic programming", "greedy"], minmax: ["greedy", "dynamic programming"], seq: ["linked list", "dynamic programming"], copy: ["backtracking"],
    indent: ["two pointers", "sliding window"], once: ["sliding window", "monotonic stack"], cond: ["matrix", "graph"], update: ["counting", "sliding window"], forgot: ["backtracking", "sliding window"], side: ["heap", "queue", "stack"], links: ["linked list"],
    div: ["math", "binary search"], stop: ["graph", "shortest path"], names: [], output: ["binary search"], logic: [], syntax: [] };
  function labelKind(label) {
    const t = String(label || "").toLowerCase();
    if (/^example|^random/.test(t)) return "logic";
    if (/empty|\bno (lists|pairs|nodes|words)\b/.test(t)) return "empty";
    if (/negative|falling|only fall|getting colder/.test(t)) return "negative";
    if (/same|equal|repeat|duplicate|twice|all ones|all different|unique/.test(t)) return "repeats";
    if (/zero|= 0|\b0\b/.test(t)) return "zero";
    if (/not (possible|found|reachable)|unreachable|nothing|never|no (answer|sub|anagram|overlap|cycle|long|1s)|impossible|without/.test(t)) return "none";
    if (/\bend|\blast\b|\bfirst\b|\bstart|before everything|after everything|bigger than all/.test(t)) return "ends";
    if (/^(just |the )?(one|two|only) (number|node|letter|character|element|item|word|day|place|house|step|course|city|pile|wall|coin|cell|point|bracket|interval|row|column|child)|= 1\b|^n = [23]/.test(t)) return "one";
    return "logic";
  }
  // which weak spots a (slim) check result points at
  function kindsOf(c, fix) {
    const out = new Set(); if (!c) return out;
    if (c.load) { if (c.load.type !== "Missing") out.add("syntax"); return out; }
    const f = c.fail;
    if (f) {
      if (f.timeout) out.add("loop");
      else if (f.err) {
        const t = f.err.type, m = f.err.msg || "";
        out.add(t === "IndexError" ? "range" : t === "KeyError" ? "key" : t === "RecursionError" ? "base" : /NoneType/.test(m) ? (t === "AttributeError" ? "follow" : "ret") : t === "WrongKind" ? "ret" : t === "ZeroDivisionError" ? "div" : t === "UnboundLocalError" || t === "NameError" ? "names" : labelKind(f.label));
      } else if (f.out === null && f.want !== null) out.add("ret");
      else out.add(labelKind(f.label));
      if (fix && FIX_WEAK[fix.id]) out.add(FIX_WEAK[fix.id]);
      (c.lint || []).forEach((l) => l.sev === "bug" && LINT_WEAK[l.id] && out.add(LINT_WEAK[l.id]));
    } else if (c.ok && c.speed === "slow") out.add("slow");
    return out;
  }

  /* ---------------- a check as plain facts, for the AI model ---------------- */
  function facts(p, r) {
    const L = window.PYDSA_LAB, A = (x) => L.argsText(p, x, 260), R = (x, a) => L.resultText(p, x, a, 160), out = [];
    if (r.load) out.push(`The code DOESN'T RUN: ${r.load.type}${r.load.line ? ` on line ${r.load.line}` : ""}: ${r.load.msg}`);
    else if (r.fail) {
      const f = r.fail, ok = r.tests.filter((t) => t.ok).length;
      out.push(`${f.timeout ? "ENDLESS LOOP (stopped)" : f.err ? (f.err.type === "WrongKind" ? "The code runs, but returns the WRONG KIND OF VALUE" : "The code CRASHES") : "WRONG ANSWER"} on the test "${f.label}". ${ok} of ${r.tests.length} tests pass.`);
      out.push(`Input: ${A(f.args)}`, `Expected: ${R(f.want, f.args)}`);
      if (f.err) out.push(`Error: ${f.err.type}${f.err.line ? ` on line ${f.err.line}` : ""}: ${f.err.msg}`);
      else if ("out" in f) { out.push(`The learner's answer: ${R(f.out, f.args)}`); const d = diffHint(p, f.want, f.out, f.args); if (d) out.push("Difference: " + d); }
    } else {
      out.push(`CORRECT: all ${r.tests.length} tests${r.random ? ` and ${r.random} random inputs` : ""} pass.`);
      const b = r.big;
      if (b) out.push(r.speed === "slow" ? `But it is TOO SLOW on a large input (${b.size}): ${b.timeout ? `not finished after ${b.seconds} s` : Math.round(b.ms) + " ms"}; the reference needs ${b.ref_ms.toFixed(1)} ms.` : r.speed === "deep" ? `On a large input (${b.size}) the recursion goes deeper than Python allows.` : r.speed === "wrong" ? `But a large input (${b.size}) fails${b.err ? `: ${b.err.type}: ${b.err.msg}` : ""}.` : `Large input (${b.size}): fast enough.`);
    }
    if (r.tech && r.tech.length) out.push(`The code uses: ${r.tech.map(techName).join(", ")}.`);
    (r.lint || []).forEach((l) => out.push(`Warning, line ${l.line}: ${l.msg.replace(/`/g, "")}`));
    return out.join("\n");
  }

  /* ---------------- what does the learner want? ----------------
     The buttons say it themselves. For typed and spoken messages it's worked out here, from the words people really
     use: "why is my code wrong?", "how do I start?", "what's the answer?". A pattern always has to fit the WHOLE
     message, so an approach ("I sort it first and ...") is never mistaken for a request. */
  // phones type curly quotes and apostrophes
  const straight = (t) => String(t || "").replace(/[\u2018\u2019\u201b`\u00b4]/g, "'").replace(/[\u201c-\u201f]/g, '"').replace(/[\u00a0\u202f]/g, " ");
  const SPELL = [[/\b(do|does|did|is|are|was|were|has|have|had|would|could|should)nt\b/g, "$1n't"], [/\b(ca|wo)nt\b/g, "$1n't"], [/\bim\b/g, "i'm"], [/\bive\b/g, "i've"], [/\bw(?:ha|a|h)ts\b/g, "what's"], [/\b(where|how|that|there|here|let)s\b/g, "$1's"], [/\bits (?=(?:not|still|wrong|working|ok|okay|giving|failing|too|so|slow|saying|getting|crashing|correct|done)\b)/g, "it's "], [/\bw(?:a|h)t\b/g, "what"],
    [/\b(?:pls+|plz+|plss*|plez)\b/g, "please"], [/\bu\b/g, "you"], [/\bur\b/g, "your"], [/\bans\b/g, "answer"], [/\b(?:soln|sol)\b/g, "solution"], [/\b(?:ques|qn|qstn)\b/g, "question"], [/\bprob\b/g, "problem"], [/\bgimme\b/g, "give me"], [/\blemme\b/g, "let me"], [/\bwanna\b/g, "want to"], [/\babt\b/g, "about"]];
  const spell = (t) => SPELL.reduce((x, [re, to]) => x.replace(re, to), straight(t).toLowerCase()).replace(/\s+/g, " ").trim();
  const CODE = "(?:code|solution|function|program|answer|attempt|output|result|implementation|method)";
  const OWN = `(?:my|this|the|our) (?:\\w+ )?${CODE}`, IT = `(?:it|this|that|${OWN})`;
  const PROB = "(?:(?:this|the|your|that) (?!next|other|new|similar|same)(?:\\w+ )?(?:problem|question|task|exercise|challenge|one))", THIS = `(?:it|this|that|${PROB})`;
  // "can you ...", "please ...", "I'd like to ...", "help me ..."
  const ASK = "(?:(?:can|could|would|will|may) (?:you|u|we|i) (?:please |just |maybe )?|please |just |(?:i|we)(?:'d like| want| need| would like)(?: you)?(?: to)? |let(?:'s| us| me) |help me (?:to )?|do you want to )*";
  const TEST = "(?:(?:the|a|an|some|one|all|most|every|my|your|their|example|test|first|second|third|last|large|larger|big|bigger|small|random|hidden|edge|other|long|empty|given) )*(?:examples?|tests?|cases?|inputs?|leetcode|ones?|lists?|arrays?|strings?)(?: (?:case|input|\\d+|number \\d+|one|two|three))?";
  const ON = `(?: (?:on|for|with|in|at) ${TEST})?`;
  const NOT = "(?:(?:does|do|is|did|was|wo|ca|are|has)n'?t|(?:does |do |is |did |was |will |can |are |'s )?not|cannot|never)(?: yet| even| really| always| getting| giving| being)*";
  const WORK = "(?:work|pass|run|stop|end|finish|compile|accept|correct|right|terminate)\\w*";
  const BAD = "(?:wrong|incorrect|broken|buggy|fail(?:s|ed|ing)?|crash(?:es|ed|ing)?|break(?:s|ing)?|stuck|(?:\\w+ )?\\w*errors?|bugs?|exceptions?|mistakes?|(?:the |a )?wrong \\w+|(?:an? )?(?:infinite|endless) loop)";
  const WAY = "(?:way|solution|approach|method|option|algorithm)(?:s|es)?", MORE = "(?:better |faster |other |another |different |simpler |shorter |cleaner |easier |alternative |more efficient |second |smarter )";
  const BEST = "(?:(?:full|whole|complete|best|optimal|right|correct|final|working|model|entire|most efficient|fastest|actual|python) )*";
  const HOW = "(?:how|where) (?:do|can|should|could|would|to|does|must|shall|might)(?: i| we| you| one| someone| people| they| an? \\w+)?(?: even| best| actually| usually| normally)?";
  const WISHES = [
    ["iv-score", "interviewer", ["(?:i'?m|i am|we'?re) (?:done|finished)", "(?:please )?score me", "how did i do\\b.{0,20}", "(?:end|finish|stop) (?:it|this|(?:the )?interview)"]],
    ["iv-follow", "interviewer", [".{0,40}\\bfollow.?up.{0,20}"]],
    ["iv-start", "interviewer", ["(?:let'?s |please |i'?m ready[ ,.]+)?(?:start|begin|go)(?: the| an?| my)?(?: mock)?(?: interview)?", "i'?m ready"]],
    ["iv-repeat", "interviewer", [`${ASK}(?:repeat|say|read|explain)(?: me)? ${THIS}(?: again| once more| one more time)?`, "what (?:was|is) (?:the|that|your|my) (?:question|problem|task)(?: again)?", "pardon(?: me)?", "(?:say|come) again", "sorry", "repeat", "what did you (?:say|ask)", "(?:sorry[ ,]+)?(?:can|could|would) you repeat", "i (?:didn'?t|did not) (?:get|hear|catch|understand) (?:it|that|the question|you)"]],
    ["check", "coach", [`(?:i )?(?:really |just |still )*(?:don'?t|do not|can'?t) (?:know|understand|get|see|tell) (?:why|what'?s|what is|where|how)\\b.{0,12}\\b(?:${IT}|i)\\b.{0,24}\\b(?:${BAD}|${NOT}(?: the)? ${WORK})\\b.{0,20}`, `(?:i )?(?:really |just |still )*(?:don'?t|do not) (?:know|understand|see) what(?:'?s| is) wrong(?: (?:with|in) ${IT})?`]],
    ["explain", "coach talk", [`(?:i )?(?:really |just |still )*(?:don'?t|do not|can'?t|didn'?t) (?:know|understand|get|see) what (?:${PROB}|they|it|this|i|leetcode)(?:'?m| am| is| are)? (?:wants?|asks?|asking|means?|says?|have to|has to|need to|supposed to|expects?|should)(?: .{0,20})?`]],
    ["hint", null, [`${ASK}(?:(?:give|show|get|have|see|need|want|send) (?:me )?)?(?:an? |another |one more |the next |the first |some |any |one )?(?:small |little |tiny |big |bigger |good )?(?:hints?|nudges?|clues?|tips?)(?: (?:for|on|with) ${THIS})?`, "i(?:'m| am) stuck[ ,.:]+.{0,12}\\bhint", "nudge me"]],
    ["hint", "coach", [
      `${HOW} (?:solve|do|approach|get started|get going|start|begin|attack|tackle|go about|think about|crack|proceed)(?: (?:with|on|from|here))*(?: ${THIS})?(?: here)?`,
      `what (?:should|do|can|could|would|must|to|shall)(?: i| we)? (?:do|try|think about|use|look for|look at|write|start with)(?: first| next| here| now| instead)*`, "what (?:would|should) you (?:do|try|use)(?: first| here| next)?", "what now", `(?:what|which) (?:would|could|might) be (?:the |an? )?(?:(?:good|best|right|possible|first|better) )*(?:approach|way|idea|step|strategy|algorithm|data structure)(?: (?:here|to start|for ${THIS}|to solve ${THIS}))?`, `(?:what|which) (?:kind of |type of )?(?:topic|category|problem|technique) (?:is|does) (?:this|it)(?: (?:belong to|use|about))?`,
      `(?:what|which)(?:'?s| is| are| was)? (?:the |an? (?=good|possible|better|right))?(?:(?:main|key|basic|core|right|best|big|usual|good|possible|first) )*(?:trick|idea|pattern|insight|approach|technique|strategy|algorithm|data structure|way|method)s?(?: (?:here|(?:for|behind|of|in) ${THIS}|to (?:use|solve ${THIS}|start)))?`,
      `(?:what|which) (?:kind of |sort of |type of )?(?:pattern|approach|data structure|algorithm|technique|method|idea|trick|strategy)s? (?:is (?:this|it|that|best|needed|used|right)|(?:should|do|can|could|would|must|will) (?:i|we|you) (?:use|need|apply|try|take|choose|pick|want)|to use|works?|fits?|helps?)(?: here| best| first| (?:for|in) ${THIS})*`,
      "(?:(?:give me|do you have|have you|got|i need) )?(?:an? |any |some )?ideas?",
      `(?:i )?(?:really |still |just |do )*(?:need|want) (?:some |a little |a bit of |your |more )*help(?! with (?:my|the|this) (?:code|solution|function|program))(?: (?:with|on|to|solving|starting|for) .{0,24})?`, `${ASK}help(?: me)?(?: out| here| please)*(?: (?:with|on|solve|solving|start|starting|finish)(?: ${THIS})?)?`,
      `i (?:just |really |still )*(?:can'?t|cannot|can not|couldn'?t|am not able to|don'?t know how to|have no idea how to|don'?t see how to) (?:seem to )?(?:solve|do|get|figure out|figure|crack|find|finish|start|continue|go on|see)(?: ${THIS}| the (?:solution|answer|trick|pattern|idea))?(?: out)?`,
      `(?:i'?m |i am |we'?re |i got |i get )?(?:still |totally |completely |really |a bit |so )*(?:stuck|lost|confused|clueless|blocked)(?: (?:on|with|at|in|by) (?:here|the (?:start|beginning)|${THIS}))?(?: here)?`,
      "(?:sorry[ ,]+)?(?:i )?(?:really |honestly |just |still )*(?:don'?t|do not|have no|no|have not an?y?) (?:know|idea|clue|get|understand|see)(?: (?:it|this|that|anything))?(?:(?: about)? (?:how|what|where|why|which) .{0,30})?(?: yet| at all| really| anymore)?", "idk", "not sure(?: (?:how|what|where|why|which|about) .{0,30})?", "no idea.{0,20}"]],
    ["solution", "coach talk", [
      `${ASK}(?:show|give|tell|see|have|get|send|write|post|print|reveal)(?: me)? (?:the |a |an |your |some )?${BEST}(?:solution|answer|code|implementation)s?(?: (?:to|for|of) ${THIS})?(?: tab)?`,
      `(?:what|where)(?:'?s| is| would be| are)? (?:the |your |a )?${BEST}(?:solution|answer)s?(?: (?:to|for|of) ${THIS})?(?: here)?`,
      `(?:the |an? )?${BEST}(?:solution|answer)`, "i give up(?:[ ,.!:]+.{0,24})?", `${ASK}(?:solve|write|code|implement) (?:${THIS}|the (?:code|solution|answer|function))`, `how (?:did|have) you (?:solved?|do|done|write|written|code|implement) ${THIS}`,
      `show me(?: how(?: to (?:do|solve) ${THIS})?)?`, "show me how (?:it|this)(?:'s| is| was) (?:done|solved|made)", `what does (?:the|your|a) ${BEST}(?:solution|answer|code) look like`, `how (?:is|was) ${THIS} solved`]],
    ["perf", "coach", [
      `how long (?:does|will|would|did) ${IT} take(?: to (?:run|finish|execute|complete)\\b.{0,20})`, `how long (?:does|will|would|did) ${OWN} take\\b.{0,20}`,
      `why (?:is|does|do|did) ${IT} (?:(?:so|too|very|that|run|running) )*(?:slow\\w*|takes? (?:so |too |that )?(?:long|much time)|tim(?:e|es|ing|ed) ?out)\\b.{0,20}`, `why ${IT}(?:'s| is)? (?:so |too )?slow`,
      `is ${IT} (?:(?:so|too|very|really|already) )*(?:fast|quick|efficient|optimal|optimi[sz]ed|slow|the (?:best|fastest|optimal|most efficient)(?: ${WAY})?)(?: enough)?${ON}`,
      `(?:${ASK}|${HOW} )(?:make|get) ${IT} (?:run |to run |a bit |even |much )*(?:faster|quicker|better|more efficient|optimal|fast|fast enough)`, `(?:${ASK}|${HOW} )(?:(?:speed up|optimi[sz]e|improve|tune) ${IT}|speed ${IT} up)(?: further| more)?`,
      `can (?:${IT}|i|we|you) (?:be |get |make it |run |go )*(?:any |even |still |much )*(?:faster|better|quicker|improved|optimi[sz]ed|sped up)`,
      `(?:(?:i|it|leetcode|${OWN})(?:'m| am)?(?: still| always| just| keep)* (?:get|got|gets|getting|says|said|gives|gave|shows)(?: me)?(?: an?| the)? )?(?:tle|time ?limit(?: exceeded)?(?: error)?|time ?outs?)${ON}`,
      `(?:${OWN}|it|this)(?:'s| is| runs| was)?(?: still)? (?:(?:way|too|very|so|really) )*(?:slow|slowly)${ON}`, `(?:${OWN}|it|this) (?:still )?(?:times? out|timed out|takes? (?:too|so|very) long|exceeds? the time limit)${ON}`,
      `how (?:fast|slow|good|efficient|expensive) is ${IT}`, `(?:will|would|does|can) ${IT} (?:be (?:too |fast |quick )*(?:slow|enough|fast)|time ?out|get (?:a )?(?:tle|time limit exceeded)|pass the time limit)`, `(?:(?:what|how)(?:'?s| is| are| about)? )?(?:the |my )?(?:(?:time|space|memory|run ?time|and|or|big.?o) )*(?:complexity|big.?o|cost|speed|run ?time|memory use)(?: (?:of|for|in) ${OWN})`,
      `what(?:'?s| is| are) my (?:(?:time|space|memory|run ?time|and|or) )*(?:complexity|complexities|big.?o|speed|run ?time)`, `what (?:(?:time|space) )?(?:complexity|big.?o) (?:is|does|has) ${OWN}(?: have)?`]],
    ["check", "coach", [
      `(?:why|how come) .{0,12}\\b(?:${IT}|i|i'm)\\b.{0,24}\\b(?:${BAD}|${NOT}(?: the)? ${WORK})\\b(?! to\\b).{0,28}`, `(?:why|how come) (?:is|does|do|did|was|can|are|has|wo|ca|have)n'?t (?:${IT}|i)\\b.{0,8}\\b${WORK}\\b.{0,28}`,
      `what(?:'?s| is| was| went)? (?:going |still )?wrong(?: (?:with|in|about|here|there) ?(?:${IT}|me|here)?)?`, `what (?:did|have|am|do) i (?:(?:do|done|doing|did|get|getting|make|making) (?:wrong|incorrectly)|miss(?:ed|ing)?)(?: (?:in|with) ${IT}| here)?`,
      `(?:what|where)(?:'?s| is| are|'?re| was)? (?:the |my |a |any )?(?:mistakes?|errors?|bugs?)(?: (?:in|with|of) ${IT}| here| i made)?`, `(?:what|where)(?:'?s| is| are) (?:the |my |any )?(?:problems?|issues?) (?:in|with|of) (?:it|this|that|my code|${OWN})`,
      `where (?:did|do|am|was|have) i (?:go |going |make |made |get |gone )?(?:wrong|it wrong|an? (?:mistake|error)|the (?:mistake|error))(?: (?:in|with) ${IT})?`, `where (?:is|does|did) ${IT} (?:go |going )?(?:wrong|fail\\w*|incorrect|break|crash)`,
      `(?:(?:${OWN}|code|it|this|leetcode) )?(?:still |just |also |always )*${NOT} ${WORK}${ON}`, `(?:it|this)'s (?:still )?not ${WORK}${ON}`, `${OWN} (?:.{0,16} )?(?:${BAD}|${NOT}(?: the)? ${WORK}|${NOT} (?:return|give|print|do|find|handle)\\w*)\\b.{0,30}`,
      `(?:it|this|code|leetcode|the judge)(?:'s| is| keeps?| gives?| gave| shows?| says?| said| throws?| raises?| returns?| has| gets?| still| prints?| printed| outputs?| computes?| calculates?)*(?: me)?(?: an?| the| some)? ${BAD}${ON}`, `still ${BAD}`,
      `${ASK}(?:find|see|spot|show|tell|point out|explain|get|catch|locate)(?: me)? (?:where |what )?my (?:bugs?|mistakes?|errors?|problems?)(?: is| are)?(?: (?:in|with) ${IT})?`, `${ASK}(?:find|see|spot|show|tell|point out|explain|catch|locate)(?: me)? (?:the|a|any|some|what the|where the) (?:bugs?|mistakes?|errors?|problems?)(?: is| are)? (?:in|with) ${IT}`,
      `${ASK}(?:debug|fix|correct|repair|review|check|re-?check|test|run|execute|verify|validate|judge|grade|rate|evaluate|analy[sz]e|inspect|try|look (?:at|into|over)|(?:take|have) a look at)(?: (?:it|this|that)| ${OWN}| code)(?: and .{0,24})?`,
      `(?:what do you think|your opinion|any thoughts|thoughts|any feedback|(?:give me |some )?feedback|how)(?:'?s| is| about| of| on)* ${OWN}`, `${ASK}(?:tell me |say |see |know |check |test |verify |let me know |find out )?(?:if|whether|that) ${IT}(?:'s| is| will| would)? (?:really |actually )?(?:works?|working|passes|pass|runs?|right|correct|ok|okay|good|fine|wrong)`,
      `(?:is|was|will|would|does|did|are|should|can) ${IT} (?:be |now |really |actually |even )*(?:right|correct|ok|okay|good|fine|works?|working|pass|accepted|valid|enough|done|wrong|acceptable|clean)(?: enough)?(?: now)?${ON}`,
      `(?:did|do|have) i (?:do|get|got|have|done|solve|solved|write|pass) (?:it|this|that|everything|${OWN})(?: right| correctly| correct)?`,
      `(?:(?:i|we)(?:'m| am|'ve| have|'re)?(?: still| always| just| only| keep)* (?:get|got|getting|have|had|see|receive)|there(?:'s| is| are| was)|it(?: still| always| just)? (?:says|said|gives|shows|throws|raises|returns)|leetcode (?:says|said|gives|shows|gave|returns))(?: me)?(?: still)?(?: an?| the| this| some)? ?(?:${BAD}|wrong answers?|index out of range|none instead)\\b.{0,40}`,
      "(?:(?:how|what) about|and|better|good|right|ok|is it better) now", "(?:wrong (?:answer|output|result)|runtime error|\\w+error|index out of range)\\b.{0,60}", `(?:i(?:'?m| am|'?ve| have)? )?(?:all )?(?:done|finished)(?: (?:with )?(?:it|coding|writing|${OWN}))?`,
      `i(?:'ve| have)?(?: just| now)? (?:wrote|written|coded|finished|implemented|changed|fixed|updated|solved)(?: up)? (?:it|this|something|${OWN})`, `here(?:'s| is) (?:my|the) (?:code|solution|attempt)`,
      `(?:i (?:think|guess|hope|believe) )(?:that )?(?:${OWN}|it|this)(?:'s| is)? (?:right|correct|done|ready|finished|works?|working|passes|ok|good)`, `${OWN}(?:'s| is)? (?:right|correct|done|ready|finished|works?|working)(?: now)?`]],
    ["explain", "coach talk", [
      `${ASK}(?:(?:re-?)?explain|clarify|describe|summari[sz]e|rephrase)(?: (?:me|us))?(?: (?:it|this|that|${PROB}|(?:the |this )?(?:first |second |third )?(?:examples?|input|output)(?: \\d)?))?(?: (?:to me|to us|in (?:(?:simple|easy|plain|other|your own|very) )*(?:words|terms|english|detail)|simply|again|better|more simply|slowly|step by step|like i'?m \\w+))*`,
      `${ASK}(?:tell|say|repeat|read|give)(?: me| us)?(?: more)?(?: about)? ${PROB}(?: again)?`, "what(?:'?s| is) (?:the )?expected (?:output|answer|result|return value).{0,20}", `what (?:exactly )?(?:do|am|are|does one) (?:i|we|you)? ?(?:exactly )?(?:have|need|supposed|asked|expected|meant) to (?:do|find|return|write|solve)(?: here| exactly)?`,
      `what(?:'?s| is| are)? (?:${THIS}|we|i|they|leetcode) (?:all )?(?:about|asking(?: for| me to do| us to do)?|saying|asked)`, `what(?:'?s| is) (?:the )?(?:task|question|problem|exercise|goal|aim)(?: (?:here|exactly|about))*`, `what (?:does|do|did) (?:${THIS}|they|leetcode|the text) (?:even |really |actually )?(?:mean|want|ask|say|expect|need)(?: (?:from me|from us|for|me to do|us to do|here|exactly))*`,
      `(?:i )?(?:really |still |just |do )*(?:don'?t|do not|can'?t|cannot|didn'?t|did not) (?:really |fully |quite )?(?:understand|get|follow|see)(?: what)? (?:${PROB}|(?:the|this) (?:first |second |third )?(?:examples?|description|text|statement|input|output))\\b.{0,24}`, `(?:help me (?:to )?)understand(?: ${THIS})?`,
      `why is the (?:answer|output|result)(?: (?:of|for|in) (?:the )?(?:first |second |third )?example ?\\d?)? .{1,24}`, `what (?:is|are|does) (?:the )?(?:input|output|examples?)s?(?: mean)?`]],
    ["quiz", "coach talk", [`${ASK}(?:(?:do|have|start|play|take|give me) )?(?:an? |the |another )?quiz(?: me)?(?: .{0,20})?`, "ask me (?:something|anything)", `${ASK}(?:ask|give) me (?:a|another|some|one more) (?:quiz )?questions?`, "test me", "(?:another|one more) question"]],
    ["about", "coach talk", ["(?:who|what) are you", "are you (?:an? |the )?(?:real )?(?:ai|bot|robot|human|person|chatgpt|gpt|claude|gemini|machine|computer|teacher|real)\\b.{0,20}", "what (?:can|do) (?:you|i) (?:do|ask|say|know)(?: you)?(?: (?:here|for me|with you))?", "how (?:does|do|can) (?:the |this )?(?:coach|chat|you|bot|it)(?: work)(?: here)?", "how can you help(?: me)?", "what (?:can|could) you help(?: me)?(?: with)?", "what are you able to do(?: for me)?", "who am i (?:talking|speaking|writing) (?:to|with)"]],
    ["bug", "coach", ["(?:can i |let me |let'?s |please |i want to |i'd like to )*(?:spot|find|hunt) (?:the|a|another) bugs?", `${ASK}(?:give|show) me (?:a|another) (?:bug|buggy)\\b.{0,20}`, "(?:another |a |the |next )?bug(?: (?:puzzle|hunt|quiz))?", "where is the bug"]],
    ["limits", "coach talk", ["(?:what(?:'?s| is| are)? |show me |tell me |give me |and )?(?:the )?(?:input )?(?:constraints?|limits?|input sizes?)(?: here| again| of (?:the|this) (?:input|problem))?", "how (?:big|large|long) (?:can|is|are|could|does|will)\\b(?!.*\\btake\\b).{0,40}", "how many (?:numbers|items|elements|nodes|characters|values|letters|words|lists|rows|columns|cells) (?:can|could|are|will|does|do)\\b.{0,30}", "how fast (?:does|must|should|do|has) .{0,20}\\b(?:be|run)", "(?:what|which) (?:speed|time complexity|big.?o) (?:do i|do we|should i|is) (?:need|aim|have|enough|expected|required)\\b.{0,20}"]],
    ["edges", "coach", [
      `(?:${ASK}|(?:what|which|give me|show me|tell me|what about|how about|are there|do i need|list|and|about) )*(?:(?:are|is) )?(?:(?:the|some|any|more|other|all|good) )*(?:edge|corner|test|awkward|tricky|special|boundary|weird) (?:cases?|inputs?|examples?)(?: (?:are there|(?:should|do|must|can) i (?:test|check|handle|think of|consider|know|need|use|try)|exist|here|for ${THIS}|to (?:test|check|consider)))*`,
      "(?:what|which)(?: inputs?| cases?| examples?)? (?:should|do|could|can|must) i (?:test|check for|handle|consider|watch out for|look out for|test (?:it |this |my code |my solution )?with)", "(?:what|which) (?:inputs?|cases?|examples?) (?:should|do|could|can|must) i (?:try|use|run|test with)", "what (?:can|could|might|may|would) (?:still )?(?:go|be) wrong(?: here)?", "(?:did|do|have) i (?:miss|forget|missed|forgotten)(?: an?y?| some)?(?: (?:edge|corner|test|special))? ?cases?", `(?:what|which) inputs? (?:(?:could|can|would|might|will) )?breaks? (?:it|this|${OWN})`]],
    ["alt", "coach", [
      `(?:is|are) there (?:(?:an?|any|some|also|maybe) )*${MORE}*${WAY}(?: (?:to|of) (?:do|solve|doing|solving|write) ${THIS})?`, `(?:(?:any|what|which|show me|give me|tell me|do you know|do you have|what about|how about|are|i want|i need|try|know|an?|the) )*${MORE}+${WAY}(?: (?:are|is) (?:there|possible))?(?: to (?:do|solve) ${THIS})?`,
      `(?:(?:can|could) (?:it|this|i|we|you|one) (?:be )?|${ASK})(?:solved?|do|done|try|write|written) (?:${THIS} )?(?:in )?(?:another|a different|a better|a faster|a second|some other|other) ways?`]],
    ["follow", "coach", ["(?:give me |ask me |show me )?(?:an? |any |some |the )?(?:harder )?follow.?ups?(?: questions?)?", `(?:${ASK}make (?:it|this)|something|anything|give me something|i want something|ask me something|a bit) harder`, "(?:give me )?(?:an? )?harder (?:version|variant|one|question|problem)"]],
    ["next", "coach talk", ["(?:next|similar|another similar|related) questions?", "(?:(?:what|which)(?:'?s| is| are)? |give me |go to |show me |open |i want |let's do |do )*(?:the |an? )?(?:next|another|new|similar|different) (?:problem|exercise|task|challenge)s?(?: (?:is next|next|to (?:solve|do|practi[cs]e)))?", "what(?:'?s| is| comes)? next", "(?:what|which)(?: (?:problem|one|exercise))? to (?:solve|practi[cs]e|learn|take) next", "(?:what|which)(?: (?:problem|one|exercise))? (?:should|do|can|shall) i (?:do|solve|try|practi[cs]e|learn|take) next", "(?:what|which) (?:problem|exercise|one) (?:is|comes) next"]],
    ["more", "coach", ["(?:more|next|another(?: one)?|one more|again|continue|go on|keep going|give me more|give me another(?: one)?)"]],
    ["read", "coach talk", [`${ASK}(?:explain|tell|say|show)(?: me)? what (?:my|this|the) (?:code|function|solution|program) (?:does|is doing)`, `${ASK}(?:read|narrate|walk (?:me )?through|go through|describe|summari[sz]e|translate|explain)(?: me| back| out)? ${OWN}(?: .{0,30})?`, "what (?:does|is) (?:my|this) (?:code|function|solution) (?:actually |really |even )?(?:do|doing)(?: .{0,20})?"]],
    ["script", "talk", ["(?:give me )?(?:an? |the )?script\\b.{0,30}"]],
    ["score", "talk", ["score (?:me|my)\\b.{0,30}"]],
    // in the other two modes only what names the code itself: "is this good?" means the explanation there
    ["check", "interviewer talk", [`${ASK}(?:debug|fix|correct|review|check|test|run|look at) (?:my|the|this) (?:code|solution|function)`, `(?:is|does|will|would) (?:my|the|this) (?:code|solution|function) (?:right|correct|ok|good|works?|pass|fine)`, `(?:what'?s|what is|whats) wrong (?:with|in) (?:my|the|this) (?:code|solution|function)`, `why .{0,12}\\b(?:my|the|this) (?:code|solution|function)\\b.{0,24}`, `(?:my|the|this) (?:code|solution|function) (?:${BAD}|${NOT} ${WORK})\\b.{0,20}`]],
  ].map(([k, modes, list]) => {   // one small pattern per phrase: a single big one takes the browser much longer to prepare
    const L = list.map((x) => new RegExp(`^(?:${x})$`));
    return [k, modes, { test: (t) => L.some((re) => re.test(t)) }];
  });
  const LEAD = /^(?:(?:um+|uh+|erm|hmm+|so|well|ok(?:ay)?|hey|hi|hello|yo|and|but|then|sorry|coach|now|also|alright|actually|i'?m stuck|i am stuck)[\s,.!:;-]+)+(?=\S)/i;
  const TAIL = /(?:[\s,.!-]+(?:please|pls|plz|thanks|thank you|again|for me|then|coach|now|though|at all|in python|or not|or wrong|if you can|if possible))+$/i;
  /* What the patterns don't know: the right key words are there, and no word that doesn't belong there. "check it again"
     is a request; "check every pair" isn't, because of "pair". */
  const bag = (...x) => new Set(x.join(" ").split(" "));
  const FILL = "a an the my your our this that these those it its is are was were be been being am do does did have has had can could would will should may might must shall i me we us you they them one some any all both more most much many very really so too just only even still yet now again here there then also and or but as to for of in on with at from by about into out up what which how why when where who not no never please thanks thank ok okay hey hi hello um uh hmm well sorry coach get got getting give gives giving gave let want wants need needs like know think say says said tell show see look looking make makes made making python leetcode exactly actually maybe possible else supposed able going go because";
  const CODES = "code codes solution function program answer attempt output result implementation script submission method", PROBS = "problem question task exercise statement description text";
  const LOOSE = [
    ["next", /\b(?:next|similar|related|(?:give|show|want|try|do|suggest) (?:me |us )?(?:another|a new|more)) (?:\w+ )?(?:problems?|questions?|exercises?|tasks?)\b|\b(?:solve|do|practi[cs]e|learn) (?:next|after)\b/, bag("next similar related another after new problem problems question questions exercise exercises task tasks solve practice practise learn suggest recommend move try open")],
    ["mine", /^am i (?:right|correct|close|wrong|on|thinking|going)|(?=.*\b(?:approach|idea|plan|logic|way|thinking|thought|reasoning|strategy|track|direction)\b)(?=.*\b(?:right|correct|ok|okay|good|bad|works?|fine|valid|wrong|check|review|sense|better|rate|feedback|think (?:of|about)|acceptable|optimal|efficient|fast)\b)(?=.*\b(?:my|this|that|it|i)\b)/,
      bag("approach idea plan logic way thinking thought reasoning strategy track direction right correct good bad work works working fine valid wrong check review sense better rate feedback acceptable optimal efficient fast enough close first best new", PROBS)],
    ["perf", /^(?!.*\b(?:no|can not be)\b)(?=.*\b(?:fast|faster|quick|quicker|slow|slower|speed|efficient|efficiently|efficiency|optimi[sz]e|optimi[sz]ed|optimal|complexity|tle|time limit|timeout|timed out|time out|memory|runtime)\b)(?=.*\b(?:my|code|solution|function|program|reduce|improve|lower|make|tle|time limit|review|timeout|how|why|is it|is this|can it|can this|can i|can we)\b)(?!time limit$)/,
      bag(CODES, "fast faster quick quicker slow slower slowly speed efficient efficiently efficiency optimize optimise optimized optimised optimal complexity tle time times limit timeout timed memory runtime space usage use uses used using reduce improve improved lower less run runs running take takes taking long longer exceeded exceeds exceed error enough rate review better best way test tests case cases input inputs large big performance o n")],
    ["check", /^(?!(?:the (?:first|last|next|smallest|largest|other)(?! (?:example|test|case|input)s?)|the one|if|when|until|while|for|then|first|return|find the (?:first|last|one)) ).*\b(?:wrong|incorrect|errors?|\w+error|bugs?|buggy|mistakes?|fail\w*|crash\w*|broken|debug\w*|exceptions?|issues?|rejects?|rejected|validate|verify|problem (?:with|in) (?:my|the|this) \w+)\b|\b(?:not|never) (?:\w+ ){0,2}(?:work|pass|accept|stop|end|finish|compile|right|correct)\w*|^why (?:do|am|did) i (?:always |only |still )*(?:get|getting|see) (?:none|nothing|null|false|true|\d+)\b|^(?:why (?:does|did|is) (?:it|my \w+|this|the \w+)|my \w+) (?:always |only |still |just )*(?:returns?|returning|prints?|gives?)\b|\b(?:maximum recursion|recursion depth|infinite loop|endless loop)\b|\b(?:expected|different) output\b|\boutput is different\b|^(?!(?:why|how) |(?:first |then |and |so )?(?:i|we) )(?=.*\b(?:check|test|run|review|fix|try|help|look)\b)(?=.*\b(?:it|this|code|solution|again|function|program|my answer|now)\b)|^(?!(?:why|how) )(?=.*\b(?:is|are|does|do|did|will|would|was|should|think|hope|my)\b.*\b(?:correct|right|ok|okay|fine|good|works?|working|pass\w*|accept\w*|done)\b)(?=.*\b(?:it|this|code|solution|answer|function|program|output|everything)\b)|^(?:and |now |yes )*it works(?: now)?$|\bworks? (?:\w+ ){1,6}but not\b|^(?:first |then |and |so |ok |now )*i (?:think |guess )?(?:i )?(?:have |am |just |now )*(?:done|finished|fixed|changed|updated|wrote|written|rewrote|corrected|edited|finish)\b|^i (?:\w+ ){0,3}help (?:me )?with (?:my|the|this) (?:code|solution|function)|^(?:help me )?with my (?:code|solution)/,
      bag(CODES, "wrong incorrect error errors bug bugs buggy mistake mistakes fail fails failing failed failure crash crashes crashing crashed broken break breaks debug debugging exception exceptions issue issues problem problems reject rejects rejected accept accepts accepted work works working worked pass passes passing passed stop stops end ends finish finishes finished finishing done compile compiles check checks checked checking test tests testing tested run runs running ran verify validate review fix fixed fixes correct corrected correctly right fine good return returns returning returned print prints printing none nothing null false true empty example examples case cases input inputs sample submit submitted line lines first second third last loop loops infinite endless forever stuck indexerror typeerror nameerror keyerror valueerror attributeerror recursionerror indentationerror syntaxerror recursion maximum max depth exceeded expected actual different same than find found cannot changed change updated update wrote written write rewrote edited edit help something anything everything take took have feedback part place spot judge try trying other half why time timeout")],
    ["viz", /\b(?:dry run|visuali[sz]\w*|animat\w*|step by step|walk ?through|walk (?:me )?through|run through|trace|simulat\w*|picture|diagram)\b(?!$)|\b(?:dry run|visuali[sz]\w*|animat\w*|step by step|walkthrough|(?:show|see|watch|give|draw|all) (?:me )?(?:the )?(?:steps|picture|diagram))$/, bag(CODES, PROBS, "how runs running dry run visualize visualise visualization visualisation visualizer animate animated animation step by steps walk walkthrough through trace simulate simulation picture pictures diagram draw example examples watch play action first algorithm")],
    ["alt", /\b(?:do|any) better\b|^(?=.*\b(?:what|which|any|how|can|could|is there|are there|show|give|tell|try|want|alternatives?|please)\b)(?=.*\b(?:other|another|different|differently|alternative|alternatives|else|better|second)\b)(?=.*\b(?:ways?|solutions?|approach|approaches|methods?|solve|solved|solving|alternatives?|options?|do)\b)/, bag(PROBS, "other another different differently alternative alternatives else better second way ways solution solutions approach approaches method methods solve solved solving option options than exist")],
    ["edges", /^(?=.*\b(?:what|which|any|some|give|show|tell|how|are|need|list|more|check|consider)\b).*\b(?:edge|corner|test|tricky|awkward|special|boundary|weird)\b(?: \w+)?(?: cases?| inputs?| examples?)|\b(?:can|could|might|may|would) (?:go|be) wrong\b|\b(?:miss|missing|missed|forget|forgot) (?:\w+ )?cases?\b/, bag(CODES, "edge corner test tricky awkward special boundary weird case cases input inputs example examples consider handle handles watch miss missing missed forget forgot wrong break breaks important check try use list come mind other")],
    ["explain", /^(?!.*\bif\b)(?:what (?:is|should|must|will) (?:the |my )?(?:function|code|it|method|program) (?:supposed to |have to |need to )?(?:return|output|give)\b|.*\b(?:explain(?! first| it with|$)|explanation|understand|understanding|understood|not (?:\w+ )?clear|unclear|simplify|simpler|mean|means|asked|asking|expected|examples?|confused|confusing|rephrase|clarify)\b|what (?:should|does|do|must|will) (?:the function|the code|the answer|i|it|we|you) (?:return|output|look)|(?:how|why) (?:is|did|do|does|are|was) .*\b(?:answer|output|result|get)\b)/,
      bag(PROBS, "explain explanation understand understanding understood clear unclear simplify simple simpler simply easy easier mean means asked asking expected expect example examples confused confusing rephrase clarify return returns output outputs input inputs answer result function word words english plain terms detail details slowly better another first second third last 5 kid child five year old problem way short real")],
    ["hint", /^(?!my |here |what is an? )(?=.*(?:\b(?:hints?|help|guide|guidance|nudge|clue|logic|intuition|approach|idea|strategy|technique|trick|pattern|algorithm|data structure|hard|difficult|tough|getting it|me what to|right direction)\b|\b(?:where|how|what|which|next|first) .*\b(?:start|begin|step|steps|solve|solving|solved|know|use|do|expert)\b|^(?:first|next) step|\b(?:am|are|is|still|really|get|got) (?:\w+ )?stuck))/,
      bag(PROBS, "hint hints help guide guidance nudge clue logic intuition approach idea strategy technique techniques trick pattern algorithm algorithms data structure structures start starting begin beginning step steps hard difficult tough complicated direction solve solving solved stuck first next last best way right main key behind use used using point expert experts pro someone interview interviewer explain point small little big another different kind type learn understand concept concepts topic require required apply work works move forward continue further today")],
    ["solution", /^(?!.*\b(?:my|no|if|unique|always|only|several|many)\b)(?=.*\b(?:solution|answer|surrender|done|solved|code)\b)(?=.*\b(?:want|need|give|show|tell|send|see|look like|where|what|how|optimal|best (?:solution|answer|code)|python|full|complete|surrender|reveal|final|just)\b)(?!.*\bdo with\b)/, bag("solution solutions answer answers code surrender solved done full complete optimal best final send reveal model write written look correct right working problem question whole actual")],
    ["limits", /^(?=.*\b(?:what|how|which|is|are|max|maximum|tell|give|show)\b).*\b(?:size|length|constraints?|limits?|big|large|long|small)\b|^what is n$|\bo n\b.*\b(?:slow|fast|enough|ok|okay|fine|good)\b|\bcomplexity\b/, bag("size sizes length constraint constraints limit limits big large long small input inputs list array string tree grid n k max maximum min minimum number elements items nodes o 2 3 log slow fast enough fine good complexity time space required expected needed optimal best speed target solution problem")],
  ];
  const plainly = (t) => t.replace(/\bcannot\b|\bcan't\b/g, "can not").replace(/\bwon't\b/g, "will not").replace(/n't\b/g, " not").replace(/\blet's\b/g, "let us").replace(/'s\b/g, " is").replace(/'m\b/g, " am").replace(/'ve\b/g, " have").replace(/'re\b/g, " are").replace(/'d\b/g, " would").replace(/'ll\b/g, " will").replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/\b(?:(?:index|type|name|value|key|attribute|syntax|runtime|run time|indentation|recursion|compile|compiler|compilation|memory|import|assertion) errors?|(?:list |string )?index out of range|out of range)\b/g, "error")
    .replace(/\b(?:the|its|to|on|from|left|far|move|go|goes|and) right\b(?! (?:approach|way|idea|answer|solution|code|output|result|track|direction|algorithm|data|pattern|one|thing|plan|technique|method|now|or))/g, "rightwards");
  const FILLS = bag(FILL);
  // "thanks", "hi", "ok": a short answer, not feedback on an approach
  const OKAY = "(?:hm+[ ,]*)?(?:oh|ah|aha|ok(?:ay)?|cool|great|nice|nice one|awesome|got it|i got it|i see|alright|all right|perfect|yes|yeah|yep|yup|no|nope|sure|good|fine|ready|wow|makes sense|(?:that|it|this) makes sense|that helps|that helped|understood|i understand|well done|good job|thanks?|thank you|please|lol|haha|bye|goodbye|see you|good night|now|very much|so much|a lot)";
  const SMALL = /^(?:(?:(?:many )?(?:thanks?|thank you|thx|ty|cheers)|hi|hello|hey|good (?:morning|afternoon|evening))\b.{0,24})$/i, OKAYS = new RegExp(`^(?:${OKAY}[\\s,.!]*)+$`, "i");
  const isSmall = (text) => { const t = spell(text); return t !== "please" && t !== "now" && (SMALL.test(t) || OKAYS.test(t)); };
  const isQuestion = (text) => /\?\s*$/.test(text) || /^(?:why|what|how|when|where|which|who|can|could|should|is|are|does|do|did|will|would|am|was|may)\b/i.test(straight(text).replace(LEAD, ""));
  // names: what the arguments of this problem are called ("what does target mean?")
  function wish(text, mode, names = []) {
    const a = spell(text).replace(/^[\s"]+|[\s.,!?;:")]+$/g, ""), b = a.replace(LEAD, "").replace(TAIL, "").replace(/[\s.,!?;:]+$/, "");
    if (!a || a.length > 90) return null;
    if (mode === "coach" && isSmall(a)) return "small";
    const x = WISHES.find(([, modes, re]) => (!modes || modes.split(" ").includes(mode)) && (re.test(a) || re.test(b)));
    if (x || mode !== "coach") return x ? x[0] : null;
    const e = plainly(a).replace(/\brunning time\b/g, "runtime"), w = e.split(" ").filter((k) => !names.includes(k));
    const y = LOOSE.find(([id, need, known]) => need.test(e) && w.every((k) => FILLS.has(k) || known.has(k) || (/^\d+$/.test(k) && /^(?:check|explain|hint|limits|perf)$/.test(id))));
    return y ? y[0] : null;
  }
  /* Questions about the input ("can it be empty?", "what if it isn't there?"), answered from LeetCode's limits and from
     the special cases that are tested here (edges). */
  const SIZES = /^([\d,]+) (?:≤ (?:(?:k ≤ )?len\(\w+\)(?! \+)|m, n)|to [\d,]+ (?:nodes|rows))/;
  const COUNTED = /^(?:just |only )?(?:one|two) (?!empty|short|zero|unreachable|inside|is|big|row|column)\w+(?:,|$)/;   // "one number, found", not "one is empty"
  function aboutInput(p, edges, text) {
    const t = spell(text).replace(/n't\b/g, " n't"), L = p.limits || [], facts = [], cases = [], find = (re) => L.find((x) => re.test(x)), size = find(SIZES);
    const items = size && (!/m, n/.test(size) || find(/\[i\]/));      // is there a list or a text at all?
    const take = (e) => { if (e && !cases.includes(e)) cases.push(e); };
    const add = (q, a, label) => { facts.push({ q, a }); if (label) take(edges.find((x) => label.test(x.label))); };
    const said = edges.filter((e) => caseSaid(p, e.label, text));
    let sure = false;                                     // the question is settled: no more examples
    if (/\bempty\b|\bno (?:items?|elements?|numbers?|nodes?|letters?|characters?|words?)\b/.test(t)) {
      const l = (/\b(?:words?|strings?|texts?)\b/.test(t) && find(/^[\d,]+ ≤ len\(\w+\[i\]\)/)) || size || find(/\bnever on an empty\b/), no = l && !/^0 /.test(l);
      if (l) add("Can it be empty?", no ? `Not on LeetCode: ${/never/.test(l) ? l : `\`${l}\``}.` : `Yes: \`${l}\`.`, !no && /\bempty\b|^no (?:nodes|lists)$/);
      sure = no;
    }
    if (/\bnegatives?\b|\bbelow (?:zero|0)\b|\bminus\b/.test(t)) {
      const l = find(/^-[^≤<]*[≤<] (?:\w+\[i\]|val\b|x\b)/) || find(/^numbers from -/) || find(/^[\d,]+ ≤ (?:\w+\[i\]|val\b|x\b|start\b|w\b)/);
      if (l) add("Can numbers be negative?", /-/.test(l.split(/[≤<]/)[0]) ? `Yes: \`${l}\`.` : `No: \`${l}\`.`, /-/.test(l.split(/[≤<]/)[0]) && /negativ/);
    }
    if (/\bduplicates?\b|\brepeat\w*|\btwice\b|\bsame (?:number|value|letter|word|item|element|pair)s?\b|\bunique\b|\bdistinct\b|\ball different\b/.test(t)) {
      const l = find(/^all .*\bdifferent$/), y = find(/\bappears? twice\b/);
      if (l || y || items) add("Can something appear twice?", l ? `No: ${l}.` : y ? `Yes: ${y}.` : "LeetCode doesn't rule it out, so your code has to cope with it.", !l && /\btwice\b|duplicate|\bsame\b|\bequal\b|repeat/);
    }
    if (/\bsorted\b|\bin order\b/.test(t)) {
      const l = find(/\bsorted\b/);
      if (l) add("Is it sorted?", `Yes: ${l}.`);
      else if (/\bsorted\b|search tree/i.test(p.task + p.title)) facts.push({ q: "The task says:", a: p.task });
      else if (items) add("Is it sorted?", "No, nothing says so.");
    }
    const none = /\b(?:not|never|n't) (?:be )?(?:found|there|possible|in|exist)\b|\bno (?:answer|solution|match|result|such|valid)\b|\b(?:missing|impossible|nothing)\b/.test(t);
    if (none) { const l = find(/^exactly one answer/); if (l) add("Is there always an answer?", `Yes: ${l}.`); }
    const firm = cases.length;                            // the ones that belong to an answer above
    if (!sure) (none ? edges.filter((e) => /\bnot (?:found|possible|reachable)\b|\bno (?:answer|\w+ fits|anagrams)\b|\bnothing in common\b/.test(e.label))
      : said.filter((e) => { const few = /^(?:just |only )?(?:one|two) (\w+)/.exec(e.label); return !few || COUNTED.test(e.label) || (few[1].length > 2 && new RegExp("\\b" + few[1] + "\\b").test(t)); })).slice(0, 2).forEach(take);
    return { facts, firm, cases: cases.slice(0, 2), back: none || /\b(?:return|give back|output|print)\b/.test(t) };
  }
  // does the message name the code, or does it only say "it"?
  const namesCode = (text) => /\b(code|solution|function|program|output|implementation|leetcode|\w*error|exception|tle|time ?limit|time ?out|done|finished|wrote|written|coded)\b/i.test(text);
  /* ---------------- end of: what does the learner want? ---------------- */
  window.PYDSA_CHECK = { TECH, EXPLICIT, blocks, techName, list, normCost, costRank, saidCosts, costNote, describe, words, overlap, EDGE_WORDS, edgeSaid, caseSaid, diffHint, FIX_Q, BUG_AREA, foundBug, named, similarity, WEAK, FIX_WEAK, LINT_WEAK, WEAK_TAGS, labelKind, kindsOf, facts, wish, aboutInput, isQuestion, namesCode, isSmall, spell };
})();
