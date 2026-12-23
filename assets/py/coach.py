"""The coach's rules: reads Python code without a language model.

lint(code, sig)      likely mistakes, hidden slow spots, small style notes
techniques(code)     the ideas the code uses (hash map, two pointers, heap…)
read(code)           the code in plain English, line by line
skeleton(code)       the code with its important parts blanked out
edits(code)          every small change worth trying
find_fix(…)          one small change that makes failing code pass everything
find_bugs(…)         puzzles: the solution with one planted, tested bug (build time)
grow(…)              how the running time grows with the input

Runs in the browser (Pyodide) and in tools/build.py. Standard library only.
"""
import ast
import json
import math
import re
import sys
import time

import harness as H

LOOPS = (ast.For, ast.While, ast.AsyncFor)
FUNCS = (ast.FunctionDef, ast.AsyncFunctionDef, ast.Lambda)
COMPS = (ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)
SIMPLE = (ast.Assign, ast.AugAssign, ast.AnnAssign, ast.Expr)


class Src:
    """Code with its syntax tree and the exact position of every part."""

    def __init__(self, code):
        self.code, self.tree = code, ast.parse(code)
        self.lines, self.start = code.split("\n"), [0]
        for ln in self.lines:
            self.start.append(self.start[-1] + len(ln) + 1)
        self.tree.up = None
        for node in ast.walk(self.tree):
            for kid in ast.iter_child_nodes(node):
                kid.up = node

    def at(self, line, col):                    # ast counts columns in bytes
        text = self.lines[line - 1]
        return self.start[line - 1] + (col if text.isascii() else len(text.encode()[:col].decode()))

    def span(self, n):
        return self.at(n.lineno, n.col_offset), self.at(n.end_lineno, n.end_col_offset)

    def text(self, n):
        a, b = self.span(n)
        return re.sub(r"\s*\n\s*", " ", self.code[a:b])

    def walk(self, *types):
        return sorted((n for n in ast.walk(self.tree) if isinstance(n, types)), key=lambda n: (n.lineno, n.col_offset))


def up(node, *types):
    node = node.up
    while node is not None and not isinstance(node, types):
        node = node.up
    return node


def loops(node):
    """The loops this node runs in, innermost first (inside its own function)."""
    out, kid, n = [], node, node.up
    while n is not None and not isinstance(n, FUNCS):
        if isinstance(n, ast.While) or (isinstance(n, LOOPS) and kid is not n.iter and kid is not n.target):
            out.append(n)
        elif isinstance(n, COMPS):
            out.append(n)
        elif isinstance(n, ast.comprehension) and kid is n.iter and n is n.up.generators[0]:
            kid, n = n.up, n.up.up              # the first "in …" runs once
            continue
        kid, n = n, n.up
    return out


def names_in(node, ctx=None):
    return {n.id for n in ast.walk(node) if isinstance(n, ast.Name) and (ctx is None or isinstance(n.ctx, ctx))}


MODULES = ("heapq", "collections", "bisect", "functools", "itertools", "math", "random", "copy")


def callee(n):
    """'len', '.append', '.sort'… ('heapq.heappush' and 'heappush' are both 'heappush')"""
    if not isinstance(n, ast.Call):
        return ""
    f = n.func
    if isinstance(f, ast.Attribute):
        return f.attr if isinstance(f.value, ast.Name) and f.value.id in MODULES else "." + f.attr
    return f.id if isinstance(f, ast.Name) else ""


def is_int(n, v=None):
    return isinstance(n, ast.Constant) and type(n.value) is int and (v is None or n.value == v)


def functions(s):
    return [f for f in ast.walk(s.tree) if isinstance(f, (ast.FunctionDef, ast.AsyncFunctionDef))]


def calls_itself(f):
    return [c for c in ast.walk(f) if isinstance(c, ast.Call) and callee(c).lstrip(".") == f.name and
            (isinstance(c.func, ast.Name) or (isinstance(c.func.value, ast.Name) and c.func.value.id == "self"))]


# ---------------------------------------------------------------------------
# What kind of thing is in a variable? (list, dict, set, str, node…)
# ---------------------------------------------------------------------------
MAKES = {"list": "list", "sorted": "list", "range": "range", "dict": "dict", "Counter": "dict", "defaultdict": "dict", "OrderedDict": "dict",
         "set": "set", "frozenset": "set", "str": "str", "deque": "deque", "len": "int", "sum": "int", "int": "int", "ord": "int", "abs": "int",
         "ListNode": "node", "TreeNode": "node", "Node": "node", ".join": "str", ".split": "list", ".copy": None}


def kind_of(n, env):
    if isinstance(n, (ast.List, ast.ListComp)):
        return "list"
    if isinstance(n, (ast.Dict, ast.DictComp)):
        return "dict"
    if isinstance(n, (ast.Set, ast.SetComp)):
        return "set"
    if isinstance(n, ast.JoinedStr):
        return "str"
    if isinstance(n, ast.Constant):
        return {str: "str", int: "int", float: "int", bool: "bool", type(None): "none"}.get(type(n.value))
    if isinstance(n, ast.Call):
        return MAKES.get(callee(n)) or (kind_of(n.func.value, env) if callee(n) == ".copy" else None)
    if isinstance(n, ast.BinOp):
        a, b = kind_of(n.left, env), kind_of(n.right, env)
        return next((k for k in ("list", "str") if k in (a, b)), "int" if "int" in (a, b) else None)
    if isinstance(n, ast.Subscript) and isinstance(n.slice, ast.Slice):
        return kind_of(n.value, env)
    if isinstance(n, ast.Name):
        return env.get(n.id)
    if isinstance(n, ast.Attribute):
        return "node" if n.attr in ("next", "left", "right") else env.get(ast.unparse(n))
    return None


def kinds(f, outer=None):
    """{'seen': 'dict', 'nums': 'list', …}; a variable used for two kinds is left out."""
    env = dict(outer or {})
    mixed = set()

    def put(name, k):
        if k in (None, "none"):
            return
        if env.get(name) not in (None, k):
            mixed.add(name)
        env[name] = k
    for a in getattr(f, "args", ast.arguments([], [], None, [], [], None, [])).args:
        t = ast.unparse(a.annotation) if getattr(a, "annotation", None) else ""
        k = "list" if re.match(r"(Optional\[)?[Ll]ist\b", t) else "str" if t == "str" else "int" if t in ("int", "float") else "node" if "Node" in t else None
        env.pop(a.arg, None)
        put(a.arg, k)
    for n in ast.walk(f):
        if isinstance(n, ast.Attribute) and n.attr in ("next", "left", "right", "val", "neighbors") and isinstance(n.value, ast.Name) and n.value.id != "self":
            put(n.value.id, "node")
    for _ in range(2):
        for n in ast.walk(f):
            if isinstance(n, ast.Assign):
                for t in n.targets:
                    if isinstance(t, (ast.Name, ast.Attribute)):
                        put(ast.unparse(t), kind_of(n.value, env))
                    elif isinstance(t, ast.Tuple) and isinstance(n.value, ast.Tuple) and len(t.elts) == len(n.value.elts):
                        for x, v in zip(t.elts, n.value.elts):
                            if isinstance(x, ast.Name):
                                put(x.id, kind_of(v, env))
    return {k: v for k, v in env.items() if k not in mixed}


# ---------------------------------------------------------------------------
# Warnings
# ---------------------------------------------------------------------------
BUILTINS = {"list", "dict", "set", "str", "int", "sum", "max", "min", "len", "sorted", "range", "map", "filter", "zip", "any", "all", "abs", "tuple", "next", "enumerate", "reversed"}
NONE_METHODS = {".sort", ".append", ".reverse", ".extend", ".insert", ".remove", ".clear", ".add", ".appendleft", "heapify", "heappush"}
KEEPS_OLD = {".replace", ".strip", ".lower", ".upper", ".lstrip", ".rstrip", "sorted", "reversed", ".title", ".removeprefix", ".removesuffix"}


def lint(code, sig=None):
    """[{id, line, sev: bug|slow|style, msg}], the most serious first."""
    s = Src(code)
    sig = H.parse_sig(sig) if isinstance(sig, str) else sig
    out, seen = [], set()

    def warn(id, node, sev, msg):
        if (id, node.lineno) not in seen:
            seen.add((id, node.lineno))
            out.append({"id": id, "line": node.lineno, "sev": sev, "msg": msg})

    top = {}
    for f in sorted(functions(s), key=lambda f: f.lineno):
        outer = up(f, *FUNCS)
        env = top[f] = kinds(f, top.get(outer))
        _lint_function(s, f, env, warn, sig)
    order = {"bug": 0, "slow": 1, "style": 2}
    return sorted(out, key=lambda w: (order[w["sev"]], w["line"]))


def _own(f, *types):
    """Nodes of this function, without the ones of functions inside it."""
    todo, out = list(ast.iter_child_nodes(f)), []
    while todo:
        n = todo.pop()
        if isinstance(n, types):
            out.append(n)
        if not isinstance(n, FUNCS):
            todo.extend(ast.iter_child_nodes(n))
    return sorted(out, key=lambda n: (n.lineno, n.col_offset))


