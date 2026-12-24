# Python DSA Mastery: 10-Week Roadmap

A static study site for coding interviews in Python: 93 LeetCode problems in 10 weeks, from arrays to dynamic
programming. The sister site of SQL Mastery, with the same look and the same tools.
No build step to use it, no dependencies: plain HTML/CSS/JS, so it runs straight on GitHub Pages.

## What's inside

- **Roadmap**: 93 LeetCode problems (32 easy, 58 medium, 3 hard) in 10 weeks, plus 7 revision slots in week 10.

  | Week | Topic | Week | Topic |
  |---|---|---|---|
  | 1 | Arrays & hashing | 6 | Linked lists, recursion & backtracking |
  | 2 | Two pointers & sliding window | 7 | Trees |
  | 3 | Sliding window & strings | 8 | Heaps & graphs |
  | 4 | Sorting & binary search | 9 | Graphs & dynamic programming |
  | 5 | Stacks, queues & linked lists | 10 | Bits, greedy, maths & revision |

  Each problem has the task in short, LeetCode's **limits and what they tell you** ("10,000 numbers make 50 million
  pairs. Trying them all takes seconds in Python."), the key idea, a plan in plain words, one or more full Python
  solutions with their time and memory (193 in total), common traps, **interview questions** (what to ask first, which
  follow-ups to expect), links to the matching patterns and pictures, and a notes box. Every problem has tabs:
  - **Solution**: the plan in plain words, the code with its time and memory, and the traps to watch out for.
  - **▶ Visualize**: the real code, line by line, on a real input. The line that runs is highlighted, a sentence says
    what it does with the current values ("To reach 9, the 2 needs a partner of 9 − 2 = 7."), and the data is drawn:
    lists with moving pointers and windows, dicts and sets, stacks and queues, linked lists, trees, graphs, heaps,
    grids, DP tables, bits, and the tree of calls for recursion. Pick another example, another solution, or
    **type your own input**. *Play all* runs it like a film; ← / → step, space plays, and a click on a line of code
    jumps to the next time it runs. Movement is skipped when your system asks for reduced motion.
  - **Try it**: a small code editor. *Run* shows your answer and what you printed. *Check answer* tests your code like
    LeetCode does: the examples, awkward inputs, up to 400 random inputs and one large input for the speed.
    *Visualize my code* steps through **your** code, and shows where a wrong answer goes wrong.
    When your code passes, one click copies it and opens the problem on LeetCode, so you can submit it there.
    Python runs in your browser ([Pyodide](https://pyodide.org), loaded from jsdelivr the first time you use it).
    An endless loop is stopped, so it can't freeze the page. Curly quotes, long dashes and tabs (from a phone's
    keyboard or a copied document) are turned into what Python can read.
  - **Examples**: LeetCode's examples and the awkward inputs, with the answers, drawn as pictures.
  - **Concepts**: the interactive pictures that belong to this problem.

  Tick problems as solved, star them, filter by difficulty, topic and status. *Mark week solved* ticks a whole week at
  once. A line at the top says where to go on, and what is due for review.
  - **Search** (`/`) finds problems by name, number or topic, and the templates and pictures that fit.
  - **Every page has its own address**, also each tab of a problem (`#p/lc1/viz`), so you can bookmark it or send it
    to a friend. The back button works.
  - **Practice mode** hides ideas and solutions. *Show hint* shows only the key idea, *Reveal* shows everything.
  - **Timer** on every problem: 15 minutes for easy, 25 for medium, 40 for hard. It keeps running when you reload.
- **Code to Remember**: 79 short templates, colour-coded by family (AH Arrays & hashing, PW Pointers & windows,
  SS Sorting & searching, SQ Stacks & queues, LL Linked lists, RB Recursion & backtracking, TH Trees & heaps,
  GR Graphs, DP Dynamic programming, BG Bits, greedy & maths, PY Python toolkit). Each has a short code (e.g. PW6),
  the **signal words** in a task that should make you think of it, the code, its cost, and the problems that use it.
- **Visualizations**: 28 interactive pictures: how fast work grows, inside a dict, prefix sums, best run so far,
  two pointers, read/write pointers, sliding window, binary search and binary search on the answer, sorting, merging
  intervals, stack and queue, monotonic stack, linked lists, two speeds, recursion with and without a memory,
  backtracking, tree walks, search trees, heaps, flooding a grid, union-find, topological sort, Dijkstra, DP tables,
  bits and XOR, greedy jumps, and the prime sieve. All of them react to you: step, play, shuffle, click, drag, or type
  your own values. ← / → and space work here too, and the speed you choose counts for every picture and problem.
- **Coach chat** (💬 on every problem): a chat room per problem for practising how you think and talk in an
  interview. Type, or press the mic and just talk.
  - **Coach** reacts to your approach (is it fast enough, what is missing, what would be better).
    **Interviewer** runs a mock interview: questions first, then your plan, code, tests and a score with stars.
    **Talk track** gives you the words to say at each step and rewrites your explanation.
  - **Ask in your own words**, also without an AI model: "why is my code wrong?", "is this fast enough?", "I'm stuck",
    "another hint pls", "is there a better way?", "can the list be empty?", "what is a heap?", "how do I loop
    backwards?". If the coach can't answer something, it says so instead of guessing.
  - **Check my code** runs your Python (from *Try it* or pasted into the chat) on the same tests. The coach only calls
    code right or wrong from these results, so it can't make up a verdict. After a failed check you see your answer
    next to the expected one, the input that breaks it, and *Step through it*.
  - **One change fixes it:** the coach tries single small changes of *your* code (`<` ↔ `<=`, a missing `+ 1`, `min` ↔
    `max`, a missing copy, a wrong start value…) and runs each one. If one passes everything, it says where to
    look first, and shows the change only when you ask.
  - **Warnings for typical slips:** searching a list inside a loop, `pop(0)`, a list saved without a copy, `is` instead
    of `==`, rows that are all the same list, `sort()` that returns `None`, a binary search that never ends, and more.
  - **Speed review:** measures how your code grows with the input and compares it with the model solution.
  - **Spot the bug:** the solution with one planted bug. Every puzzle was run first, so the bug really breaks something.
  - **Read my code** says in plain English what your code does; in Talk track it's in the first person, ready to say.
  - **Level** (Beginner / Intermediate / Expert) changes the tone, the hints and the buttons. Beginners also get
    *Explain the problem*, a glossary with 56 entries and a quiz.
  - **Interviewer extras:** questions to ask and follow-ups to expect for every problem, a clock against the target
    time, a nudge when you go quiet, and the speed and filler words of what you say.
  - **My progress & weak spots** (⋯ menu): what trips you up across all rooms, with a problem to practise each one.
  - **Due for review:** solved problems come back 1, 3, 7, 14 and 30 days later.
  - **Local AI (optional):** a Qwen3 model runs in the browser with WebLLM (WebGPU; Chrome or Edge on a laptop or
    desktop): Balanced 4B (2.3 GB), Best 8B (4.6 GB), Fast 1.7B (1.0 GB) or Tiny 0.6B (0.3 GB). It asks before it
    downloads. **Voice** uses Whisper (77 MB; a smaller and a larger one too). Everything runs on your device: nothing
    you say or type is sent anywhere. Without it, the built-in offline coach does all of the above by rules.
  - Rooms are saved in your browser. ⋯ menu: all rooms, export a chat as Markdown, clear a chat, manage models.
- **Review**: one problem at a time to solve from memory, from the pool you pick (not solved, due, starred, solved, all).
- **Group**: everyone gets a public ID (e.g. `3FA9-C21B`), a private access code (`PYDS-XXXX-XXXX-XXXX`) and an
  optional name. With live sync (below) everyone with the same group name sees each other, who is online now, and the
  latest solves. Without it, share your progress link; opening a friend's link adds them to your board.

Progress, stars, notes and your code are stored in your browser. Use *Export progress* in the footer to back them up
or move them to another browser. *Import* adds to what is already there and never overwrites your own code; it can be
undone, and so can *Reset*. The names of all saved values start with `pydsa`, so this site and SQL Mastery can live
side by side on the same GitHub Pages address.

**Without a connection:** after your first visit the site also opens offline (a copy of about 0.6 MB), and Python runs
offline once you have run code. On a phone or in Chrome and Edge you can install the site like an app. Online you
always get the newest version. This needs an `https` address such as GitHub Pages.

**Keyboard and screen readers:** everything works without a mouse, also the pictures you can click, and every picture
of the step-through is described in words.

## Live group progress

Progress syncs across people and devices through a small free [Supabase](https://supabase.com) database. The settings
are in [`assets/js/config.js`](assets/js/config.js): here the project that SQL Mastery uses too (the names don't
clash). One step is needed once per database:

- In the **SQL editor** of that project, run all of [`supabase/schema.sql`](supabase/schema.sql). It answers *Ready*. It
  creates one locked table and the functions `pydsa_save`, `pydsa_load`, `pydsa_group` and `pydsa_ping`. Visitors can
  only call those functions; a row can only be changed with the access code that created it. You can run the file again
  at any time: it keeps the data.

Until then the site works without the database: people share links, and the Group page says what is missing.

For a copy of this site with its own database, create a project, run the same file there, and put its URL and
**publishable** key (**Project Settings → API Keys**, `sb_publishable_…`; the older `anon` key also works) into
`config.js`. Never put a secret or `service_role` key there: everyone can read this file. Leave both empty to do without
a database. (Anyone can also paste a URL and key on the Group page to try it without editing the repo.)

How it behaves:

- What is stored: the public ID, a fingerprint of the access code, the name, the group, which problems are solved, the
  latest solve, and when and on which page someone was last seen (the page can be switched off on the Group page). Notes,
  stars and code stay in the browser. Visitors who only look around aren't stored.
- Someone who solves a problem or enters a name shows up in the group `defaultGroup` of `config.js`. *Leave* on the Group
  page ends that, and it stays that way.
- *Sign in* with your access code on a second device merges the progress of both. Sync adds solved problems but never
  un-ticks any: after a *Reset*, reset your other devices too, or they bring their progress back.
- Changes made without a connection are sent later. A reset or an un-ticked problem stays, also when it couldn't be sent.
- Saved progress is a row of bits. `content/places.txt` gives every problem its fixed place in it, and the build adds new
  problems at the end. So problems can be added, moved or taken off the roadmap without shifting anyone's progress.

## Publish on GitHub Pages

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Source: Deploy from a branch**, pick your branch and folder
   **`/ (root)`**, then **Save**.
4. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

## Run locally

Open `index.html` directly in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Editing content

The problems and the templates are Python files, so they can be tested. After a change, run:

```bash
python3 tools/build.py
```

It needs Python 3.11 or newer and nothing else, and takes about ten seconds. It runs every solution on the examples,
the awkward inputs and 300 random inputs, compares all solutions of a problem with each other, records the
step-through, and writes the files marked "generated" below. If anything disagrees, it says so and leaves that
problem's old data in place. `python3 tools/build.py lc1` checks one problem only.

- **Problems:** `content/week01.py` to `content/week10.py`. One `p(…)` per problem (task, limits and what they mean,
  idea, plan, traps, examples, awkward inputs, a line that makes random inputs, interview questions) and one `sol(…)`
  per solution.
  A comment that starts with `#:` is the sentence shown when that line runs; `{…}` inside it is filled with the live
  value, and `||` separates the text for "yes" from the text for "no". `tools/dsl.py` explains every field.
- **Templates and cheat sheets:** `content/patterns.py`.
- **Other LeetCode problems** that are mentioned but aren't on the roadmap: `content/others.py` (name, address,
  difficulty). "LeetCode 16" in any text becomes a link by itself.
- **Generated, don't edit:** `assets/js/data.js`, `assets/js/patterns.js`, `assets/js/py-src.js`, `assets/data/*.js`,
  and two lines in `sw.js`.
- **Running and tracing Python:** `assets/py/harness.py` (the tests, the recorder) and `assets/py/coach.py` (warnings,
  one-change fixes, bug puzzles, speed, code in plain English). The build tool and the browser use the same two files.
- **Site:** `index.html` (frame and the introductions of the pages), `assets/js/app.js` (pages), `store.js` (saving, also
  with several tabs open), `lab.js` (Visualize, Try it, Examples), `viz.js` (draws the step-through), `move.js`
  (turns one picture into the next: values fly, pointers slide, arrows bend), `visuals.js` / `visuals2.js` /
  `visuals3.js` (concept pictures), `py.js` (starts and stops Python), `group.js` + `config.js` (group and sync),
  `sw.js` (the copy for offline use).
  The build also refreshes the list of files in `sw.js`: run it after changing any file of the site, so that people who
  are offline get the change too.
- **Coach:** `coach.js` (chat, offline coach, prompts), `coach-check.js` (understands what you say),
  `coach-data.js` (answers, scripts, glossary), `coach-ai.js` + `workers/` (models and voice).

## Good to know

- The task texts are short summaries. Read the full text and the limits on LeetCode, and submit there too.
- The checker is close to LeetCode's, but it isn't LeetCode's. Its large input shows whether an approach is clearly
  too slow; the time limits on LeetCode are different.
