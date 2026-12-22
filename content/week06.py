"""Week 6: more linked lists, then recursion and backtracking."""
from dsl import *

week(6, "Linked lists, recursion & backtracking", "Trust the recursive call, write the stopping case first, and learn the choose → explore → undo loop that solves every \"list all …\" problem.", "Linked lists", short="Lists & backtracking")

p(19, "Remove Nth Node From End of List", "remove-nth-node-from-end-of-list", "M", "removeNthFromEnd(head:list, n:int)->list",
  tags="linked list, two pointers", pats="nth-gap dummy-tail",
  task="Remove the `n`-th node counted from the **end** of the list, and return the first node.",
  limits="1 to 30 nodes; 0 ≤ val ≤ 100; `n` is at most the number of nodes",
  means="Only 30 nodes, so anything passes. The follow-up on LeetCode asks for one pass.", small="at most 30 nodes",
  idea="Send one pointer `n` steps ahead, then move both together. When the first reaches the end, the second is just before the node to remove.",
  plan=["Put a dummy node in front of the list.", "Move `fast` n steps ahead of `slow`.", "Move both until `fast` is at the last node.", "Skip one node: `slow.next = slow.next.next`. Return `dummy.next`."],
  traps=["Without a dummy node, removing the **first** node needs special code.",
         "To delete a node you must stand on the one **before** it.",
         "Return `dummy.next`, not `head`: the head itself may have been removed."],
  ex=[E([1, 2, 3, 4, 5], 2, out=[1, 2, 3, 5]), E([1], 1, out=[]), E([1, 2], 1, out=[1])],
  edge={"remove the first": ([1, 2, 3], 3), "remove the last": ([1, 2, 3], 1), "the only node": ([1], 1), "two nodes, remove the first": ([1, 2], 2)},
  gen="(lambda a: [a, g.int(1, len(a))])(g.ints(1, 7, 0, 9))", big="[list(range(10000)), 5000]", show={"Example 1": ([1, 2, 3, 4, 5], 2), "remove the first": ([1, 2, 3], 3)},
  ask=["Is n always valid?", "Does n count from 1?", "One pass, or are two fine?"],
  follow=["Do it in one pass. (You just did.)", "Return the n-th node from the end without removing it.", "Swap the n-th node from the start with the n-th from the end. (LeetCode 1721.)"])
sol("Two pointers, n apart", "O(n)", "O(1)", '''
class Solution:
    def removeNthFromEnd(self, head: Optional[ListNode], n: int) -> Optional[ListNode]:
        dummy = ListNode(0, head)           #: Put a dummy node in front, so the first node isn't special.
        slow = fast = dummy                 #: Both start at the dummy.
        for _ in range(n):                  #: `fast` goes ahead. || `fast` is {n} step{="" if n == 1 else "s"} ahead.
            fast = fast.next                #: `fast` is at {fast}.
        while fast.next:                    #: `fast` isn't at the last node yet: move both. || `fast` is at the last node, so `slow` is just before the node to remove.
            slow = slow.next                #: `slow` is at {slow}.
            fast = fast.next                #: `fast` is at {fast}.
        slow.next = slow.next.next          #: Skip the next node: `slow` now points to {slow.next}.
        return dummy.next                   #: The list starts at {dummy.next}.
''')
sol("Count first", "O(n)", "O(1)", '''
class Solution:
    def removeNthFromEnd(self, head: Optional[ListNode], n: int) -> Optional[ListNode]:
        size, cur = 0, head
        while cur:                          #: Count {cur}. || The list has {size} nodes.
            size += 1
            cur = cur.next
        dummy = cur = ListNode(0, head)     #: A dummy node in front.
        for _ in range(size - n):           #: One step forward. || We're just before the node to remove.
            cur = cur.next                  #: Now at {cur}.
        cur.next = cur.next.next            #: Skip the next node: {cur} now points to {cur.next}.
        return dummy.next                   #: The list starts at {dummy.next}.
''', note="Two passes, same complexity. The n-th from the end is number `size - n + 1` from the start.")