def _lint_function(s, f, env, warn, sig):
    T = s.text
    returns = [r for r in _own(f, ast.Return) if r.value is not None]
    main = sig and not sig["design"] and f.name == sig["fn"]
    prints = [c for c in _own(f, ast.Call) if callee(c) == "print"]
    if main and not sig["ret"].startswith(("@", "void", "none")) and not returns and not [x for x in ast.walk(f) if isinstance(x, (ast.Yield, ast.YieldFrom))]:
        if prints:
            warn("print", prints[0], "bug", "You **print** the answer. The checker only looks at what the function gives back: use `return`.")
        elif not (len(f.body) == 1 and isinstance(f.body[0], (ast.Pass, ast.Expr))):
            warn("no-return", f, "bug", f"`{f.name}` never returns a value, so the answer is always `None`. End with `return …`.")
    for d in f.args.defaults:
        if isinstance(d, (ast.List, ast.Dict, ast.Set)) or callee(d) in ("list", "dict", "set"):
            warn("default", f, "bug", f"The default `{T(d)}` in `def {f.name}(…)` is made **once** and shared by every call. Use `None` and make a new one inside.")
    rec = calls_itself(f)
    grown = {T(c.func.value) for c in _own(f, ast.Call) if callee(c) in (".append", ".pop", ".add", ".remove", ".extend")}

    for n in _own(f, ast.Compare, ast.BoolOp, ast.Call, ast.Assign, ast.AugAssign, ast.Expr, ast.While, ast.For, ast.BinOp, ast.Return):
        inside = loops(n)
        if isinstance(n, ast.Compare):
            for op, right in zip(n.ops, n.comparators):
                if isinstance(op, (ast.In, ast.NotIn)) and inside and isinstance(right, ast.Name) and env.get(right.id) == "list" and not _short_list(f, right.id):
                    warn("in-list", n, "slow", f"`{T(n)}` searches the whole list `{right.id}`, once per round: O(n²) in total. A **set** or dict answers it in one step.")
                if isinstance(op, (ast.Is, ast.IsNot)) and isinstance(right, ast.Constant) and right.value is not None and not isinstance(right.value, bool):
                    warn("is", n, "bug", f"`is` asks “the same object?”, not “equal?”. Write `{T(n.left)} {'==' if isinstance(op, ast.Is) else '!='} {T(right)}`.")
        elif isinstance(n, ast.BoolOp):
            lone = [v for v in n.values if isinstance(v, ast.Constant) and not isinstance(v.value, bool)]
            if lone and isinstance(n.op, ast.Or) and isinstance(n.values[0], ast.Compare) and lone[0].value:
                warn("or-const", n, "bug", f"`{T(n)}` is **always true**: `{T(lone[0])}` on its own counts as true. Repeat the comparison: `{T(n.values[0].left)} == {T(lone[0])}`.")
        elif isinstance(n, ast.Call):
            c, obj = callee(n), T(n.func.value) if isinstance(n.func, ast.Attribute) else ""
            if c == ".pop" and n.args and is_int(n.args[0], 0) and inside and env.get(obj) in ("list", None):
                warn("pop0", n, "slow", f"`{T(n)}` moves every other item one place, each time: O(n). A `deque` with `popleft()` takes one step.")
            if c == ".insert" and n.args and is_int(n.args[0], 0) and inside and env.get(obj) != "deque":
                warn("pop0", n, "slow", f"`{T(n)}` moves every item one place, each time: O(n). Append and reverse at the end, or use a `deque`.")
            if c in ("sorted", ".sort") and [x for x in inside if not isinstance(x, COMPS)]:
                what = n.args[0] if c == "sorted" and n.args else n.func.value if c == ".sort" else None
                if isinstance(what, ast.Name) and not any(what.id in names_in(x, ast.Store) for x in inside):
                    warn("sort-loop", n, "slow", f"`{T(n)}` sorts again in every round. Sort once before the loop, or keep the smallest item handy with a **heap**.")
            if c in ("min", "max", "sum") and len(n.args) == 1 and isinstance(n.args[0], ast.Name) and env.get(n.args[0].id) in ("list", "dict") and inside:
                if not any(n.args[0].id in names_in(x, ast.Store) for x in inside) and not _short_list(f, n.args[0].id):
                    warn("scan-loop", n, "slow", f"`{T(n)}` reads the whole list in every round. Keep the value in a variable and update it as you go.")
            if c in ("min", "max", "sum") and len(n.args) == 1 and isinstance(n.args[0], ast.Subscript) and isinstance(n.args[0].slice, ast.Slice) and [x for x in inside if not isinstance(x, COMPS)]:
                warn("slice-loop", n, "slow", f"`{T(n)}` copies and re-adds a piece of the list in every round. Update a running value: add what comes in, take off what leaves.")
            if n in rec and any(isinstance(a, ast.Subscript) and isinstance(a.slice, ast.Slice) and any(is_int(b) or isinstance(b, ast.UnaryOp) for b in (a.slice.lower, a.slice.upper)) for a in n.args):
                warn("slice-rec", n, "slow", f"`{T(n)}` copies the rest of the input on every call. Pass indexes instead and leave the input alone.")
            if c == ".append" and rec and len(n.args) == 1 and isinstance(n.args[0], ast.Name) and obj != n.args[0].id:
                v = n.args[0].id
                if v in grown and v not in {x for ff in [f] for x in names_in(ff, ast.Store)} and _popped(s, v):
                    warn("copy", n, "bug", f"`{T(n)}` saves the **same list** every time, and it keeps changing. Save a copy: `{obj}.append({v}[:])`.")
        elif isinstance(n, ast.Assign):
            if callee(n.value) in NONE_METHODS and (isinstance(n.value.func, ast.Name) or isinstance(n.value.func.value, (ast.Name, ast.Attribute, ast.Subscript))):
                warn("none-method", n, "bug", f"`{T(n.value)}` changes the list itself and returns `None`, so `{T(n.targets[0])}` is now `None`. Put it on a line of its own.")
            for t in n.targets:
                if isinstance(t, ast.Name) and t.id in BUILTINS:
                    warn("shadow", n, "style", f"The variable `{t.id}` hides Python's own `{t.id}(…)`. Pick another name.")
            v = n.value
            if isinstance(v, ast.BinOp) and isinstance(v.op, ast.Mult) and isinstance(v.left, ast.List) and v.left.elts and \
                    (isinstance(v.left.elts[0], (ast.List, ast.ListComp)) or (isinstance(v.left.elts[0], ast.BinOp) and isinstance(v.left.elts[0].left, ast.List))):
                warn("rows", n, "bug", f"All rows in `{T(v)}` are the **same list**: change one and they all change. Use `[{T(v.left.elts[0])} for _ in range({T(v.right)})]`.")
            if isinstance(v, ast.BinOp) and isinstance(v.op, ast.Div) and is_int(v.right, 2) and isinstance(n.targets[0], ast.Name) and \
                    any(isinstance(x, ast.Subscript) and n.targets[0].id in names_in(x.slice) for x in ast.walk(f)):
                warn("div", n, "bug", f"`{T(v)}` gives a decimal number, and a list index can't be one. Use `//`.")
        elif isinstance(n, ast.AugAssign):
            if isinstance(n.op, ast.Add) and isinstance(n.target, ast.Name) and env.get(n.target.id) == "str" and [x for x in inside if not isinstance(x, COMPS)]:
                warn("concat", n, "slow", f"Strings can't change, so `{T(n)}` builds a new string every time. Collect the pieces in a list and `\"\".join(…)` them once.")
        elif isinstance(n, ast.Expr):
            v = n.value
            if isinstance(v, ast.Compare) and len(v.ops) == 1 and isinstance(v.ops[0], ast.Eq):
                warn("eq-stmt", n, "bug", f"`{T(v)}` only compares and throws the result away. To store a value, use a single `=`.")
            if callee(v) in KEEPS_OLD:
                warn("lost", n, "bug", f"`{T(v)}` makes a **new** {'list' if callee(v) in ('sorted', 'reversed') else 'string'}; the old one stays as it was. Store the result: `x = {T(v)}`.")
        elif isinstance(n, ast.Return):
            if n.value is not None and callee(n.value) in NONE_METHODS and isinstance(n.value.func, ast.Attribute) and n.value.func.value.__class__ in (ast.Name, ast.Attribute):
                warn("none-method", n, "bug", f"`{T(n.value)}` returns `None`. Do it first, then return the list on the next line.")
        elif isinstance(n, ast.While):
            _lint_while(s, n, warn)
        elif isinstance(n, ast.For):
            if isinstance(n.iter, ast.Name) and env.get(n.iter.id) in ("list", "dict", "set", "deque"):
                for c in ast.walk(n):
                    if callee(c) in (".remove", ".pop", ".insert", ".append", ".add", ".popleft", ".discard") and T(c.func.value) == n.iter.id and not _leaves(c, n):
                        warn("mutate", c, "bug", f"`{T(c)}` changes `{n.iter.id}` while the loop is walking through it, so items get skipped. Loop over a copy (`{n.iter.id}[:]`) or build a new list.")
            i = n.target.id if isinstance(n.target, ast.Name) else None
            if i and callee(n.iter) == "range" and len(n.iter.args) == 1 and callee(n.iter.args[0]) == "len" and isinstance(n.iter.args[0].args[0], ast.Name):
                arr = n.iter.args[0].args[0].id
                uses = [x for st in n.body for x in ast.walk(st) if isinstance(x, ast.Name) and x.id == i]
                plain = [x for x in uses if isinstance(x.up, ast.Subscript) and x.up.slice is x and isinstance(x.up.ctx, ast.Load) and T(x.up.value) == arr]
                if uses and len(uses) == len(plain):
                    warn("for-each", n, "style", f"`{i}` is only used for `{arr}[{i}]`: write `for x in {arr}:` and drop the index.")
    if rec and not any(isinstance(x, (ast.If, ast.IfExp, ast.BoolOp, ast.For, ast.While, ast.Try, ast.Match)) or isinstance(x, COMPS) for x in ast.walk(f)):
        warn("no-base", f, "bug", f"`{f.name}` calls itself every time and never stops. It needs a case that answers without calling again.")


def _short_list(f, name):
    """A list written out in the code (`["a", "e"]`, `[0] * 26`) is short enough to scan."""
    for a in ast.walk(f):
        if isinstance(a, ast.Assign) and any(isinstance(t, ast.Name) and t.id == name for t in a.targets):
            v = a.value
            if isinstance(v, ast.List) and v.elts and not any(callee(c) == ".append" and isinstance(c.func.value, ast.Name) and c.func.value.id == name for c in ast.walk(f)):
                return True
            if isinstance(v, ast.BinOp) and isinstance(v.op, ast.Mult) and is_int(v.right):
                return True
    return False


def _popped(s, name):
    return any(callee(c) == ".pop" and s.text(c.func.value) == name for c in ast.walk(s.tree) if isinstance(c, ast.Call))


def _leaves(node, loop):
    """After this statement the loop is left (return/break right behind it)."""
    st = node
    while not isinstance(st, ast.stmt):
        st = st.up
    for body in (getattr(st.up, "body", []), getattr(st.up, "orelse", [])):
        if st in body:
            return any(isinstance(x, (ast.Return, ast.Break)) for x in body[body.index(st):])
    return False


def _lint_while(s, w, warn):
    T = s.text
    test = names_in(w.test)
    if isinstance(w.test, ast.Constant):
        if w.test.value and not any(isinstance(x, (ast.Return, ast.Break, ast.Raise)) for x in ast.walk(w)):
            warn("stuck", w, "bug", f"`while {T(w.test)}` never ends: there is no `break` or `return` inside.")
        return
    changed, calls = set(), False
    for x in ast.walk(w):
        if x is w.test:
            continue
        if isinstance(x, ast.Name) and isinstance(x.ctx, ast.Store):
            changed.add(x.id)
        elif isinstance(x, (ast.Subscript, ast.Attribute)) and isinstance(x.ctx, ast.Store):
            changed |= names_in(x.value)
        elif isinstance(x, ast.Call):
            if isinstance(x.func, ast.Attribute):
                changed |= names_in(x.func.value)
            changed |= {n for a in x.args for n in names_in(a)} if callee(x) not in ("len", "min", "max", "abs", "ord", "print", "int", "str", "range", "sum") else set()
        elif isinstance(x, (ast.Return, ast.Break, ast.Raise)):
            calls = True
    if test and not (test & changed) and not calls:
        warn("stuck", w, "bug", f"Nothing in this loop changes {' or '.join('`' + t + '`' for t in sorted(test) if t != 'len')}, so `while {T(w.test)}` never ends once it starts.")
    # l = mid with mid rounded down: the last two items never shrink
    for a in ast.walk(w):
        if isinstance(a, ast.Assign) and isinstance(a.targets[0], ast.Name) and isinstance(a.value, ast.Name):
            low, mid = a.targets[0].id, a.value.id
            for m in ast.walk(w):
                if isinstance(m, ast.Assign) and isinstance(m.targets[0], ast.Name) and m.targets[0].id == mid and isinstance(m.value, ast.BinOp) and isinstance(m.value.op, ast.FloorDiv) and is_int(m.value.right, 2):
                    left = m.value.left
                    if isinstance(left, ast.BinOp) and isinstance(left.op, ast.Add) and isinstance(left.left, ast.Name) and left.left.id == low and isinstance(left.right, ast.Name):
                        warn("mid", a, "bug", f"With two items left, `{mid}` is `{low}` again, so `{T(a)}` changes nothing and the loop never ends. Use `{low} = {mid} + 1`, or round `{mid}` up.")


