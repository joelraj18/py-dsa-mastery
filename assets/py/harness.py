"""Runs, checks and traces Python solutions.

The same file is used in two places:
  * tools/build.py (normal Python): checks every solution in content/ and
    pre-computes the step-through traces you see under "Visualize"
  * the site (Pyodide, inside a web worker): runs, checks and traces the code
    you type in "Try it" or in the coach chat
Nothing here talks to the network.
"""
import ast
import bisect
import builtins
import collections
import collections.abc
import contextlib
import copy
import functools
import heapq
import io
import itertools
import json
import math
import operator
import random
import re
import string
import sys
import time
import typing

FILE = "solution.py"


# ---------------------------------------------------------------------------
# LeetCode's node classes
# ---------------------------------------------------------------------------
LIVE = []       # every node made during a test


def release():
    """Take long chains apart one node at a time. Python's own clean-up is
    recursive and overflows the small stack it has in a browser."""
    for node in LIVE:
        val = node.__dict__.get("val")
        node.__dict__.clear()
        node.val = val if isinstance(val, (int, float, str)) else None      # error messages may still name it
    LIVE.clear()


class ListNode:
    def __init__(self, val=0, next=None):
        LIVE.append(self)
        self.val = val
        self.next = next

    def __repr__(self):
        return f"ListNode({self.val!r})"


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        LIVE.append(self)
        self.val = val
        self.left = left
        self.right = right

    def __repr__(self):
        return f"TreeNode({self.val!r})"


class Node:
    """Graph node (Clone Graph)."""

    def __init__(self, val=0, neighbors=None):
        LIVE.append(self)
        self.val = val
        self.neighbors = neighbors if neighbors is not None else []

    def __repr__(self):
        return f"Node({self.val!r})"


class WrongKind(Exception):
    """The function ran to the end, but what it returned can't be an answer."""


def build_list(vals, pos=-1):
    nodes = [ListNode(v) for v in vals]
    for a, b in zip(nodes, nodes[1:]):
        a.next = b
    if nodes and pos is not None and 0 <= pos < len(nodes):
        nodes[-1].next = nodes[pos]
    return nodes[0] if nodes else None


def read_list(head):
    out, seen = [], set()
    while head is not None:
        if id(head) in seen:
            raise WrongKind("the list you returned goes round in a circle.")
        seen.add(id(head))
        out.append(head.val)
        head = head.next
    return out


def build_tree(vals):
    if not vals:
        return None
    it = iter(vals)
    root = TreeNode(next(it))
    level = collections.deque([root])
    while level:
        node = level.popleft()
        for side in ("left", "right"):
            v = next(it, None)
            if v is not None:
                child = TreeNode(v)
                setattr(node, side, child)
                level.append(child)
    return root


def read_tree(root):
    out, level, n = [], collections.deque([root]), 0
    while level:
        node = level.popleft()
        n += 1
        if n > 20000:
            raise WrongKind("the tree you returned goes round in a circle.")
        if node is None:
            out.append(None)
            continue
        out.append(node.val)
        level.append(node.left)
        level.append(node.right)
    while out and out[-1] is None:
        out.pop()
    return out


def find_node(root, val):
    level = collections.deque([root])
    while level:
        node = level.popleft()
        if node is None:
            continue
        if node.val == val:
            return node
        level.append(node.left)
        level.append(node.right)
    return None


def build_graph(adj):
    if not adj:
        return None
    nodes = [Node(i + 1) for i in range(len(adj))]
    for node, near in zip(nodes, adj):
        node.neighbors = [nodes[j - 1] for j in near]
    return nodes[0]


def read_graph(node):
    if node is None:
        return []
    seen, todo = {node.val: node}, collections.deque([node])
    while todo:
        cur = todo.popleft()
        for nb in cur.neighbors:
            if nb.val not in seen:
                seen[nb.val] = nb
                todo.append(nb)
            elif seen[nb.val] is not nb:
                raise WrongKind(f"node {nb.val} was copied more than once, or it is still the old node.")
    return [[nb.val for nb in seen[v].neighbors] for v in sorted(seen)]


# ---------------------------------------------------------------------------
# Problem signatures:  "twoSum(nums:int[], target:int)->int[]"
#   argument types:  int float str bool int[] str[] int[][] str[][]
#                    list (ListNode)  list[]  tree  node (a node of the tree)
#                    graph (Node)  @pos (not passed: links the list's tail)
#   return types:    the same, plus  void@0 (argument 0 is changed in place)
#                    prefix@0 (returns k, the answer is the first k items)
#   design problems: "class MinStack"  (args: [method names, argument lists])
# ---------------------------------------------------------------------------
def parse_sig(sig):
    m = re.fullmatch(r"class (\w+)", sig.strip())
    if m:
        return {"cls": m.group(1), "design": True, "fn": m.group(1), "params": [["ops", "ops"], ["args", "args"]], "ret": "design"}
    m = re.fullmatch(r"(\w+)\((.*?)\)->(.+)", sig.replace(" ", ""))
    params = [p.split(":") for p in m.group(2).split(",") if p]
    return {"cls": "Solution", "design": False, "fn": m.group(1), "params": params, "ret": m.group(3)}


def to_py(args, sig):
    """JSON test arguments -> the Python objects the function receives."""
    out, tree = [], None
    types_ = [t for _, t in sig["params"]]
    pos = next((a for a, t in zip(args, types_) if t == "@pos"), None)
    for a, t in zip(args, types_):
        if t == "@pos":
            continue
        if t == "list":
            out.append(build_list(a, -1 if pos is None else pos))
        elif t == "list[]":
            out.append([build_list(x) for x in a])
        elif t == "tree":
            tree = build_tree(a)
            out.append(tree)
        elif t == "node":
            out.append(find_node(tree, a))
        elif t == "graph":
            out.append(build_graph(a))
        else:
            out.append(copy.deepcopy(a))
    return out


LAZY = (collections.abc.Iterator, collections.abc.KeysView, collections.abc.ValuesView, collections.abc.ItemsView, range, bytearray)


def plain(v):
    """Turn tuples, deques, sets, dict views, map(…)… into plain JSON values."""
    if isinstance(v, (list, tuple, collections.deque)):
        return [plain(x) for x in v]
    if isinstance(v, LAZY):
        return [plain(x) for x in itertools.islice(v, 1_000_000)]
    if isinstance(v, (set, frozenset)):
        return sorted((plain(x) for x in v), key=lambda x: (str(type(x)), x))
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items()}
    if isinstance(v, float) and (math.isinf(v) or math.isnan(v)):
        return str(v)
    if v is None or isinstance(v, (int, float, str, bool)):
        return v
    if hasattr(v, "val"):
        return plain(v.val)
    return repr(v)


def whole(v, t):
    """LeetCode doesn't take 28.0 where a whole number is wanted, so neither do we."""
    if t.rstrip("[]") == "int":
        todo = [v]
        while todo:
            x = todo.pop()
            if isinstance(x, list):
                todo.extend(x)
            elif isinstance(x, float):
                raise WrongKind(f"{short(x)} is a float, but it has to be a whole number (int). Use // instead of /, or int(…).")
    return v


def from_py(ret, py_args, sig, given=None):
    """What the function returned (or changed in place) -> JSON."""
    t = sig["ret"]
    if t.startswith("void@"):
        return plain(py_args[int(t[5:])])
    if t.startswith("prefix@"):
        if not isinstance(ret, int) or isinstance(ret, bool):
            raise WrongKind(f"return k, the number of items to keep. You returned {short(ret)}.")
        items = py_args[int(t[7:])]
        if not 0 <= ret <= len(items):
            raise WrongKind(f"return k, the number of items to keep. You returned {ret}, but the list has {len(items)}.")
        return plain(items[:ret])
    if t in WANTS and ret is not None and not hasattr(ret, WANTS[t][0]):
        raise WrongKind(f"return {WANTS[t][1]}. You returned {short(ret)}.")
    if t == "list":
        return plain(read_list(ret))
    if t == "tree":
        return plain(read_tree(ret))
    if t == "node":
        return None if ret is None else plain(ret.val)
    if t == "graph":
        if ret is not None and given and any(ret is g for g in given):
            raise WrongKind("this is the original node, not a copy of it.")
        return read_graph(ret)
    return whole(plain(ret), t)


WANTS = {"list": ("next", "the first node of the list, a ListNode"), "tree": ("left", "the root of the tree, a TreeNode"),
         "node": ("left", "the node itself, a TreeNode"), "graph": ("neighbors", "the copy of the node, a Node")}


# ---------------------------------------------------------------------------
# Comparing answers
# ---------------------------------------------------------------------------
def _key(x):
    return json.dumps(x, sort_keys=True, default=str)


def same(mine, want, how="eq", args=None):
    if how == "float" or isinstance(want, float):
        return isinstance(mine, (int, float)) and not isinstance(mine, bool) and abs(mine - want) <= 1e-5 * max(1, abs(want))
    if how == "set":        # any order
        return isinstance(mine, list) and sorted(map(_key, mine)) == sorted(map(_key, want))
    if how == "groups":     # any order, inside and outside
        return isinstance(mine, list) and all(isinstance(g, list) for g in mine) and \
            sorted(_key(sorted(g, key=_key)) for g in mine) == sorted(_key(sorted(g, key=_key)) for g in want)
    if how == "pair":       # two different indexes that add up to the target
        nums, target = args
        return isinstance(mine, list) and len(mine) == 2 and all(isinstance(i, int) and 0 <= i < len(nums) for i in mine) and \
            mine[0] != mine[1] and nums[mine[0]] + nums[mine[1]] == target
    if how == "pal":        # any longest palindrome
        return isinstance(mine, str) and len(mine) == len(want) and mine in args[0] and mine == mine[::-1]
    if how == "kclose":     # k of the points, with the k smallest distances (ties: any)
        pts, k = args
        far = lambda ps: sorted(x * x + y * y for x, y in ps)  # noqa: E731
        left = collections.Counter(map(_key, pts))
        try:
            return len(mine) == k and not collections.Counter(map(_key, mine)) - left and far(mine) == far(want)
        except (TypeError, ValueError):
            return False
    if how == "bst+":       # any valid search tree with the old values and the new one
        old, val = args
        try:
            walk, stack, node = [], [], build_tree(mine)
            while node or stack:
                while node:
                    stack.append(node)
                    node = node.left
                node = stack.pop()
                walk.append(node.val)
                node = node.right
        except (TypeError, AttributeError):
            return False
        return walk == sorted([v for v in old if v is not None] + [val])
    if how == "ops":        # design problems: methods that return nothing aren't compared
        return isinstance(mine, list) and len(mine) == len(want) and all(w is None or same(m, w) for m, w in zip(mine, want))
    if how == "window":     # any shortest window that covers t
        s, t = args
        if not want:
            return mine == ""
        return isinstance(mine, str) and len(mine) == len(want) and mine in s and not collections.Counter(t) - collections.Counter(mine)
    if how == "topo":       # any valid order
        if not want:
            return mine == []
        n, edges = args
        if not isinstance(mine, list) or sorted(map(_key, mine)) != sorted(map(_key, range(n))):
            return False
        at = {c: i for i, c in enumerate(mine)}
        return all(at[b] < at[a] for a, b in edges)
    if isinstance(want, bool) or isinstance(mine, bool):
        return type(mine) is type(want) and mine == want
    return mine == want