p(234, "Palindrome Linked List", "palindrome-linked-list", "E", "isPalindrome(head:list)->bool",
  tags="linked list, two pointers", pats="fast-slow reverse-list",
  task="Return `True` if the values of the list read the same forwards and backwards. Try to use O(1) extra memory.",
  limits="1 to 100,000 nodes; 0 ≤ val ≤ 9",
  means="Copying the values into a list is fast enough. The follow-up on LeetCode asks for O(1) memory.",
  idea="You can't walk backwards in a linked list. So find the middle, reverse the second half, and compare the two halves from the outside in.",
  plan=["Find the middle with a slow and a fast pointer.", "Reverse the list from the middle on.", "Compare the first half with the reversed half, node by node.", "Any difference: False."],
  traps=["Loop while the **reversed half** has nodes. The first half may be one node longer.",
         "For an odd length the middle node is compared with itself, which is fine.",
         "This changes the list. Say so, and offer to reverse it back."],
  ex=[E([1, 2, 2, 1], out=True), E([1, 2], out=False)],
  edge={"one node": ([5],), "odd length": ([1, 2, 1],), "differs in the middle": ([1, 2, 3, 1],), "all the same": ([4, 4, 4, 4],)},
  gen="(lambda a: [a + a[::-1][g.int(0, 1):] if r.random() < .5 else a + g.ints(0, 2, 0, 2)])(g.ints(1, 4, 0, 2))", big="[list(range(5000)) + list(range(4999, -1, -1))]", show={"Example 1": ([1, 2, 2, 1],), "odd length": ([1, 2, 3, 2, 1],)},
  ask=["May I change the list?", "May I use O(n) extra memory?", "Can the list be empty?"],
  follow=["Restore the list before you return.", "Do it with recursion. (Compare on the way back.)", "Why is reversing only half enough?"])
sol("Reverse the second half", "O(n)", "O(1)", '''
class Solution:
    def isPalindrome(self, head: Optional[ListNode]) -> bool:
        slow = fast = head                      #: Find the middle first.
        while fast and fast.next:               #: `fast` can still take two steps. || `slow` is in the middle: {slow}.
            slow = slow.next
            fast = fast.next.next               #: `slow` is at {slow}, `fast` at {fast}.
        prev = None
        while slow:                             #: Reverse the second half, starting with {slow}. || The second half is reversed. It starts at {prev}.
            nxt = slow.next                     #: Save the next node.
            slow.next = prev                    #: Turn the arrow around: {slow} points to {prev}.
            prev = slow
            slow = nxt                          #: Go on with {slow}.
        while prev:                             #: Compare {head} with {prev}. || Every pair matched.
            if head.val != prev.val:            #: {head.val} and {prev.val} differ. || Both are {head.val}.
                return False                    #: Not a palindrome.
            head, prev = head.next, prev.next   #: Move both one step.
        return True                             #: It's a palindrome.
''')
sol("Copy the values", "O(n)", "O(n)", '''
class Solution:
    def isPalindrome(self, head: Optional[ListNode]) -> bool:
        vals = []
        while head:                     #: Copy {head}. || All values are copied: {vals}.
            vals.append(head.val)
            head = head.next
        return vals == vals[::-1]       #: Compare the list with its reverse: {ret}.
''', note="Three lines and hard to get wrong. Start here, then offer the O(1) memory version.")

p(2, "Add Two Numbers", "add-two-numbers", "M", "addTwoNumbers(l1:list, l2:list)->list",
  tags="linked list, math", pats="add-carry dummy-tail",
  task="Two numbers are stored as linked lists with the digits **reversed** (342 is 2 → 4 → 3). Add them and return the sum in the same form.",
  limits="1 to 100 nodes in each list; 0 ≤ val ≤ 9; no leading zeros, except for the number 0",
  means="Up to 100 digits: too big for a normal 64-bit integer. That's why you add digit by digit. (Python's integers can grow, but interviewers want the digits.)", small="at most 100 digits",
  idea="Add like on paper, from the last digit to the first. The lists already start with the last digit, so go through both together and carry the 1.",
  plan=["Dummy node, `tail`, and `carry = 0`.", "While a list has digits **or** there's a carry: add both digits and the carry.", "New node: `total % 10`. New carry: `total // 10`.", "Return `dummy.next`."],
  traps=["Keep going while there's a carry: 5 + 5 = 10 needs an extra node.",
         "The lists may have different lengths. Treat a missing digit as 0.",
         "In other languages, turning the lists into integers overflows. In Python it works, but the interviewer wants the digit version."],
  ex=[E([2, 4, 3], [5, 6, 4], out=[7, 0, 8], why="342 + 465 = 807"), E([0], [0], out=[0]), E([9, 9, 9, 9, 9, 9, 9], [9, 9, 9, 9], out=[8, 9, 9, 9, 0, 0, 0, 1])],
  edge={"carry at the end": ([5], [5]), "different lengths": ([1, 8], [0]), "zero plus something": ([0], [7, 3]), "long carry": ([9, 9], [1])},
  gen="[[int(c) for c in str(g.int(0, 9999))[::-1]], [int(c) for c in str(g.int(0, 999))[::-1]]]", big="[[9] * 4000, [1]]", show={"Example 1": ([2, 4, 3], [5, 6, 4]), "carry at the end": ([9, 9], [1])},
  ask=["Are the digits stored in reverse?", "Can a number have leading zeros? (Only 0 itself.)", "Can the numbers be negative? (No.)"],
  follow=["The digits are in normal order. (Use two stacks or reverse first: LeetCode 445.)", "Add two binary strings. (LeetCode 67.)", "Multiply two numbers stored as strings. (LeetCode 43.)"])
