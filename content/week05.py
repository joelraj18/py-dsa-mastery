"""Week 5: stacks, queues and the first linked lists."""
from dsl import *

week(5, "Stacks, queues & linked lists", "Use a stack whenever the most recent item matters most, keep a stack in order to find the next bigger item, and move through linked lists with two or three pointers.", "Stacks & queues", short="Stacks & linked lists")

p(20, "Valid Parentheses", "valid-parentheses", "E", "isValid(s:str)->bool",
  tags="string, stack", pats="match-stack",
  task="`s` contains only `()[]{}`. Return `True` if every bracket is closed by the same kind of bracket, in the right order.",
  limits="1 ≤ len(s) ≤ 10,000; only the characters `()[]{}`",
  means="10,000 brackets are done in a blink with one pass.",
  idea="The bracket opened **last** must be closed **first**. That's a stack: push every opening bracket, and let each closing bracket match the one on top.",
  plan=["Map each closing bracket to its opening one.", "Opening bracket: push it.", "Closing bracket: the top of the stack must be its partner. Pop it, or return False.", "At the end the stack must be empty."],
  traps=["Check that the stack isn't empty before you look at the top: `\"]\"` starts with a closing bracket.",
         "Return `not stack`, not `True`. Leftover opening brackets like `\"((\"` are invalid.",
         "Counting brackets isn't enough: `\"([)]\"` has equal counts but the wrong order."],
  ex=[E("()", out=True), E("()[]{}", out=True), E("(]", out=False), E("([])", out=True)],
  edge={"starts with a closing bracket": ("]",), "never closed": ("((",), "wrong order": ("([)]",), "deeply nested": ("{[()]}",), "one bracket": ("(",)},
  gen="[g.choice([g.word(1, 8, '()[]{}'), g.word(1, 4, '(') + g.word(1, 4, ')'), g.choice(['()', '[]', '{}', '([])', '{()}']) * g.int(1, 2)])]", big="['([{}])' * 8000]",
  show={"nested": ("{[()]}",), "wrong order": ("([)]",)},
  ask=["Can there be other characters?", "Is an empty string valid?", "Which kinds of brackets are there?"],
  follow=["Only one kind of bracket: can you do it without a stack? (A counter.)", "Return the length of the longest valid part. (LeetCode 32.)", "Fewest brackets to remove to make it valid. (LeetCode 1249.)"])
sol("Stack", "O(n)", "O(n)", '''
class Solution:
    def isValid(self, s: str) -> bool:
        pairs = {")": "(", "]": "[", "}": "{"}          #: Each closing bracket, and the opening one it needs.
        stack = []                                      #: Opening brackets that still have to be closed.
        for c in s:                                     #: Next: {c}. || Every bracket has been read.
            if c not in pairs:                          #: {c} opens something. || {c} closes something.
                stack.append(c)                         #: Push it: it has to be closed later.
            elif not stack or stack.pop() != pairs[c]:  #: {c} doesn't match the bracket that was opened last. || The last opened bracket was {pairs[c]}: a match, so it's gone.
                return False                            #: Not valid.
        return not stack                                #: {="Nothing is left open: valid." if not stack else str(len(stack)) + " still open: not valid."}
''', ["s", "pairs hide", "stack"])
sol("Remove pairs", "O(n²)", "O(n)", '''
class Solution:
    def isValid(self, s: str) -> bool:
        while "()" in s or "[]" in s or "{}" in s:                          #: There is still a pair right next to each other in {s}. || No pairs left in {s}.
            s = s.replace("()", "").replace("[]", "").replace("{}", "")     #: Remove all such pairs: {s} remains.
        return s == ""                                                      #: {="Everything was removed: valid." if s == "" else "Something is left over: not valid."}
''', ["s cells"], note="Easy to understand, but each round copies the string. Good to mention, not to submit.")

