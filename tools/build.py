#!/usr/bin/env python3
"""Checks everything in content/ and writes the data files the site loads.

    python3 tools/build.py            # check + write all
    python3 tools/build.py lc1 lc15   # only these problems (still writes data.js)
    python3 tools/build.py --check    # check only, write nothing

For every solution it runs LeetCode's examples (against LeetCode's answers), the
edge cases and a few hundred random inputs (all solutions must agree), and
records the step-through traces. It also makes the coach's puzzles (the solution
with one planted bug, each proven wrong on a test). Any disagreement stops the build.
"""
import ast
import hashlib
import importlib
import json
import multiprocessing
import os
import pathlib
import re
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.dont_write_bytecode = True
sys.path[:0] = [str(ROOT / "assets/py"), str(ROOT / "tools"), str(ROOT / "content")]
import coach as C    # noqa: E402
import dsl          # noqa: E402
import harness as H  # noqa: E402

MAX_STEPS = 330
RANDOM_RUNS = 300
problems_with = []


def fail(prob, msg):
    problems_with.append((prob["id"], msg))


def run(code, prob, args):
    r = H.run_one(code, prob["sig"], args, None, prob["cmp"])
    if "err" in r:
        raise RuntimeError(f"{r['err']['type']}: {r['err']['msg']} (line {r['err']['line']})")
    return r["out"]


def check(prob):
    """Run every solution on every kind of input."""
    sig = H.parse_sig(prob["sig"])
    n_args = len(sig["params"])
    for s in prob["sols"]:
        ast.parse(s["clean"])
    codes = [(s["label"], s["clean"]) for s in prob["sols"]]
    if prob["brute"]:
        codes.append(("double-check", H.split_notes(prob["brute"])[0]))
    if len(codes) < 2:
        fail(prob, "needs a second solution (or brute=…) to cross-check")
    for e in prob["ex"]:
        if len(e.args) != n_args:
            fail(prob, f"example {e.args} has {len(e.args)} arguments, expected {n_args}")
            continue
        for label, code in codes:
            out = run(code, prob, e.args)
            if not H.same(out, e.out, prob["cmp"], e.args):
                fail(prob, f"[{label}] {e.args} gave {out}, LeetCode says {e.out}")
    prob["edges"] = []
    for label, args in prob["edge"].items():
        args = list(args)
        if len(args) != n_args:
            fail(prob, f"edge {label!r} has {len(args)} arguments, expected {n_args}")
            continue
        want = run(codes[0][1], prob, args)
        for l2, code in codes[1:]:
            out = run(code, prob, args)
            if not H.same(out, want, prob["cmp"], args):
                fail(prob, f"edge {label!r}: [{codes[0][0]}] {want} but [{l2}] {out}")
        prob["edges"].append({"label": label, "args": args, "out": want})
    for seed in range(RANDOM_RUNS):
        args = H.generate(prob["gen"], seed)
        if args is None:
            continue
        want = run(codes[0][1], prob, args)
        for l2, code in codes[1:]:
            out = run(code, prob, args)
            if not H.same(out, want, prob["cmp"], args):
                fail(prob, f"random input {args}: [{codes[0][0]}] {want} but [{l2}] {out}")
                return
    if prob["big"]:
        args = H.generate(prob["big"], 0)
        t = time.perf_counter()
        run(codes[0][1], prob, args)
        ms = (time.perf_counter() - t) * 1000
        if ms > 1500:
            fail(prob, f"the reference solution needs {ms:.0f} ms on the big input")
        prob["bigms"] = round(ms)


def traces(prob):
    shows = [{"label": k, "args": list(v)} for k, v in prob["show"].items()] if prob["show"] else \
        [{"label": f"Example {i + 1}", "args": e.args} for i, e in enumerate(prob["ex"][:2])]
    out = []
    for s in prob["sols"]:
        row = []
        for sh in shows:
            tr = H.trace_run(s["clean"], prob["sig"], sh["args"], s["notes"], s["view"], 2000, strict=True)
            if len(tr["steps"]) > MAX_STEPS:
                fail(prob, f"[{s['label']}] {sh['label']}: {len(tr['steps'])} steps, use a smaller show= input")
            want = run(s["clean"], prob, sh["args"])
            if json.dumps(tr.get("out")) != json.dumps(want):
                fail(prob, f"[{s['label']}] traced answer {tr.get('out')} differs from {want}")
            for v in tr["view"]:
                nm = v.get("var")
                if nm and not any(nm in st.get("v", {}) for st in tr["steps"]):
                    fail(prob, f"[{s['label']}] view {nm!r}: no such variable")
            tr.pop("args", None)
            row.append(tr)
        out.append(row)
    for sh, tr in zip(shows, out[0]):
        sh["out"] = tr["out"]
    return shows, out