sol("Digit by digit with a carry", "O(max(n, m))", "O(1)", '''
class Solution:
    def addTwoNumbers(self, l1: Optional[ListNode], l2: Optional[ListNode]) -> Optional[ListNode]:
        dummy = tail = ListNode()               #: A dummy node to hang the result on.
        carry = 0
        while l1 or l2 or carry:                #: There's still a digit or a carry to add. || No digits and no carry left.
            total = carry                       #: Start with the carry, {carry}.
            if l1:                              #: Add the digit {l1.val} of the first number. || The first number has no digits left.
                total += l1.val
                l1 = l1.next
            if l2:                              #: Add the digit {l2.val} of the second number. || The second number has no digits left.
                total += l2.val
                l2 = l2.next
            carry = total // 10                 #: The sum is {total}, so carry {carry}…
            tail.next = ListNode(total % 10)    #: …and write down {total % 10}.
            tail = tail.next                    #: Move on to the new last node.
        return dummy.next                       #: Skip the dummy node.
''')
sol("Turn them into integers", "O(n + m)", "O(n + m)", '''
class Solution:
    def addTwoNumbers(self, l1: Optional[ListNode], l2: Optional[ListNode]) -> Optional[ListNode]:
        def number(node):                               #: Read the number that starts at {node}.
            value, place = 0, 1
            while node:                                 #: The digit {node.val} counts {place} times. || The number is {value}.
                value += node.val * place
                place *= 10
                node = node.next
            return value                                #: Return {value}.

        total = number(l1) + number(l2)                 #: The sum is {total}.
        dummy = tail = ListNode()
        for d in reversed(str(total)):                  #: Write the digit {d}. || All digits are written.
            tail.next = ListNode(int(d))
            tail = tail.next
        return dummy.next                               #: Skip the dummy node.
''', note="Works in Python because integers can be any size. In an interview, mention it, then write the digit version.")

p(509, "Fibonacci Number", "fibonacci-number", "E", "fib(n:int)->int", topic="Recursion & backtracking",
  tags="recursion, dynamic programming, math", pats="recursion memo dp-line",
  task="Return the n-th Fibonacci number: 0, 1, 1, 2, 3, 5, 8, … Each number is the sum of the two before it, with `fib(0) = 0` and `fib(1) = 1`.",
  limits="0 ≤ n ≤ 30",
  means="Even plain recursion passes: fib(30) makes 2.7 million calls. But fib(50) would make 40 billion.",
  idea="The definition is already a recursive function. But plain recursion works the same values out again and again. Store each result the first time (a **memo**), and every value is computed once.",
  plan=["Stopping case: `fib(0) = 0`, `fib(1) = 1`.", "Otherwise `fib(n) = fib(n - 1) + fib(n - 2)`.", "Save each result in a map, and look there first.", "Or go from the bottom up with two variables."],
  traps=["Plain recursion takes about 1.6ⁿ calls. For n = 40 that's over 300 million.",
         "Write the stopping case first, or the recursion never ends.",
         "In the two-variable version, update both at once: `a, b = b, a + b`."],
  ex=[E(2, out=1), E(3, out=2), E(4, out=3)],
  edge={"zero": (0,), "one": (1,), "ten": (10,)},
  gen="[g.int(0, 18)]", big="[30]", show={"n = 5": (5,)},
  ask=["Does the sequence start with 0 or 1?", "How large can n be?", "Do I need all the numbers or only the last?"],
  follow=["Compute it in O(log n). (Matrix power.)", "What does `@cache` do for you?", "Climbing Stairs is the same recurrence. Why? (LeetCode 70.)"])
sol("Recursion with a memo", "O(n)", "O(n)", '''
class Solution:
    def fib(self, n: int) -> int:
        memo = {0: 0, 1: 1}                     #: We know the first two: fib(0) = 0 and fib(1) = 1.
        def f(k):                               #: What is fib({k})?
            if k not in memo:                   #: Not known yet. || Already known: {memo[k]}.
                memo[k] = f(k - 1) + f(k - 2)   #: {memo[k - 1]} + {memo[k - 2]} = {memo[k]}. Store it.
            return memo[k]                      #: fib({k}) is {memo[k]}.
        return f(n)                             #: The answer is {ret}.
''', ["calls {k}", "memo"])
sol("Two variables", "O(n)", "O(1)", '''
class Solution:
    def fib(self, n: int) -> int:
        a, b = 0, 1                 #: The first two numbers: {a} and {b}.
        for _ in range(n):          #: One step further. || {n} steps are done.
            a, b = b, a + b         #: Now a = {a} and b = {b}.
        return a                    #: The answer is {a}.
''', note="From the bottom up, keeping only the last two values. This is the one to write if they ask for O(1) memory.")
sol("Plain recursion", "O(2ⁿ)", "O(n)", '''
class Solution:
    def fib(self, n: int) -> int:                       #: What is fib({n})?
        if n < 2:                                       #: {n} is a stopping case. || {n} isn't a stopping case.
            return n                                    #: fib({n}) is {n}.
        return self.fib(n - 1) + self.fib(n - 2)        #: fib({n}) = {ret}.
''', ["calls {n}"], note="Look at how often the same number appears in the tree. That repetition is what the memo removes.")