# ---------------------------------------------------------------------------
# Techniques
# ---------------------------------------------------------------------------
def techniques(code):
    """The ideas used, e.g. {'map', 'window'}. The names are in coach-check.js."""
    s = Src(code)
    out, T = set(), s.text
    for f in functions(s):
        if calls_itself(f):
            out.add("recursion")
        if any("cache" in T(d) for d in f.decorator_list):
            out.add("memo")
    for n in ast.walk(s.tree):
        c = callee(n)
        if isinstance(n, (ast.Dict, ast.DictComp)) or c in ("dict", "Counter", "defaultdict", "OrderedDict"):
            out.add("map")
        elif isinstance(n, (ast.Set, ast.SetComp)) or c == "set":
            out.add("set")
        elif c in ("sorted", ".sort"):
            out.add("sort")
        elif c in ("heappush", "heappop", "heapify", "nlargest", "nsmallest", "heapreplace", "heappushpop"):
            out.add("heap")
        elif c in ("bisect_left", "bisect_right", "bisect", "insort"):
            out.add("binary")
        elif c == "deque" or c == ".popleft" or (c == ".pop" and n.args and is_int(n.args[0], 0)):
            out.add("queue")
        elif c == "accumulate":
            out.add("prefix")
        elif isinstance(n, ast.BinOp) and isinstance(n.op, (ast.BitXor, ast.BitAnd, ast.LShift, ast.RShift)) and not (kind_set(n)):
            out.add("bits")
        elif isinstance(n, ast.AugAssign) and isinstance(n.op, (ast.BitXor, ast.BitAnd, ast.LShift, ast.RShift)):
            out.add("bits")
        elif isinstance(n, ast.Assign) and any(isinstance(t, ast.Attribute) and t.attr == "next" for tt in n.targets for t in (tt.elts if isinstance(tt, ast.Tuple) else [tt])):
            out.add("links")
        if isinstance(n, ast.Name) and re.fullmatch(r"memo|cache|known", n.id) and "recursion" in out:
            out.add("memo")
    pushes = {T(c.func.value) for c in ast.walk(s.tree) if callee(c) == ".append"}
    pops = {T(c.func.value) for c in ast.walk(s.tree) if callee(c) == ".pop" and not c.args}
    if (pushes & pops) and "queue" not in out:
        out.add("path" if "recursion" in out else "stack")
    for f in functions(s):
        _loops_used(s, f, out)
    return out


def kind_set(n):
    """`a & b` on two sets isn't a bit trick."""
    return any(isinstance(x, ast.Set) or callee(x) in ("set", ".keys") for x in (n.left, n.right))


def _loops_used(s, f, out):
    T = s.text
    made = {t.id for a in ast.walk(s.tree) if isinstance(a, ast.Assign) and isinstance(a.value, (ast.BinOp, ast.ListComp, ast.List)) for t in a.targets if isinstance(t, ast.Name)}
    if f.name in ("find", "union", "root") or any(isinstance(w, ast.While) and re.search(r"parent\[|boss\[|root\[", T(w.test)) for w in _own(f, ast.While)):
        out.add("union")
    for w in _own(f, ast.While, ast.For):
        parts = [x for x in ast.walk(w) if up(x, *FUNCS) is f] if up(w, *FUNCS) is f else list(ast.walk(w))
        inner = [x for x in parts if isinstance(x, LOOPS) and x is not w]
        fresh = {n for a in parts if isinstance(a, ast.Assign) for t in a.targets for n in names_in(t, ast.Store)}      # set again in every round
        moved = {}
        for a in parts:
            if isinstance(a, ast.AugAssign) and isinstance(a.target, ast.Name) and isinstance(a.op, (ast.Add, ast.Sub)) and is_int(a.value, 1):
                moved.setdefault(a.target.id, []).append(a)
            if isinstance(a, ast.Assign) and isinstance(a.value, ast.BinOp) and isinstance(a.value.op, (ast.FloorDiv, ast.RShift)) and is_int(a.value.right) and isinstance(w, ast.While) and \
                    isinstance(a.value.left, ast.BinOp) and isinstance(a.targets[0], ast.Name):
                out.add("binary")
            if callee(a) == ".append" and a.args and re.search(re.escape(T(a.func.value)) + r"\[-1\] \+", T(a.args[0])):
                out.add("prefix")
        index = {n for x in parts if isinstance(x, ast.Subscript) for n in names_in(x.slice)}
        if isinstance(w, ast.While):
            nexts = {T(a.targets[0]) for a in parts if isinstance(a, ast.Assign) and isinstance(a.targets[0], ast.Name) and T(a.value).startswith(T(a.targets[0]) + ".next")}
            if ("binary" not in out and (len(set(moved) & names_in(w.test)) >= 2 or (len(set(moved) & index) >= 2 and not inner))) or len(nexts) >= 2:
                out.add("pointers")
        else:
            turn = names_in(w.target)
            tail = {n for n in moved if n not in fresh and n in index}
            gap = any(isinstance(b, ast.BinOp) and isinstance(b.op, ast.Sub) and isinstance(b.right, ast.Name) and names_in(b.left) & turn and (b.right.id in moved and b.right.id not in fresh or b.right.id == "k") for b in parts)
            if "prefix" not in out and "stack" not in out and gap:
                out.add("window")
            elif tail and any(isinstance(x, ast.Subscript) and isinstance(x.ctx, ast.Store) and names_in(x.slice) & tail for x in parts):
                out.add("pointers")
            if any(isinstance(x, ast.For) and (names_in(x.iter) - BUILTINS - turn - fresh) for x in inner):
                out.add("nested")
        for a in parts:
            if isinstance(a, (ast.Assign, ast.AugAssign)):
                t = a.targets[0] if isinstance(a, ast.Assign) else a.target
                base = t
                while isinstance(base, ast.Subscript):
                    base = base.value
                test = [x for x in ast.walk(a.up.test)] if isinstance(a.up, ast.If) else []
                if base is not t and isinstance(base, ast.Name) and base.id in made and any(isinstance(x, ast.Subscript) and T(x) != T(t) and names_in(x.slice) and T(x).split("[")[0] in made for x in list(ast.walk(a.value)) + test):
                    out.add("prefix" if re.match(r"left|right|pre|suf", base.id) else "table")


# ---------------------------------------------------------------------------
# Small changes: used to plant bugs and to find a one-change fix
# ---------------------------------------------------------------------------
OPS = {ast.Lt: "<", ast.LtE: "<=", ast.Gt: ">", ast.GtE: ">=", ast.Eq: "==", ast.NotEq: "!=", ast.In: "in", ast.NotIn: "not in", ast.Is: "is", ast.IsNot: "is not",
       ast.Add: "+", ast.Sub: "-", ast.Mult: "*", ast.Div: "/", ast.FloorDiv: "//", ast.Mod: "%", ast.BitAnd: "&", ast.BitOr: "|", ast.BitXor: "^", ast.LShift: "<<", ast.RShift: ">>"}
SWAPS = {"<": [("bound", "<="), ("dir", ">")], "<=": [("bound", "<"), ("dir", ">=")], ">": [("bound", ">="), ("dir", "<")], ">=": [("bound", ">"), ("dir", "<=")],
         "==": [("equal", "!=")], "!=": [("equal", "==")], "in": [("equal", "not in")], "not in": [("equal", "in")], "is": [("equal", "is not")], "is not": [("equal", "is")],
         "+": [("sign", "-")], "-": [("sign", "+")], "//": [("mod", "%")], "%": [("mod", "//")], "/": [("intdiv", "//")], "&": [("bits", "|")], "|": [("bits", "&")], "^": [("bits", "|")],
         "<<": [("bits", ">>")], ">>": [("bits", "<<")]}
PAIRS = [("l", "r"), ("left", "right"), ("lo", "hi"), ("low", "high"), ("i", "j"), ("slow", "fast"), ("a", "b"), ("row", "col"), ("r", "c"), ("start", "end"), ("rows", "cols"),
         ("m", "n"), ("p", "q"), ("prev", "cur"), ("prev", "curr"), ("x", "y"), ("need", "have"), ("first", "second"), ("hold", "sold"), ("take", "skip"), ("rob", "skip")]
RANK = ["bound", "off1", "num", "init", "minmax", "order", "copy", "indent", "whileif", "elif", "add", "equal", "andor", "sign", "aug", "intdiv", "ends", "child", "var", "dir", "reverse", "sort", "neg", "flag", "next", "mod", "bits", "brk", "guard", "cond", "drop"]


class Edit:
    def __init__(self, id, line, old, new, code):
        self.id, self.line, self.old, self.new, self.code = id, line, old, new, code