p(155, "Min Stack", "min-stack", "M", "class MinStack", cmp="ops",
  tags="stack, design", pats="min-stack",
  task="Design a stack with `push(val)`, `pop()`, `top()` and `getMin()`. Every one of them must take O(1) time.",
  limits="-2³¹ ≤ val ≤ 2³¹ - 1; at most 30,000 calls; `pop`, `top` and `getMin` never on an empty stack",
  means="The task asks for O(1) per call. Searching for the minimum each time could take 225 million steps.",
  idea="When something is popped, the minimum may go back to an older value. So remember the minimum **at every height**: a second stack that always holds the smallest value up to that point.",
  plan=["Keep a stack of values and a stack of minimums.", "Push: also push `min(val, current minimum)`.", "Pop: pop both.", "`getMin` is the top of the second stack."],
  traps=["One variable for the minimum isn't enough: after popping it, you don't know the previous one.",
         "If you only push new minimums to save space, use `<=`. Otherwise two equal minimums break it.",
         "`min(self.stack)` is O(n), which is not allowed."],
  ex=[E(["MinStack", "push", "push", "push", "getMin", "pop", "top", "getMin"], [[], [-2], [0], [-3], [], [], [], []], out=[None, None, None, None, -3, None, 0, -2])],
  edge={"same minimum twice": (["MinStack", "push", "push", "getMin", "pop", "getMin"], [[], [1], [1], [], [], []]), "falling values": (["MinStack", "push", "push", "push", "getMin", "pop", "getMin", "pop", "getMin"], [[], [3], [2], [1], [], [], [], [], []]),
        "empty it, then use it again": (["MinStack", "push", "pop", "push", "getMin", "top"], [[], [5], [], [7], [], []])},
  gen="g.ops('MinStack', 'push', ['pop', 'top', 'getMin'])", big="(lambda n: [['MinStack'] + ['push'] * n + ['getMin', 'pop'] * n, [[]] + [[-i] for i in range(n)] + [[], []] * n])(8000)",
  show={"Example 1": (["MinStack", "push", "push", "push", "getMin", "pop", "top", "getMin"], [[], [-2], [0], [-3], [], [], [], []])},
  ask=["Can pop, top or getMin be called on an empty stack? (No.)", "Can values repeat?", "Does pop return the value? (Not here.)"],
  follow=["Use less extra memory when the minimum rarely changes.", "Add `getMax` as well.", "A queue with O(1) minimum? (Monotonic deque.)"])
sol("Second stack of minimums", "O(1) each", "O(n)", '''
class MinStack:

    def __init__(self):
        self.stack = []                                                 #: One stack for the values…
        self.mins = []                                                  #: …and one for the smallest value at each height.

    def push(self, val: int) -> None:
        self.stack.append(val)                                          #: Push {val}.
        self.mins.append(min(val, self.mins[-1]) if self.mins else val) #: The smallest value is now {self.mins[-1]}. Push that on the second stack.

    def pop(self) -> None:
        self.stack.pop()                                                #: Remove the top value…
        self.mins.pop()                                                 #: …and the minimum that belonged to it.

    def top(self) -> int:
        return self.stack[-1]                                           #: The top value is {ret}.

    def getMin(self) -> int:
        return self.mins[-1]                                            #: The minimum is on top of the second stack: {ret}.
''', ["self.stack stack", "self.mins stack"])
sol("Pairs in one stack", "O(1) each", "O(n)", '''
class MinStack:

    def __init__(self):
        self.stack = []                                         #: Every item is a pair: (value, smallest value so far).

    def push(self, val: int) -> None:
        low = min(val, self.stack[-1][1]) if self.stack else val    #: The smallest value including {val} is {low}.
        self.stack.append((val, low))                           #: Push the pair {(val, low)}.

    def pop(self) -> None:
        self.stack.pop()                                        #: The value and its minimum go together.

    def top(self) -> int:
        return self.stack[-1][0]                                #: The value is the first half of the top pair: {ret}.

    def getMin(self) -> int:
        return self.stack[-1][1]                                #: The minimum is the second half: {ret}.
''', ["self.stack stack"], note="The same idea with one list. Impossible to get the two stacks out of step.")

p(150, "Evaluate Reverse Polish Notation", "evaluate-reverse-polish-notation", "M", "evalRPN(tokens:str[])->int",
  tags="array, stack, math", pats="eval-stack",
  task="In reverse Polish notation the operator comes after its two numbers: `2 1 +` means 2 + 1. Evaluate `tokens`. Division cuts off the decimals (towards zero).",
  limits="1 ≤ len(tokens) ≤ 10,000; numbers from -200 to 200",
  means="One pass over 10,000 tokens is done in a blink.",
  idea="An operator always works on the two **most recent** numbers. Push numbers on a stack; for an operator pop two, calculate, and push the result back.",
  plan=["Number: push it.", "Operator: pop `b`, then pop `a`.", "Push the result of `a op b`.", "The last item on the stack is the answer."],
  traps=["Order matters: the **first** one you pop is the right-hand number. `a - b`, not `b - a`.",
         "`-7 // 2` is -4 in Python, because `//` rounds down. Use `int(a / b)` to cut towards zero.",
         "`\"-11\".isdigit()` is False. Test for the four operators instead."],
  ex=[E(["2", "1", "+", "3", "*"], out=9, why="(2 + 1) × 3"), E(["4", "13", "5", "/", "+"], out=6, why="4 + 13 / 5"), E(["10", "6", "9", "3", "+", "-11", "*", "/", "*", "17", "+", "5", "+"], out=22)],
  edge={"one number": (["42"],), "negative division": (["-7", "2", "/"],), "order of minus": (["5", "8", "-"],), "negative number": (["-3", "4", "*"],), "zero divided": (["0", "3", "/"],)},
  gen="[g.rpn(1, 6)]", big="[['1'] + ['1', '+'] * 20000]", show={"Example 1": (["2", "1", "+", "3", "*"],), "with minus and divide": (["20", "4", "6", "-", "/"],)},
  ask=["How should division round?", "Is the input always valid?", "Can a number be negative?"],
  follow=["Turn a normal expression into reverse Polish notation. (Shunting yard.)", "Evaluate a normal expression with brackets. (Basic Calculator: LeetCode 224.)", "Why does this notation never need brackets?"])