p(50, "Pow(x, n)", "powx-n", "M", "myPow(x:float, n:int)->float", cmp="float", topic="Recursion & backtracking",
  tags="recursion, math, divide and conquer", pats="fast-pow recursion",
  task="Calculate `x` to the power `n`, without `**`. `n` can be negative and as large as 2³¹.",
  limits="-100 < x < 100; -2³¹ ≤ n ≤ 2³¹ - 1; x ≠ 0 or n > 0; -10⁴ ≤ xⁿ ≤ 10⁴",
  means="`n` can be 2 billion: far too many steps for a loop. Halving it takes about 31.",
  idea="`x¹⁰ = x⁵ · x⁵`. So work out half the power once and square it. Each step halves `n`, so even two billion takes only about 31 steps.",
  plan=["Negative `n`: calculate `1 / x^(-n)`.", "`n == 0`: the answer is 1.", "`half = pow(x, n // 2)`.", "Return `half * half`, times one more `x` if `n` is odd."],
  traps=["Call the recursion **once** and square the result. Calling it twice is O(n) again.",
         "Turn a negative power around first. `-1 // 2` is -1 in Python, so the recursion would never end.",
         "Multiplying in a loop is O(n): too slow for n = 2,000,000,000."],
  ex=[E(2.0, 10, out=1024.0), E(2.1, 3, out=9.261), E(2.0, -2, out=0.25, why="1 / 2² = 1 / 4")],
  edge={"power 0": (5.0, 0), "power 1": (3.0, 1), "negative base, odd power": (-2.0, 3), "negative base, even power": (-2.0, 4), "base 1": (1.0, 100), "between 0 and 1": (0.5, 4)},
  gen="[g.choice([2.0, 0.5, 3.0, -2.0, 1.5, -0.5, 1.0]), g.int(-8, 8)]", big="[1.000000004, 2000000000]", show={"Example 1": (2.0, 10), "Example 3": (2.0, -2)},
  ask=["Can n be negative or zero?", "Can x be 0?", "How exact must the answer be?"],
  follow=["Write it without recursion. (Walk through the bits of n.)", "Calculate `x^n mod m` for very large n. (Python: `pow(x, n, m)`.)", "Use the same trick for the n-th Fibonacci number."])
sol("Halve the power", "O(log n)", "O(log n)", '''
class Solution:
    def myPow(self, x: float, n: int) -> float:     #: Work out {x} to the power {n}.
        if n < 0:                                   #: Negative power: turn it around. || The power isn't negative.
            return 1 / self.myPow(x, -n)            #: 1 divided by the positive power: {ret}.
        if n == 0:                                  #: Anything to the power 0 is 1. || The power isn't 0.
            return 1.0                              #: Return 1.
        half = self.myPow(x, n // 2)                #: Half the power, {x}^{n // 2}, is {half}.
        if n % 2 == 0:                              #: {n} is even. || {n} is odd.
            return half * half                      #: {half} × {half} = {ret}.
        return half * half * x                      #: {half} × {half} × {x} = {ret}.
''', ["calls {x}^{n}"])
sol("Loop over the bits", "O(log n)", "O(1)", '''
class Solution:
    def myPow(self, x: float, n: int) -> float:
        if n < 0:                       #: Negative power. || The power isn't negative.
            x, n = 1 / x, -n            #: Use 1/x and a positive power: {x} and {n}.
        res = 1.0
        while n:                        #: The power left is {n} ({=bin(n)[2:]} in binary). || Every bit is used.
            if n & 1:                   #: The last bit is 1. || The last bit is 0.
                res *= x                #: Multiply the result by {x}: {res}.
            x *= x                      #: Square: x is now {x}.
            n >>= 1                     #: Drop the last bit: {n} is left.
        return res                      #: The answer is {res}.
''', ["n bits width=5"], note="10 is 1010 in binary, so x¹⁰ = x⁸ · x². The loop squares x and multiplies in the powers that are needed.")