def edits(src, fix=False):
    """Every small change. With fix=True also the ones that only make sense as a repair."""
    s = src if isinstance(src, Src) else Src(src)
    out, seen, C = [], {s.code}, s.code

    def add(id, line, code, old, new):
        if code in seen:
            return
        seen.add(code)
        try:
            compile(code, "x", "exec")
        except (SyntaxError, ValueError):
            return
        out.append(Edit(id, line, re.sub(r"\s*\n\s*", " ", old), re.sub(r"\s*\n\s*", " ", new), code))

    def put(id, a, b, new, show):
        """Replace the characters a…b; `show` is the expression to quote."""
        x, y = s.span(show)
        add(id, show.lineno, C[:a] + new + C[b:], C[x:y], C[x:a] + new + C[b:y])

    def between(p, q, op):
        a, b = s.span(p)[1], s.span(q)[0]
        i = C[a:b].find(op)
        return (a + i, a + i + len(op)) if i >= 0 else None

    names = {id(f): names_in(f) for f in functions(s)}
    for n in ast.walk(s.tree):
        if isinstance(n, ast.Compare):
            for left, op, right in zip([n.left] + n.comparators, n.ops, n.comparators):
                o = OPS[type(op)]
                at = between(left, right, o)
                for k, new in SWAPS.get(o, []) if at else []:
                    put(k, *at, new, n)
        elif isinstance(n, ast.BoolOp):
            o = "and" if isinstance(n.op, ast.And) else "or"
            for i in range(len(n.values) - 1):
                at = between(n.values[i], n.values[i + 1], o)
                if at:
                    put("andor", *at, "or" if o == "and" else "and", n)
            for i, v in enumerate(n.values):
                a, b = (s.span(v)[0], s.span(n.values[1])[0]) if i == 0 else (s.span(n.values[i - 1])[1], s.span(v)[1])
                put("cond", a, b, "", n)
        elif isinstance(n, ast.BinOp):
            at = between(n.left, n.right, OPS.get(type(n.op), "?"))
            for k, new in SWAPS.get(OPS.get(type(n.op)), []) if at else []:
                put(k, *at, new, n)
            if isinstance(n.op, (ast.Add, ast.Sub)) and is_int(n.right, 1):
                put("off1", s.span(n.left)[1], s.span(n)[1], "", _whole(n))
            elif isinstance(n.op, ast.Sub) and isinstance(n.right, ast.Name) and isinstance(n.left, ast.Name):
                b = s.span(n)[1]
                put("off1", b, b, " + 1", _whole(n))
            if isinstance(n.op, ast.Add) and is_int(n.right, 1) and isinstance(n.left, ast.BinOp) and isinstance(n.left.op, ast.Sub):
                put("off1", s.span(n.left)[1], s.span(n)[1], "", _whole(n))
        elif isinstance(n, ast.AugAssign):
            at = between(n.target, n.value, OPS.get(type(n.op), "?") + "=")
            if at and isinstance(n.op, (ast.Add, ast.Sub)):
                put("sign", *at, "-=" if isinstance(n.op, ast.Add) else "+=", n)
                put("aug", *at, "=", n)
        elif isinstance(n, ast.Constant):
            if type(n.value) is bool:
                put("flag", *s.span(n), str(not n.value), n.up if isinstance(n.up, (ast.Return, ast.Assign)) else n)
            elif type(n.value) is int and abs(n.value) <= 12:
                neg = isinstance(n.up, ast.UnaryOp) and isinstance(n.up.op, ast.USub)
                me, v = (n.up, -n.value) if neg else (n, n.value)
                start = isinstance(me.up, (ast.Assign, ast.Tuple)) and not loops(me)
                step = callee(me.up) == "range" and len(me.up.args) == 3 and me.up.args[2] is me
                one = isinstance(me.up, (ast.BinOp, ast.AugAssign)) and v == 1        # x + 1 and x += 1 have their own changes
                if not step and not one:
                    for new in (v + 1, v - 1):
                        put("init" if start else "num", *s.span(me), str(new), _whole(me))
                    if start and v == 0:
                        put("init", *s.span(me), 'float("-inf")', _whole(me))
        elif isinstance(n, ast.Call):
            c = callee(n)
            if c in ("min", "max", "any", "all", "bisect_left", "bisect_right"):
                put("bound" if "bisect" in c else "minmax", *s.span(n.func), {"min": "max", "max": "min", "any": "all", "all": "any", "bisect_left": "bisect_right", "bisect_right": "bisect_left"}[c], n)
            if c in ("float",) and n.args and isinstance(n.args[0], ast.Constant) and "inf" in str(n.args[0].value):
                put("init", *s.span(n.args[0]), '"inf"' if "-" in str(n.args[0].value) else '"-inf"', n)
            if c == "range":
                for a in n.args[:2]:
                    if isinstance(a, (ast.Name, ast.Call)):
                        b = s.span(a)[1]
                        put("off1", b, b, " - 1", n)
                        put("off1", b, b, " + 1", n)
                if len(n.args) == 1:
                    a = s.span(n.args[0])[0]
                    put("num", a, a, "1, ", n)
            if c == ".popleft":
                a, b = s.span(n.func.value)[1], s.span(n)[1]
                put("ends", a, b, ".pop()", n)
            if c == ".pop" and not n.args:
                a, b = s.span(n.func.value)[1], s.span(n)[1]
                put("ends", a, b, ".popleft()" if "deque" in C else ".pop(0)", n)
            if c in ("sorted", ".sort"):
                rev = next((k for k in n.keywords if k.arg == "reverse"), None)
                end = s.span(n)[1] - 1
                if rev:
                    a = s.at(rev.lineno, rev.col_offset)
                    put("reverse", C.rfind(",", 0, a) if n.args or len(n.keywords) > 1 else a, s.span(rev)[1], "", n)
                else:
                    put("reverse", end, end, (", " if n.args or n.keywords else "") + "reverse=True", n)
                if c == "sorted" and n.args:
                    put("sort", *s.span(n), s.code[slice(*s.span(n.args[0]))], n)
            if c in (".append", ".add") and len(n.args) == 1:
                a = n.args[0]
                if isinstance(a, ast.Subscript) and isinstance(a.slice, ast.Slice) and not (a.slice.lower or a.slice.upper or a.slice.step):
                    put("copy", *s.span(a), s.text(a.value), n)
                elif callee(a) == "list" and a.args and isinstance(a.args[0], ast.Name):
                    put("copy", *s.span(a), s.text(a.args[0]), n)
                elif isinstance(a, ast.Name) and "pop" in C:
                    put("copy", *s.span(a), a.id + "[:]", n)
            if c == "heappush" and len(n.args) == 2 and isinstance(n.args[1], (ast.Name, ast.Tuple)):
                a = n.args[1].elts[0] if isinstance(n.args[1], ast.Tuple) and n.args[1].elts else n.args[1]
                if isinstance(a, ast.Name):
                    put("neg", s.span(a)[0], s.span(a)[0], "-", n)
        elif isinstance(n, ast.UnaryOp):
            a, b = s.span(n)[0], s.span(n.operand)[0]
            if isinstance(n.op, ast.Not):
                put("equal", a, b, "", n)
            elif isinstance(n.op, ast.USub) and not isinstance(n.operand, ast.Constant):
                put("neg", a, b, "", _whole(n))
        elif isinstance(n, ast.Attribute):
            a, b = s.span(n.value)[1], s.span(n)[1]
            if n.attr in ("left", "right"):
                put("child", a, b, ".right" if n.attr == "left" else ".left", _whole(n))
            if n.attr == "next" and isinstance(n.ctx, ast.Load):
                put("next", a, b, "", _whole(n))
                put("next", b, b, ".next", _whole(n))
        elif isinstance(n, ast.Name):
            f = up(n, ast.FunctionDef, ast.AsyncFunctionDef)
            for p in PAIRS if f is not None else []:
                if n.id in p:
                    other = p[1 - p.index(n.id)]
                    if other in names[id(f)] and n.id in names[id(f)] and not (isinstance(n.ctx, ast.Store) and isinstance(n.up, (ast.Tuple, ast.For))):
                        put("var", *s.span(n), other, _whole(n))
            if isinstance(n.ctx, ast.Load) and isinstance(n.up, (ast.Assign, ast.Return)) and loops(n.up) and isinstance(up(n, ast.While), ast.While):
                b = s.span(n)[1]                 # l = mid  ->  l = mid + 1
                put("off1", b, b, " + 1", n.up)
                put("off1", b, b, " - 1", n.up)
        elif isinstance(n, (ast.While, ast.If)) and not n.orelse:
            a, kw = s.span(n)[0], "while" if isinstance(n, ast.While) else "if"
            if C.startswith(kw, a):
                new = "if" if kw == "while" else "while"
                head = s.text(n.test)
                add("whileif", n.lineno, C[:a] + new + C[a + len(kw):], f"{kw} {head}:", f"{new} {head}:")
        elif isinstance(n, (ast.Break, ast.Continue)):
            put("brk", *s.span(n), "continue" if isinstance(n, ast.Break) else "break", n)
        if isinstance(n, ast.Return) and isinstance(n.value, (ast.Name, ast.BinOp, ast.Subscript)) and not loops(n):
            b = s.span(n)[1]
            for x in (" - 1", " + 1"):
                put("off1", b, b, x, n)
        _line_edits(s, n, add)
    if fix:
        _repairs(s, add, put)
    out.sort(key=lambda e: (e.line, RANK.index(e.id)))
    return out


def _repairs(s, add, put):
    """Things people forget: moving a pointer, sorting, `not`, `elif`, the last item."""
    L = s.lines
    indent = lambda ln: len(L[ln - 1]) - len(L[ln - 1].lstrip())      # noqa: E731

    def insert(after, pad, text, where):
        add("add", after + 1, "\n".join(L[:after] + [" " * pad + text] + L[after:]), where, text)

    for n in ast.walk(s.tree):
        if isinstance(n, (ast.If, ast.While)) and isinstance(n.test, (ast.Name, ast.Attribute, ast.Call)):
            put("equal", s.span(n.test)[0], s.span(n.test)[0], "not ", n.test)
        if isinstance(n, (ast.If, ast.While)):       # stack[-1] on an empty stack
            for q in ast.walk(n.test):
                x = q.func.value if callee(q) in (".pop", ".popleft") else q.value if isinstance(q, ast.Subscript) and s.text(q.slice) in ("-1", "0") else None
                if isinstance(x, (ast.Name, ast.Attribute)) and not re.search(r"\b" + re.escape(s.text(x)) + r"\b(?!\[|\.)", s.text(n.test)):
                    a, b = s.span(n.test)
                    old = s.code[a:b]
                    new = f"{s.text(x)} and " + (f"({old})" if isinstance(n.test, ast.BoolOp) and isinstance(n.test.op, ast.Or) else old)
                    put("cond", a, b, new, n.test)
                    put("cond", a, b, f"not {s.text(x)} or " + old, n.test)
        if callee(n) == "len" and n.args and isinstance(n.args[0], ast.Name) and re.search(rf"\b{n.args[0].id}\[[^\]]+\]\[", s.code):
            b = s.span(n.args[0])[1]
            put("var", b, b, "[0]", _whole(n))
        if is_int(n) and isinstance(n.up, (ast.Assign, ast.Tuple)) and not loops(n):
            for v in ('float("inf")', "None") if n.value == 0 else ():
                put("init", *s.span(n), v, _whole(n))
        if isinstance(n, ast.If):
            head = L[n.lineno - 1].lstrip()
            i = s.start[n.lineno - 1] + indent(n.lineno)
            body = next((b for b in (getattr(n.up, "body", []), getattr(n.up, "orelse", [])) if n in b), [])
            k = body.index(n) if body else 0
            if head.startswith("elif"):
                add("elif", n.lineno, s.code[:i] + s.code[i + 2:], head, head[2:])
            elif head.startswith("if") and k and isinstance(body[k - 1], ast.If) and not body[k - 1].orelse:
                add("elif", n.lineno, s.code[:i] + "el" + s.code[i:], head, "el" + head)
        if isinstance(n, ast.Assign):
            whole = [n.value] if not isinstance(n.value, ast.Tuple) else n.value.elts
            for v in whole:
                b = s.span(v)[1]
                if callee(v) == "len":
                    put("off1", b, b, " - 1", n)
                elif isinstance(v, ast.Name) and not loops(n) or isinstance(v, ast.Name) and isinstance(n.value, ast.Tuple):
                    put("off1", b, b, " + 1", n)
                    put("off1", b, b, " - 1", n)
            if isinstance(n.targets[0], (ast.Name, ast.Subscript)) and loops(n) and isinstance(n.value, (ast.Constant, ast.Name)) and not isinstance(getattr(n.value, "value", None), (str, bool)):
                a = s.span(n.targets[0])[1]
                for op in ("+=", "-="):
                    put("aug", a, s.span(n.value)[0], f" {op} ", n)
        if isinstance(n, ast.Return) and isinstance(n.value, ast.Subscript) and isinstance(n.value.value, ast.Name) and isinstance(n.value.slice, ast.UnaryOp):
            put("minmax", *s.span(n.value), f"max({n.value.value.id})", n)
            put("minmax", *s.span(n.value), f"min({n.value.value.id})", n)
        if isinstance(n, ast.Call):
            for a in n.args:
                if isinstance(a, ast.Name) and callee(n) not in ("len", "range", "print"):
                    put("neg", s.span(a)[0], s.span(a)[0], "-", n)
        if isinstance(n, LOOPS):
            test = names_in(n.test) if isinstance(n, ast.While) else set()
            index = {x for q in ast.walk(n) if isinstance(q, ast.Subscript) for x in names_in(q.slice)}
            names = [x for x in sorted((test | index) & {t for f in functions(s) for t in names_in(f, ast.Store)}) if not isinstance(n, ast.For) or x not in names_in(n.target)]
            blocks = [b for q in ast.walk(n) for b in (getattr(q, "body", None), getattr(q, "orelse", None)) if isinstance(b, list) and b and isinstance(b[0], ast.stmt)]
            for b in blocks:
                end, pad = b[-1], indent(b[0].lineno)
                top = getattr(b[0].up, "pattern", b[0].up).lineno       # a `case` only knows the line of its pattern
                if b[0].lineno == top or isinstance(end, (ast.Return, ast.Break, ast.Continue)):
                    continue
                where = f"the end of `{L[top - 1].strip()}`" if b is not getattr(b[0].up, "orelse", None) else "the end of the `else` part"
                for x in names[:6]:
                    for t in (f"{x} += 1", f"{x} -= 1", f"{x} = {x}.next"):
                        if not any(isinstance(q, (ast.AugAssign, ast.Assign)) and s.text(q) == t for q in b):
                            insert(end.end_lineno, pad, t, where)
    for f in functions(s):
        if up(f, *FUNCS) is None and f.body[0].lineno != f.lineno:
            env = kinds(f)
            for a in f.args.args:
                if env.get(a.arg) == "list" and f"{a.arg}.sort(" not in s.code:
                    insert(f.body[0].lineno - 1, indent(f.body[0].lineno), f"{a.arg}.sort()", "the start")