HOW_TEXT = {
    "pair": "either order", "set": "any order", "groups": "any order", "pal": "any one of the longest", "window": "any one of the shortest", "bst+": "any valid search tree", "kclose": "any order", "topo": "any valid order", "float": "within 0.00001",
}


# ---------------------------------------------------------------------------
# Running code
# ---------------------------------------------------------------------------
BROWSER = sys.platform == "emscripten"


def cache(fn):
    """functools.cache in plain Python. In a browser the built-in one runs out
    of stack after a few hundred nested calls."""
    memo, hits = {}, 0

    @functools.wraps(fn)
    def cached(*args, **kw):
        nonlocal hits
        key = (args, tuple(sorted(kw.items()))) if kw else args
        if key in memo:
            hits += 1
        else:
            memo[key] = fn(*args, **kw)
        return memo[key]

    def clear():
        nonlocal hits
        hits = 0
        memo.clear()
    cached.cache_clear = clear
    cached.cache_info = lambda: functools._CacheInfo(hits, len(memo), None, len(memo))
    return cached


def lru_cache(maxsize=128, typed=False):
    return cache(maxsize) if callable(maxsize) else cache


if BROWSER:
    functools.cache, functools.lru_cache = cache, lru_cache


# LeetCode takes every name of these modules. Some would hide a forgotten variable or `self.` (add, index, pos, digits, path…), so we only take the useful ones.
EXTRA = {operator: "xor and_ or_ mul itemgetter attrgetter", random: "randint randrange choice shuffle", copy: "deepcopy",
         string: "ascii_lowercase ascii_uppercase ascii_letters", sys: "maxsize", io: "StringIO"}
MODULES = (collections, heapq, bisect, math, itertools, functools, random, string, re, typing, copy, operator, sys, json, io)


def namespace():
    """The names LeetCode makes available without an import."""
    ns = {"__name__": "solution", "__builtins__": builtins}
    for mod in (typing, collections, heapq, bisect, math, itertools, functools):
        names = getattr(mod, "__all__", None) or [n for n in dir(mod) if not n.startswith("_")]
        for n in names:
            ns[n] = getattr(mod, n)
    for mod, names in EXTRA.items():
        for n in names.split():
            ns[n] = getattr(mod, n)
    ns["pow"] = pow
    for mod in MODULES:
        ns[mod.__name__] = mod
    ns.update(ListNode=ListNode, TreeNode=TreeNode, Node=Node)
    return ns


def load(code):
    """Compile and run the code once; returns its namespace."""
    ns = namespace()
    if BROWSER:
        sys.setrecursionlimit(2000 if "cache" in code else 1000)    # our cache() uses two calls per level
    exec(compile(code, FILE, "exec"), ns)
    return ns


class Missing(Exception):
    pass


def entry(ns, sig):
    """The callable to test: Solution().fn, or a plain function with that name."""
    fn, cls = sig["fn"], ns.get(sig["cls"])
    mine = cls if isinstance(cls, type) else None
    if sig["design"]:
        if mine is None:
            raise Missing(f"Define a class called {sig['cls']}.")
        return mine
    if mine is not None:
        obj = mine()
        if callable(getattr(obj, fn, None)):
            return getattr(obj, fn)
        names = [n for n in vars(mine) if not n.startswith("_") and callable(getattr(obj, n, None))]
        if len(names) == 1:
            raise Missing(f"LeetCode calls the method {fn}, but yours is called {names[0]}. Rename it.")
        raise Missing(f"Your Solution class needs a method called {fn}.")
    if callable(ns.get(fn)) and getattr(ns[fn], "__module__", None) == "solution":
        return ns[fn]
    raise Missing(f"Define {fn}(…), either inside class Solution or as a plain function.")


def call(ns, sig, args):
    """Run one test. Returns the answer as JSON."""
    try:
        return _call(ns, sig, args)
    finally:
        release()


def _call(ns, sig, args):
    if sig["design"]:
        ops, arglists = args
        obj, out = None, []
        for name, a in zip(ops, arglists):
            if obj is None:
                obj = entry(ns, sig)(*copy.deepcopy(a))
                out.append(None)
            else:
                out.append(plain(getattr(obj, name)(*copy.deepcopy(a))))
        return out
    given = to_py(args, sig)
    keep = list(given)
    ret = entry(ns, sig)(*given)
    return from_py(ret, given, sig, keep)


def user_line(exc):
    """Line number (in the learner's code) where an exception happened."""
    if isinstance(exc, SyntaxError) and exc.filename == FILE:
        return exc.lineno
    line, tb = None, exc.__traceback__
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == FILE:
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


def describe(exc):
    msg = exc.msg if isinstance(exc, SyntaxError) else str(exc)
    return {"type": type(exc).__name__, "msg": msg, "line": user_line(exc)}


class Out(io.StringIO):
    """stdout with a size limit, so a print in a big loop can't eat the memory."""
    LIMIT = 20000

    def write(self, s):
        room = self.LIMIT - self.tell()
        if room > 0:
            super().write(s[:room])
        return len(s)


def run_one(code, sig, args, want=None, how="eq"):
    sig = parse_sig(sig) if isinstance(sig, str) else sig
    out, res = Out(), {}
    with contextlib.redirect_stdout(out):
        try:
            ns = load(code)
            t = time.perf_counter()
            res["out"] = call(ns, sig, args)
            res["ms"] = round((time.perf_counter() - t) * 1000, 2)
            if want is not None:
                res["ok"] = same(res["out"], want[0], how, args)
        except BaseException as e:  # noqa: B902  (SystemExit, RecursionError… are results here)
            res["err"] = describe(e)
    res["print"] = out.getvalue()
    return res


# ---------------------------------------------------------------------------
# Values: text for notes, JSON for the pictures
# ---------------------------------------------------------------------------
def short(v, limit=64):
    """A compact, readable value for a sentence."""
    s = _short(v)
    return s if len(s) <= limit else s[: limit - 1] + "…"


def nth(n):
    """1st, 2nd, 3rd, 4th…"""
    return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"


def tag(v, limit=18):
    """Even shorter, for labels: a node is just its value."""
    return str(v.val) if hasattr(v, "val") else short(v, limit)


def _short(v, depth=0):
    if v is None or isinstance(v, bool):
        return str(v)
    if isinstance(v, float):
        if math.isinf(v):
            return "∞" if v > 0 else "-∞"
        return repr(round(v, 5))
    if isinstance(v, int):
        return str(v)
    if isinstance(v, str):
        return '"' + v + '"'
    if depth > 3:
        return "…"
    if isinstance(v, (list, collections.deque)):
        return "[" + ", ".join(_short(x, depth + 1) for x in v) + "]"
    if isinstance(v, tuple):
        return "(" + ", ".join(_short(x, depth + 1) for x in v) + ("," if len(v) == 1 else "") + ")"
    if isinstance(v, (set, frozenset)):
        return "{" + ", ".join(_short(x, depth + 1) for x in ordered(v)) + "}" if v else "{}"
    if isinstance(v, dict):
        return "{" + ", ".join(f"{_short(k, depth + 1)}: {_short(x, depth + 1)}" for k, x in v.items()) + "}"
    if hasattr(v, "val"):
        return f"node {v.val}"
    return repr(v)


def ordered(s):
    """Sets have no order: show them sorted so the picture doesn't jump about."""
    try:
        return sorted(s)
    except TypeError:
        return sorted(s, key=lambda x: (str(type(x)), str(x)))


HIDE = (type(sys), type, type(lambda: 0), type(len), type([].append), type(iter([])), type(iter(range(0))), type(iter("")),
        type(iter({})), enumerate, zip, map, filter, reversed, type(x for x in ()), staticmethod, classmethod, functools.partial)


def hidden(name, v):
    if name.startswith("__") or name == "_":
        return True
    return isinstance(v, HIDE) or (callable(v) and not hasattr(v, "val")) or type(v).__module__ in ("typing", "itertools")


class Encoder:
    """Python values -> JSON. Linked nodes become ids into a shared 'heap'."""

    def __init__(self):
        self.ids, self.keep = {}, []
        self.heap = {}

    def oid(self, obj):
        k = id(obj)
        if k not in self.ids:
            self.ids[k] = len(self.keep)
            self.keep.append(obj)
        return self.ids[k]

    def enc(self, v, todo, depth=0):
        if v is None or v is True or v is False:
            return v
        t = type(v)
        if t is int:
            return v if abs(v) < 2 ** 53 else {"$": "r", "r": str(v)}
        if isinstance(v, float):
            if math.isinf(v) or math.isnan(v):
                return {"$": "r", "r": _short(v)}
            r = round(v, 6)
            return {"$": "r", "r": repr(r)} if r == int(r) else r
        if isinstance(v, str):
            return v if len(v) <= 300 else v[:300] + "…"
        if depth > 5:
            return {"$": "r", "r": "…"}
        e = lambda x: self.enc(x, todo, depth + 1)  # noqa: E731
        if t is list:
            return [e(x) for x in v[:400]]
        if isinstance(v, tuple):
            return {"$": "t", "v": [e(x) for x in v]}
        if isinstance(v, (set, frozenset)):
            return {"$": "s", "v": [e(x) for x in ordered(v)][:400]}
        if isinstance(v, dict):
            d = {"$": "d", "v": [[e(k), e(x)] for k, x in list(v.items())[:400]]}
            if t is not dict:
                d["t"] = t.__name__
            return d
        if isinstance(v, (collections.deque, list)):
            return {"$": "q", "v": [e(x) for x in list(v)[:400]]}
        if isinstance(v, range):
            return {"$": "r", "r": repr(v)}
        d = getattr(v, "__dict__", None)
        if d is not None and "val" in d and ("next" in d or "left" in d or "neighbors" in d):
            todo.append(v)
            return {"$": "n", "id": self.oid(v)}
        if d is not None and depth < 3:
            return {"$": "o", "t": t.__name__, "v": [[k, e(x)] for k, x in d.items() if not hidden(k, x)]}
        return {"$": "r", "r": short(v)}

    def nodes(self, todo):
        """Encode every node reachable from todo; returns the ones that changed."""
        changed, seen = {}, set()
        while todo:
            v = todo.pop()
            i = self.oid(v)
            if i in seen:
                continue
            seen.add(i)
            d = v.__dict__
            val = self.enc(d.get("val"), [], 4)

            def ref(x):
                if x is None or not hasattr(x, "__dict__"):
                    return None
                todo.append(x)
                return self.oid(x)

            if "neighbors" in d:
                rec = ["G", val, [ref(x) for x in (d["neighbors"] or [])]]
            elif "left" in d or "right" in d:
                rec = ["T", val, ref(d.get("left")), ref(d.get("right"))]
            else:
                rec = ["L", val, ref(d.get("next"))]
            if self.heap.get(i) != rec:
                self.heap[i] = rec
                changed[i] = rec
        return changed