p(78, "Subsets", "subsets", "M", "subsets(nums:int[])->int[][]", cmp="groups", topic="Recursion & backtracking",
  tags="array, backtracking, bit manipulation", pats="bt-subsets",
  task="All numbers in `nums` are different. Return every possible subset, including the empty one, in any order.",
  limits="1 ≤ len(nums) ≤ 10; -10 ≤ nums[i] ≤ 10; all different",
  means="At most 2¹⁰ = 1,024 subsets, so you can build them all.",
  idea="Build a subset step by step. At every point the current `path` is itself a valid subset, so save it. Then try adding each of the numbers that come **after** the last one.",
  plan=["`go(start)`: save a copy of `path`.", "For each index from `start` on: add the number.", "Call `go(i + 1)`, so numbers are never used twice or in another order.", "Remove the number again (undo)."],
  traps=["Save a **copy**: `path[:]`. Otherwise every result is the same list, and it ends up empty.",
         "Undo with `path.pop()` after each call.",
         "Continue from `i + 1`, not `start + 1`, or you get repeats."],
  ex=[E([1, 2, 3], out=[[], [1], [2], [1, 2], [3], [1, 3], [2, 3], [1, 2, 3]]), E([0], out=[[], [0]])],
  edge={"one number": ([9],), "two numbers": ([1, 2],), "negatives": ([-1, 0, 1],)},
  gen="[g.uniq(1, 5, -5, 9)]", big="[list(range(12))]", show={"Example 1": ([1, 2, 3],)},
  ask=["Can numbers repeat? (No. If they can, see LeetCode 90.)", "Does the order of the subsets matter?", "How many numbers at most? (2ⁿ results, so n must be small.)"],
  follow=["The numbers may repeat, but subsets may not. (Sort, and skip equal neighbours: LeetCode 90.)", "Only subsets of size k. (Combinations: LeetCode 77.)", "Why can't this be faster than O(2ⁿ)?"])
sol("Backtracking", "O(n · 2ⁿ)", "O(n)", '''
class Solution:
    def subsets(self, nums: List[int]) -> List[List[int]]:
        res, path = [], []
        def go(start):                              #: The path is {path}. Numbers from index {start} on may still be added.
            res.append(path[:])                     #: Save a copy of the path: {path}.
            for i in range(start, len(nums)):       #: Try adding {nums[i]}. || Nothing more to add after {path}.
                path.append(nums[i])                #: Choose: the path is {path}.
                go(i + 1)                           #: Everything that starts with {path} is done.
                path.pop()                          #: Undo: back to {path}.
        go(0)                                       #: All subsets are found.
        return res                                  #: There are {len(res)} subsets.
''', ["calls {path}", "nums ptr=i", "path", "res"])
sol("Take it or leave it", "O(n · 2ⁿ)", "O(n)", '''
class Solution:
    def subsets(self, nums: List[int]) -> List[List[int]]:
        res, path = [], []
        def go(i):                          #: Decide about index {i}. The path is {path}.
            if i == len(nums):              #: Every number has been decided. || Decide about {nums[i]}.
                res.append(path[:])         #: Save {path}.
                return
            path.append(nums[i])            #: Take {nums[i]}: {path}.
            go(i + 1)                       #: Done with taking it.
            path.pop()                      #: Leave {nums[i]} out: {path}.
            go(i + 1)                       #: Done with leaving it out.
        go(0)
        return res                          #: There are {len(res)} subsets.
''', ["calls {path}", "nums ptr=i", "path", "res"], note="Two choices per number, so 2ⁿ leaves. Useful when each item really is a yes/no decision.")
sol("Add to what you have", "O(n · 2ⁿ)", "O(1)", '''
class Solution:
    def subsets(self, nums: List[int]) -> List[List[int]]:
        res = [[]]                              #: Start with only the empty subset.
        for x in nums:                          #: Bring in {x}. || Every number has been used.
            res += [s + [x] for s in res]       #: Copy every subset and add {x} to the copy. Now there are {len(res)}.
        return res                              #: All {len(res)} subsets.
''', ["nums", "res"], note="No recursion: each number doubles the list.")

