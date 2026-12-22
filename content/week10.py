"""Week 10: bits, greedy and maths, then revision."""
from dsl import *

week(10, "Bits, greedy, maths & revision", "Three last ideas, then go back: solve your weakest problems again without looking. Remembering is what makes it stick.", "Bits, greedy & maths", short="Bits, greedy & maths")

p(136, "Single Number", "single-number", "E", "singleNumber(nums:int[])->int",
  tags="array, bit manipulation", pats="xor",
  task="Every number in `nums` appears twice, except for one. Find that one, in O(n) time and with O(1) extra memory.",
  limits="1 ≤ len(nums) ≤ 30,000; -30,000 ≤ nums[i] ≤ 30,000; every number appears twice, except one",
  means="A dict of counts is fast enough, but the task asks for O(1) extra memory.",
  idea="XOR (`^`) gives 0 for two equal numbers, and `x ^ 0 = x`. The order doesn't matter. So XOR everything together: all pairs disappear and the single number is left.",
  plan=["Start with 0.", "XOR every number into it.", "What's left is the answer."],
  traps=["This only works if the others appear exactly **twice**. For three times you need another idea (LeetCode 137).",
         "In Python `^` is XOR. Power is `**`.",
         "A set or a Counter is O(n) memory, which breaks the rule."],
  ex=[E([2, 2, 1], out=1), E([4, 1, 2, 1, 2], out=4), E([1], out=1)],
  edge={"one number": ([7],), "the single one is last": ([3, 3, 9],), "zero is the single one": ([0, 5, 5],), "negatives": ([-1, -1, -2],)},
  gen="(lambda a: [g.shuffled(a + a[1:])])(g.uniq(1, 5, -9, 9))", big="[list(range(30000)) + list(range(1, 30000))]", show={"Example 2": ([4, 1, 2, 1, 2],)},
  ask=["Do all others appear exactly twice?", "May I use extra memory?", "Can numbers be negative?"],
  follow=["Two numbers appear once. (LeetCode 260.)", "All others appear three times. (LeetCode 137.)", "A number from 0 to n is missing. (XOR with the indexes: LeetCode 268.)"])
sol("XOR", "O(n)", "O(1)", '''
class Solution:
    def singleNumber(self, nums: List[int]) -> int:
        res = 0                 #: Start with 0: all bits are off.
        for x in nums:          #: Next number: {x}. || Every number is in.
            res ^= x            #: Flip the bits of {x}: the result is {res}.
        return res              #: Every pair cancelled out. {res} is left.
''', ["nums", "res bits also=x width=4"])
sol("Set", "O(n)", "O(n)", '''
class Solution:
    def singleNumber(self, nums: List[int]) -> int:
        open_ = set()               #: Numbers seen an odd number of times.
        for x in nums:              #: Next number: {x}. || Every number has been read.
            if x in open_:          #: Second time: it has found its partner. || First time.
                open_.remove(x)     #: Remove {x}.
            else:
                open_.add(x)        #: Remember {x}.
        return open_.pop()          #: Only {ret} has no partner.
''', ["nums", "open_"], note="Easy to come up with, but it uses O(n) memory.")

p(55, "Jump Game", "jump-game", "M", "canJump(nums:int[])->bool",
  tags="array, greedy", pats="greedy-reach",
  task="You start at index 0. `nums[i]` is the longest jump you can make from index `i`. Return `True` if you can reach the last index.",
  limits="1 ≤ len(nums) ≤ 10,000; 0 ≤ nums[i] ≤ 100,000",
  means="Trying every jump from every position can take 50 million steps. One pass is enough.",
  idea="You don't need to know which jumps to make. Just keep the **farthest index you can reach**. If you ever arrive at an index beyond it, you're stuck.",
  plan=["`reach = 0`.", "For each index `i`: if `i > reach`, return False.", "`reach = max(reach, i + nums[i])`.", "If you get through, return True."],
  traps=["A 0 isn't always a dead end: you may be able to jump over it.",
         "Trying all jumps with recursion is exponential. Greedy is O(n).",
         "You only have to **reach** the last index. Its own value doesn't matter."],
  ex=[E([2, 3, 1, 1, 4], out=True, why="0 → 1 → 4"), E([3, 2, 1, 0, 4], out=False, why="you always end at index 3")],
  edge={"one place": ([0],), "stuck at the start": ([0, 1],), "jump over a zero": ([2, 0, 1],), "exactly far enough": ([1, 1, 0],), "zeros at the end": ([3, 0, 0, 0],)},
  gen="[g.ints(1, 8, 0, 3)]", big="[[1] * 40000 + [0]]", show={"Example 1": ([2, 3, 1, 1, 4],), "Example 2": ([3, 2, 1, 0, 4],)},
  ask=["Is it the longest jump, or exactly that far?", "Can values be 0?", "Can the list have one element?"],
  follow=["What is the fewest jumps? (LeetCode 45.)", "You can jump left as well. (Then it's a graph: LeetCode 1306.)", "Why is greedy correct here?"])