def _whole(n):
    """The surrounding expression worth quoting: `dp[i - 1]` instead of `i - 1`."""
    while isinstance(n.up, (ast.Subscript, ast.BinOp, ast.UnaryOp, ast.Compare, ast.Attribute)) or (isinstance(n.up, ast.Call) and len(ast.unparse(n.up)) < 34) or \
            (isinstance(n.up, (ast.Assign, ast.AugAssign, ast.Return, ast.Tuple)) and len(ast.unparse(n.up)) < 40):
        n = n.up
    return n


def _line_edits(s, n, add):
    """Swap, drop or re-indent whole statements."""
    L = s.lines
    for field in ("body", "orelse"):
        body = getattr(n, field, None)
        if not isinstance(body, list) or not body or not isinstance(body[0], ast.stmt) or isinstance(n, (ast.Module, ast.ClassDef)):
            continue
        rows = [(st.lineno - 1, st.end_lineno) for st in body]
        if any(a < b0 for (_, b0), (a, _) in zip(rows, rows[1:])) or "def" in L[rows[0][0]] and not isinstance(body[0], FUNCS):
            continue                            # two statements on one line
        first = [L[a].strip() for a, _ in rows]
        if getattr(n, "pattern", n).lineno - 1 == rows[0][0]:       # a `case` only knows the line of its pattern
            continue                            # if x: return
        pad = len(L[rows[0][0]]) - len(L[rows[0][0]].lstrip())
        for i, st in enumerate(body):
            a, b = rows[i]
            if i + 1 < len(body) and (isinstance(st, SIMPLE) or isinstance(body[i + 1], SIMPLE)) and not isinstance(st, (ast.Return,) + FUNCS) and not isinstance(body[i + 1], (ast.Return,) + FUNCS):
                c, d = rows[i + 1]
                if not (isinstance(st, ast.Expr) and isinstance(st.value, ast.Constant)):
                    add("order", st.lineno, "\n".join(L[:a] + L[c:d] + L[b:c] + L[a:b] + L[d:]), first[i], first[i + 1])
            if isinstance(st, SIMPLE) and not (isinstance(st, ast.Expr) and isinstance(st.value, ast.Constant)):
                add("drop", st.lineno, "\n".join(L[:a] + ([" " * pad + "pass"] if len(body) == 1 else []) + L[b:]), first[i], "")
            if isinstance(st, ast.If) and not st.orelse and len(st.body) == 1 and isinstance(st.body[0], (ast.Continue, ast.Return, ast.Break)) and len(body) > 1:
                add("guard", st.lineno, "\n".join(L[:a] + L[b:]), first[i], "")
            # the last line of a block, moved out of it
            if i == len(body) - 1 and i > 0 and isinstance(n, LOOPS + (ast.If,)) and isinstance(st, SIMPLE + (ast.Return,)) and field == ("orelse" if getattr(n, "orelse", None) else "body"):
                out = len(L[n.lineno - 1]) - len(L[n.lineno - 1].lstrip())
                add("indent", st.lineno, "\n".join(L[:a] + [" " * out + x[pad:] for x in L[a:b]] + L[b:]), first[i], "out")
            # the line after a block, moved into it
            if i > 0 and isinstance(st, SIMPLE + (ast.Return,)) and isinstance(body[i - 1], LOOPS + (ast.If,)):
                prev = (body[i - 1].orelse or body[i - 1].body)[-1]
                deep = len(L[prev.lineno - 1]) - len(L[prev.lineno - 1].lstrip()) if prev.lineno != body[i - 1].lineno else 0
                if deep > pad and not isinstance(prev, (ast.Return, ast.Continue, ast.Break)):
                    add("indent", st.lineno, "\n".join(L[:a] + [" " * deep + x[pad:] for x in L[a:b]] + L[b:]), first[i], "in" if isinstance(body[i - 1], LOOPS) else "in-if")


# what the new version does differently, in one half-sentence
def explain(e):
    o, n = e.old, e.new
    more = (n.count("=") > o.count("=")) if e.id == "bound" and "bisect" not in o else None
    return {
        "bound": ("equal values now count too" if more else "equal values are now left out") if more is not None else "equal values now end up on the other side",
        "dir": "the comparison now points the other way", "equal": "the test is now the wrong way round",
        "andor": "one true part is now enough" if o.count(" and ") > n.count(" and ") else "all parts must be true now",
        "cond": "one of the checks is gone", "sign": "it now goes in the wrong direction", "aug": "the old value is thrown away every time",
        "mod": "it keeps the wrong part of the division", "intdiv": "it now drops the decimals", "bits": "a different bit operation",
        "num": "that is one off", "off1": "that is one off", "init": "the start value is wrong", "flag": "that answer is turned round",
        "minmax": {"min": "it now keeps the largest", "max": "it now keeps the smallest", "any": "now every one must fit", "all": "now a single one is enough"}.get(re.sub(r".*?\b(min|max|any|all)\(.*", r"\1", o), "it keeps the wrong one") if e.id == "minmax" else "",
        "ends": "it takes from the other end", "child": "it goes to the other child", "var": "that is the wrong variable", "next": "it moves a different number of steps",
        "whileif": "it now happens at most once" if o.startswith("while") else "it now repeats", "brk": "the loop now goes on" if o == "break" else "the loop now stops completely",
        "order": f"`{n}` now runs first", "drop": "that step never happens", "guard": "that case is no longer caught",
        "indent": {"in": "it now runs inside the loop, in every round", "in-if": "it now only runs inside the `if`", "out": "it now runs after the block instead of inside it"}.get(n, ""),
        "copy": "every saved answer is now the same list, and that list keeps changing", "sort": "the items are no longer in order", "reverse": "the order is now the other way round",
        "neg": "the sign is now the wrong way round",
    }[e.id]


def describe_edit(e, fix=False):
    """'`l < r` became `l <= r`: equal values now count too' (or, for a fix: 'change `l < r` to `l <= r`')"""
    o, n = e.old, e.new
    if fix:
        return {"order": f"put `{n}` before `{o}`", "drop": f"take out `{o}`", "guard": f"take out the check `{o}`",
                "indent": f"move `{o}` " + {"in": "into the loop", "in-if": "into the `if`", "out": "out of the block"}.get(n, ""), "add": f"add the line `{n}` at {o}"}.get(e.id, f"change `{o}` to `{n}`")
    if e.id == "order":
        return f"`{o}` and `{n}` swapped places: {explain(e)}"
    if e.id in ("drop", "guard"):
        return f"the line `{o}` is missing: {explain(e)}"
    if e.id == "indent":
        return f"`{o}` has the wrong indentation: {explain(e)}"
    return f"`{o}` became `{n}`: {explain(e)}"


# ---------------------------------------------------------------------------
# Running changed copies safely
# ---------------------------------------------------------------------------
class TooLong(BaseException):
    pass


def limited(ns, sig, args, limit):
    """Run one test, but give up after `limit` lines (a changed copy may never stop)."""
    left = limit

    def tick(frame, event, arg):
        nonlocal left
        if frame.f_code.co_filename != H.FILE:
            return None
        if event == "line":
            left -= 1
            if left < 0:
                raise TooLong
        return tick
    old = sys.gettrace()
    sys.settrace(tick)
    try:
        return {"out": H.call(ns, sig, args), "lines": limit - left}
    except TooLong:
        return {"endless": True}
    except BaseException as e:  # noqa: B902
        return {"err": H.describe(e)}
    finally:
        sys.settrace(old)


def good(r, want, how, args):
    return "out" in r and H.same(r["out"], want, how, args)


def random_tests(gen, ref_ns, sig, runs):
    seen, out = set(), []
    for seed in range(runs if gen else 0):
        a = H.generate(gen, seed)
        k = json.dumps(a)
        if a is not None and k not in seen:
            seen.add(k)
            out.append((len(k), a))
    out.sort(key=lambda x: x[0])
    return [(a, H.call(ref_ns, sig, a)) for _, a in out]