sol("Stack", "O(n)", "O(n)", '''
class Solution:
    def evalRPN(self, tokens: List[str]) -> int:
        stack = []                              #: Numbers waiting to be used.
        for t in tokens:                        #: Next token: {t}. || Every token has been read.
            if t not in ("+", "-", "*", "/"):   #: {t} is a number. || {t} is an operator.
                stack.append(int(t))            #: Push {int(t)}.
                continue
            b, a = stack.pop(), stack.pop()     #: Take the two latest numbers: b = {b} (popped first) and a = {a}.
            if t == "+":
                stack.append(a + b)             #: {a} + {b} = {a + b}. Push it.
            elif t == "-":
                stack.append(a - b)             #: {a} − {b} = {a - b}. Push it.
            elif t == "*":
                stack.append(a * b)             #: {a} × {b} = {a * b}. Push it.
            else:
                stack.append(int(a / b))        #: {a} ÷ {b} = {int(a / b)}, with the decimals cut off. Push it.
        return stack[0]                         #: One number is left: {stack[0]}.
''', ["tokens", "stack"])
sol("Recursion from the end", "O(n)", "O(n)", '''
class Solution:
    def evalRPN(self, tokens: List[str]) -> int:
        def value():                        #: Read the last token and work out its value.
            t = tokens.pop()                #: The last token is {t}.
            if t not in "+-*/":             #: {t} is a number. || {t} is an operator, so it needs two values.
                return int(t)               #: Its value is {int(t)}.
            b = value()                     #: The right-hand side is {b}.
            a = value()                     #: The left-hand side is {a}.
            if t == "+":
                return a + b                #: {a} + {b} = {a + b}.
            if t == "-":
                return a - b                #: {a} − {b} = {a - b}.
            if t == "*":
                return a * b                #: {a} × {b} = {a * b}.
            return int(a / b)               #: {a} ÷ {b} = {int(a / b)}.
        return value()                      #: The answer is {ret}.
''', ["tokens", "calls {''}"], note="The last operator is applied last, so reading backwards gives the expression tree. The call stack does the job of your own stack.")

p(496, "Next Greater Element I", "next-greater-element-i", "E", "nextGreaterElement(nums1:int[], nums2:int[])->int[]",
  tags="array, monotonic stack, hash map", pats="mono-stack",
  task="All numbers in `nums2` are different, and `nums1` is a part of them. For each number in `nums1`, find the first **bigger** number to its right in `nums2`, or -1.",
  limits="1 ≤ len(nums1) ≤ len(nums2) ≤ 1,000; 0 ≤ nums1[i], nums2[j] ≤ 10,000; all different; every number of `nums1` is in `nums2`",
  means="Only 1,000 numbers, so two loops (1 million steps) pass. The follow-up on LeetCode asks for O(n + m).", small="at most 1,000 numbers",
  idea="Walk through `nums2` with a stack of numbers that are still waiting for something bigger. When a bigger number arrives, it's the answer for every smaller number on top of the stack.",
  plan=["Keep a stack of waiting numbers. From bottom to top they get smaller.", "For each `x` in `nums2`: while the top is smaller than `x`, pop it and record `x` as its answer.", "Push `x`.", "Look up each number of `nums1`, with -1 as the default."],
  traps=["Work on `nums2` first, then look the answers up. Searching for each number of `nums1` separately is O(n · m).",
         "It's a `while`, not an `if`: one big number can answer many waiting numbers.",
         "Numbers left on the stack have no bigger number: -1."],
  ex=[E([4, 1, 2], [1, 3, 4, 2], out=[-1, 3, -1]), E([2, 4], [1, 2, 3, 4], out=[3, -1])],
  edge={"falling numbers": ([3, 2, 1], [3, 2, 1]), "rising numbers": ([1, 2, 3], [1, 2, 3]), "one number": ([7], [7]), "answer far to the right": ([5], [5, 1, 2, 3, 9])},
  gen="(lambda b: [r.sample(b, g.int(1, len(b))), b])(g.uniq(1, 8, 0, 20))", big="[list(range(15000, 0, -1)), list(range(15000, 0, -1))]",
  show={"Example 1": ([4, 1, 2], [1, 3, 4, 2]), "one number answers many": ([5, 2, 1], [5, 3, 2, 1, 4, 6])},
  ask=["Are all numbers different? (Yes, so a map from number to answer works.)", "Is `nums1` always inside `nums2`?", "What do I return if there's nothing bigger?"],
  follow=["The list is circular. (Go round twice: LeetCode 503.)", "Return how far away the bigger number is. (Daily Temperatures: LeetCode 739.)", "Find the previous **smaller** number instead. What changes?"])