sol("Farthest reach", "O(n)", "O(1)", '''
class Solution:
    def canJump(self, nums: List[int]) -> bool:
        reach = 0                               #: At the start we can only be at index 0.
        for i, jump in enumerate(nums):         #: Index {i}: from here we can jump up to {jump}. || Every index can be reached.
            if i > reach:                       #: Index {i} is farther than {reach}: we never get here. || Index {i} can be reached (we can get to {reach}).
                return False                    #: So the end can't be reached.
            reach = max(reach, i + jump)        #: The farthest index is now {reach}.
        return True                             #: The last index can be reached.
''', ["nums ptr=i win=0:reach+1"])
sol("Backwards", "O(n)", "O(1)", '''
class Solution:
    def canJump(self, nums: List[int]) -> bool:
        goal = len(nums) - 1                        #: We want to reach index {goal}.
        for i in range(len(nums) - 2, -1, -1):      #: Can index {i} reach the goal? || Back at the start.
            if i + nums[i] >= goal:                 #: {i} + {nums[i]} ≥ {goal}: yes. || {i} + {nums[i]} < {goal}: no.
                goal = i                            #: Then it's enough to reach index {i}.
        return goal == 0                            #: {="The start can reach the end." if goal == 0 else "The start can't reach index " + str(goal) + "."}
''', ["nums ptr=i,goal"], note="Move the goal closer and closer to the start.")

p(204, "Count Primes", "count-primes", "M", "countPrimes(n:int)->int",
  tags="math, array, sieve", pats="sieve",
  task="Return how many prime numbers are **smaller than** `n`.",
  limits="0 ≤ n ≤ 5,000,000",
  means="Testing 5 million numbers one by one is too slow. The sieve crosses out whole rows at once.",
  idea="Sieve of Eratosthenes: write down all numbers and cross out the multiples of 2, then of 3, then of 5, … What's never crossed out is prime. Much faster than testing each number.",
  plan=["`prime[i] = True` for all, except 0 and 1.", "For each `p` with `p * p < n` that is still True:", "cross out `p*p, p*p + p, p*p + 2p, …`.", "Count what's left."],
  traps=["\"Smaller than n\": n itself doesn't count.",
         "Start crossing out at `p * p`. Smaller multiples were crossed out by smaller primes.",
         "0 and 1 are not primes. Check small `n` first."],
  ex=[E(10, out=4, why="2, 3, 5 and 7"), E(0, out=0), E(1, out=0)],
  edge={"n = 2": (2,), "n = 3": (3,), "n is a prime": (11,), "n is a square": (25,)},
  gen="[g.int(0, 120)]", big="[200000]", show={"n = 30": (30,)},
  ask=["Is n itself included? (No.)", "How large can n be?", "Can n be 0 or 1?"],
  follow=["Print the primes instead of counting them.", "Primes between two very large numbers. (Segmented sieve.)", "Find the prime factors of many numbers. (Store the smallest prime factor.)"])
sol("Sieve", "O(n log log n)", "O(n)", '''
class Solution:
    def countPrimes(self, n: int) -> int:
        if n < 3:                                   #: There are no primes below 2. || There can be primes below {n}.
            return 0
        prime = [True] * n                          #: Assume that every number is prime…
        prime[0] = prime[1] = False                 #: …except 0 and 1.
        p = 2
        while p * p < n:                            #: {p} × {p} = {p * p} is below {n}. || {p} × {p} = {p * p} isn't below {n}: we're done.
            if prime[p]:                            #: {p} is prime: cross out its multiples. || {p} was crossed out already.
                for m in range(p * p, n, p):        #: Cross out {m}. || All multiples of {p} are crossed out.
                    prime[m] = False
            p += 1                                  #: Next: {p}.
        return sum(prime)                           #: {sum(prime)} numbers were never crossed out.
''', ["prime sieve ptr=p,m"])
sol("Test every number", "O(n · √n)", "O(1)", '''
class Solution:
    def countPrimes(self, n: int) -> int:
        def is_prime(x):
            d = 2
            while d * d <= x:
                if x % d == 0:
                    return False
                d += 1
            return True
        return sum(is_prime(x) for x in range(2, n))    #: Test each number below {n}: {ret} are prime.
''', note="Fine for one number, too slow for all numbers up to 5 million. `d * d <= x` is enough, because one factor is never bigger than the square root.")

for i in range(1, 8):
    revision(i, f"Revision {i}: re-solve one of your Revisit problems", [
        "Pick a problem from weeks 1–2 that you starred or got stuck on. Solve it again from an empty editor, without looking.",
        "Pick one from weeks 3–4. Say the pattern and the complexity out loud before you type.",
        "Pick a stack or linked list problem from weeks 5–6. Draw the pointers first.",
        "Pick a backtracking problem from week 6. Write the stopping case first.",
        "Pick a tree or graph problem from weeks 7–8. Solve it with both depth-first and breadth-first search.",
        "Pick a dynamic programming problem from week 9. Say what one cell means before you write code.",
        "Pick your hardest problem of all. Do it as a mock interview: 25 minutes, talking out loud."][i - 1])