def coaching(prob):
    """The coach's material: techniques per solution, fill-in-the-blank code, bug puzzles."""
    for s in prob["sols"]:
        s["tech"] = sorted(C.techniques(s["clean"]))
        for w in C.lint(s["clean"], prob["sig"]):
            fail(prob, f"[{s['label']}] the coach would warn about our own code: line {w['line']}: {w['msg']}")
        if not C.read(s["clean"], prob["sig"]):
            fail(prob, f"[{s['label']}] can't be read out")
    code, sig = prob["sols"][0]["clean"], H.parse_sig(prob["sig"])
    bugs = C.find_bugs(code, prob["sig"], prob["cmp"], [{"args": e.args, "out": e.out} for e in prob["ex"]], prob["edges"], prob["gen"])
    for b in bugs:                              # run each puzzle once more, exactly as the page will show it
        r = C.limited(H.load(C.plant(code, b)), sig, b["args"], 60_000)
        if C.good(r, b["want"], prob["cmp"], b["args"]) or json.dumps(r.get("out")) != json.dumps(b.get("got")) or ("endless" in r) != ("endless" in b):
            fail(prob, f"puzzle {b['what']!r} gave {r}")
    if not bugs:
        fail(prob, "no bug puzzle found")
    return {"skel": C.skeleton(code), "bugs": bugs}


def pictures(prob):
    """The input of each example as a picture, drawn like the first solution draws it."""
    sig = H.parse_sig(prob["sig"])
    if sig["design"]:
        return []
    names, view = {n for n, _ in sig["params"]}, []
    for v in prob["sols"][0]["view"]:
        words = v.split()
        if words[0] in names:
            view.append(" ".join(w for w in words if w.split("=")[0] not in ("ptr", "win", "done", "level", "hot", "cur", "path", "mark", "to", "vis", "q", "badge", "n", "hide")))
    return [H.picture(sig, e.args, view) if len(json.dumps(e.args)) < 400 else None for e in prob["ex"]]


NODE_HELP = {
    "list": "# class ListNode:\n#     def __init__(self, val=0, next=None):\n#         self.val = val\n#         self.next = next\n",
    "tree": "# class TreeNode:\n#     def __init__(self, val=0, left=None, right=None):\n#         self.val = val\n#         self.left = left\n#         self.right = right\n",
    "graph": "# class Node:\n#     def __init__(self, val=0, neighbors=None):\n#         self.val = val\n#         self.neighbors = neighbors if neighbors is not None else []\n",
}


def starter(prob):
    """LeetCode's empty template, taken from the first solution's def lines."""
    code = prob["sols"][0]["clean"]
    sig = H.parse_sig(prob["sig"])
    lines, tree = code.split("\n"), ast.parse(code)
    cls = next(c for c in tree.body if isinstance(c, ast.ClassDef))
    out = [NODE_HELP[k] for k in NODE_HELP if any(k == t or (k == "list" and t == "list[]") for _, t in sig["params"])]
    out.append(f"class {cls.name}:\n")
    defs = [f for f in cls.body if isinstance(f, ast.FunctionDef) and (sig["design"] or f.name == sig["fn"])]
    for f in defs:
        if sig["design"] and f.name.startswith("_") and f.name != "__init__":
            continue
        head = "\n".join(lines[f.lineno - 1: f.body[0].lineno - 1]).rstrip()
        while head.rstrip().splitlines()[-1].strip().startswith("#"):
            head = "\n".join(head.splitlines()[:-1])
        out.append(head + "\n        \n")
    return "\n".join(x.rstrip("\n") + ("\n" if x.startswith("#") else "") for x in out).replace(":\n\n    def", ":\n    def") + "\n"