sol("Monotonic stack", "O(n + m)", "O(n)", '''
class Solution:
    def nextGreaterElement(self, nums1: List[int], nums2: List[int]) -> List[int]:
        bigger = {}                                 #: Map: number → the first bigger number to its right.
        stack = []                                  #: Numbers still waiting for a bigger one.
        for x in nums2:                             #: Next number: {x}. || Whatever is still on the stack has no bigger number.
            while stack and stack[-1] < x:          #: {stack[-1]} is waiting, and {x} is bigger. || {="Nobody is waiting." if not stack else str(stack[-1]) + " is bigger than " + str(x) + ", so it keeps waiting."}
                bigger[stack.pop()] = x             #: Record {x} as its answer, and take it off the stack.
            stack.append(x)                         #: {x} starts waiting for something bigger.
        return [bigger.get(x, -1) for x in nums1]   #: Look up every number of nums1: {ret}.
''', ["nums2", "stack stack", "bigger", "nums1"])
sol("Search to the right", "O(n · m)", "O(1)", '''
class Solution:
    def nextGreaterElement(self, nums1: List[int], nums2: List[int]) -> List[int]:
        res = []
        for x in nums1:                                 #: Find the answer for {x}. || Every number has an answer.
            i = nums2.index(x)                          #: {x} is at index {i} of nums2.
            while i < len(nums2) and nums2[i] <= x:     #: {nums2[i]} isn't bigger than {x}: go right. || {="Reached the end: nothing bigger." if i == len(nums2) else str(nums2[i]) + " is bigger."}
                i += 1
            res.append(nums2[i] if i < len(nums2) else -1)  #: The answer for {x} is {res[-1]}.
        return res
''', ["nums1", "nums2 ptr=i", "res"])

p(739, "Daily Temperatures", "daily-temperatures", "M", "dailyTemperatures(temperatures:int[])->int[]",
  tags="array, monotonic stack", pats="mono-stack",
  task="For each day, return how many days you have to wait for a warmer temperature. If none comes, the answer is 0.",
  limits="1 ≤ len(temperatures) ≤ 100,000; 30 ≤ temperatures[i] ≤ 100",
  means="Searching forward from every day is up to 5 billion steps: too slow. You need O(n).",
  idea="Next Greater Element again, but with positions. The stack holds the **indexes** of days that are still waiting. A warmer day answers all the colder ones on top.",
  plan=["Fill the answer with zeros.", "For each day `i`: while the day on top of the stack is colder, pop it and store `i - j`.", "Push `i`.", "Days left on the stack keep their 0."],
  traps=["Store indexes, not temperatures: you need the distance.",
         "Warmer means strictly warmer, so equal temperatures keep waiting (`<`, not `<=`).",
         "It looks like O(n²), but each day is pushed once and popped at most once."],
  ex=[E([73, 74, 75, 71, 69, 72, 76, 73], out=[1, 1, 4, 2, 1, 1, 0, 0]), E([30, 40, 50, 60], out=[1, 1, 1, 0]), E([30, 60, 90], out=[1, 1, 0])],
  edge={"one day": ([50],), "getting colder": ([90, 80, 70],), "same temperature": ([70, 70, 70],), "warm at the end": ([60, 50, 40, 70],)},
  gen="[g.ints(1, 9, 30, 38)]", big="[list(range(20000, 0, -1)) + [30000]]",
  ask=["Does an equal temperature count as warmer?", "What do I return if it never gets warmer?", "How many days can there be?"],
  follow=["Can you do it with O(1) extra memory (besides the answer)?", "Return the warmer temperature instead of the distance.", "Find the largest rectangle in a histogram. (The same stack: LeetCode 84.)"])