p(46, "Permutations", "permutations", "M", "permute(nums:int[])->int[][]", cmp="set", topic="Recursion & backtracking",
  tags="array, backtracking", pats="bt-perms",
  task="All numbers in `nums` are different. Return every possible order of them.",
  limits="1 ≤ len(nums) ≤ 6; -10 ≤ nums[i] ≤ 10; all different",
  means="At most 6! = 720 orders, so you can build them all.",
  idea="Fill the positions one by one. At each position, try every number that hasn't been used yet. When all positions are full, save the order.",
  plan=["If the path has every number, save a copy.", "Otherwise loop over **all** numbers.", "Skip the ones already in the path.", "Choose, call again, undo."],
  traps=["Order matters here, so loop from the beginning each time, not from `start`.",
         "`x in path` is O(n). A set of used numbers makes it O(1).",
         "Save a copy (`path[:]`), as always in backtracking."],
  ex=[E([1, 2, 3], out=[[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]]), E([0, 1], out=[[0, 1], [1, 0]]), E([1], out=[[1]])],
  edge={"one number": ([5],), "two numbers": ([1, 2],), "negatives": ([-1, 0, 1],)},
  gen="[g.uniq(1, 4, -5, 9)]", big="[list(range(7))]", show={"Example 1": ([1, 2, 3],)},
  ask=["Can numbers repeat?", "Does the output order matter?", "How many numbers at most? (n! results.)"],
  follow=["The numbers may repeat. (LeetCode 47.)", "Return only the next permutation. (LeetCode 31.)", "Return the k-th permutation without listing them all. (LeetCode 60.)"])
sol("Backtracking with a used set", "O(n · n!)", "O(n)", '''
class Solution:
    def permute(self, nums: List[int]) -> List[List[int]]:
        res, path, used = [], [], set()
        def go():                               #: Fill position {len(path)}. The path is {path}.
            if len(path) == len(nums):          #: All positions are full. || There are still empty positions.
                res.append(path[:])             #: Save {path}.
                return
            for x in nums:                      #: Try {x} next. || Every number has been tried after {path}.
                if x in used:                   #: {x} is already in the path. || {x} is free.
                    continue                    #: Skip it.
                path.append(x)                  #: Choose {x}: {path}.
                used.add(x)
                go()                            #: Everything that starts with {path} is done.
                path.pop()                      #: Undo: back to {path}.
                used.remove(x)
        go()
        return res                              #: There are {len(res)} orders.
''', ["calls {path}", "nums", "path", "used", "res"])
sol("Swap in place", "O(n · n!)", "O(n)", '''
class Solution:
    def permute(self, nums: List[int]) -> List[List[int]]:
        res = []
        def go(i):                                      #: Positions before {i} are fixed: {nums[:i]}.
            if i == len(nums):                          #: Everything is fixed. || Position {i} is open.
                res.append(nums[:])                     #: Save {nums}.
                return
            for j in range(i, len(nums)):               #: Put {nums[j]} at position {i}. || Every number has been at position {i}.
                nums[i], nums[j] = nums[j], nums[i]     #: Swap: {nums}.
                go(i + 1)                               #: Everything that starts with {nums[:i + 1]} is done.
                nums[i], nums[j] = nums[j], nums[i]     #: Swap back: {nums}.
        go(0)
        return res                                      #: There are {len(res)} orders.
''', ["calls {nums[:i]}", "nums ptr=i,j done=0:i", "res"], note="No path and no set: the front of the list is the path.")

p(77, "Combinations", "combinations", "M", "combine(n:int, k:int)->int[][]", cmp="groups", topic="Recursion & backtracking",
  tags="backtracking", pats="bt-subsets",
  task="Return every way to choose `k` different numbers from 1 to `n`. Order doesn't matter: `[1, 2]` and `[2, 1]` are the same.",
  limits="1 ≤ k ≤ n ≤ 20",
  means="At most 184,756 results (n = 20, k = 10). You have to build every one of them anyway.",
  idea="The same as Subsets, but only save a path when it has `k` numbers. Always continue with **larger** numbers, so each combination appears once. Stop early if there aren't enough numbers left.",
  plan=["If the path has `k` numbers, save it and return.", "Loop from `start` to the last number that still leaves enough.", "Choose, `go(i + 1)`, undo."],
  traps=["Continue from `i + 1`. Starting from 1 again gives `[2, 1]` as well.",
         "The early stop: with `need = k - len(path)` numbers missing, the last useful start is `n - need + 1`.",
         "Return after saving. Going on would only make paths that are too long."],
  ex=[E(4, 2, out=[[1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]]), E(1, 1, out=[[1]])],
  edge={"choose all": (3, 3), "choose one": (4, 1), "one number": (1, 1), "a longer path": (5, 4)},
  gen="(lambda n: [n, g.int(1, n)])(g.int(1, 6))", big="[14, 7]", show={"Example 1": (4, 2)},
  ask=["Does the order inside a combination matter?", "Can k be larger than n?", "Can k be 0?"],
  follow=["Combinations that add up to a target. (LeetCode 39 and LeetCode 216.)", "Only count them. (Pascal's triangle, or `math.comb`.)", "How much does the early stop save?"])