def js(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def patterns(used):
    """Run every template of the "Code to Remember" page together with its asserts."""
    import patterns as P
    ok = True
    for q in P.PATTERNS:
        ns = H.namespace()
        ns["cmp_to_key"] = __import__("functools").cmp_to_key
        code = "\n".join(b["code"] for b in q["blocks"]) + "\n" + q["test"]
        try:
            exec(compile(code, q["id"], "exec"), ns)
        except Exception as e:
            ok = False
            fail({"id": q["id"]}, f"{type(e).__name__}: {e}")
            print(f"  ✗ pattern {q['id']}: {type(e).__name__}: {e}")
        if q["blocks"] and not q["test"]:
            print(f"  ! pattern {q['id']} has no test")
    ids = {q["id"] for q in P.PATTERNS}
    if used - ids:
        ok = False
        fail({"id": "patterns"}, "missing")
        print("  ✗ patterns used by problems but not written:", " ".join(sorted(used - ids)))
    if not ok:
        return None
    rows = [{k: v for k, v in q.items() if k != "test" and (v or k in ("notes", "blocks"))} for q in P.PATTERNS]
    return ("/* Generated by tools/build.py from content/patterns.py. Edit that file, not this one. */\n"
            f"window.PATTERN_GROUPS={js([{'code': c, 'name': n} for c, n in P.GROUPS])};\n"
            f"window.CHECKLIST={js(P.CHECKLIST)};\nwindow.PATTERNS=[\n" + ",\n".join(js(r) for r in rows) + "\n];\n")


def others():
    """The table behind the links on "LeetCode 16"; every number in our texts must lead somewhere."""
    from others import OTHER
    texts = [*(ROOT / "content").glob("*.py"), ROOT / "assets/js/coach-data.js"]
    used = {int(n) for f in texts if f.name != "others.py" for n in re.findall(r"LeetCode (\d+)", f.read_text(encoding="utf-8"))}
    ours = {q["num"] for q in dsl.PROBLEMS}
    for n in sorted(used - ours - set(OTHER)):
        fail({"id": f"lc{n}"}, "mentioned")
        print(f"  ✗ a text mentions LeetCode {n}: add it to content/others.py")
    for n in sorted(set(OTHER) & ours | set(OTHER) - used):
        print(f"  ! content/others.py: {n} is " + ("on the roadmap now" if n in ours else "not mentioned anywhere"))
    return {str(n): [t, slug, dsl.DIFF[d], *prem] for n, (t, slug, d, *prem) in OTHER.items() if n in used - ours}


def places(ids, save):
    """Saved progress is a row of bits. Every problem keeps its place in it, also when it moves on the roadmap."""
    text = (ROOT / "content/places.txt").read_text(encoding="utf-8")
    have = [x for line in text.splitlines() if not line.startswith("#") for x in line.split()]
    if len(set(have)) < len(have):
        fail({"id": "places"}, "twice")
        print("  ✗ content/places.txt names a problem twice")
    new = [i for i in ids if i not in have]
    if new and save:
        write("content/places.txt", text.rstrip("\n") + "\n" + " ".join(new) + "\n")
    return have + new


def one(i):
    """Check one problem and record its traces (runs in its own process)."""
    prob = dsl.PROBLEMS[i]
    problems_with.clear()
    try:
        check(prob)
        shows, trs = traces(prob)
        extra = coaching(prob)
    except Exception as e:
        return i, [m for _, m in problems_with] + [f"{type(e).__name__}: {e}"], [], 0, "", 0
    data = {"ex": [{"args": e.args, "out": e.out, "why": e.why} for e in prob["ex"]], "edge": prob["edges"], "pics": pictures(prob),
            "gen": prob["gen"], "big": prob["big"], "notes": [s["notes"] for s in prob["sols"]], "shows": shows, "traces": trs, **extra}
    text = f'(window.PYDSA_DATA=window.PYDSA_DATA||{{}})["{prob["id"]}"]={js(data)};\n'
    return i, [m for _, m in problems_with], [len(t["steps"]) for row in trs for t in row], prob.get("bigms", "-"), text, len(extra["bugs"])


def write(path, text):
    (ROOT / path).write_text(text, encoding="utf-8", newline="\n")


def load():
    """Read content/week*.py (every worker process needs it too)."""
    if dsl.PROBLEMS:
        return
    for f in sorted((ROOT / "content").glob("week*.py")):
        importlib.import_module(f.stem)
    for prob in dsl.PROBLEMS:
        for s in prob["sols"]:
            s["clean"], s["notes"] = H.split_notes(s["code"])


def main():
    argv = sys.argv[1:]
    only = {a for a in argv if not a.startswith("-")}
    check_only = "--check" in argv
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")      # ✓ and ✗ on a Windows console
    load()
    t0, count, steps, size, puzzles = time.time(), 0, 0, 0, 0
    (ROOT / "assets/data").mkdir(exist_ok=True)
    todo = [i for i, prob in enumerate(dsl.PROBLEMS) if not only or prob["id"] in only]
    with multiprocessing.Pool(min(len(todo) or 1, os.cpu_count() or 2), load) as pool:
        for i, bad, n, big, text, bugs in pool.imap_unordered(one, todo):
            prob = dsl.PROBLEMS[i]
            for msg in bad:
                fail(prob, msg)
                print(f"  ✗ {prob['id']} {prob['title']}: {msg}")
            if bad:
                continue
            count, steps, size, puzzles = count + 1, steps + sum(n), size + len(text), puzzles + bugs
            if not check_only:
                write(f"assets/data/{prob['id']}.js", text)
            if only:
                print(f"  ✓ {prob['id']} {prob['title']}: {len(prob['sols'])} solutions, steps {n}, big {big} ms, {len(text) // 1024} KB")
    weeks = []
    for w in dsl.WEEKS:
        ps = []
        for q in w["problems"]:
            if q.get("revision"):
                ps.append({k: q[k] for k in ("id", "title", "diff", "task", "revision")})
                continue
            sig = H.parse_sig(q["sig"])
            ps.append({"id": q["id"], "num": q["num"], "title": q["title"], "slug": q["slug"], "diff": q["diff"], "topic": q["topic"], "tags": q["tags"],
                       "patterns": q["patterns"], **({"viz": q["viz"]} if q["viz"] else {}), "task": q["task"], "limits": q["limits"], "means": q["means"], **({"small": q["small"]} if q["small"] else {}), "idea": q["idea"], "plan": q["plan"], "traps": q["traps"],
                       "sig": q["sig"], "params": [a for a, _ in sig["params"]], "cmp": q["cmp"], **({"note": q["note"]} if q["note"] else {}),
                       "starter": starter(q),
                       "sols": [{"label": s["label"], "time": s["time"], "space": s["space"], "code": s["clean"], "tech": sorted(C.techniques(s["clean"])), **({"view": s["view"]} if s["view"] else {}), **({"note": s["note"]} if s["note"] else {})} for s in q["sols"]],
                       "ask": q["ask"], "follow": q["follow"]})
        weeks.append({"n": w["n"], "title": w["title"], "short": w["short"], "goal": w["goal"], "topic": w["topic"], "problems": ps})
    other = others()
    order = places([q["id"] for w in weeks for q in w["problems"]], not check_only and not problems_with)
    if not check_only and not problems_with:
        body = ",\n".join('{"n":%d,"title":%s,%s"goal":%s,"topic":%s,"problems":[\n%s\n]}' % (w["n"], js(w["title"]), f'"short":{js(w["short"])},' if w["short"] else "", js(w["goal"]), js(w["topic"]), ",\n".join(js(q) for q in w["problems"])) for w in weeks)
        write("assets/js/data.js", "/* Generated by tools/build.py from content/week*.py. Edit those files, not this one. */\nwindow.WEEKS=[\n" + body + "\n];\n"
              "// problems that aren't on the roadmap but are mentioned: number → name, address, difficulty, only for paying members?\n"
              f"window.OTHER_LC={js(other)};\n"
              f"// the fixed place of every problem in saved progress (content/places.txt)\nwindow.PLACES={js(' '.join(order))}.split(' ');\n")
    pats = patterns({x for q in dsl.PROBLEMS for x in q["patterns"]})
    if not check_only and pats:
        write("assets/js/patterns.js", pats)
    if pats:                        # the numbers in the introductions
        n, html = pats.count('\n{"id":'), (ROOT / "index.html").read_text(encoding="utf-8")
        for said in (f"{count} LeetCode problems in learning order, then {sum(len(w['problems']) for w in weeks) - count} revision slots", f"The {n} templates behind all {count} problems"):
            if said not in html:
                fail({"id": "index.html"}, said)
                print(f"  ✗ index.html should say: {said}")
    if not check_only:              # the site runs the same Python files in Pyodide
        src = {f.name: f.read_text(encoding="utf-8") for f in sorted((ROOT / "assets/py").glob("*.py"))}
        write("assets/js/py-src.js", "/* Generated by tools/build.py from assets/py/*.py. Edit those files, not this one. */\nwindow.PYDSA_PYSRC=" + js(src) + ";\n")
    if not check_only:              # sw.js keeps a copy of all files for offline use. A new fingerprint tells browsers to fetch them again
        files = ["index.html", "manifest.webmanifest"] + sorted(str(f.relative_to(ROOT).as_posix()) for f in (ROOT / "assets").rglob("*") if f.is_file() and f.suffix in (".css", ".js", ".png"))
        mark = hashlib.sha256(b"".join(f.encode() + (ROOT / f).read_bytes() for f in files)).hexdigest()[:12]
        text = (ROOT / "sw.js").read_text(encoding="utf-8")
        text = re.sub(r"(?m)^const VERSION = .*$", f'const VERSION = "{mark}";', text)
        write("sw.js", re.sub(r"(?m)^const FILES = .*$", lambda _: "const FILES = " + js(["./"] + files) + ";", text))
    total = sum(len(w["problems"]) for w in weeks)
    print(f"{count} problems checked, {total} in the roadmap, {steps} trace steps, {puzzles} bug puzzles, {size // 1024} KB of data, {time.time() - t0:.1f}s")
    if problems_with:
        ids = sorted({i for i, _ in problems_with})
        print(f"{len(ids)} problem(s) with errors: {' '.join(ids)}")
        sys.exit(1)


if __name__ == "__main__":
    # Python mixes the order of text in a set anew each time it starts. A fixed
    # seed makes every build give exactly the same files.
    if os.environ.get("PYTHONHASHSEED") != "0":
        sys.exit(subprocess.run([sys.executable, *sys.argv], env={**os.environ, "PYTHONHASHSEED": "0"}).returncode)
    main()