def find_fix(code, sig, how, ref, ex, edge, gen=None, fail=None, tell=None, seconds=7):
    """One small change that makes this code pass every test, or None."""
    sig = H.parse_sig(sig) if isinstance(sig, str) else sig
    tell = tell or (lambda d: None)
    ref_ns = H.load(ref)
    tests = [(e["args"], e["out"]) for e in list(ex) + list(edge)]
    more = random_tests(gen, ref_ns, sig, 90)
    limit = 2500 + 12 * max(limited(ref_ns, sig, a, 10 ** 6).get("lines", 0) for a, _ in tests + more[-3:])
    first = [(fail["args"], fail["want"])] if fail else []
    todo = sorted(edits(code, True), key=lambda e: RANK.index(e.id))
    t0 = time.perf_counter()
    for i, e in enumerate(todo):
        if time.perf_counter() - t0 > seconds:
            break
        if e.id in ("drop", "guard", "cond") and len(e.old) > 60:
            continue
        tell({"stage": "fix", "done": i, "of": len(todo)})
        try:
            ns = H.load(e.code)
            H.entry(ns, sig)
        except BaseException:  # noqa: B902
            continue
        if all(good(limited(ns, sig, a, limit), w, how, a) for a, w in first + tests + more):
            at, a, b = _changed(code, e.code)
            return {"id": e.id, "line": e.line, "old": e.old, "new": e.new, "what": describe_edit(e, True), "code": e.code, "at": at, "before": "\n".join(a), "after": "\n".join(b), "tried": i + 1}
    return None


def _changed(old, new):
    """The lines that differ: (where, before, after)."""
    a, b = old.split("\n"), new.split("\n")
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    j = 0
    while j < min(len(a), len(b)) - i and a[-1 - j] == b[-1 - j]:
        j += 1
    return i, a[i:len(a) - j], b[i:len(b) - j]


LOVE = {"order": 5, "copy": 6, "whileif": 5, "init": 4, "bound": 5, "off1": 4, "indent": 4, "guard": 4, "drop": 4, "minmax": 3, "sort": 3, "ends": 3, "andor": 3, "cond": 4, "num": 2, "aug": 2,
        "reverse": 2, "child": 2, "var": 3, "next": 3, "neg": 3, "sign": 2, "mod": 1, "equal": 1, "flag": 1, "brk": 2, "dir": 1, "intdiv": 1, "bits": 1}


def find_bugs(code, sig, how, ex, edge, gen, want=5, fine=None):
    """Up to `want` puzzles: a small change to a right solution that breaks at least one test."""
    sig = H.parse_sig(sig) if isinstance(sig, str) else sig
    ref_ns = H.load(code)
    known = [(e["args"], e["out"], f"Example {i + 1}", True) for i, e in enumerate(ex)] + [(e["args"], e["out"], e["label"], False) for e in edge]
    known += [(a, w, "", False) for a, w in random_tests(gen, ref_ns, sig, 150)]
    limit = 4000 + 15 * max(limited(ref_ns, sig, a, 10 ** 6).get("lines", 0) for a, *_ in known)
    found = []
    for e in edits(code):
        try:
            ns = H.load(e.code)
            H.entry(ns, sig)
        except BaseException:  # noqa: B902
            continue
        for a, w, label, is_ex in known:
            r = limited(ns, sig, a, limit)
            if good(r, w, how, a):
                continue
            err = r.get("err", {}).get("type")
            if err in ("NameError", "UnboundLocalError", "TypeError", "SyntaxError") or (fine and e.id not in fine):
                break
            if e.id == "var" and re.search(r"\b(\w+)\b(?: [-<>]=? | is | == )\1\b(?!\.|\[)", e.new):
                break
            score = LOVE[e.id] - (4 if e.old.startswith(("if ", "return ")) and e.id in ("whileif", "off1") else 0) + (0 if is_ex else 3) + (1 if "out" in r else 0) + (1 if label else 0) - (2 if err == "AttributeError" and is_ex else 0)
            found.append((score, e, a, w, r, label, not is_ex))
            break
    found.sort(key=lambda x: (-x[0], x[1].line))
    out, ids, lines = [], {}, {}
    for score, e, a, w, r, label, subtle in found:
        if ids.get(e.id, 0) >= 1 or lines.get(e.line, 0) >= 2:
            continue
        ids[e.id], lines[e.line] = ids.get(e.id, 0) + 1, lines.get(e.line, 0) + 1
        at, old, new = _changed(code, e.code)
        out.append({"id": e.id, "at": at, "cut": len(old), "put": new, "line": e.line, "old": e.old, "new": e.new, "what": describe_edit(e), "args": a, "want": w,
                    **({"got": r["out"]} if "out" in r else {"endless": True} if "endless" in r else {"err": r["err"]["type"]}), **({"label": label} if label else {}), **({"subtle": True} if subtle else {})})
        if len(out) == want:
            break
    return out


def plant(code, bug):
    """The solution with the bug in it (coach.js does the same)."""
    lines = code.split("\n")
    return "\n".join(lines[:bug["at"]] + bug["put"] + lines[bug["at"] + bug["cut"]:])


# ---------------------------------------------------------------------------
# Fill in the blanks
# ---------------------------------------------------------------------------
def skeleton(code, most=9):
    """The code with its decisions replaced by ___ ."""
    s = Src(code)
    spots = []

    def blank(n, weight):
        a, b = s.span(n)
        if s.code[a:b] != "___":
            spots.append((weight, a, b))

    def plain(n):
        return isinstance(n, (ast.Constant, ast.Name)) or (isinstance(n, (ast.List, ast.Dict, ast.Set, ast.Tuple)) and all(plain(x) for x in ast.iter_child_nodes(n) if isinstance(x, ast.expr))) or \
            (isinstance(n, ast.UnaryOp) and plain(n.operand))

    def easy(n):
        return plain(n) or callee(n) in ("len", "set", "dict", "list", "deque", "Counter", "defaultdict", "float", "ListNode", "range")

    for n in ast.walk(s.tree):
        inside = bool(loops(n)) if isinstance(n, ast.stmt) else False
        if isinstance(n, (ast.If, ast.While)) and not isinstance(n.test, ast.Constant):
            blank(n.test, 9 if isinstance(n, ast.If) else 8)
        elif isinstance(n, ast.Assign):
            rec = isinstance(n.value, ast.Call) and callee(n.value).lstrip(".") in {f.name for f in functions(s)}
            if not easy(n.value) or (inside and isinstance(n.value, ast.Name) and not isinstance(n.targets[0], ast.Tuple)):
                blank(n.value, 7 if inside or rec else 5)
            elif inside and isinstance(n.targets[0], ast.Subscript) and not isinstance(n.targets[0].slice, ast.Slice):
                blank(n.value, 6)
        elif isinstance(n, ast.AugAssign) and not isinstance(n.value, ast.Constant):
            blank(n.value, 6)
        elif isinstance(n, ast.Return) and n.value is not None and not isinstance(n.value, (ast.Constant, ast.Name)):
            blank(n.value, 7)
        elif isinstance(n, ast.Expr) and isinstance(n.value, ast.Call) and n.value.args:
            blank(n.value.args[-1], 6 if callee(n.value) != "print" else 0)
    # outer spots win over the ones inside them; keep the most telling ones
    spots.sort(key=lambda x: (x[1], -x[2]))
    top, end = [], -1
    for w, a, b in spots:
        if a >= end:
            top.append((w, a, b))
            end = b
    keep = sorted(sorted(top, key=lambda x: (-x[0], x[1]))[:most], key=lambda x: -x[1])
    out = s.code
    for _, a, b in keep:
        out = out[:a] + "___" + out[b:]
    return out if keep else ""


# ---------------------------------------------------------------------------
# The code in plain English
# ---------------------------------------------------------------------------
WORDS = {ast.Eq: "equals", ast.NotEq: "is different from", ast.Lt: "is less than", ast.LtE: "is at most", ast.Gt: "is more than", ast.GtE: "is at least", ast.In: "is in", ast.NotIn: "isn't in", ast.Is: "is", ast.IsNot: "isn't"}
CHECKS = {".isalnum": "is a letter or digit", ".isdigit": "is a digit", ".isalpha": "is a letter", ".isspace": "is a space", ".isupper": "is a capital letter", ".islower": "is a small letter"}
FULL = ("list", "dict", "set", "deque", "str")