sol("Monotonic stack", "O(n)", "O(n)", '''
class Solution:
    def dailyTemperatures(self, temperatures: List[int]) -> List[int]:
        res = [0] * len(temperatures)                       #: 0 means: no warmer day found.
        stack = []                                          #: Days that are still waiting for a warmer one.
        for i, t in enumerate(temperatures):                #: Day {i}: {t} degrees. || No days left. Whoever is still waiting keeps 0.
            while stack and temperatures[stack[-1]] < t:    #: Day {stack[-1]} ({temperatures[stack[-1]]}°) was waiting, and {t}° is warmer. || {="Nobody is waiting." if not stack else "Day " + str(stack[-1]) + " (" + str(temperatures[stack[-1]]) + "°) isn't colder, so it keeps waiting."}
                j = stack.pop()                             #: Take day {j} off the stack.
                res[j] = i - j                              #: It waited {i} − {j} = {res[j]} day{="" if res[j] == 1 else "s"}.
            stack.append(i)                                 #: Day {i} starts waiting.
        return res                                          #: The waiting time of every day.
''', ["temperatures bars ptr=i", "stack stack of=temperatures", "res ptr=i,j"])
sol("From the right, jump ahead", "O(n)", "O(1)", '''
class Solution:
    def dailyTemperatures(self, temperatures: List[int]) -> List[int]:
        n = len(temperatures)
        res = [0] * n
        for i in range(n - 2, -1, -1):                              #: Day {i} ({temperatures[i]}°), going backwards. || Every day is done.
            j = i + 1                                               #: Try the next day first.
            while j < n and temperatures[j] <= temperatures[i]:     #: Day {j} ({temperatures[j]}°) isn't warmer. || {="No warmer day exists." if j >= n else "Day " + str(j) + " (" + str(temperatures[j]) + "°) is warmer."}
                j = j + res[j] if res[j] else n                     #: {="Jump to the day that was warmer than that one: day " + str(j) + "." if j < n else "That day never got a warmer one, so there is none for us either."}
            res[i] = j - i if j < n else 0                          #: The answer for day {i} is {res[i]}.
        return res
''', ["temperatures bars ptr=i,j", "res ptr=i,j"], note="Uses the answers already found to skip ahead, so no stack is needed.")

p(232, "Implement Queue using Stacks", "implement-queue-using-stacks", "E", "class MyQueue", cmp="ops",
  tags="stack, queue, design", pats="two-stacks",
  task="Build a queue (first in, first out) from two stacks. Support `push(x)`, `pop()`, `peek()` and `empty()`.",
  limits="1 ≤ x ≤ 9; at most 100 calls; `pop` and `peek` never on an empty queue",
  means="Only 100 calls, so anything passes. The follow-up on LeetCode asks for O(1) per call on average.", small="at most 100 calls",
  idea="Pouring one stack into another turns the order around. New items go on the `inbox`. When the front is needed and the `outbox` is empty, pour everything over: now the oldest item is on top.",
  plan=["`push`: put the item on `inbox`.", "`peek`: if `outbox` is empty, move everything from `inbox` to it. The front is on top.", "`pop`: call peek first, then pop from `outbox`.", "`empty`: both stacks are empty."],
  traps=["Only pour when the outbox is **empty**. Otherwise newer items land on top of older ones.",
         "Each item is moved at most once, so the cost is O(1) per call on average, even though one call can be O(n).",
         "In real Python code use `collections.deque`. `list.pop(0)` is O(n)."],
  ex=[E(["MyQueue", "push", "push", "peek", "pop", "empty"], [[], [1], [2], [], [], []], out=[None, None, None, 1, 1, False])],
  edge={"push after pop": (["MyQueue", "push", "push", "pop", "push", "pop", "pop", "empty"], [[], [1], [2], [], [3], [], [], []]), "empty at the start": (["MyQueue", "empty"], [[], []]), "one item in and out": (["MyQueue", "push", "pop", "empty"], [[], [5], [], []])},
  gen="g.ops('MyQueue', 'push', ['pop', 'peek'], ['empty'], lo=1)", big="(lambda n: [['MyQueue'] + ['push'] * n + ['peek', 'pop'] * n, [[]] + [[i] for i in range(n)] + [[], []] * n])(8000)",
  show={"push after pop": (["MyQueue", "push", "push", "peek", "push", "pop", "pop", "empty"], [[], [1], [2], [], [3], [], [], []])},
  ask=["Can pop or peek be called on an empty queue? (No.)", "Is O(1) on average fine, or must every call be O(1)?", "Which stack operations may I use?"],
  follow=["Explain why the average cost is O(1). (Each item is pushed twice and popped twice.)", "Build a stack from queues. (LeetCode 225.)", "Where are two stacks used in practice? (Undo and redo, functional queues.)"])