sol("Backtracking, stop early", "O(k · C(n, k))", "O(k)", '''
class Solution:
    def combine(self, n: int, k: int) -> List[List[int]]:
        res, path = [], []
        def go(start):                                  #: The path is {path}. The next number is at least {start}.
            if len(path) == k:                          #: The path has {k} numbers. || {k - len(path)} more needed.
                res.append(path[:])                     #: Save {path}.
                return
            need = k - len(path)                        #: We need {need} more.
            for i in range(start, n - need + 2):        #: Try {i}. || No number left that could still work after {path}.
                path.append(i)                          #: Choose {i}: {path}.
                go(i + 1)                               #: Everything that starts with {path} is done.
                path.pop()                              #: Undo: back to {path}.
        go(1)
        return res                                      #: There are {len(res)} combinations.
''', ["calls {path}", "path", "res"])
sol("Take it or leave it", "O(k · C(n, k))", "O(k)", '''
class Solution:
    def combine(self, n: int, k: int) -> List[List[int]]:
        res, path = [], []
        def go(i):                                      #: Decide about {i}. The path is {path}.
            if len(path) == k:                          #: Complete. || {k - len(path)} more needed.
                res.append(path[:])                     #: Save {path}.
                return
            if n - i + 1 < k - len(path):               #: Not enough numbers left. || Still enough numbers left.
                return                                  #: Give up on this branch.
            path.append(i)                              #: Take {i}: {path}.
            go(i + 1)
            path.pop()                                  #: Leave {i} out: {path}.
            go(i + 1)
        go(1)
        return res                                      #: There are {len(res)} combinations.
''', ["calls {path}", "path", "res"], note="A yes/no decision per number. Same results, slightly deeper recursion.")

p(39, "Combination Sum", "combination-sum", "M", "combinationSum(candidates:int[], target:int)->int[][]", cmp="groups", topic="Recursion & backtracking",
  tags="array, backtracking", pats="bt-subsets",
  task="Return every combination of `candidates` that adds up to `target`. Each number may be used as often as you like. The numbers are different and positive.",
  limits="1 ≤ len(candidates) ≤ 30; 2 ≤ candidates[i] ≤ 40; 1 ≤ target ≤ 40; all different",
  means="LeetCode promises fewer than 150 results, so a search that stops early is fast enough.",
  idea="Backtracking again. Because a number may be used again, continue from the **same** index instead of the next one. Keep track of what's still missing, and stop as soon as a number is too big.",
  plan=["Sort the candidates.", "`go(start, left)`: if `left` is 0, save the path.", "Loop from `start`. If a number is bigger than `left`, stop the loop.", "Choose it, call `go(i, left - number)`, undo."],
  traps=["Pass `i`, not `i + 1`: the same number may be used again.",
         "Pass `i`, not 0: otherwise you get `[2, 3]` and `[3, 2]`.",
         "The early `break` is only correct if the candidates are sorted."],
  ex=[E([2, 3, 6, 7], 7, out=[[2, 2, 3], [7]]), E([2, 3, 5], 8, out=[[2, 2, 2, 2], [2, 3, 3], [3, 5]]), E([2], 1, out=[])],
  edge={"not possible": ([5, 6], 4), "one number, used often": ([3], 9), "exactly one number": ([4, 9], 9), "not sorted": ([7, 3, 2], 7)},
  gen="[g.uniq(1, 4, 2, 9), g.int(1, 13)]", big="[[2, 3, 5, 7, 11], 40]", show={"Example 1": ([2, 3, 6, 7], 7)},
  ask=["May I use a number more than once?", "Are the numbers different and positive?", "Does the order matter?"],
  follow=["Each number may be used only once, and the input may have repeats. (LeetCode 40.)", "Only count the ways. (Dynamic programming: LeetCode 377 and LeetCode 518.)", "What would a 0 in the candidates do?"])
sol("Backtracking", "O(n^(t/m))", "O(t/m)", '''
class Solution:
    def combinationSum(self, candidates: List[int], target: int) -> List[List[int]]:
        candidates.sort()                               #: Sort, so we can stop early: {candidates}.
        res, path = [], []
        def go(start, left):                            #: The path is {path}, and {left} is still missing.
            if left == 0:                               #: Nothing is missing. || {left} is still missing.
                res.append(path[:])                     #: Save {path}.
                return
            for i in range(start, len(candidates)):     #: Try {candidates[i]}. || No candidates left after {path}.
                c = candidates[i]
                if c > left:                            #: {c} is bigger than {left}, and so is everything after it. || {c} fits into {left}.
                    break                               #: Stop here.
                path.append(c)                          #: Choose {c}: {path}.
                go(i, left - c)                         #: Everything that starts with {path} is done.
                path.pop()                              #: Undo: back to {path}.
        go(0, target)
        return res                                      #: There are {len(res)} combinations.
''', ["calls {path} left {left}", "candidates ptr=i", "path", "res"], note="t is the target and m the smallest candidate: the path can be t/m long.")
sol("Build up every total", "O(t · n · results)", "O(results)", '''
class Solution:
    def combinationSum(self, candidates: List[int], target: int) -> List[List[int]]:
        ways = [[] for _ in range(target + 1)]          #: `ways[t]` = all combinations with sum t.
        ways[0] = [[]]                                  #: There is one way to make 0: take nothing.
        for c in candidates:                            #: Now also allow {c}. || Every candidate has been used.
            for t in range(c, target + 1):              #: Make {t} by adding {c} to a way of making {t - c}. || Done with {c}.
                for w in ways[t - c]:                   #: {w} makes {t - c}. || No more ways to make {t - c}.
                    ways[t].append(w + [c])             #: So {w + [c]} makes {t}.
        return ways[target]                             #: All ways to make {target}: {ret}.
''', ["ways ptr=t wrap"], note="Dynamic programming, like Coin Change. Handling one candidate at a time is what avoids repeats.")