# ---------------------------------------------------------------------------
# Reading the code (ast): which line is which statement, what it looks at
# ---------------------------------------------------------------------------
PURE_CALLS = {"len", "min", "max", "abs", "ord", "chr", "int", "str", "sum", "bool", "float", "sorted", "isinstance", "divmod", "any", "all", "set", "tuple", "list"}
PURE_METHODS = {"isalnum", "isdigit", "isalpha", "isspace", "lower", "upper", "get", "count", "index", "find", "startswith", "endswith", "strip", "split", "keys", "values", "items", "bit_length"}
COMPOUND = (ast.For, ast.While, ast.If, ast.With, ast.Try, ast.FunctionDef, ast.ClassDef, ast.AsyncFunctionDef)


def is_pure(node):
    """True if evaluating the expression can't change anything."""
    for n in ast.walk(node):
        if isinstance(n, ast.Call):
            f = n.func
            if isinstance(f, ast.Name) and f.id in PURE_CALLS:
                continue
            if isinstance(f, ast.Attribute) and f.attr in PURE_METHODS:
                continue
            return False
        if isinstance(n, (ast.Lambda, ast.Await, ast.Yield, ast.YieldFrom, ast.NamedExpr, ast.GeneratorExp, ast.ListComp, ast.SetComp, ast.DictComp)):
            return False
    return True


def compiled(node):
    return compile(ast.fix_missing_locations(ast.Expression(body=copy.deepcopy(node))), "<look>", "eval")


def name_of(node):
    """'nums' or 'self.items' for a plain name, else None."""
    if isinstance(node, ast.Name):
        return node.id
    if isinstance(node, ast.Attribute) and isinstance(node.value, ast.Name) and node.value.id == "self":
        return "self." + node.attr
    return None


class Info:
    """One statement (for a compound statement: just its header)."""
    __slots__ = ("kind", "first", "last", "body", "end", "node", "test", "cond", "subs", "look", "targets", "iters", "gets", "moves", "simple", "text", "top")


def header_nodes(stmt):
    if isinstance(stmt, ast.For):
        return [stmt.target, stmt.iter]
    if isinstance(stmt, (ast.While, ast.If)):
        return [stmt.test]
    if isinstance(stmt, COMPOUND):
        return []
    return [stmt]


def analyse(code):
    tree = ast.parse(code)
    lines, ptrs, kinds, state = {}, {}, {}, {"ret": False}
    seg = lambda n: " ".join((ast.get_source_segment(code, n) or "").split())  # noqa: E731

    def subs_of(node, out, look):
        if isinstance(node, (ast.Lambda, ast.GeneratorExp, ast.ListComp, ast.SetComp, ast.DictComp)):
            return
        if isinstance(node, ast.Subscript):
            idx, base = [], node
            while isinstance(base, ast.Subscript):
                idx.append(base.slice)
                base = base.value
            idx.reverse()
            nm = name_of(base)
            if nm and all(is_pure(i) for i in idx):
                codes = []
                for i in idx:
                    if isinstance(i, ast.Slice):
                        if i.step is not None:
                            break
                        codes.append(("s", i.lower and compiled(i.lower), i.upper and compiled(i.upper)))
                        break
                    codes.append(("i", compiled(i)))
                if codes:
                    out.append((nm, codes, "r" if isinstance(node.ctx, ast.Load) else "w"))
            elif not nm:
                subs_of(base, out, look)
            for d, i in enumerate(idx):
                if nm and isinstance(i, ast.Name) and not state["ret"]:
                    ptrs.setdefault(nm, {}).setdefault(i.id, d)
                subs_of(i, out, look)
            return
        if isinstance(node, ast.Compare):
            left = node.left
            for op, right in zip(node.ops, node.comparators):
                if isinstance(op, (ast.In, ast.NotIn)) and name_of(right) and is_pure(left):
                    look.append((name_of(right), compiled(left)))
                left = right
        if isinstance(node, ast.Call):
            f = node.func
            if isinstance(f, ast.Attribute) and name_of(f.value):
                nm = name_of(f.value)
                if f.attr == "get" and node.args and is_pure(node.args[0]):
                    look.append((nm, compiled(node.args[0])))
                kinds.setdefault(nm, set()).add("." + f.attr + ("()" if not node.args else ""))
            fn = f.attr if isinstance(f, ast.Attribute) else getattr(f, "id", "")
            if fn in ("heappush", "heappop", "heapify", "heapreplace", "heappushpop") and node.args and name_of(node.args[0]):
                kinds.setdefault(name_of(node.args[0]), set()).add("heap")
        for child in ast.iter_child_nodes(node):
            subs_of(child, out, look)

    def loop_sources(target, it, gets):
        """for x in nums / enumerate(nums) / zip(a, b) … -> [(array, label, how, start)], and in gets which names a cell goes into"""
        out = []

        def add(t, src, pointer=True):
            if isinstance(src, ast.Call) and isinstance(src.func, ast.Name) and src.func.id == "reversed" and src.args:
                rec = name_of(src.args[0]) and (name_of(src.args[0]), seg(t), "back", None)
            elif isinstance(src, ast.Subscript) and isinstance(src.slice, ast.Slice) and src.slice.step is None and name_of(src.value):
                lo = src.slice.lower
                rec = (lo is None or is_pure(lo)) and (name_of(src.value), seg(t), "fwd", lo and compiled(lo))
            else:
                rec = name_of(src) and (name_of(src), seg(t), "fwd", None)
            names = [n.id for n in ast.walk(t) if isinstance(n, ast.Name) and n.id != "_"]
            if rec:
                if pointer:
                    out.append(rec)
                gets.append((rec[0], names, rec[2], rec[3]))
            elif isinstance(src, ast.Call) and isinstance(src.func, ast.Attribute) and src.func.attr in ("items", "keys") and name_of(src.func.value):
                if isinstance(t, ast.Name) if src.func.attr == "keys" else isinstance(t, ast.Tuple) and len(t.elts) == 2 and isinstance(t.elts[0], ast.Name):
                    gets.append((name_of(src.func.value), names, src.func.attr, None))

        if isinstance(it, ast.Call) and isinstance(it.func, ast.Name) and it.args:
            fid = it.func.id
            if fid == "enumerate" and isinstance(target, ast.Tuple) and len(target.elts) == 2:
                i, x = target.elts
                src = it.args[0]
                known = bool(name_of(src)) and isinstance(i, ast.Name) and len(it.args) == 1 and not it.keywords
                if known:
                    ptrs.setdefault(name_of(src), {}).setdefault(i.id, 0)
                add(x, src, not known)
                return out
            if fid == "zip" and isinstance(target, ast.Tuple) and len(target.elts) == len(it.args):
                for t, s in zip(target.elts, it.args):
                    add(t, s)
                return out
            if fid == "range":
                for a in it.args:
                    if isinstance(a, ast.Call) and getattr(a.func, "id", "") == "len" and a.args and name_of(a.args[0]) and isinstance(target, ast.Name) and len(it.args) == 1:
                        ptrs.setdefault(name_of(a.args[0]), {}).setdefault(target.id, 0)
                return out
        add(target, it)
        return out

    # -- which value goes where: "x = nums[i]" takes it from a cell to a variable --
    def place(e):
        """Something that has a place in the picture: ("v", variable), ("c", list or dict, index codes) or ("n", code of a node)."""
        if name_of(e):
            return ("v", name_of(e))
        if isinstance(e, ast.Subscript):
            if isinstance(e.slice, ast.Slice):                  # path[:] is a copy of path
                return ("v", name_of(e.value)) if name_of(e.value) and not (e.slice.lower or e.slice.upper or e.slice.step) else None
            idx, base = [], e
            while isinstance(base, ast.Subscript):
                idx.insert(0, base.slice)
                base = base.value
            if name_of(base) and all(is_pure(i) and not isinstance(i, ast.Slice) for i in idx):
                return ("c", name_of(base), [compiled(i) for i in idx])
        if isinstance(e, ast.Attribute) and e.attr in ("val", "next", "left", "right") and is_pure(e):
            return ("n", compiled(e.value if e.attr == "val" else e))
        if isinstance(e, ast.Call):
            f, a = e.func, e.args
            if isinstance(f, ast.Attribute) and name_of(f.value) and len(a) < 3 and all(is_pure(x) for x in a):
                if f.attr in ("pop", "popleft"):                # an item is taken out
                    return ("c", name_of(f.value), [compiled(a[0] if a else ast.Constant(0 if f.attr == "popleft" else -1))]) + (() if a else (f.attr,))
                if f.attr == "get" and a:
                    return ("c", name_of(f.value), [compiled(a[0])])
                if f.attr == "copy" and not a:
                    return ("v", name_of(f.value))
            if a and name_of(a[0]):
                fn = getattr(f, "attr", None) or getattr(f, "id", None)
                if fn == "heappop":
                    return ("c", name_of(a[0]), [compiled(ast.Constant(0))])
                if fn in ("list", "tuple") and isinstance(f, ast.Name) or fn == "join" and isinstance(f.value, ast.Constant):
                    return ("v", name_of(a[0]))
        return None

    def made_of(e):
        """What goes into a calculation: [(source text, place, True for a cell or a node)]"""
        p = place(e)
        if p:
            return [(seg(e), p, p[0] != "v")]
        if isinstance(e, ast.BinOp) and isinstance(e.op, ast.Mult) and any(isinstance(x, ast.List) for x in (e.left, e.right)):
            return []                                           # [0] * n
        if isinstance(e, (ast.Tuple, ast.List)):                # path + [x]
            return [(t, q, True) for a in e.elts for t, q, _ in made_of(a)]
        if isinstance(e, (ast.BinOp, ast.UnaryOp)) or isinstance(e, ast.Call) and getattr(e.func, "id", None) in ("abs", "min", "max", "int", "str", "ord", "chr"):
            return [q for a in (e.args if isinstance(e, ast.Call) else ast.iter_child_nodes(e)) for q in made_of(a)]
        return []

    def sources(e):
        """The places a value comes from. With more than two, plain variables are left out: it would get crowded."""
        if isinstance(e, (ast.Tuple, ast.List)):                # every part goes in on its own
            return [q for a in e.elts for q in sources(a)]
        found = {t: (q, sure) for t, q, sure in made_of(e)}
        return [q for q, sure in found.values() if sure or len(found) < 3]

    def choices(e):
        """("of", [(code, sources)]): max(a, b) has several, and later we see which one it was. ("if", code, yes, no) for a if c else b."""
        if isinstance(e, ast.IfExp) and is_pure(e):
            return ("if", compiled(e.test), choices(e.body), choices(e.orelse))
        args = [e]
        if isinstance(e, ast.BoolOp) and is_pure(e):
            args = e.values
        elif isinstance(e, ast.Call) and getattr(e.func, "id", None) in ("min", "max") and len(e.args) > 1 and not e.keywords and is_pure(e) and not any(isinstance(a, ast.Starred) for a in e.args):
            args = e.args
        return ("of", [(compiled(a) if len(args) > 1 else None, sources(a)) for a in args])

    def moves_of(s):
        """[(target, choices, index expression of a dict key)] of one statement."""
        out = []

        def pair(t, v):
            if isinstance(t, (ast.Tuple, ast.List)):
                if isinstance(v, (ast.Tuple, ast.List)) and len(v.elts) == len(t.elts):
                    for a, b in zip(t.elts, v.elts):
                        pair(a, b)
                elif (place(v) or " ")[0] == "c":               # r, c = queue.popleft()
                    one = ("of", [(None, [place(v)])])
                    out.extend((("v", name_of(a)), one, None) for a in t.elts if name_of(a) and name_of(a) != "_")
                return
            inside = v.args[0] if isinstance(v, ast.Call) and getattr(v.func, "attr", None) == "deque" or isinstance(v, ast.Call) and getattr(v.func, "id", None) == "deque" and len(v.args) == 1 else v
            if name_of(t) and isinstance(inside, ast.List):     # queue = deque([root])
                out.extend((("l", name_of(t), i), choices(a), None) for i, a in enumerate(inside.elts[:4]))
                return
            p = None if getattr(t, "attr", None) in ("next", "left", "right") else place(t)      # there an arrow moves, no value
            if p:
                out.append((p, choices(v), t.slice if p[0] == "c" and len(p[2]) == 1 else None))

        if isinstance(s, ast.Assign):
            for t in s.targets:
                pair(t, s.value)
        elif isinstance(s, ast.AnnAssign) and s.value:
            pair(s.target, s.value)
        elif isinstance(s, ast.AugAssign):
            pair(s.target, s.value)
        elif isinstance(s, ast.Expr) and isinstance(s.value, ast.Call):
            f, a = s.value.func, s.value.args
            fn = getattr(f, "attr", None) or getattr(f, "id", None)
            box = name_of(f.value) if isinstance(f, ast.Attribute) else None
            if isinstance(f, ast.Attribute) and isinstance(f.value, ast.Subscript) and fn in ("append", "add") and len(a) == 1 and place(f.value):
                p = place(f.value)                              # groups[key].append(word)
                out.append((p, choices(a[0]), f.value.slice if len(p[2]) == 1 else None))
            elif box and fn in ("append", "appendleft", "add") and len(a) == 1:
                out.append((("a", box, fn, compiled(a[0]) if is_pure(a[0]) else None), choices(a[0]), None))
            elif fn in ("heappush", "heapreplace", "heappushpop") and len(a) == 2 and name_of(a[0]) and is_pure(a[1]):
                out.append((("a", name_of(a[0]), "heap", compiled(a[1])), choices(a[1]), None))
        return [m[:2] + (place(m[2]) if m[2] is not None else None,) for m in out]

    def visit(stmts, top, parent_line):
        for s in stmts:
            info = Info()
            info.node, info.top = s, top
            info.kind = {"For": "for", "While": "while", "If": "if", "Return": "return", "Assign": "assign", "AnnAssign": "assign",
                         "AugAssign": "aug", "Expr": "expr", "Break": "break", "Continue": "continue", "Pass": "pass", "FunctionDef": "def",
                         "ClassDef": "def", "Import": "def", "ImportFrom": "def", "Nonlocal": "def", "Global": "def", "Delete": "expr",
                         "Assert": "expr", "Raise": "raise"}.get(type(s).__name__, "other")
            comp = isinstance(s, COMPOUND)
            info.simple = not comp
            info.first = s.lineno
            info.end = s.end_lineno
            if comp and s.body:
                info.body = s.body[0].lineno
                info.last = max(s.lineno, s.body[0].lineno - 1)
            else:
                info.body = None
                info.last = s.end_lineno
            info.test = info.cond = None
            info.targets, info.iters, info.gets = [], [], []
            try:
                info.moves = moves_of(s)
            except Exception:                                   # only the flying values are lost
                info.moves = []
            info.text = seg(s) if not comp else ""
            if isinstance(s, (ast.If, ast.While)):
                info.test = seg(s.test)
                info.cond = compiled(s.test) if is_pure(s.test) else None
            if isinstance(s, ast.For):
                info.targets = [n.id for n in ast.walk(s.target) if isinstance(n, ast.Name)]
                info.iters = loop_sources(s.target, s.iter, info.gets)
            info.subs, info.look = [], []
            state["ret"] = info.kind == "return"
            for n in header_nodes(s):
                subs_of(n, info.subs, info.look)
            if s.lineno != parent_line:
                for ln in range(info.first, info.last + 1):
                    lines[ln] = info
            inner_top = top and isinstance(s, (ast.FunctionDef, ast.ClassDef))
            for part in ("body", "orelse", "finalbody"):
                visit(getattr(s, part, None) or [], inner_top, s.lineno if comp else None)
            for h in getattr(s, "handlers", None) or []:
                visit(h.body, False, None)

    visit(tree.body, True, None)
    return {"tree": tree, "lines": lines, "ptrs": ptrs, "kinds": kinds}