sol("Pour over when needed", "O(1) on average", "O(n)", '''
class MyQueue:

    def __init__(self):
        self.inbox = []                             #: New items arrive here.
        self.outbox = []                            #: Items leave from here, oldest on top.

    def push(self, x: int) -> None:
        self.inbox.append(x)                        #: {x} goes on the inbox.

    def pop(self) -> int:
        self.peek()                                 #: Make sure the oldest item is on top of the outbox.
        return self.outbox.pop()                    #: Take it: {ret}.

    def peek(self) -> int:
        if not self.outbox:                         #: The outbox is empty: pour the inbox over. || The outbox still has the oldest item on top.
            while self.inbox:                       #: Move the next item over. || Everything is moved, and the order is turned around.
                self.outbox.append(self.inbox.pop())    #: {self.outbox[-1]} moves to the outbox.
        return self.outbox[-1]                      #: The front of the queue is {ret}.

    def empty(self) -> bool:
        return not self.inbox and not self.outbox   #: {="Both stacks are empty." if ret else "There is still something in a stack."}
''', ["self.inbox stack", "self.outbox stack"])
sol("Reorder on every push", "push O(n), rest O(1)", "O(n)", '''
class MyQueue:

    def __init__(self):
        self.stack = []                             #: Always keeps the oldest item on top.

    def push(self, x: int) -> None:
        helper = []
        while self.stack:                           #: Move everything out of the way. || Everything is moved out.
            helper.append(self.stack.pop())         #: {helper[-1]} waits in the helper stack.
        self.stack.append(x)                        #: {x} is the newest, so it goes to the bottom.
        while helper:                               #: Put the older items back on top. || Everything is back.
            self.stack.append(helper.pop())         #: {self.stack[-1]} is back.

    def pop(self) -> int:
        return self.stack.pop()                     #: The oldest item is on top: {ret}.

    def peek(self) -> int:
        return self.stack[-1]                       #: The oldest item is on top: {ret}.

    def empty(self) -> bool:
        return not self.stack                       #: {="It's empty." if ret else "It isn't empty."}
''', ["self.stack stack", "helper stack"], note="Simpler to reason about, but every push costs O(n).")

p(206, "Reverse Linked List", "reverse-linked-list", "E", "reverseList(head:list)->list", topic="Linked lists",
  tags="linked list, recursion", pats="reverse-list",
  task="Reverse a singly linked list and return its new first node.",
  limits="0 to 5,000 nodes; -5,000 ≤ val ≤ 5,000",
  means="One pass is enough. The recursive version goes 5,000 calls deep. Python's normal limit is 1,000, LeetCode allows more.",
  idea="Walk through the list and turn each arrow around. You need three things: the node before (`prev`), the node you're at (`cur`), and the next node, saved **before** you change the arrow.",
  plan=["`prev = None`, `cur = head`.", "Save `cur.next`.", "Point `cur.next` back to `prev`.", "Move both one step on. At the end `prev` is the new head."],
  traps=["Save `cur.next` before you overwrite it, or the rest of the list is lost.",
         "Return `prev`. At the end `cur` is None.",
         "The old head must point to None. Starting with `prev = None` takes care of it."],
  ex=[E([1, 2, 3, 4, 5], out=[5, 4, 3, 2, 1]), E([1, 2], out=[2, 1]), E([], out=[])],
  edge={"empty list": ([],), "one node": ([7],), "two nodes": ([1, 2],), "equal values": ([3, 3, 3],)},
  gen="[g.ints(0, 7, -9, 9)]", big="[list(range(5000))]", show={"Example": ([1, 2, 3, 4],), "one node": ([7],)},
  ask=["Can the list be empty?", "Do I change the list or build a new one?", "Is it singly linked?"],
  follow=["Reverse only the part from position a to b. (LeetCode 92.)", "Reverse in groups of k. (LeetCode 25.)", "How deep does the recursive version go? When is that a problem?"])
sol("Three pointers", "O(n)", "O(1)", '''
class Solution:
    def reverseList(self, head: Optional[ListNode]) -> Optional[ListNode]:
        prev, cur = None, head          #: Nothing is reversed yet. Start at the first node.
        while cur:                      #: We're at {cur}. || `cur` is None: every arrow has been turned.
            nxt = cur.next              #: Save the next node ({nxt}) before we change the arrow.
            cur.next = prev             #: Turn the arrow around: {cur} now points to {prev}.
            prev = cur                  #: `prev` moves to {prev}.
            cur = nxt                   #: `cur` moves to {cur}.
        return prev                     #: The new first node is {prev}.
''')
sol("Recursion", "O(n)", "O(n)", '''
class Solution:
    def reverseList(self, head: Optional[ListNode]) -> Optional[ListNode]:
        if not head or not head.next:           #: {="An empty list" if not head else "A single node"} is already reversed. || {head} has more nodes after it.
            return head                         #: Return {head}.
        new = self.reverseList(head.next)       #: Everything after {head} is reversed. Its first node is {new}.
        head.next.next = head                   #: The node after {head} now points back to it.
        head.next = None                        #: {head} is the last node now, so it points to None.
        return new                              #: The first node is still {new}.
''', note="Short, but it uses the call stack: with thousands of nodes Python reaches its recursion limit.")