p(17, "Letter Combinations of a Phone Number", "letter-combinations-of-a-phone-number", "M", "letterCombinations(digits:str)->str[]", cmp="set", topic="Recursion & backtracking",
  tags="string, backtracking, hash map", pats="bt-product",
  task="On a phone keypad 2 is abc, 3 is def, … 9 is wxyz. Return every word the `digits` could stand for.",
  limits="1 ≤ len(digits) ≤ 4; digits from 2 to 9",
  means="At most 4⁴ = 256 results, so you can build them all.",
  idea="One position per digit. For each digit try each of its letters, then go on to the next digit. When all digits are used, the word is complete.",
  plan=["Map each digit to its letters.", "If the path is as long as `digits`, save it.", "For each letter of the next digit: choose, call again, undo."],
  traps=["LeetCode always gives you at least one digit. If the input could be empty, the answer would be `[]`, not `[\"\"]`: that's what the first check is for.",
         "7 and 9 have four letters.",
         "Join the letters only when you save a word. Building new strings on the way costs more."],
  ex=[E("23", out=["ad", "ae", "af", "bd", "be", "bf", "cd", "ce", "cf"]), E("2", out=["a", "b", "c"])],
  edge={"four letters": ("9",), "same digit twice": ("22",), "four digits": ("2379",)},
  gen="[g.word(1, 4, '23456789')]", big="['2345678']", show={"Example 1": ("23",)},
  ask=["Can the input be empty?", "Can 0 or 1 appear?", "Does the output order matter?"],
  follow=["Return only words that are in a dictionary. (Trie.)", "How many results are there for n digits? (Between 3ⁿ and 4ⁿ.)", "Write it with `itertools.product` in one line."])
sol("Backtracking", "O(n · 4ⁿ)", "O(n)", '''
class Solution:
    def letterCombinations(self, digits: str) -> List[str]:
        if not digits:                          #: No digits. || There are {len(digits)} digits.
            return []                           #: So there are no words.
        keys = {"2": "abc", "3": "def", "4": "ghi", "5": "jkl",
                "6": "mno", "7": "pqrs", "8": "tuv", "9": "wxyz"}   #: The letters on every key.
        res, path = [], []
        def go(i):                              #: Choose a letter for digit number {i}. The word so far is {"".join(path)}.
            if i == len(digits):                #: Every digit has a letter. || Digit {digits[i]} stands for {keys[digits[i]]}.
                res.append("".join(path))       #: Save {res[-1]}.
                return
            for c in keys[digits[i]]:           #: Try {c}. || Every letter of {digits[i]} has been tried.
                path.append(c)                  #: Choose {c}: {"".join(path)}.
                go(i + 1)                       #: Every word that starts with {"".join(path)} is done.
                path.pop()                      #: Undo: back to {"".join(path)}.
        go(0)
        return res                              #: There are {len(res)} words.
''', ["calls {=''.join(path) or '–'}", "digits ptr=i", "keys hide", "path", "res"])
sol("Digit by digit", "O(n · 4ⁿ)", "O(1)", '''
class Solution:
    def letterCombinations(self, digits: str) -> List[str]:
        keys = {"2": "abc", "3": "def", "4": "ghi", "5": "jkl",
                "6": "mno", "7": "pqrs", "8": "tuv", "9": "wxyz"}   #: The letters on every key.
        res = [""] if digits else []                    #: Start with one empty word{="" if digits else ", but only if there are digits"}.
        for d in digits:                                #: Next digit: {d}, which stands for {keys[d]}. || Every digit is used.
            res = [w + c for w in res for c in keys[d]] #: Add each letter to each word: {len(res)} words now.
        return res                                      #: The words are complete.
''', ["digits", "keys hide", "res wrap"], note="No recursion: every digit multiplies the list by 3 or 4.")