# ---------------------------------------------------------------------------
# View specs: how the structures are drawn (see README, "Editing content")
#   "nums bars ptr=l,r win=l:r+1"   "seen"   "calls {n}"   "?area=(r-l)*h"
# ---------------------------------------------------------------------------
FLAGS = {"bars", "cells", "stack", "queue", "heap", "grid", "dp", "lines", "bits", "graph", "tree", "list", "map", "set", "text", "sieve", "hide", "dir", "table", "row", "words", "wrap"}
DYNAMIC = {"win", "done", "level", "hot", "cur", "ptr", "path", "mark", "to"}


def parse_view(items):
    out = []
    for k, raw in enumerate(items or []):
        if raw == ".":
            out.append({"only": True})
            continue
        if raw.startswith("calls"):
            out.append({"calls": True, "label": raw[5:].strip()})
            continue
        if raw.startswith("?"):
            name, _, expr = raw[1:].partition("=")
            out.append({"calc": name.strip(), "_dyn": {"calc": expr.strip()}})
            continue
        words = raw.split()
        item = {"var": words[0]}
        if raw.startswith("@"):         # "@speeds from=1 to=max(piles) win=lo:hi+1": a row of numbers that isn't a variable
            item = {"range": words[0][1:].replace("_", " ")}
        for w in words[1:]:
            key, eq, val = w.partition("=")
            if not eq:
                if key not in FLAGS:
                    raise ValueError(f"unknown view flag {key!r} in {raw!r}")
                item["as" if key not in ("hide", "dir", "wrap") else key] = key if key not in ("hide", "dir", "wrap") else True
            elif key in DYNAMIC or (key == "from" and "range" in item):
                if key == "ptr" and re.fullmatch(r"[\w,.]*", val):
                    item["ptr"] = [v for v in val.split(",") if v]
                else:
                    item.setdefault("_dyn", {})[key] = val
                    item[key] = True
            else:
                item[key] = val.replace("_", " ") if key == "label" else val
        out.append(item)
    return out


def dyn_code(key, expr):
    """win=l:r+1 becomes a slice; everything else is a normal expression.
    a||b means: use b while a can't be worked out yet."""
    if "||" in expr:
        return [c for part in expr.split("||") for c in dyn_code(key, part)]
    if key in ("win", "done"):
        lo, _, hi = expr.partition(":")
        expr = f"[{lo or 0},{hi or 'None'}]"
    if key == "ptr":            # ptr=lo:l-1,hi:r
        expr = "{" + ",".join(f"{p.split(':')[0]!r}:{p.split(':')[1]}" if ":" in p else f"{p!r}:{p}" for p in expr.split(",")) + "}"
    return [compile(expr, "<view>", "eval")]


# ---------------------------------------------------------------------------
# The tracer
# ---------------------------------------------------------------------------
NOTE = re.compile(r"[ \t]*#:[ \t]?(.*)$")


def split_notes(code):
    """Pull the '#: …' step notes out of annotated code."""
    notes, out = {}, []
    for i, line in enumerate(code.strip("\n").split("\n"), 1):
        m = NOTE.search(line)
        if m:
            notes[i] = m.group(1).strip()
            line = line[: m.start()]
        out.append(line.rstrip())
    return "\n".join(out), notes


class StopTrace(BaseException):
    pass


def fill(template, env, glob):
    """'We need {need}.' -> 'We need 7.'  {=expr} inserts text without quotes."""
    out, i, both = [], 0, None
    while i < len(template):
        c = template[i]
        if c != "{":
            out.append(c)
            i += 1
            continue
        depth, j = 1, i + 1
        while j < len(template) and depth:
            depth += {"{": 1, "}": -1}.get(template[j], 0)
            j += 1
        expr = template[i + 1: j - 1]
        raw = expr.startswith("=")
        both = both or {**glob, **env}      # one scope, so "… for p in piles" can see the variables too
        v = eval(expr[1:] if raw else expr, both)
        out.append(str(v) if raw else short(v))
        i = j
    return "".join(out)