p(876, "Middle of the Linked List", "middle-of-the-linked-list", "E", "middleNode(head:list)->list", topic="Linked lists",
  tags="linked list, two pointers", pats="fast-slow",
  task="Return the middle node of a linked list. If there are two middle nodes, return the second one.",
  limits="1 to 100 nodes; 1 ≤ val ≤ 100",
  means="Only 100 nodes, so anything passes. Interviewers like to see it in one pass.", small="at most 100 nodes",
  idea="Let one pointer take one step and another take two. When the fast one reaches the end, the slow one is exactly in the middle.",
  plan=["Start both at the head.", "While `fast` and `fast.next` exist: `slow` takes 1 step, `fast` takes 2.", "Return `slow`."],
  traps=["Check `fast and fast.next`, in that order. `fast.next.next` crashes otherwise.",
         "For an even length this gives the **second** middle. For the first one, use `while fast.next and fast.next.next`.",
         "Return the node, not its value."],
  ex=[E([1, 2, 3, 4, 5], out=[3, 4, 5]), E([1, 2, 3, 4, 5, 6], out=[4, 5, 6], why="two middles, return the second")],
  edge={"one node": ([1],), "two nodes": ([1, 2],), "three nodes": ([1, 2, 3],)},
  gen="[g.ints(1, 8, 0, 9)]", big="[list(range(20000))]",
  ask=["Which one if there are two middles?", "Can the list be empty?", "Return the node or the value?"],
  follow=["Delete the middle node. (LeetCode 2095.)", "Use this to split a list in half for merge sort. (LeetCode 148.)", "Find the node one third of the way in."])
sol("Slow and fast", "O(n)", "O(1)", '''
class Solution:
    def middleNode(self, head: Optional[ListNode]) -> Optional[ListNode]:
        slow = fast = head                  #: Both start at {head}.
        while fast and fast.next:           #: `fast` can take two more steps. || `fast` is at the end.
            slow = slow.next                #: `slow` takes one step, to {slow}.
            fast = fast.next.next           #: `fast` takes two steps, to {fast}.
        return slow                         #: `slow` is in the middle: {slow}.
''')
sol("Count first", "O(n)", "O(1)", '''
class Solution:
    def middleNode(self, head: Optional[ListNode]) -> Optional[ListNode]:
        n, cur = 0, head
        while cur:                      #: Count {cur}. || The list has {n} nodes.
            n += 1                      #: {n} so far.
            cur = cur.next
        cur = head                      #: Start again at the head.
        for _ in range(n // 2):         #: Take one step. || {n // 2} steps are done.
            cur = cur.next              #: Now at {cur}.
        return cur                      #: The middle is {cur}.
''', note="Two passes instead of one. Same complexity.")

p(141, "Linked List Cycle", "linked-list-cycle", "E", "hasCycle(head:list, pos:@pos)->bool", topic="Linked lists",
  tags="linked list, two pointers", pats="fast-slow seen-set",
  task="Return `True` if the list has a cycle: a node whose `next` points back to an earlier node. (`pos` in the examples is where the tail points to, -1 for no cycle. Your function doesn't get it.)",
  limits="0 to 10,000 nodes; -100,000 ≤ val ≤ 100,000; `pos` is -1 or an index of the list",
  means="A set of visited nodes is fast enough. The follow-up on LeetCode asks for O(1) memory.",
  idea="Two runners on a track. If the track is a circle, the faster one catches up with the slower one. If it isn't, the faster one simply reaches the end.",
  plan=["Start both at the head.", "Move `slow` by 1 and `fast` by 2.", "If they're ever the same node, there's a cycle.", "If `fast` reaches the end, there isn't."],
  traps=["Compare nodes with `is`, not their values: values may repeat.",
         "Compare **after** moving. At the start both are at the head, which proves nothing.",
         "Check `fast and fast.next` before you jump two."],
  ex=[E([3, 2, 0, -4], 1, out=True, why="the tail points back to index 1"), E([1, 2], 0, out=True), E([1], -1, out=False)],
  edge={"empty list": ([], -1), "one node, no cycle": ([1], -1), "one node pointing to itself": ([1], 0), "two nodes, no cycle": ([1, 2], -1), "equal values, no cycle": ([5, 5, 5], -1)},
  gen="(lambda a: [a, g.int(-1, len(a) - 1)])(g.ints(0, 7, 0, 5))", big="[list(range(10000)), 9000]", show={"Example 1": ([3, 2, 0, -4], 1), "no cycle": ([1, 2, 3, 4], -1)},
  ask=["Can the list be empty?", "Can values repeat?", "May I use extra memory?"],
  follow=["Return the node where the cycle starts. (LeetCode 142.)", "How long is the cycle?", "Why must the fast pointer meet the slow one, and never jump over it?"])