class Reader:
    def __init__(self, code, sig=None):
        self.s, self.out, self.sig = Src(code), [], sig
        self.fn = None

    def t(self, n):
        return "`" + self.s.text(n) + "`"

    def add(self, deep, text, node):
        self.out.append({"n": deep, "line": node.lineno, "t": text})

    def test(self, n, no=False):
        """A condition as words."""
        t, env = self.t, self.env
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            return self.test(n.operand, not no)
        if isinstance(n, ast.BoolOp):
            both = isinstance(n.op, ast.And) != no
            if not no and isinstance(n.op, ast.Or) and not any(isinstance(v, (ast.Compare, ast.BoolOp, ast.UnaryOp)) or kind_of(v, env) in FULL + ("node", "int") for v in n.values):
                return f"one of {', '.join(t(v) for v in n.values)} is there"
            return (" and " if both else " or ").join(("(" + self.test(v, no) + ")") if isinstance(v, ast.BoolOp) and v.op.__class__ is not n.op.__class__ else self.test(v, no) for v in n.values)
        if isinstance(n, ast.Compare):
            if len(n.ops) == 2 and isinstance(n.ops[0], ast.LtE) and isinstance(n.ops[1], ast.Lt) and not no:
                return f"{t(n.comparators[0])} is between {t(n.left)} and {t(n.comparators[1])} (without {t(n.comparators[1])} itself)"
            if len(n.ops) > 1:
                return f"{t(n)} is {'false' if no else 'true'}"
            op = type(n.ops[0])
            if no:
                op = {ast.Eq: ast.NotEq, ast.NotEq: ast.Eq, ast.Lt: ast.GtE, ast.GtE: ast.Lt, ast.Gt: ast.LtE, ast.LtE: ast.Gt, ast.In: ast.NotIn, ast.NotIn: ast.In, ast.Is: ast.IsNot, ast.IsNot: ast.Is}[op]
            r = n.comparators[0]
            if isinstance(r, ast.Constant) and r.value is None:
                return f"{t(n.left)} is {'missing (None)' if op in (ast.Is, ast.Eq) else 'there (not None)'}"
            if isinstance(n.left, ast.BinOp) and isinstance(n.left.op, ast.Mod) and is_int(n.left.right) and is_int(r, 0) and op in (ast.Eq, ast.NotEq):
                k = n.left.right.value
                return f"{t(n.left.left)} is {('even' if op is ast.Eq else 'odd') if k == 2 else ('' if op is ast.Eq else 'not ') + 'a multiple of ' + str(k)}"
            return f"{t(n.left)} {WORDS[op]} {t(r)}"
        if isinstance(n, ast.Call):
            c = callee(n)
            if c in CHECKS:
                w = CHECKS[c]
                return f"{t(n.func.value)} {w.replace('is ', 'isn’t ', 1) if no else w}"
            return f"{t(n)} says {'no' if no else 'yes'}"
        k = kind_of(n, env)
        if k in FULL:
            return f"{t(n)} is empty" if no else f"{t(n)} isn't empty"
        if k == "node":
            return f"{t(n)} is missing (None)" if no else f"there is a node at {t(n)}"
        if k == "int":
            return f"{t(n)} is 0" if no else f"{t(n)} isn't 0"
        return f"{t(n)} is false or empty" if no else f"{t(n)} is true"

    def value(self, v, inline=False):
        """What gets stored, as words."""
        t = self.t
        if isinstance(v, ast.List) and not v.elts:
            return "an empty list"
        if isinstance(v, ast.Dict) and not v.keys or callee(v) == "dict" and not v.args:
            return "an empty dict"
        c = callee(v)
        if c == "set" and not v.args:
            return "an empty set"
        if c == "set":
            return f"the different values in {t(v.args[0])} (a set)"
        if c == "Counter" and v.args:
            return f"how often each value appears in {t(v.args[0])}"
        if c == "defaultdict":
            return f"a dict that gives every new key {'an empty list' if v.args and self.s.text(v.args[0]) == 'list' else 'an empty set' if v.args and self.s.text(v.args[0]) == 'set' else '0' if v.args and self.s.text(v.args[0]) == 'int' else 'a default'}"
        if c == "deque":
            return f"a queue holding {t(v.args[0])}" if v.args and not (isinstance(v.args[0], ast.List) and not v.args[0].elts) else "an empty queue"
        if c == "sorted" and v.args:
            return f"{t(v.args[0])} in sorted order" + (", largest first" if any(k.arg == "reverse" for k in v.keywords) else "")
        if c == "float" and v.args and isinstance(v.args[0], ast.Constant) and "inf" in str(v.args[0].value):
            return "minus infinity (smaller than anything)" if "-" in str(v.args[0].value) else "infinity (bigger than anything)"
        if c in ("min", "max") and len(v.args) >= 2:
            return f"the {'smaller' if c == 'min' else 'larger'} of " + " and ".join(t(a) for a in v.args) if len(v.args) == 2 else f"the {'smallest' if c == 'min' else 'largest'} of " + ", ".join(t(a) for a in v.args)
        if c in ("min", "max") and len(v.args) == 1 and not v.keywords:
            return f"the {'smallest' if c == 'min' else 'largest'} value in {t(v.args[0])}"
        if c == "sum" and len(v.args) == 1 and isinstance(v.args[0], ast.Name):
            return f"the sum of {t(v.args[0])}"
        if c == "len" and v.args:
            return f"the length of {t(v.args[0])}"
        if c == ".pop" and not v.args:
            return f"the last item, taken off {t(v.func.value)}"
        if c == ".popleft":
            return f"the first item, taken out of {t(v.func.value)}"
        if c == "heappop":
            return f"the smallest item, taken out of the heap {t(v.args[0])}"
        if c == ".get" and len(v.args) == 2:
            return f"what {t(v.func.value)} has for {t(v.args[0])} (or {t(v.args[1])} if there is nothing)"
        if self.fn and c.lstrip(".") in self.names and c.lstrip(".") != "":
            return f"the answer of {t(v)}" + (" (the same function, called again)" if c.lstrip(".") == self.fn.name else "")
        if isinstance(v, ast.BinOp) and isinstance(v.op, ast.FloorDiv) and is_int(v.right, 2) and isinstance(v.left, ast.BinOp):
            return f"the middle: {t(v)}"
        if isinstance(v, ast.IfExp):
            return f"{self.value(v.body)} if {self.test(v.test)}, otherwise {self.value(v.orelse)}"
        if isinstance(v, (ast.Compare, ast.UnaryOp)) and not isinstance(getattr(v, "operand", None), (ast.Constant, ast.Name, ast.Call)) or isinstance(v, ast.UnaryOp) and isinstance(v.op, ast.Not) or \
                isinstance(v, ast.BoolOp) and all(isinstance(x, (ast.Compare, ast.BoolOp)) or isinstance(x, ast.UnaryOp) and isinstance(x.op, ast.Not) for x in v.values):
            return t(v) if isinstance(v, ast.UnaryOp) and not isinstance(v.op, ast.Not) else f"`True` if {self.test(v)}, otherwise `False`"
        if isinstance(v, ast.BoolOp) and isinstance(v.op, ast.Or) and len(v.values) == 2 and not any(isinstance(x, (ast.Compare, ast.Call)) for x in v.values):
            return f"{t(v.values[0])}, or {t(v.values[1])} if that is empty"
        if c == "ListNode" and not v.args or c == "TreeNode" and not v.args:
            return "a new node"
        if isinstance(v, ast.ListComp) and len(v.generators) == 1 and isinstance(v.generators[0].target, ast.Name) and v.generators[0].target.id == "_" and callee(v.generators[0].iter) == "range" and len(v.generators[0].iter.args) == 1:
            return f"a list with {t(v.generators[0].iter.args[0])} times {t(v.elt)} (each one new)"
        if isinstance(v, (ast.ListComp, ast.SetComp, ast.GeneratorExp)) and len(v.generators) == 1:
            g = v.generators[0]
            return f"a {'set' if isinstance(v, ast.SetComp) else 'list'} of {t(v.elt)} for each {t(g.target)} in {t(g.iter)}" + ("".join(f" where {self.test(c)}" for c in g.ifs))
        if isinstance(v, ast.BinOp) and isinstance(v.op, ast.Mult) and isinstance(v.left, ast.List) and len(v.left.elts) == 1:
            return f"a list with {t(v.right)} times {t(v.left.elts[0])}"
        if isinstance(v, ast.Subscript) and isinstance(v.slice, ast.Slice) and not (v.slice.lower or v.slice.upper):
            return f"{t(v.value)} backwards" if v.slice.step else f"a copy of {t(v.value)}"
        if isinstance(v, ast.Constant) and v.value is None:
            return "nothing (None)"
        return t(v)

    def loop(self, n):
        t, it, x = self.t, n.iter, n.target
        c = callee(it)
        if c == "range":
            a = it.args
            lo, hi, st = ("0", a[0], None) if len(a) == 1 else (self.s.text(a[0]), a[1], a[2] if len(a) == 3 else None)
            step = -1 if st is not None and self.s.text(st) == "-1" else 1 if st is None else 0
            if isinstance(x, ast.Name) and x.id == "_":
                return f"Repeat {t(hi)} times:"
            if step == 0:
                return f"Count {t(x)} from `{lo}` towards {t(hi)} in steps of {t(st)}:"
            if step > 0 and is_int(hi):
                last = f"`{hi.value - 1}`"
            elif step > 0 and isinstance(hi, ast.BinOp) and isinstance(hi.op, ast.Add) and is_int(hi.right, 1):
                last = t(hi.left)
            elif step > 0 and callee(hi) == "len" and isinstance(hi.args[0], ast.Name):
                last = f"the last position of {t(hi.args[0])}"
            else:
                down = step < 0 and isinstance(hi, ast.BinOp) and isinstance(hi.op, ast.Sub) and is_int(hi.right, 1)
                last = "`0`" if step < 0 and self.s.text(hi) == "-1" else t(hi.left) if down else f"just {'before' if step > 0 else 'above'} {t(hi)}"
            return f"Count {t(x)} {'up' if step > 0 else 'down'} from `{lo}` to {last}:"
        if c == "enumerate" and isinstance(x, ast.Tuple) and len(x.elts) == 2:
            return f"Go through {t(it.args[0])}: {t(x.elts[0])} is the position, {t(x.elts[1])} the value:"
        if c == "zip" and isinstance(x, ast.Tuple):
            return f"Walk through {' and '.join(t(a) for a in it.args)} side by side, as {' and '.join(t(e) for e in x.elts)}:"
        if c == ".items" and isinstance(x, ast.Tuple) and len(x.elts) == 2:
            return f"For each key {t(x.elts[0])} and its value {t(x.elts[1])} in {t(it.func.value)}:"
        if c == "reversed":
            return f"Go through {t(it.args[0])} from the back, one {t(x)} at a time:"
        k = kind_of(it, self.env)
        what = f"one {'pair' if len(x.elts) == 2 else 'group'} {t(x)}" if isinstance(x, ast.Tuple) else f"one {t(x)}"
        return f"Go through {'the letters of ' if k == 'str' else ''}{t(it)}, {what} at a time:"

    def block(self, body, deep):
        for st in body:
            self.stmt(st, deep)

    def stmt(self, n, d):
        t = self.t
        if isinstance(n, FUNCS[:2]):
            outer, env = self.fn, self.env
            self.fn, self.env = n, kinds(n, env)
            args = ", ".join(a.arg for a in n.args.args if a.arg != "self")
            memo = any("cache" in self.s.text(x) for x in n.decorator_list)
            self.add(d, f"A helper `{n.name}({args})`" + (" that remembers its answers" if memo else "") + ":", n)
            self.block(n.body, d + 1)
            self.fn, self.env = outer, env
        elif isinstance(n, ast.For):
            self.add(d, self.loop(n), n)
            self.block(n.body, d + 1)
            if n.orelse:
                self.add(d, "If the loop ran to its end without `break`:", n.orelse[0])
                self.block(n.orelse, d + 1)
        elif isinstance(n, ast.While):
            self.add(d, "Repeat until something inside stops it:" if isinstance(n.test, ast.Constant) else f"As long as {self.test(n.test)}, repeat:", n)
            self.block(n.body, d + 1)
        elif isinstance(n, ast.If):
            word = "If"
            while True:
                self.add(d, f"{word} {self.test(n.test)}:", n)
                self.block(n.body, d + 1)
                if len(n.orelse) == 1 and isinstance(n.orelse[0], ast.If) and self.s.lines[n.orelse[0].lineno - 1].lstrip().startswith("elif"):
                    n, word = n.orelse[0], "Otherwise, if"
                    continue
                if n.orelse:
                    self.add(d, "Otherwise:", n.orelse[0])
                    self.block(n.orelse, d + 1)
                break
        elif isinstance(n, ast.Return):
            main = self.fn is self.main
            if n.value is None:
                self.add(d, "Stop here." if main else "Go back.", n)
            else:
                what = self.value(n.value)
                self.add(d, ("The answer is " if main else "Give back ") + (what.replace("the answer of ", "whatever ", 1) + " gives back" if main and what.startswith("the answer of ") else what) + ("." if not main or not d else ". Stop."), n)
        elif isinstance(n, ast.Assign):
            self.assign(n, d)
        elif isinstance(n, ast.AugAssign):
            x, v, o = t(n.target), n.value, type(n.op)
            self.add(d, f"Add {t(v)} to {x}." if o is ast.Add else f"Take {t(v)} away from {x}." if o is ast.Sub else f"{x} becomes `{self.s.text(n.target)} {OPS.get(o, '?')} {self.s.text(v)}`.", n)
        elif isinstance(n, ast.Expr):
            self.call(n.value, d)
        elif isinstance(n, ast.Break):
            self.add(d, "Leave the loop.", n)
        elif isinstance(n, ast.Continue):
            self.add(d, "Skip the rest and go to the next round.", n)
        elif isinstance(n, (ast.Pass, ast.Import, ast.ImportFrom, ast.Nonlocal, ast.Global)):
            if isinstance(n, ast.Nonlocal):
                self.add(d, f"`{', '.join(n.names)}` is the variable from outside this helper.", n)
        else:
            self.add(d, f"Run {t(n)[:90]}{'…`' if len(t(n)) > 90 else ''}.", n)

    def assign(self, n, d):
        t, x, v = self.t, n.targets[0], n.value
        if isinstance(x, ast.Tuple) and isinstance(v, ast.Tuple) and len(x.elts) == len(v.elts):
            a, b = [self.s.text(e) for e in x.elts], [self.s.text(e) for e in v.elts]
            if len(a) == 2 and a == b[::-1]:
                return self.add(d, f"Swap {t(x.elts[0])} and {t(x.elts[1])}.", n)
            return self.add(d, "Set " + ", ".join(f"{t(e)} to {self.value(w)}" for e, w in zip(x.elts, v.elts)) + (" (all at once)." if set(names_in(x)) & set(names_in(v)) else "."), n)
        if isinstance(x, ast.Subscript) and not isinstance(x.slice, ast.Slice):
            if kind_of(x.value, self.env) == "dict":
                return self.add(d, f"In {t(x.value)}, store {self.value(v)} under {t(x.slice)}.", n)
            return self.add(d, f"Put {self.value(v)} into {t(x)}.", n)
        if isinstance(x, ast.Attribute) and x.attr == "next":
            return self.add(d, f"Point the arrow of {t(x.value)} at {self.value(v)}.", n)
        if isinstance(x, ast.Attribute) and x.attr in ("left", "right"):
            return self.add(d, f"The {x.attr} child of {t(x.value)} is now {self.value(v)}.", n)
        if isinstance(x, ast.Name) and isinstance(v, ast.Attribute) and v.attr == "next" and self.s.text(v.value) == x.id:
            return self.add(d, f"Move {t(x)} one node on.", n)
        if isinstance(x, ast.Name) and self.s.text(v) == x.id + ".next.next":
            return self.add(d, f"Move {t(x)} two nodes on.", n)
        fresh = isinstance(v, (ast.List, ast.Dict, ast.Set)) or callee(v) in ("set", "dict", "defaultdict", "deque")
        self.add(d, ("Start with " if fresh and not loops(n) else "Set ") + (f"{self.value(v)}, called {t(x)}" if fresh and not loops(n) else f"{' and '.join(t(q) for q in n.targets)} to {self.value(v)}") + ".", n)

    def call(self, v, d):
        t, c = self.t, callee(v)
        if isinstance(v, ast.Constant):
            return
        text = f"Run {t(v)}."
        if c:
            obj = t(v.func.value) if isinstance(v.func, ast.Attribute) else ""
            a = v.args
            if c == ".append" and a:
                text = f"Add {self.value(a[0])} to the end of {obj}."
            elif c == ".add" and a:
                text = f"Remember {t(a[0])} in the set {obj}."
            elif c == ".appendleft" and a:
                text = f"Put {t(a[0])} at the front of {obj}."
            elif c == ".pop" and not a:
                text = f"Take the last item off {obj} again." if calls_itself(self.fn) else f"Take the last item off {obj}."
            elif c == ".popleft":
                text = f"Take the first item out of {obj}."
            elif c == ".extend" and a:
                text = f"Add all of {t(a[0])} to the end of {obj}."
            elif c in (".remove", ".discard") and a:
                text = f"Take {t(a[0])} out of {obj}."
            elif c == ".sort":
                text = f"Sort {obj}{', largest first' if any(k.arg == 'reverse' for k in v.keywords) else ''}{' by ' + t(next(k.value for k in v.keywords if k.arg == 'key')) if any(k.arg == 'key' for k in v.keywords) else ''}."
            elif c == ".reverse":
                text = f"Turn {obj} round."
            elif c == "heappush" and len(a) == 2:
                text = f"Push {t(a[1])} onto the heap {t(a[0])}."
            elif c == "heappop" and a:
                text = f"Take the smallest item out of the heap {t(a[0])}."
            elif c == "heapify" and a:
                text = f"Turn {t(a[0])} into a heap (smallest item first)."
            elif c == "print":
                text = f"Print {', '.join(t(x) for x in a)}."
            elif c.lstrip(".") in self.names:
                text = f"Call {t(v)}" + (": the same steps again, with the new values." if self.fn and c.lstrip(".") == self.fn.name else ".")
        self.add(d, text, v)

    def run(self):
        fs = sorted(functions(self.s), key=lambda f: f.lineno)
        self.names = {f.name for f in fs}
        tops = [f for f in fs if up(f, *FUNCS) is None]
        self.main = next((f for f in tops if self.sig and f.name == self.sig["fn"]), None) or (tops[-1] if tops and not (self.sig and self.sig["design"]) else None)
        self.env = {}
        mine = {k: v for k, v in kinds(self.s.tree).items() if k.startswith("self.")}
        if not tops:
            self.fn = ast.parse("def f(): pass").body[0]
            self.block(self.s.tree.body, 0)
            return self.out
        several = len(tops) > 1
        for f in tops:
            self.fn, self.env = f, kinds(f, mine)
            if several:
                args = ", ".join(a.arg for a in f.args.args if a.arg != "self")
                self.add(0, f"`{f.name}({args})`:" if f.name != "__init__" else f"When the object is made with `{args}`:" if args else "When the object is made:", f)
            self.block(f.body, 1 if several else 0)
        return self.out