class Tracer:
    def __init__(self, code, notes=None, view=None, max_steps=600, strict=False):
        self.code = code
        self.notes = notes or {}
        self.info = analyse(code)
        self.view = parse_view(view)
        self.dyn = [(f"#{k}.{key}", dyn_code(key, ex)) for k, it in enumerate(self.view) for key, ex in it.pop("_dyn", {}).items()]
        self.label = next((it.get("label") for it in self.view if it.get("calls")), None)
        self.max = max_steps
        self.strict = strict            # authors' notes must evaluate; learners' code is lenient
        self.steps, self.calls, self.stack = [], [], []
        self.enc = Encoder()
        self.last_vars = {}             # frame id -> {name: json text}
        self.pending = {}               # frame id -> statement in progress
        self.loops = {}                 # (frame id, line) -> rounds so far
        self.marks = []
        self.out = Out()
        self.out_at = 0
        self.truncated = False
        self.error = None
        self.op = None

    # -- helpers ------------------------------------------------------------
    def vars_of(self, frame):
        out = {}
        for k, v in dict(frame.f_locals).items():
            if k == "self":
                for a, x in getattr(v, "__dict__", {}).items():
                    if not hidden(a, x):
                        out["self." + a] = x
            elif not hidden(k, v):
                out[k] = v
        return out

    def ev(self, code, frame):
        return eval(code, frame.f_globals, dict(frame.f_locals))

    def touched(self, info, frame):
        """Cells and keys this statement looks at, with today's index values."""
        reads, writes, looks = [], [], []
        env = dict(frame.f_locals)
        for nm, codes, ctx in info.subs:
            try:
                rec = [nm]
                for c in codes:
                    if c[0] == "i":
                        v = eval(c[1], frame.f_globals, env)
                        if isinstance(v, int) and not isinstance(v, bool) and v < 0:
                            base = eval(nm, frame.f_globals, env)
                            for p in rec[1:]:
                                base = base[p]
                            if isinstance(base, (list, str, tuple, collections.deque)):
                                v += len(base)
                        rec.append(v)
                    else:
                        lo = eval(c[1], frame.f_globals, env) if c[1] else 0
                        hi = eval(c[2], frame.f_globals, env) if c[2] else None
                        base = eval(nm, frame.f_globals, env)
                        for p in rec[1:]:
                            base = base[p]
                        lo, hi, _ = slice(lo, hi).indices(len(base))
                        rec.append({"$": "sl", "v": [lo, hi]})
                rec = [rec[0]] + [x if isinstance(x, dict) and x.get("$") == "sl" else self.enc.enc(x, []) for x in rec[1:]]
                (reads if ctx == "r" else writes).append(rec)
            except Exception:
                continue
        for nm, c in info.look:
            try:
                k = eval(c, frame.f_globals, env)
                box = eval(nm, frame.f_globals, env)
                if isinstance(box, (dict, set, frozenset)):
                    looks.append([nm, self.enc.enc(k, []), 1 if k in box else 0])
            except Exception:
                continue
        return reads, writes, looks

    def locate(self, p, frame, new=False):
        """A place from the code with today's index values: "x", ["nums", 3] or {"n": node}. None if there is nothing there."""
        ev = lambda c: eval(c, frame.f_globals, dict(frame.f_locals))  # noqa: E731
        if p[0] == "v":
            return p[1]
        if p[0] == "n":
            v = ev(p[1])
            return {"n": self.enc.oid(v)} if hasattr(v, "val") else None
        box, rec = ev(p[1]), [p[1]]
        for n, code in enumerate(p[2]):
            k = ev(code)
            if isinstance(box, dict):
                if k not in box and not (new and n == len(p[2]) - 1):
                    return None
            elif isinstance(k, int) and isinstance(box, (list, str, tuple, collections.deque)):
                k = int(k) + (len(box) if k < 0 else 0)
                if not 0 <= k < len(box):
                    return None
            else:
                return None
            rec.append(self.enc.enc(k, []))
            if n < len(p[2]) - 1:
                box = box[k]
        return rec

    def before(self, info, frame):
        """Where the values are before a statement runs: [target, [(value, sources)], new key]"""
        out, gone = [], {}
        for to, ch, key in info.moves:
            try:
                while ch[0] == "if":
                    ch = ch[2] if self.ev(ch[1], frame) else ch[3]
                opts = []
                for code, srcs in ch[1]:
                    places = []
                    for p in srcs:
                        q = self.locate(p, frame)
                        if q is not None and len(p) > 3:        # b, a = stack.pop(), stack.pop(): the second one is further down
                            again = gone.setdefault(p[1], [])
                            if id(p) not in again:
                                again.append(id(p))
                            q[1] += again.index(id(p)) * (1 if p[3] == "popleft" else -1)
                            q = q if 0 <= q[1] < len(self.ev(p[1], frame)) else None
                        if q is not None:
                            places.append(q)
                    opts.append((self.ev(code, frame) if code else None, places))
                rec = item = None
                if to[0] == "l":
                    rec = [to[1], to[2]]
                elif to[0] != "a":
                    rec = self.locate(to, frame, True)
                    if rec is None:
                        continue
                elif to[3]:
                    item = self.ev(to[3], frame)
                fresh = None
                if key is not None and isinstance(self.ev(to[1], frame), dict):         # d[x] = …: a new key comes from x
                    fresh = self.locate(key, frame) if self.ev(to[2][0], frame) not in self.ev(to[1], frame) else None
                out.append((to, rec, item, opts, fresh))
            except Exception:
                continue
        return out

    def travel(self, info, frame, known, cond, fid):
        """After the statement: [[to, from], …], and [to, from, 1] for the key of a new dict entry."""
        out = []
        for to, rec, item, opts, fresh in known:
            try:
                if to[0] == "a":
                    box = self.ev(to[1], frame)
                    if isinstance(box, (set, frozenset)):
                        if to[3] is None:
                            continue
                        rec = [to[1], self.enc.enc(item, [])]
                    elif isinstance(box, (list, collections.deque)):
                        at = {"append": len(box) - 1, "appendleft": 0}.get(to[2])
                        if at is None:
                            at = next((i for i, x in enumerate(box) if x is item or x == item), None)
                            if at is None:
                                continue
                        rec = [to[1], at]
                    else:
                        continue
                if len(opts) > 1:
                    now = self.ev(to[1], frame) if to[0] == "v" else None
                    if to[0] == "c":
                        now = self.ev(to[1], frame)
                        for code in to[2]:
                            now = now[self.ev(code, frame)]
                    elif to[0] == "a":
                        now = item
                    opts = [o for o in opts if o[0] is now or o[0] == now][:1]
                for _, srcs in opts:
                    out += [m for m in ([rec, s] for s in srcs if s != rec) if m not in out]
                if fresh is not None:
                    out.append([rec, fresh, 1])
            except Exception:
                continue
        if info.kind == "for" and cond:
            for arr, names, how, lo in info.gets:
                try:
                    box = self.ev(arr, frame)
                    if isinstance(box, (dict, set, frozenset)):         # the key is what the (first) variable holds now
                        key = [arr, self.enc.enc(self.ev(names[0], frame), [])]
                        out.append([names[0], key, 2])
                        out += [[nm, key] for nm in names[1:]]
                    elif how in ("items", "keys"):
                        continue
                    elif isinstance(box, (list, str, tuple, collections.deque)):
                        n = self.loops.get((fid, info.first), 0)
                        i = len(box) - 1 - n if how == "back" else (self.ev(lo, frame) if lo else 0) + n
                        out += [[nm, [arr, i]] for nm in names if 0 <= i < len(box)]
                except Exception:
                    continue
        return out[:6]

    def snapshot(self, frame, fid, step, extra=None):
        """Record the variables that changed since this frame was last shown."""
        now, todo, changed = {}, [], {}
        vals = self.vars_of(frame)
        for k, v in vals.items():
            now[k] = self.enc.enc(v, todo)
        if self.dyn:
            env = {**frame.f_globals, **frame.f_locals}
            for key, codes in self.dyn:
                now[key] = None
                for code in codes:
                    try:
                        now[key] = self.enc.enc(eval(code, env), todo)
                        break
                    except Exception:
                        continue
        for k, v in (extra or {}).items():
            now[k] = v
        old = self.last_vars.setdefault(fid, {})
        text = {k: json.dumps(v, separators=(",", ":")) for k, v in now.items()}
        for k, t in text.items():
            if old.get(k) != t and not (t == "null" and k[0] == "#" and k not in old):
                changed[k] = now[k]
        gone = [k for k in old if k not in text]
        self.last_vars[fid] = text
        if changed:
            step["v"] = changed
        if gone:
            step["x"] = gone
        heap = self.enc.nodes(todo)
        if heap:
            step["h"] = heap
        return changed

    def add(self, step):
        text = self.out.getvalue()
        if len(text) > self.out_at:
            step["o"] = text[self.out_at:]
            self.out_at = len(text)
        self.steps.append(step)
        if len(self.steps) >= self.max:
            self.truncated = True
            raise StopTrace()

    # -- events -------------------------------------------------------------
    def trace(self, frame, event, arg):
        code = frame.f_code
        if code.co_filename != FILE or code.co_name.startswith("<") or code.co_name in ("__repr__", "__lt__", "__eq__", "__hash__", "__str__"):
            return None
        if event == "call":
            self.on_call(frame)
        elif event == "line":
            self.on_line(frame)
        elif event == "return":
            self.on_return(frame, arg)
        elif event == "exception":
            p = self.pending.get(self.stack[-1][0]) if self.stack else None
            if p:
                p["exc"] = True
        return self.trace

    def on_call(self, frame):
        parent = self.stack[-1][0] if self.stack else -1
        fid = len(self.calls)
        fn = frame.f_code.co_name
        n = frame.f_code.co_argcount
        names = [a for a in frame.f_code.co_varnames[:n] if a != "self"]
        args = {a: frame.f_locals[a] for a in names if a in frame.f_locals}
        self.stack.append((fid, frame))
        if self.label:
            try:
                label = fill(self.label, dict(frame.f_locals), frame.f_globals)
            except Exception:
                label = ", ".join(tag(v) for v in args.values())
        else:
            label = ", ".join(tag(v) for v in args.values())
        self.calls.append([parent, fn, label, len(self.steps), None, None] + self.call_site(fn, parent))
        line = frame.f_code.co_firstlineno
        d = self.info["lines"].get(line)
        while d is not None and d.kind != "def" and line < frame.f_lineno:   # skip decorators
            line += 1
            d = self.info["lines"].get(line)
        step = {"l": line, "k": "c", "f": fid}
        self.snapshot(frame, fid, step)
        note = self.notes.get(line)
        if note:
            step["n"] = self.note(note, frame, None, line)
        elif parent == -1 and self.op is None:
            step["n"] = "Start with " + ", ".join(f"`{a}` = {short(v, 46)}" for a, v in args.items()) + "." if args else "Start."
        else:
            step["n"] = f"Call `{fn}(" + ", ".join(f"{a}={short(v, 24)}" for a, v in args.items()) + ")`."
        self.add(step)

    def call_site(self, fn, parent):
        """[line that is waiting for this call, 'left'/'right'/'next' if it was called on that child]"""
        p = self.pending.get(parent)
        if not p:
            return [None, None]
        p["calls"] = p.get("calls", 0) + 1
        found = []

        def walk(node):             # calls in the order Python makes them
            for ch in ast.iter_child_nodes(node):
                walk(ch)
            if isinstance(node, ast.Call) and (getattr(node.func, "id", None) == fn or getattr(node.func, "attr", None) == fn):
                found.append(node)

        for n in header_nodes(p["info"].node):
            walk(n)
        side = None
        if found:
            c = found[(p["calls"] - 1) % len(found)]
            side = next((a.attr for a in c.args if isinstance(a, ast.Attribute) and a.attr in ("left", "right", "next")), None)
        return [p["line"], side]

    def on_line(self, frame):
        fid = self.stack[-1][0]
        line = frame.f_lineno
        info = self.info["lines"].get(line)
        if info is None:
            return
        p = self.pending.get(fid)
        if p and p["info"] is info and info.simple and p["line"] <= line <= info.last:
            return      # still inside one multi-line statement
        if p and p["info"] is info and not info.simple and info.first < line <= info.last:
            return
        self.finish(frame, fid, line)
        r, w, q = self.touched(info, frame)
        cond = None
        if info.cond is not None:
            try:
                cond = bool(self.ev(info.cond, frame))
            except Exception:
                cond = None
        if info.kind == "for":
            key = (fid, info.first)
            inside = p and info.first <= p["line"] <= info.end and p["info"] is not info or (p and p["info"] is info)
            self.loops[key] = self.loops.get(key, -1) + 1 if inside else 0
        self.pending[fid] = {"info": info, "line": info.first, "r": r, "w": w, "q": q, "m": self.before(info, frame), "cond": cond, "exc": False}

    def finish(self, frame, fid, next_line, ret=None, returned=False):
        """The statement that was running has finished: record it as a step."""
        p = self.pending.pop(fid, None)
        if not p:
            return
        info = p["info"]
        if info.kind in ("def", "pass") and not returned:
            return
        step = {"l": p["line"], "f": fid}
        cond = p["cond"]
        if info.kind in ("if", "while", "for") and info.body and (cond is None or info.kind == "for"):
            if info.body > info.last or info.body != info.first:
                cond = (not returned) and next_line is not None and info.body <= next_line <= info.end and self.in_body(info, next_line)
            elif cond is None:
                cond = not returned
        extra = dict(self.iter_vars(frame, fid, info, cond))
        changed = self.snapshot(frame, fid, step, extra)
        for key in ("r", "w", "q"):
            if p[key]:
                step[key] = p[key]
        moves = self.travel(info, frame, p["m"], cond, fid)
        if moves:
            step["m"] = moves
        if cond is not None:
            step["c"] = 1 if cond else 0
        if returned:
            step["k"] = "r"
            step["rv"] = self.enc.enc(ret, [])
        note = self.notes.get(p["line"])
        text = self.note(note, frame, cond, p["line"], ret) if note else None
        step["n"] = text or self.auto_note(info, frame, changed, cond, returned, ret, step.get("h"))
        self.mark(info, frame, fid, cond, step)
        self.add(step)

    def in_body(self, info, line):
        """Is this line in the loop/if body (and not in its else part)?"""
        orelse = getattr(info.node, "orelse", None)
        if orelse and line >= orelse[0].lineno:
            return False
        return True

    def iter_vars(self, frame, fid, info, cond):
        """@x: which cell of nums the loop variable of 'for x in nums' came from."""
        env = None
        keep = {k: json.loads(v) for k, v in self.last_vars.get(fid, {}).items() if k[0] == "@"}
        if info.kind == "for" and info.iters:
            for arr, label, how, lo in info.iters:
                keep.pop("@" + label, None)
                if not cond:
                    continue
                n = self.loops.get((fid, info.first), 0)
                try:
                    env = env or dict(frame.f_locals)
                    box = eval(arr, frame.f_globals, env)
                    if not isinstance(box, (list, str, tuple, collections.deque)):
                        continue
                    start = eval(lo, frame.f_globals, env) if lo else 0
                    i = len(box) - 1 - n if how == "back" else start + n
                    keep["@" + label] = [arr, i]
                except Exception:
                    continue
        return keep

    def on_return(self, frame, value):
        fid = self.stack[-1][0]
        p = self.pending.get(fid)
        if p is not None:
            if p["exc"] and value is None and p["info"].kind != "return":
                # an exception is passing through: keep the statement for the error step
                self.failed = getattr(self, "failed", None) or (fid, p["line"], frame)
                self.pending.pop(fid, None)
            else:
                self.finish(frame, fid, None, value, True)
        self.stack.pop()
        c = self.calls[fid]
        c[4] = len(self.steps) - 1
        c[5] = self.enc.enc(value, [])

    # -- notes ----------------------------------------------------------------
    def note(self, text, frame, cond, line, ret=None):
        if "||" in text:
            yes, no = (t.strip() for t in text.split("||", 1))
            text = yes if cond or cond is None else no
        if not text:
            return None
        env = dict(frame.f_locals)
        env["ret"] = ret
        env["fmt"], env["nth"] = short, nth
        try:
            out = fill(text, env, frame.f_globals)
            return "N" + out[1:] if text[0] == "{" and out.startswith("node ") else out
        except Exception as e:
            if self.strict:
                raise RuntimeError(f"line {line}: note {text!r}: {type(e).__name__}: {e}") from e
            return None

    def auto_note(self, info, frame, changed, cond, returned, ret, heap=None):
        k = info.kind
        tail = ""
        if returned and k != "return":
            tail = " That was the last line, so the function ends here."
        if k in ("if", "while"):
            what = self.truth(info, frame, cond)
            then = {("if", True): "go inside", ("if", False): "skip this block", ("while", True): "run the loop body again", ("while", False): "the loop ends"}[k, bool(cond)]
            return f"{what}: {then}." + tail
        if k == "for":
            if not cond:
                return "Nothing left to loop over: the loop ends." + tail
            env = dict(frame.f_locals)
            bits = [f"`{t}` = {short(env[t], 40)}" for t in info.targets if t in env and t != "_"]
            return ("Next round: " + ", ".join(bits) + ".") if bits else "Next round of the loop."
        if k == "return":
            return f"Return {short(ret)}."
        if k == "break":
            return "`break`: leave the loop now."
        if k == "continue":
            return "`continue`: skip the rest of this round."
        env = self.vars_of(frame)
        bits = []
        for name in changed:
            if name[0] in "#@" or name not in env:
                continue
            bits.append(f"`{name}` is now {short(env[name], 56)}")
            if len(bits) == 3:
                break
        for i, rec in (heap or {}).items():
            if len(bits) >= 3 or len(self.steps) == 0:
                break
            node = self.enc.keep[i]
            for attr in ("next", "left", "right"):
                if hasattr(node, attr) and re.search(r"\." + attr + r"\b[^=]*=(?!=)", info.text):
                    bits.append(f"node {node.val}'s `{attr}` now points to {short(getattr(node, attr))}")
        if bits:
            return "; ".join(bits)[:1].upper() + "; ".join(bits)[1:] + "." + tail if bits[0][0] == "n" else "; ".join(bits) + "." + tail
        return f"Run `{info.text[:60]}`." + tail

    def truth(self, info, frame, cond):
        """Say why a condition came out the way it did."""
        t = info.node.test
        neg = isinstance(t, ast.UnaryOp) and isinstance(t.op, ast.Not)
        nm = name_of(t.operand if neg else t)
        if nm:
            try:
                v = eval(nm, frame.f_globals, dict(frame.f_locals))
                if v is None:
                    return f"`{nm}` is None"
                if hasattr(v, "val"):
                    return f"`{nm}` is {short(v)}, not None"
                if isinstance(v, (list, dict, set, str, tuple, collections.deque)):
                    return f"`{nm}` is {'not empty' if v else 'empty'}"
            except Exception:
                pass
        return f"`{info.test}` is {bool(cond)}"

    def mark(self, info, frame, fid, cond, step):
        """Chips above the player: one per round of the main loop."""
        if self.op is not None or len(self.stack) != 1:
            return
        at = len(self.steps)
        depth1 = isinstance(info.node, (ast.For, ast.While)) and self.main_loop(info, frame)
        if not depth1:
            if self.marks and self.marks[-1][2] is not None and not (self.marks[-1][2].first <= step["l"] <= self.marks[-1][2].end):
                self.marks.append([at, "finish", None])
            return
        if not cond:
            if not self.marks or self.marks[-1][1] != "finish":
                self.marks.append([at, "finish", None])
            return
        env = dict(frame.f_locals)
        if info.kind == "for":
            bits = []
            for t in info.targets:
                v = env.get(t)
                if t == "_" or isinstance(v, (list, dict, set)):
                    continue
                bits.append(f"{t}={short(v, 12)}")
                if len(bits) == (1 if "enumerate" in ast.dump(info.node.iter) else 2):
                    break
            label = " ".join(bits)
        else:
            names, seen = [], set()
            moving = {n.id for s in info.node.body for n in ast.walk(s) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)}
            for n in ast.walk(info.node.test):
                if isinstance(n, ast.Name) and n.id not in seen and n.id in env:
                    v = env[n.id]
                    seen.add(n.id)
                    if n.id not in moving:
                        continue
                    if isinstance(v, int) and not isinstance(v, bool):
                        names.append(f"{n.id}={v}")
                    elif hasattr(v, "val"):
                        names.append(f"{n.id}={v.val}")
            label = " ".join(names[:2])
        rounds = sum(1 for m in self.marks if m[2] is info)
        self.marks.append([at, label or f"round {rounds + 1}", info])

    def main_loop(self, info, frame):
        """Is this loop directly in the body of the function being solved?"""
        for f in ast.walk(self.info["tree"]):
            if isinstance(f, ast.FunctionDef) and f.lineno <= info.first <= f.end_lineno and f.name == frame.f_code.co_name:
                return info.node in f.body
        return False

    # -- running ----------------------------------------------------------------
    def run(self, fn, *args):
        old = sys.gettrace()
        ret = None
        with contextlib.redirect_stdout(self.out):
            sys.settrace(self.trace)
            try:
                ret = fn(*args)
            finally:
                sys.settrace(old)
        return ret

    def result(self, sig, args, out=None):
        marks = [[a, t] for a, t, _ in self.marks]
        if marks and marks[0][0] > 0:
            marks.insert(0, [0, "start"])
        if not sig["design"] and (len(marks) < 3 or any(it.get("calls") for it in self.view)):
            marks = self.call_marks() or marks
        calls = self.calls if len(self.calls) > 1 and not sig["design"] else []
        res = {"steps": self.steps, "marks": marks, "calls": calls, "view": self.view,
               "ptrs": {a: list(p.items()) for a, p in self.info["ptrs"].items()},
               "kinds": {k: sorted(v) for k, v in self.info["kinds"].items()}, "args": args}
        if self.truncated:
            res["truncated"] = self.max
        if self.error:
            res["error"] = self.error
        else:
            res["out"] = out
        return res

    def call_marks(self):
        n = len(self.calls)
        if n < 3:
            return None
        rows = self.calls if n <= 8 else [c for c in self.calls if not c[2].startswith("None")]     # calls on empty places are noise
        if len(rows) > 40:
            rows = [c for c in rows if c[0] <= 0]
        return [[c[3], f"{c[1]}({c[2]})" if len(c[2]) <= 16 else f"{c[1]}(…)"] for c in rows]


