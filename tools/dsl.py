"""The small vocabulary used by content/week*.py. See README, "Editing content"."""

WEEKS = []
PROBLEMS = []

DIFF = {"E": "Easy", "M": "Medium", "H": "Hard"}


def week(n, title, goal, topic, short=None):
    """short: a name of at most 20 letters for the list at the side"""
    WEEKS.append({"n": n, "title": title, "short": short, "goal": goal, "topic": topic, "problems": []})


class E:
    """An example: E(arg, arg, …, out=answer, why="one line")"""

    def __init__(self, *args, out=None, why=""):
        self.args, self.out, self.why = list(args), out, why


def p(num, title, slug, diff, sig, *, tags, pats, task, limits, means, idea, plan, traps, ex, edge, gen, ask, follow,
      cmp="eq", big=None, show=None, viz="", brute=None, note=None, topic=None, small=""):
    """One LeetCode problem.
    sig    "twoSum(nums:int[], target:int)->int[]" (types: see harness.py)
    limits LeetCode's official limits ("constraints"), split by ";"
    means  what the limits tell you about the speed you need
    small  "at most 50 nodes": LeetCode's inputs are much smaller than our large one, so a slow solution passes there
    ex     LeetCode's examples, with the answers LeetCode gives
    edge   {"label": (args…)}: awkward inputs; the answers are computed and cross-checked
    gen    expression for a random small input (g = Gen, r = random); big: a large one for timing
    show   {"label": (args…)}: inputs for the step-through (default: the first two examples)
    brute  extra solution, only used to double-check the answers
    """
    prob = {
        "id": f"lc{num}", "num": num, "title": title, "slug": slug, "diff": DIFF[diff], "sig": sig,
        "tags": [t.strip() for t in tags.split(",")], "patterns": pats.split(), "viz": viz.split(),
        "task": squash(task), "limits": [x.strip() for x in limits.split(";")], "means": squash(means), "small": small, "idea": squash(idea), "plan": [squash(x) for x in plan], "traps": [squash(x) for x in traps],
        "ex": ex, "edge": edge, "gen": gen, "big": big, "show": show, "cmp": cmp, "brute": brute, "note": note,
        "ask": [squash(x) for x in ask], "follow": [squash(x) for x in follow], "sols": [], "topic": topic or WEEKS[-1]["topic"],
    }
    WEEKS[-1]["problems"].append(prob)
    PROBLEMS.append(prob)


def sol(label, time, space, code, view=None, note=""):
    """A solution of the problem above it. '#: …' comments become the step notes."""
    PROBLEMS[-1]["sols"].append({"label": label, "time": time, "space": space, "code": code, "view": view or [], "note": squash(note)})


def revision(n, title, task):
    WEEKS[-1]["problems"].append({"id": f"rev{n}", "num": None, "title": title, "slug": None, "diff": "Revision", "task": squash(task), "revision": True})


def squash(s):
    return " ".join(s.split())