def read(code, sig=None):
    """[{n: depth, line, t: text}]"""
    return Reader(code, H.parse_sig(sig) if isinstance(sig, str) else sig).run()


# ---------------------------------------------------------------------------
# How the time grows with the input
# ---------------------------------------------------------------------------
class Scale(ast.NodeTransformer):
    """Makes the large test input bigger or smaller: every number from 40 up is multiplied by k."""

    def __init__(self, k):
        self.k, self.hit = k, False

    def visit_Constant(self, n):
        if type(n.value) is int and n.value >= 40:
            self.hit = True
            return ast.copy_location(ast.Constant(max(3, round(n.value * self.k))), n)
        return n


class Less(ast.NodeTransformer):
    """For inputs that can only be tiny (all subsets…): d items fewer."""

    def __init__(self, d):
        self.d = d

    def visit_Constant(self, n):
        if type(n.value) is int and 6 <= n.value < 40:
            return ast.copy_location(ast.Constant(n.value - self.d), n)
        if type(n.value) is str and len(n.value) > 5:
            return ast.copy_location(ast.Constant(n.value[:len(n.value) - self.d]), n)
        return n


def weight(v):
    if isinstance(v, list):
        return sum(max(1, weight(x)) if isinstance(x, (list, str)) else 1 for x in v)
    return len(v) if isinstance(v, str) else 1


def _time(ns, sig, args, floor=0.003):
    """Seconds for one call, without preparing the input: the best of a few tries."""
    if sig["design"]:
        t = time.perf_counter()
        H.call(ns, sig, args)
        return time.perf_counter() - t
    clock = time.perf_counter
    fn = lambda given: H.entry(ns, sig)(*given)       # noqa: E731
    try:
        given = H.to_py(args, sig)
        t = clock()
        fn(given)
        best = clock() - t
        if best > 0.12:
            return best
        nodes = any(k.startswith(("list", "tree", "graph", "node")) for _, k in sig["params"])
        reuse = not nodes and given == H.to_py(args, sig)      # the code left its input alone
        per = max(1, min(400 if reuse else 12, int(floor / max(best, 1e-6))))
        for _ in range(4):
            many = [given] * per if reuse else [H.to_py(args, sig) for _ in range(per)]
            t = clock()
            for g in many:
                fn(g)
            best = min(best, (clock() - t) / per)
        return best
    finally:
        H.release()


def grow(code, sig, big, ref=None, tell=None, total=2.5):
    """Times the code on inputs of different sizes. {points: [{size, n, ms, ref}], power|factor}"""
    sig = H.parse_sig(sig) if isinstance(sig, str) else sig
    tell = tell or (lambda d: None)
    tree = ast.parse(big, mode="eval")
    probe = Scale(1)
    probe.visit(ast.parse(big, mode="eval"))
    ns, ref_ns = H.load(code), H.load(ref) if ref else None

    def make(k):
        node = (Scale(k) if probe.hit else Less(k)).visit(ast.parse(ast.unparse(tree), mode="eval"))
        return H.generate(ast.unparse(node), 0)
    points, t0 = [], time.perf_counter()
    for k in ((1 / 16, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4) if probe.hit else (3, 2, 1, 0)):
        args = make(k)
        if args is None:
            continue
        if len(points) >= 2:                    # don't start a run that would take too long
            a, b = points[-2:]
            if b["ms"] * max(1.0, b["ms"] / max(a["ms"], 1e-6)) > 900 or b["w"] > 150_000 or time.perf_counter() - t0 > total or (k > 1 and b["ms"] > 25):
                break
        try:
            ms = _time(ns, sig, args) * 1000
        except BaseException as e:  # noqa: B902
            if points and isinstance(e, RecursionError):
                return {"points": points, "deep": H.size_of(sig, args)}
            return {"points": points, "err": H.describe(e)}
        p = {"size": H.size_of(sig, args), "n": k * 16 if probe.hit else sum(weight(a) if isinstance(a, (list, str)) else a for a in args), "w": max(weight(a) if isinstance(a, (list, str)) else 1 for a in args), "ms": round(ms, 4)}
        if ref_ns:
            try:
                p["ref"] = round(_time(ref_ns, sig, args) * 1000, 4)
            except RecursionError:
                pass
        points.append(p)
        tell({"stage": "grow", "points": points})
    if len(points) < 2:
        return {"points": points}
    if not probe.hit:
        f = [b["ms"] / max(a["ms"], 1e-6) for a, b in zip(points, points[1:])]
        return {"points": points, "factor": round(f[-1], 2)}
    # slope of log(time) against log(size) over the last three points
    last = [p for p in points if p["ms"] > 0][-3:]
    xs, ys = [math.log(max(p["n"], 1)) for p in last], [math.log(p["ms"]) for p in last]
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / (sum((x - mx) ** 2 for x in xs) or 1)
    wide = math.log(max(1, last[-1]["w"]) / max(1, last[0]["w"])) / max(1e-9, math.log(last[-1]["n"] / last[0]["n"]))   # a grid grows by its area
    return {"points": points, "power": round(slope, 2), "per": round(slope / wide, 2) if wide > 1.4 else round(slope, 2)}


# ---------------------------------------------------------------------------
# Requests from the page
# ---------------------------------------------------------------------------
def serve(kind, q, say=None):
    if kind == "review":
        return {"lint": lint(q["code"], q.get("sig")), "tech": sorted(techniques(q["code"]))}
    if kind == "read":
        return {"steps": read(q["code"], q.get("sig")), "tech": sorted(techniques(q["code"]))}
    if kind == "fix":
        return {"fix": find_fix(tell=say, **q)}
    if kind == "grow":
        return grow(tell=say, **q)
    raise ValueError(f"unknown request {kind!r}")