def trace_run(code, sig, args, notes=None, view=None, max_steps=600, strict=False):
    """Run one input under the tracer. Returns everything the player needs."""
    sig = parse_sig(sig) if isinstance(sig, str) else sig
    random.seed(4)              # the same "random" pivots every time
    ns = load(code)
    tr = Tracer(code, notes, view, max_steps, strict)
    out = None
    try:
        if sig["design"]:
            out = trace_design(tr, ns, sig, args)
        else:
            given = to_py(args, sig)
            keep = list(given)
            fn = entry(ns, sig)
            out = from_py(tr.run(fn, *given), given, sig, keep)
    except StopTrace:
        pass
    except Missing:
        raise
    except Exception as e:
        if strict:
            raise
        tr.error = describe(e)
        failed = getattr(tr, "failed", None)
        odd = isinstance(e, WrongKind)
        step = {"l": tr.error["line"] or (tr.steps[-1]["l"] if odd and tr.steps else 1), "k": "e", "n": f"{'Wrong kind of answer' if odd else tr.error['type']}: {tr.error['msg']}"}
        if failed:
            step["f"], frame = failed[0], failed[2]
            with contextlib.suppress(Exception):
                tr.snapshot(frame, failed[0], step)
        tr.steps.append(step)
    try:
        return tr.result(sig, args, out)
    finally:
        release()


