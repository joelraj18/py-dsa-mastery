/* =========================================================================
   Coach rules that need no AI model:
     - which approach is somebody describing, and is the cost they name right?
     - how does a wrong answer differ from the right one?
     - guiding questions for one-change fixes, judging "spot the bug" answers
     - which weak spot does a failed check point at?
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

  window.PYDSA_CHECK = { TECH, EXPLICIT, blocks, techName, list, normCost, costRank, saidCosts, costNote, describe, words, overlap, EDGE_WORDS, edgeSaid, caseSaid, diffHint, FIX_Q, BUG_AREA, foundBug, named, similarity, WEAK, FIX_WEAK, LINT_WEAK, WEAK_TAGS, labelKind, kindsOf, facts };
})();