sol("Slow and fast", "O(n)", "O(1)", '''
class Solution:
    def hasCycle(self, head: Optional[ListNode]) -> bool:
        slow = fast = head                  #: Both start at the head.
        while fast and fast.next:           #: `fast` can still run. || `fast` reached the end, so there is no cycle.
            slow = slow.next                #: `slow` takes one step, to {slow}.
            fast = fast.next.next           #: `fast` takes two steps, to {fast}.
            if slow is fast:                #: They're at the same node: `fast` caught up, so there is a cycle. || Not at the same node.
                return True                 #: Return True.
        return False                        #: Return False.
''')
sol("Remember every node", "O(n)", "O(n)", '''
class Solution:
    def hasCycle(self, head: Optional[ListNode]) -> bool:
        seen = set()                #: Nodes we've already visited.
        while head:                 #: We're at {head}. || We reached the end, so there is no cycle.
            if head in seen:        #: We've been here before: a cycle. || First time here.
                return True         #: Return True.
            seen.add(head)          #: Remember {head}.
            head = head.next        #: Go to {head}.
        return False                #: Return False.
''', note="Easy to explain, but needs O(n) memory. The set stores the nodes themselves, not their values.")

p(21, "Merge Two Sorted Lists", "merge-two-sorted-lists", "E", "mergeTwoLists(list1:list, list2:list)->list", topic="Linked lists",
  tags="linked list, two pointers, recursion", pats="dummy-tail",
  task="Both lists are sorted. Join their nodes into one sorted list and return its first node.",
  limits="0 to 50 nodes in each list; -100 ≤ val ≤ 100; both lists are sorted",
  means="Only 50 nodes in each list, so anything passes. Aim for one pass that reuses the nodes.", small="at most 50 nodes in each list",
  idea="Compare the two front nodes, attach the smaller one to the end of the result, and move on in that list. A **dummy** first node saves you from treating the first step specially.",
  plan=["Create a dummy node, with `tail` pointing to it.", "While both lists have nodes: attach the smaller one, and move `tail`.", "Attach whatever is left of the other list.", "Return `dummy.next`."],
  traps=["Return `dummy.next`, not `dummy`.",
         "Don't forget the rest: `tail.next = list1 or list2`. No loop is needed, the rest is already linked.",
         "Move `tail` after attaching, or you overwrite the same arrow again and again."],
  ex=[E([1, 2, 4], [1, 3, 4], out=[1, 1, 2, 3, 4, 4]), E([], [], out=[]), E([], [0], out=[0])],
  edge={"one list is empty": ([], [1, 2]), "both empty": ([], []), "no overlap": ([1, 2], [3, 4]), "all equal": ([2, 2], [2, 2]), "different lengths": ([5], [1, 2, 4, 6])},
  gen="[g.up(0, 6, -5, 9), g.up(0, 6, -5, 9)]", big="[list(range(0, 10000, 2)), list(range(1, 10000, 2))]", show={"Example 1": ([1, 2, 4], [1, 3, 4]), "one list is longer": ([2], [1, 3, 4])},
  ask=["Can the lists be empty?", "Should I reuse the nodes or create new ones?", "Are both sorted from small to large?"],
  follow=["Merge k lists. (LeetCode 23.)", "Sort a linked list with this. (Merge sort: LeetCode 148.)", "What does the recursive version cost in memory?"])
sol("Dummy node and tail", "O(n + m)", "O(1)", '''
class Solution:
    def mergeTwoLists(self, list1: Optional[ListNode], list2: Optional[ListNode]) -> Optional[ListNode]:
        dummy = tail = ListNode()               #: A dummy node to hang the result on. `tail` is always the last node.
        while list1 and list2:                  #: Compare the fronts: {list1.val} and {list2.val}. || One of the lists is used up.
            if list1.val <= list2.val:          #: {list1.val} is smaller or equal: take it from list1. || {list2.val} is smaller: take it from list2.
                tail.next = list1               #: Attach {tail.next}.
                list1 = list1.next              #: list1 continues at {list1}.
            else:
                tail.next = list2               #: Attach {tail.next}.
                list2 = list2.next              #: list2 continues at {list2}.
            tail = tail.next                    #: The last node is now {tail}.
        tail.next = list1 or list2              #: Attach the rest in one go: {tail.next}.
        return dummy.next                       #: Skip the dummy: the result starts at {dummy.next}.
''')
sol("Recursion", "O(n + m)", "O(n + m)", '''
class Solution:
    def mergeTwoLists(self, list1: Optional[ListNode], list2: Optional[ListNode]) -> Optional[ListNode]:
        if not list1 or not list2:                                      #: One list is empty. || Both lists have a node.
            return list1 or list2                                       #: The answer is the other one: {ret}.
        if list1.val <= list2.val:                                      #: {list1.val} comes first. || {list2.val} comes first.
            list1.next = self.mergeTwoLists(list1.next, list2)          #: The rest is merged behind {list1}.
            return list1                                                #: Return {list1}.
        list2.next = self.mergeTwoLists(list1, list2.next)              #: The rest is merged behind {list2}.
        return list2                                                    #: Return {list2}.
''', note="Reads like the definition, but uses one stack frame per node.")