def trace_design(tr, ns, sig, args):
    ops, arglists = args
    obj, out = None, []
    for i, (name, a) in enumerate(zip(ops, arglists)):
        tr.op = i
        at = len(tr.steps)
        a = copy.deepcopy(a)
        if obj is None:
            cls = entry(ns, sig)
            obj = tr.run(cls, *a)
            out.append(None)
        else:
            out.append(plain(tr.run(getattr(obj, name), *a)))
        label = f"{name}({', '.join(short(x, 14) for x in a)})"
        tr.marks.append([at, label, None])
        for s in tr.steps[at:]:
            s["op"] = i
    return out


# ---------------------------------------------------------------------------
# Random inputs (the "gen" of each problem is an expression using these)
# ---------------------------------------------------------------------------
class Gen:
    def __init__(self, seed=0):
        self.r = random.Random(seed)

    def int(self, a, b):
        return self.r.randint(a, b)

    def ints(self, a, b, lo, hi):
        """A list of a..b integers, each between lo and hi."""
        return [self.r.randint(lo, hi) for _ in range(self.r.randint(a, b))]

    def uniq(self, a, b, lo, hi):
        """Distinct integers."""
        n = min(self.r.randint(a, b), hi - lo + 1)
        return self.r.sample(range(lo, hi + 1), n)

    def up(self, a, b, lo, hi):
        return sorted(self.ints(a, b, lo, hi))

    def pair(self, nums):
        """[nums, target] with a target that exactly one pair adds up to."""
        ways = collections.Counter(a + b for a, b in itertools.combinations(nums, 2))
        ok = [t for t, n in ways.items() if n == 1]
        return [nums, self.r.choice(ok)] if ok else None

    def word(self, a, b, letters="abc"):
        return "".join(self.r.choice(letters) for _ in range(self.r.randint(a, b)))

    def words(self, a, b, c, d, letters="abc"):
        return [self.word(c, d, letters) for _ in range(self.r.randint(a, b))]

    def grid(self, a, b, values):
        """A rectangle with a..b rows and columns, filled from values."""
        rows, cols = self.r.randint(a, b), self.r.randint(a, b)
        return [[self.r.choice(values) for _ in range(cols)] for _ in range(rows)]

    def tree(self, a, b, lo, hi, uniq=False):
        """A random binary tree in LeetCode's level-order format."""
        n = self.r.randint(a, b)
        vals = self.r.sample(range(lo, hi + 1), n) if uniq else [self.r.randint(lo, hi) for _ in range(n)]
        root = None
        for v in vals:
            if root is None:
                root = TreeNode(v)
                continue
            node = root
            while True:
                side = self.r.choice(("left", "right"))
                nxt = getattr(node, side)
                if nxt is None:
                    setattr(node, side, TreeNode(v))
                    break
                node = nxt
        return read_tree(root)

    def bst(self, a, b, lo, hi):
        root = None
        for v in self.uniq(a, b, lo, hi):
            if root is None:
                root = TreeNode(v)
                continue
            node = root
            while True:
                side = "left" if v < node.val else "right"
                nxt = getattr(node, side)
                if nxt is None:
                    setattr(node, side, TreeNode(v))
                    break
                node = nxt
        return read_tree(root)

    def full_bst(self, levels):
        """A perfectly balanced search tree with the values 1 to 2**levels - 1."""
        out, parts = [], [(1, 2 ** levels - 1)]
        while parts:
            below = []
            for a, b in parts:
                m = (a + b) // 2
                out.append(m)
                if a < b:
                    below += [(a, m - 1), (m + 1, b)]
            parts = below
        return out

    def choice(self, xs):
        return self.r.choice(list(xs))

    def shuffled(self, xs):
        xs = list(xs)
        self.r.shuffle(xs)
        return xs

    def rotated(self, a, b, lo, hi):
        """A sorted list of distinct numbers, rotated by a random amount."""
        xs = sorted(self.uniq(a, b, lo, hi))
        k = self.r.randrange(len(xs)) if xs else 0
        return xs[k:] + xs[:k]

    def ops(self, cls, add, need, free=(), n=14, lo=-9, hi=9):
        """Calls for a stack or queue class that never pop from an empty one."""
        names, args, size = [cls], [[]], 0
        for _ in range(self.r.randint(3, n)):
            name = self.r.choice([add, add] + list(free) + (list(need) if size else []))
            names.append(name)
            args.append([self.r.randint(lo, hi)] if name == add else [])
            size += 1 if name == add else -1 if name == "pop" else 0
        return [names, args]

    def rpn(self, a, b):
        """A valid expression in reverse Polish notation with a..b numbers."""
        left, toks, vals = self.r.randint(a, b), [], []
        while left or len(vals) > 1:
            if left and (len(vals) < 2 or self.r.random() < .5):
                vals.append(self.r.randint(-9, 9))
                toks.append(str(vals[-1]))
                left -= 1
            else:
                y, x = vals.pop(), vals.pop()
                op = self.r.choice("+-*/" if y else "+-*")
                toks.append(op)
                vals.append(int(x / y) if op == "/" else {"+": x + y, "-": x - y, "*": x * y}[op])
        return toks

    def adj(self, a, b):
        """A connected, undirected graph as neighbour lists. Nodes count from 1."""
        n = self.r.randint(a, b)
        near = [set() for _ in range(n)]
        pairs = [(i, self.r.randrange(i)) for i in range(1, n)] + [(self.r.randrange(n), self.r.randrange(n)) for _ in range(n // 2)]
        for i, j in pairs:
            if i != j:
                near[i].add(j + 1)
                near[j].add(i + 1)
        return [sorted(s) for s in near]

    def linked(self, n, p):
        """A symmetric 0/1 matrix with ones on the diagonal: who is connected to whom."""
        m = [[int(i == j) for j in range(n)] for i in range(n)]
        for i in range(n):
            for j in range(i):
                if self.r.random() < p:
                    m[i][j] = m[j][i] = 1
        return m

    def edges(self, n, p, acyclic=False):
        """Directed edges [a, b] between 0..n-1 (b must come before a when acyclic)."""
        order = self.shuffled(range(n))
        out = []
        for i in range(n):
            for j in range(n):
                if i != j and self.r.random() < p and (not acyclic or i > j):
                    out.append([order[i], order[j]])
        return self.shuffled(out)


def generate(expr, seed):
    """Evaluate a problem's gen/big expression: 'g' is a Gen, 'r' its random."""
    g = Gen(seed)
    return eval(expr, {"g": g, "r": g.r, "range": range, "sorted": sorted, "list": list, "len": len, "min": min, "max": max, "sum": sum, "str": str, "abs": abs, "math": math, "chr": chr, "ord": ord, "set": set, "tuple": tuple, "zip": zip, "enumerate": enumerate})


# ---------------------------------------------------------------------------
# Input typed by the learner
# ---------------------------------------------------------------------------
TYPE_HELP = {
    "int": "a whole number, like 9", "float": "a number, like 2.5", "bool": "True or False", "str": 'text, like "abc"',
    "int[]": "a list of whole numbers, like [2, 7, 11]", "str[]": 'a list of texts, like ["eat", "tea"]', "float[]": "a list of numbers",
    "int[][]": "a list of lists, like [[1, 2], [3, 4]]", "str[][]": 'a list of lists of texts, like [["1", "0"], ["0", "1"]]',
    "list": "a list of whole numbers, like [1, 2, 3]", "list[]": "a list of lists, like [[1, 4], [2, 6]]",
    "tree": "a level-order list, like [3, 9, 20, None, None, 15, 7]", "node": "the value of a node in the tree",
    "graph": "for every node the list of its neighbours, like [[2], [1]]", "@pos": "the index the last node links back to, or -1",
    "ops": 'a list of method names, like ["MinStack", "push", "top"]', "args": "a list with the arguments of every call, like [[], [5], []]",
}


def fits(v, t):
    if t in ("int", "node", "@pos"):
        return isinstance(v, int) and not isinstance(v, bool)
    if t == "float":
        return isinstance(v, (int, float)) and not isinstance(v, bool)
    if t == "bool":
        return isinstance(v, bool)
    if t == "str":
        return isinstance(v, str)
    if t == "tree":
        return isinstance(v, list) and all(x is None or fits(x, "int") for x in v) and (not v or v[0] is not None)
    if t == "ops":
        return isinstance(v, list) and all(isinstance(x, str) for x in v)
    if t == "args":
        return isinstance(v, list) and all(isinstance(x, list) for x in v)
    if t == "graph":
        return fits(v, "int[][]") and all(1 <= x <= len(v) for row in v for x in row)
    inner = "int" if t == "list" else "list" if t == "list[]" else t[:-2] if t.endswith("[]") else None
    return inner is not None and isinstance(v, list) and all(fits(x, inner) for x in v)


def read_value(text, t):
    text = text.strip()
    try:
        words = re.sub(r"""("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(null|true|false)\b""",
                       lambda m: m.group(1) or {"null": "None", "true": "True", "false": "False"}[m.group(2)], text)
        v = json.loads(json.dumps(ast.literal_eval(words)))         # tuples become lists
    except (ValueError, SyntaxError, TypeError, MemoryError, RecursionError):
        if t == "str" and text[:1] not in "\"'":
            return text                                              # text without quotes is fine
        raise ValueError
    if t == "str" and not isinstance(v, str):
        return text
    if not fits(v, t):
        raise ValueError
    return v


def read_args(sig, texts, limit=1500):
    """One text per parameter -> the test arguments. Raises ValueError with a message for the learner."""
    sig = parse_sig(sig) if isinstance(sig, str) else sig
    out = []
    for (name, t), text in zip(sig["params"], texts):
        nice = "pos" if t == "@pos" else name
        if len(text) > limit:
            raise ValueError(f"`{nice}` is too long for a step-by-step picture. Use a smaller input.")
        try:
            out.append(read_value(text, t))
        except ValueError:
            raise ValueError(f"`{nice}` should be {TYPE_HELP.get(t, t)}.") from None
    types_ = [t for _, t in sig["params"]]
    for i, t in enumerate(types_):
        if t == "@pos" and not -1 <= out[i] < max(1, len(out[types_.index("list")])):
            raise ValueError("`pos` must be -1 or an index of the list.")
        if t == "node" and out[i] not in out[types_.index("tree")]:
            raise ValueError(f"`{sig['params'][i][0]}` must be a value in the tree.")
        if t == "ops":
            if len(out[0]) != len(out[1]):
                raise ValueError("Both lists need the same length: one list of arguments for every call.")
            if not out[0] or out[0][0] != sig["cls"]:
                raise ValueError(f'The first call must be "{sig["cls"]}" (the constructor).')
    return out


# ---------------------------------------------------------------------------
# Judging a learner's solution
# ---------------------------------------------------------------------------
def attempt(ns, sig, args, want, how):
    """One test with its own stdout. Returns {ok, out | err, ms, print}."""
    out, res = Out(), {}
    with contextlib.redirect_stdout(out):
        t = time.perf_counter()
        try:
            res["out"] = call(ns, sig, args)
            res["ms"] = round((time.perf_counter() - t) * 1000, 2)
            res["ok"] = same(res["out"], want, how, args)
        except BaseException as e:  # noqa: B902
            res.setdefault("ms", round((time.perf_counter() - t) * 1000, 2))
            res["err"], res["ok"] = describe(e), False
    res["print"] = out.getvalue()
    return res


def check(code, sig, how, ref, ex, edge, gen=None, big=None, runs=400, tell=None):
    """Judge like LeetCode: examples, awkward inputs, random inputs against our
    own solution (smallest failing one is reported) and one large input."""
    sig = parse_sig(sig) if isinstance(sig, str) else sig
    tell = tell or (lambda d: None)
    res = {"tests": [], "random": 0, "how": HOW_TEXT.get(how)}
    out = Out()
    with contextlib.redirect_stdout(out):
        try:
            ns = load(code)
            entry(ns, sig)
        except BaseException as e:  # noqa: B902
            return {**res, "load": describe(e), "ok": False, "print": out.getvalue()}
    known = [{"label": f"Example {i + 1}", **e} for i, e in enumerate(ex)] + [{**e} for e in edge]
    for e in known:
        tell({"stage": "tests", "label": e["label"], "args": e["args"], "want": e["out"], "tests": res["tests"]})
        r = attempt(ns, sig, e["args"], e["out"], how)
        res["tests"].append({"label": e["label"], "args": e["args"], "want": e["out"], **r})
    bad = next((t for t in res["tests"] if not t["ok"]), None)
    if bad:
        return {**res, "ok": False, "fail": bad}
    ref_ns = load(ref)
    if gen:
        seen, inputs = set(), []
        for seed in range(runs):
            a = generate(gen, seed)
            k = json.dumps(a)
            if a is not None and k not in seen:
                seen.add(k)
                inputs.append((len(k), seed, a))
        inputs.sort(key=lambda x: x[:2])
        t0 = time.perf_counter()
        for _, _, a in inputs:
            want = call(ref_ns, sig, a)
            tell({"stage": "random", "label": "a random input", "args": a, "want": want, "done": res["random"], "of": len(inputs), "tests": None})
            r = attempt(ns, sig, a, want, how)
            if not r["ok"]:
                return {**res, "ok": False, "fail": {"label": "random input", "args": a, "want": want, **r}}
            res["random"] += 1
            if time.perf_counter() - t0 > 4:
                break
    if big:
        a = generate(big, 0)
        t = time.perf_counter()
        want = call(ref_ns, sig, a)
        ref_ms = round((time.perf_counter() - t) * 1000, 2)
        tell({"stage": "big", "label": "a large input", "size": size_of(sig, a), "ref_ms": ref_ms, "random": res["random"], "tests": None})
        r = attempt(ns, sig, a, want, how)
        res["big"] = {"ok": r["ok"], "ms": r["ms"], "ref_ms": ref_ms, "size": size_of(sig, a), **({"err": r["err"]} if "err" in r else {})}
        if "out" in r and not r["ok"]:
            res["big"].update(out=short(r["out"], 90), want=short(want, 90))
    res["ok"] = True
    return res


def size_of(sig, args):
    """'20,000 items' for the large test."""
    if sig["design"]:
        return f"{len(args[0]):,} calls"
    size = lambda a: len(a) if hasattr(a, "__len__") else 0  # noqa: E731
    i = max(range(len(args)), key=lambda i: size(args[i]))
    best, kind, n = args[i], sig["params"][i][1], size(args[i])
    numbers = [(a, name) for a, (name, _) in zip(args, sig["params"]) if isinstance(a, int)]
    if n < 30 and numbers and max(numbers)[0] > n:      # the work depends on a number, not on a list
        return "{1} = {0:,}".format(*max(numbers))
    if isinstance(best, str):
        return f"{n:,} letters"
    if kind == "list[]":
        return f"{sum(map(len, best)):,} nodes in {n:,} lists"
    if kind in ("list", "tree", "graph"):
        return f"{n:,} nodes"
    if n and isinstance(best[0], list) and best[0] and all(isinstance(r, list) and len(r) == len(best[0]) for r in best) and len(best[0]) > 3:
        return f"{n:,} × {len(best[0]):,} cells"
    return f"{n:,} items"


def picture(sig, args, view=None):
    """A one-step trace that only shows the input (for the Examples tab)."""
    sig = dict(parse_sig(sig) if isinstance(sig, str) else sig, ret="int")
    names = [n for n, t in sig["params"] if t != "@pos"]
    tr = trace_run(f"class Solution:\n    def {sig['fn']}(self, {', '.join(names)}):\n        return 0", sig, args, {}, view)
    tr["steps"], tr["calls"], tr["marks"] = tr["steps"][:1], [], []
    tr.pop("args", None)
    return tr


# ---------------------------------------------------------------------------
# Requests from the page (JSON in, JSON out)
# ---------------------------------------------------------------------------
def serve(text, tell=None):
    q = json.loads(text)
    kind = q.pop("kind")
    say = (lambda d: tell(json.dumps(d))) if tell else None
    try:
        if kind == "args":
            res = {"args": read_args(q["sig"], q["texts"], q.get("limit", 1500))}
        elif kind == "run":
            res = run_one(q["code"], q["sig"], q["args"])
            if "ref" in q:
                res["want"] = call(load(q["ref"]), parse_sig(q["sig"]), q["args"])
                if "out" in res:
                    res["ok"] = same(res["out"], res["want"], q.get("how", "eq"), q["args"])
        elif kind == "check":
            res = check(tell=say, **q)
        elif kind == "trace":
            notes = {int(k): v for k, v in (q.get("notes") or {}).items()}
            res = trace_run(q["code"], q["sig"], q["args"], notes, q.get("view"), q.get("max", 600))
            if "ref" in q:
                q["want"] = [call(load(q["ref"]), parse_sig(q["sig"]), q["args"])]
            if "want" in q:
                res["want"], res["good"] = q["want"][0], "out" in res and same(res["out"], q["want"][0], q.get("how", "eq"), q["args"])
        elif kind == "ping":
            res = {"python": sys.version.split()[0]}
        else:
            import coach
            res = coach.serve(kind, q, say)
    except (Missing, SyntaxError) as e:
        res = {"load": describe(e)}
    except ValueError as e:
        res = {"bad": str(e)}
    return json.dumps(res, ensure_ascii=False, default=str)
