"""Week 9: harder graphs and dynamic programming."""
from dsl import *

week(9, "Graphs & dynamic programming", "Order tasks and find cheapest paths, then learn the DP routine: what does one cell mean, which smaller cells does it need, and what are the first values?", "Dynamic programming", short="Graphs & DP")

p(210, "Course Schedule II", "course-schedule-ii", "M", "findOrder(numCourses:int, prerequisites:int[][])->int[]", cmp="topo", topic="Graphs",
  tags="graph, topological sort", pats="topo-sort graph-colors",
  task="The same courses as in Course Schedule: `[a, b]` means take `b` before `a`. Return an order in which you can take all courses, or an empty list if that's impossible.",
  limits="1 ≤ numCourses ≤ 2,000; 0 ≤ len(prerequisites) ≤ numCourses · (numCourses - 1); all pairs are different",
  means="Up to 2,000 courses and, in theory, 4 million pairs. Look at each one only once.",
  idea="The solution of Course Schedule already takes the courses in a valid order. Just write each one down as you take it. If some are never taken, there's a circle.",
  plan=["Build the arrows `b → a` and count how many courses each one waits for.", "Queue everything that waits for nothing.", "Take a course, add it to the order, and lower the counts of the courses after it.", "Return the order if it has all courses, otherwise `[]`."],
  traps=["Return an **empty list** if there's a circle, not the part you managed.",
         "Several orders can be correct. Any of them is accepted.",
         "In the depth-first version the order comes out backwards unless you follow what a course **needs**."],
  ex=[E(2, [[1, 0]], out=[0, 1]), E(4, [[1, 0], [2, 0], [3, 1], [3, 2]], out=[0, 2, 1, 3], why="[0, 1, 2, 3] is fine too"), E(1, [], out=[0])],
  edge={"no pairs": (3, []), "a circle": (2, [[0, 1], [1, 0]]), "a chain": (4, [[1, 0], [2, 1], [3, 2]]), "a circle and a free course": (3, [[1, 2], [2, 1]])},
  gen="(lambda n: [n, g.edges(n, .3, r.random() < .7)])(g.int(1, 6))", big="[2000, [[i, i - 1] for i in range(1, 2000)] + [[i, i - 2] for i in range(2, 2000)]]",
  show={"Example 2": (4, [[1, 0], [2, 0], [3, 1], [3, 2]]), "with a circle": (4, [[1, 0], [2, 1], [1, 2], [3, 0]])},
  ask=["What do I return if it's impossible?", "Is any valid order fine?", "Are the courses numbered from 0?"],
  follow=["Return the smallest order in dictionary order. (Use a heap instead of a queue.)", "Where is this used in real life? (Build systems, package installers, spreadsheets.)", "Alien Dictionary: find the order of letters. (LeetCode 269.)"])
sol("Take what's free (Kahn)", "O(n + e)", "O(n + e)", '''
class Solution:
    def findOrder(self, numCourses: int, prerequisites: List[List[int]]) -> List[int]:
        after = [[] for _ in range(numCourses)]             #: `after[b]` = the courses that need b.
        waits = [0] * numCourses                            #: `waits[a]` = how many courses a still waits for.
        for a, b in prerequisites:                          #: Course {a} needs course {b} first. || All pairs are in.
            after[b].append(a)                              #: Draw an arrow {b} → {a}.
            waits[a] += 1                                   #: Course {a} waits for {waits[a]}.
        queue = deque(c for c in range(numCourses) if waits[c] == 0)    #: These wait for nothing: {list(queue)}.
        order = []
        while queue:                                        #: {len(queue)} course{="" if len(queue) == 1 else "s"} can be taken now. || Nothing can be taken any more.
            c = queue.popleft()                             #: Take course {c}.
            order.append(c)                                 #: The order so far: {order}.
            for nxt in after[c]:                            #: Course {nxt} was waiting for {c}. || Nobody else was waiting for {c}.
                waits[nxt] -= 1                             #: Course {nxt} now waits for {waits[nxt]}.
                if waits[nxt] == 0:                         #: Nothing left to wait for. || It still has to wait.
                    queue.append(nxt)                       #: Course {nxt} can be taken.
        return order if len(order) == numCourses else []    #: {="All courses are in the order." if len(order) == numCourses else "Only " + str(len(order)) + " of " + str(numCourses) + " could be taken: there is a circle."}
''', ["after graph dir badge=waits vis=order q=queue ptr=c,nxt n=numCourses label=courses", "queue queue", "order", "waits ptr=c,nxt"])
sol("Depth-first", "O(n + e)", "O(n + e)", '''
class Solution:
    def findOrder(self, numCourses: int, prerequisites: List[List[int]]) -> List[int]:
        needs = [[] for _ in range(numCourses)]         #: `needs[a]` = the courses a needs first.
        for a, b in prerequisites:                      #: Course {a} needs course {b}. || All pairs are in.
            needs[a].append(b)
        state, order = [0] * numCourses, []             #: 0 = new, 1 = being checked, 2 = in the order.
        def take(c):                                    #: Take course {c}, after everything it needs.
            if state[c]:                                #: {="Still being checked: there is a circle." if state[c] == 1 else "Already in the order."} || Not taken yet.
                return state[c] == 2
            state[c] = 1                                #: Mark {c} as being checked.
            for b in needs[c]:                          #: Course {c} needs {b} first. || Everything {c} needs has been taken.
                if not take(b):                         #: {b} is part of a circle. || {b} is taken.
                    return False
            state[c] = 2
            order.append(c)                             #: Now {c} can be taken: {order}.
            return True
        for c in range(numCourses):                     #: Course {c}. || Every course is taken.
            if not take(c):                             #: A circle was found. || Course {c} is taken.
                return []                               #: No order exists.
        return order                                    #: A valid order: {order}.
''', ["needs graph dir badge=state ptr=c,b n=numCourses label=courses", "order", "state ptr=c"], note="A course is written down only after everything it needs, so the list is already in the right order.")

p(743, "Network Delay Time", "network-delay-time", "M", "networkDelayTime(times:int[][], n:int, k:int)->int", topic="Graphs",
  tags="graph, shortest path, heap", pats="dijkstra",
  task="`times` has directed connections `[from, to, time]` between the nodes 1 to `n`. A signal starts at node `k`. Return how long it takes to reach **every** node, or -1 if some node is never reached.",
  limits="1 ≤ k ≤ n ≤ 100; 1 ≤ len(times) ≤ 6,000; 0 ≤ w ≤ 100; all pairs `(u, v)` are different",
  means="Only 100 nodes and 6,000 edges, so even Bellman-Ford (600,000 steps) passes.", small="at most 100 nodes",
  idea="Dijkstra: always continue from the reached node with the **smallest total time**. A heap gives you that node. The first time a node comes out of the heap, its time is final.",
  plan=["Build a map: node → list of (neighbour, time).", "Heap with `(0, k)`.", "Pop the smallest. If the node is already final, skip it. Otherwise its time is final.", "Push all its neighbours with their new total time. The answer is the largest final time."],
  traps=["Mark a node as final when it comes **out** of the heap, not when you push it. A shorter way may still turn up.",
         "Old entries stay in the heap. Skip nodes that are already final.",
         "Dijkstra needs times that aren't negative. With negative ones use Bellman-Ford."],
  ex=[E([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2, out=2), E([[1, 2, 1]], 2, 1, out=1), E([[1, 2, 1]], 2, 2, out=-1, why="node 1 is never reached")],
  edge={"no waiting": ([[1, 2, 0]], 2, 1), "the last one decides": ([[1, 2, 1], [1, 3, 9]], 3, 1), "not reachable": ([[1, 2, 5]], 3, 1), "the detour is faster": ([[1, 2, 10], [1, 3, 1], [3, 2, 1]], 3, 1), "a circle": ([[1, 2, 1], [2, 1, 1]], 2, 1)},
  gen="(lambda n: (lambda e: [e, n, g.int(1, n)] if e else None)([[a + 1, b + 1, g.int(0, 9)] for a, b in g.edges(n, .4)]))(g.int(2, 6))", big="[[[i, i + 1, 1] for i in range(1, 2000)] + [[i, i + 3, 5] for i in range(1, 2000 - 3)], 2000, 1]",
  show={"Example 1": ([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2), "the detour is faster": ([[1, 2, 7], [1, 3, 2], [3, 2, 3], [2, 4, 1]], 4, 1)},
  ask=["Can times be negative? (No.)", "Are the connections one-way?", "Do nodes count from 1?"],
  follow=["Return the path as well. (Remember where you came from.)", "All times are equal. (Then breadth-first search is enough.)", "At most k stops. (Cheapest Flights: LeetCode 787.)"])
sol("Dijkstra with a heap", "O(e log e)", "O(n + e)", '''
class Solution:
    def networkDelayTime(self, times: List[List[int]], n: int, k: int) -> int:
        graph = defaultdict(list)                       #: Map: node → its connections (to, time).
        for a, b, t in times:                           #: From {a} to {b} takes {t}. || All connections are in.
            graph[a].append((b, t))
        final, heap = {}, [(0, k)]                      #: The signal is at node {k} at time 0.
        while heap:                                     #: {len(heap)} entr{="y" if len(heap) == 1 else "ies"} in the heap. || The heap is empty.
            total, node = heapq.heappop(heap)           #: The smallest total time is {total}, for node {node}.
            if node in final:                           #: Node {node} already has a final time of {final[node]}: skip this entry. || Node {node} has no final time yet.
                continue
            final[node] = total                         #: The time for node {node} is final: {total}.
            for nb, t in graph[node]:                   #: From {node} to {nb} takes {t} more. || All connections of {node} are used.
                if nb not in final:                     #: Node {nb} isn't final yet. || Node {nb} is already final.
                    heapq.heappush(heap, (total + t, nb))   #: Push node {nb} with {total} + {t} = {total + t}.
        return max(final.values()) if len(final) == n else -1   #: {="The last node is reached at time " + str(max(final.values())) + "." if len(final) == n else "Only " + str(len(final)) + " of " + str(n) + " nodes were reached: return -1."}
''', ["graph graph dir badge=final vis=final ptr=node,nb n=n base=1 label=network", "heap", "final", "times hide"])
sol("Bellman-Ford", "O(n · e)", "O(n)", '''
class Solution:
    def networkDelayTime(self, times: List[List[int]], n: int, k: int) -> int:
        dist = [float("inf")] * (n + 1)             #: No node is reached yet: all infinite.
        dist[0] = dist[k] = 0                       #: Node {k} is reached at time 0. (Index 0 isn't used.)
        for _ in range(n - 1):                      #: Another round over all connections. || {n - 1} rounds are always enough.
            for a, b, t in times:                   #: Connection {a} → {b} takes {t}. || This round is done.
                if dist[a] + t < dist[b]:           #: {dist[a]} + {t} is less than {dist[b]}: a faster way to {b}. || No improvement for node {b}.
                    dist[b] = dist[a] + t           #: Node {b} can be reached at {dist[b]}.
        last = max(dist)                            #: The slowest node: {last}.
        return last if last < float("inf") else -1  #: {="Every node is reached by time " + str(last) + "." if last < float("inf") else "Some node is never reached: return -1."}
''', ["times graph from=edges dir badge=dist ptr=a,b n=n base=1 label=network", "dist ptr=a,b"], note="Simpler code and it allows negative times, but it's slower. A shortest path has at most n − 1 connections, so n − 1 rounds are enough.")

p(70, "Climbing Stairs", "climbing-stairs", "E", "climbStairs(n:int)->int",
  tags="dynamic programming, math", pats="dp-line memo",
  task="You climb `n` steps and take 1 or 2 at a time. In how many different ways can you reach the top?",
  limits="1 ≤ n ≤ 45",
  means="Plain recursion makes billions of calls for n = 45. With a memory it's 45 steps.",
  idea="Think about the **last** move. You came from one step below or from two steps below. So `ways(n) = ways(n - 1) + ways(n - 2)`: Fibonacci again.",
  plan=["`ways(1) = 1`, `ways(2) = 2`.", "Each next value is the sum of the two before it.", "Only the last two values are needed, so two variables are enough."],
  traps=["Plain recursion repeats the same work: O(2ⁿ). Use a memo or go from the bottom up.",
         "Order matters: 1 + 2 and 2 + 1 are different ways.",
         "Handle n = 1. A table with `dp[2] = 2` would run off the end."],
  ex=[E(2, out=2, why="1 + 1 or 2"), E(3, out=3, why="1 + 1 + 1, 1 + 2 or 2 + 1")],
  edge={"one step": (1,), "five steps": (5,), "ten steps": (10,)},
  gen="[g.int(1, 20)]", big="[45]", show={"n = 5": (5,)},
  ask=["Only 1 or 2 steps at a time?", "Does the order of the moves count?", "Can n be 0?"],
  follow=["You may take 1, 2 or 3 steps. (Or any set of sizes: that's Coin Change II with order.)", "Each step has a cost. (LeetCode 746.)", "Can you do it in O(log n)? (Matrix power.)"])
sol("Two variables", "O(n)", "O(1)", '''
class Solution:
    def climbStairs(self, n: int) -> int:
        a, b = 1, 1                     #: Ways to reach step 0 and step 1: one each.
        for step in range(2, n + 1):    #: Step {step}. || The top is reached.
            a, b = b, a + b             #: From step {step - 1} ({a} ways) or from step {step - 2} ({b - a} ways): together {b}.
        return b                        #: There are {b} ways.
''')
sol("Table", "O(n)", "O(n)", '''
class Solution:
    def climbStairs(self, n: int) -> int:
        dp = [1] * (n + 1)                      #: `dp[i]` = ways to reach step i. Steps 0 and 1: one way each.
        for i in range(2, n + 1):               #: Step {i}. || The table is full.
            dp[i] = dp[i - 1] + dp[i - 2]       #: {dp[i - 1]} + {dp[i - 2]} = {dp[i]}.
        return dp[n]                            #: There are {dp[n]} ways.
''', ["dp row ptr=i"], note="Write this one first. Then notice that you only ever look back two places.")
sol("Recursion with a memo", "O(n)", "O(n)", '''
class Solution:
    def climbStairs(self, n: int) -> int:
        memo = {}
        def ways(i):                                    #: In how many ways can we reach step {i}?
            if i <= 1:                                  #: Step 0 or 1. || Higher than step 1.
                return 1                                #: There is one way.
            if i not in memo:                           #: Not known yet. || Already known: {memo[i]}.
                memo[i] = ways(i - 1) + ways(i - 2)     #: Together {memo[i]}. Store it.
            return memo[i]                              #: Step {i} can be reached in {memo[i]} ways.
        return ways(n)                                  #: There are {ret} ways.
''', ["calls {i}", "memo"], note="From the top down. `@cache` on the inner function does the same in one line.")

p(198, "House Robber", "house-robber", "M", "rob(nums:int[])->int",
  tags="array, dynamic programming", pats="dp-take-skip",
  task="`nums[i]` is the money in house `i`. You can't rob two houses next to each other. Return the most you can take.",
  limits="1 ≤ len(nums) ≤ 100; 0 ≤ nums[i] ≤ 400",
  means="You can't try every choice: 100 houses have 2¹⁰⁰ of them. One pass is enough.",
  idea="At every house there are two choices: **take** it (plus the best up to two houses back) or **skip** it (keep the best up to the previous house). The better one is the best so far.",
  plan=["`best(i) = max(best(i - 1), best(i - 2) + nums[i])`.", "Start with 0 for \"no houses\".", "Only two earlier values are needed."],
  traps=["It's not simply every second house: `[2, 1, 1, 2]` gives 4 (first and last).",
         "Skipping two houses in a row is allowed.",
         "Update both variables together, or you use the new value too early."],
  ex=[E([1, 2, 3, 1], out=4, why="1 + 3"), E([2, 7, 9, 3, 1], out=12, why="2 + 9 + 1")],
  edge={"one house": ([5],), "two houses": ([2, 9],), "skip two in a row": ([2, 1, 1, 2],), "zeros": ([0, 0, 0],), "all equal": ([3, 3, 3, 3],)},
  gen="[g.ints(1, 9, 0, 9)]", big="[list(range(20000))]", show={"Example 2": ([2, 7, 9, 3, 1],), "skip two in a row": ([2, 1, 1, 2],)},
  ask=["Can a house have 0?", "Can I skip as many as I like?", "Are the houses in a line or in a circle?"],
  follow=["The houses are in a circle. (Solve it twice: without the first, without the last: LeetCode 213.)", "The houses form a tree. (LeetCode 337.)", "Which houses do you rob? (Walk back through the table.)"])
sol("Take or skip", "O(n)", "O(1)", '''
class Solution:
    def rob(self, nums: List[int]) -> int:
        before, best = 0, 0                             #: `best` = most money up to the last house, `before` = up to the one before it.
        for x in nums:                                  #: This house has {x}. || No houses left.
            before, best = best, max(best, before + x)  #: Skip it and keep {before}, or take it. The most so far is {best}.
        return best                                     #: The most you can take is {best}.
''', ["nums bars"])
sol("Table", "O(n)", "O(n)", '''
class Solution:
    def rob(self, nums: List[int]) -> int:
        dp = [0] * (len(nums) + 2)                          #: `dp[i + 2]` = the most from houses 0 to i. Two extra zeros in front.
        for i, x in enumerate(nums):                        #: House {i} has {x}. || Every house is decided.
            dp[i + 2] = max(dp[i + 1], dp[i] + x)           #: Skip: {dp[i + 1]}. Take: {dp[i]} + {x} = {dp[i] + x}. The better one is {dp[i + 2]}.
        return dp[-1]                                       #: The most you can take is {dp[-1]}.
''', ["nums bars ptr=i", "dp row ptr=new:i+2"], note="The two zeros in front save you from special cases for the first two houses.")

p(322, "Coin Change", "coin-change", "M", "coinChange(coins:int[], amount:int)->int",
  tags="array, dynamic programming, breadth-first search", pats="dp-coins",
  task="You have unlimited coins of each value in `coins`. Return the fewest coins that make exactly `amount`, or -1 if it can't be done.",
  limits="1 ≤ len(coins) ≤ 12; 1 ≤ coins[i] ≤ 2³¹ - 1; 0 ≤ amount ≤ 10,000",
  means="A table up to 10,000 with 12 coins is 120,000 steps. Trying every combination would never end.",
  idea="Suppose the last coin is `c`. Then the rest, `amount - c`, must have been made with the fewest coins too. So solve every smaller amount first: `dp[a] = 1 + min(dp[a - c])`.",
  plan=["`dp[0] = 0`: no coins for amount 0. Everything else starts at infinity.", "For each amount from 1 up: try every coin that fits.", "`dp[a] = min(dp[a], dp[a - c] + 1)`.", "Return `dp[amount]`, or -1 if it's still infinity."],
  traps=["Always taking the biggest coin is wrong: with `[1, 3, 4]` and 6, that gives 4 + 1 + 1, but 3 + 3 is better.",
         "Start with infinity, not 0, or `min` never changes anything.",
         "Amount 0 needs 0 coins, not -1."],
  ex=[E([1, 2, 5], 11, out=3, why="5 + 5 + 1"), E([2], 3, out=-1), E([1], 0, out=0)],
  edge={"amount 0": ([5], 0), "not possible": ([5, 10], 3), "biggest coin first fails": ([1, 3, 4], 6), "one coin": ([7], 7), "coins bigger than the amount": ([9, 8], 5)},
  gen="[g.uniq(1, 4, 1, 9), g.int(0, 20)]", big="[[1, 2, 5, 10, 25], 5000]", show={"biggest coin first fails": ([1, 3, 4], 6), "not possible": ([2, 4], 5)},
  ask=["Unlimited coins of each kind?", "What if it's impossible?", "Can the amount be 0?"],
  follow=["Which coins do you use? (Remember the last coin of every amount.)", "In how many ways can you make the amount? (LeetCode 518.)", "Why does always taking the biggest coin work for euros and dollars, but not in general?"])
sol("Table from the bottom up", "O(n · amount)", "O(amount)", '''
class Solution:
    def coinChange(self, coins: List[int], amount: int) -> int:
        dp = [0] + [float("inf")] * amount              #: `dp[a]` = fewest coins for amount a. Only amount 0 is known: 0 coins.
        for a in range(1, amount + 1):                  #: Amount {a}. || Every amount is solved.
            for c in coins:                             #: Try coin {c} as the last coin. || Every coin has been tried: amount {a} needs {dp[a]}.
                if c <= a:                              #: It fits: {a} − {c} = {a - c} is left, which needs {dp[a - c]}. || Coin {c} is bigger than {a}.
                    dp[a] = min(dp[a], dp[a - c] + 1)   #: The best for amount {a} is now {dp[a]}.
        return dp[amount] if dp[amount] < float("inf") else -1  #: {="The fewest coins: " + str(dp[amount]) + "." if dp[amount] < float("inf") else "Amount " + str(amount) + " can't be made: return -1."}
''', ["dp row ptr=a", "coins"], note="n is the number of different coins.")
sol("Breadth-first by number of coins", "O(n · amount)", "O(amount)", '''
class Solution:
    def coinChange(self, coins: List[int], amount: int) -> int:
        if amount == 0:                                 #: Nothing to pay. || We have to make {amount}.
            return 0
        reached, level, used = {0}, [0], 0              #: With 0 coins we can make only 0.
        while level:                                    #: From the amounts {level}, add one more coin. || No new amounts can be reached.
            used += 1                                   #: Now using {used} coin{="" if used == 1 else "s"}.
            nxt = []
            for a in level:                             #: Start from amount {a}. || All amounts of this round are extended.
                for c in coins:                         #: Add coin {c}: {a + c}. || Every coin has been added to {a}.
                    if a + c == amount:                 #: That's exactly {amount}! || Not {amount}.
                        return used                     #: So {used} coins are the fewest.
                    if a + c < amount and a + c not in reached:     #: {a + c} is a new amount. || {="Too much." if a + c > amount else "Already reached with fewer coins."}
                        reached.add(a + c)
                        nxt.append(a + c)
            level = nxt
        return -1                                       #: It can't be done.
''', ["coins", "level", "reached"], note="Every round uses one more coin, so the first time you hit the amount is the fewest coins.")
sol("Recursion with a memo", "O(n · amount)", "O(amount)", '''
class Solution:
    def coinChange(self, coins: List[int], amount: int) -> int:
        memo = {0: 0}
        def fewest(a):                                              #: Fewest coins for amount {a}?
            if a < 0:                                               #: Below zero: not possible. || Not below zero.
                return float("inf")
            if a not in memo:                                       #: Not known yet. || Already known: {memo[a]}.
                memo[a] = 1 + min(fewest(a - c) for c in coins)     #: The best is {memo[a]}. Store it.
            return memo[a]                                          #: Amount {a} needs {memo[a]}.
        best = fewest(amount)                                       #: Amount {amount} needs {best}.
        return best if best < float("inf") else -1                  #: Return {ret}.
''', ["calls {a}", "memo"], note="The same formula from the top down. Large amounts go deep: Python's recursion limit is 1000.")

p(300, "Longest Increasing Subsequence", "longest-increasing-subsequence", "M", "lengthOfLIS(nums:int[])->int",
  tags="array, dynamic programming, binary search", pats="dp-lis bs-left",
  task="Return the length of the longest strictly increasing subsequence. You may leave numbers out, but not change their order.",
  limits="1 ≤ len(nums) ≤ 2,500; -10,000 ≤ nums[i] ≤ 10,000",
  means="O(n²) is 6 million steps: fine. The follow-up on LeetCode asks for O(n log n).",
  idea="Let `best[i]` be the longest one that **ends** at index `i`. It extends the best earlier one that ends in a smaller number. The faster way keeps, for every length, the smallest possible last number, and uses binary search.",
  plan=["Every number alone has length 1.", "For each `i`, look at all `j` before it with `nums[j] < nums[i]`.", "`best[i] = max(best[i], best[j] + 1)`.", "The answer is the largest value in `best`."],
  traps=["The answer is `max(best)`, not `best[-1]`: the longest one can end anywhere.",
         "Strictly increasing: equal numbers don't count (`<`, not `<=`).",
         "In the fast version `tails` is **not** the subsequence itself. Only its length is right."],
  ex=[E([10, 9, 2, 5, 3, 7, 101, 18], out=4, why="2, 3, 7, 18 (or 101)"), E([0, 1, 0, 3, 2, 3], out=4), E([7, 7, 7, 7, 7, 7, 7], out=1)],
  edge={"one number": ([5],), "all equal": ([7, 7, 7],), "falling": ([5, 4, 3],), "rising": ([1, 2, 3, 4],), "longest ends early": ([1, 2, 3, 0],)},
  gen="[g.ints(1, 9, -5, 9)]", big="[g.ints(1500, 1500, -10000, 10000)]", show={"six numbers": ([10, 2, 5, 3, 7, 4],), "longest ends early": ([1, 4, 6, 2],)},
  ask=["Strictly increasing, or are equal numbers fine?", "Length or the subsequence itself?", "How long can the list be?"],
  follow=["Return the subsequence itself. (Remember where each value came from.)", "How many longest ones are there? (LeetCode 673.)", "Fit envelopes into each other. (LeetCode 354.)"])
sol("Best ending at i", "O(n²)", "O(n)", '''
class Solution:
    def lengthOfLIS(self, nums: List[int]) -> int:
        best = [1] * len(nums)                          #: `best[i]` = longest one that ends at index i. Each number alone: 1.
        for i in range(len(nums)):                      #: Which ones can {nums[i]} extend? || Every index is done.
            for j in range(i):                          #: Look at {nums[j]} at index {j}. || All earlier numbers are checked: `best[{i}]` = {best[i]}.
                if nums[j] < nums[i]:                   #: {nums[j]} < {nums[i]}: we can go on from there. || {nums[j]} isn't smaller than {nums[i]}.
                    best[i] = max(best[i], best[j] + 1) #: `best[{i}]` is now {best[i]}.
        return max(best)                                #: The longest has length {max(best)}.
''', ["nums ptr=i,j", "best ptr=i,j"])
sol("Smallest last numbers + binary search", "O(n log n)", "O(n)", '''
class Solution:
    def lengthOfLIS(self, nums: List[int]) -> int:
        tails = []                              #: `tails[k]` = the smallest last number of an increasing run of length k + 1.
        for x in nums:                          #: Next number: {x}. || Every number has been used.
            i = bisect_left(tails, x)           #: The first last number that is at least {x} is at position {i}.
            if i == len(tails):                 #: {x} is bigger than all of them: a longer run is possible. || It can improve position {i}, which is {tails[i]} now.
                tails.append(x)                 #: The longest run now has length {len(tails)}.
            else:
                tails[i] = x                    #: A run of length {i + 1} can now end with {x}. That's easier to extend.
        return len(tails)                       #: The longest has length {len(tails)}.
''', ["nums", "tails ptr=i"], note="`tails` is always sorted, so binary search works. Its length is right, but its content isn't always a real subsequence.")

p(62, "Unique Paths", "unique-paths", "M", "uniquePaths(m:int, n:int)->int",
  tags="dynamic programming, math, matrix", pats="dp-grid",
  task="A robot starts in the top left corner of an `m × n` grid and wants to reach the bottom right. It moves only right or down. How many different paths are there?",
  limits="1 ≤ m, n ≤ 100; the answer is at most 2 · 10⁹",
  means="The table has at most 10,000 cells. Walking every path one by one is too slow: there can be 2 billion.",
  idea="You reach a cell either from above or from the left. So the number of paths to it is the sum of those two cells. The first row and column have exactly one path each.",
  plan=["Fill the first row and the first column with 1.", "Every other cell: the one above plus the one on the left.", "The answer is in the last cell."],
  traps=["`[[1] * n] * m` makes the **same row** m times. Use `[[1] * n for _ in range(m)]`.",
         "The first row and column are 1, not 0.",
         "Plain recursion without a memo is far too slow."],
  ex=[E(3, 7, out=28), E(3, 2, out=3)],
  edge={"one cell": (1, 1), "one row": (1, 5), "one column": (5, 1), "square": (3, 3)},
  gen="[g.int(1, 8), g.int(1, 8)]", big="[100, 100]", show={"3 × 4": (3, 4)},
  ask=["Only right and down?", "Are there obstacles?", "Rows first or columns first? (The answer is the same.)"],
  follow=["Some cells are blocked. (LeetCode 63.)", "Every cell has a cost: find the cheapest path. (LeetCode 64.)", "Can you do it without a table? (A formula: choose which moves go down.)"])
sol("Table", "O(m · n)", "O(m · n)", '''
class Solution:
    def uniquePaths(self, m: int, n: int) -> int:
        dp = [[1] * n for _ in range(m)]                    #: `dp[r][c]` = paths to cell (r, c). The first row and column: 1 each.
        for r in range(1, m):                               #: Row {r}. || Every row is filled.
            for c in range(1, n):                           #: Cell ({r}, {c}). || Row {r} is filled.
                dp[r][c] = dp[r - 1][c] + dp[r][c - 1]      #: From above {dp[r - 1][c]} + from the left {dp[r][c - 1]} = {dp[r][c]}.
        return dp[-1][-1]                                   #: The last cell: {dp[-1][-1]} paths.
''', ["dp dp ptr=r,c"])
sol("One row", "O(m · n)", "O(n)", '''
class Solution:
    def uniquePaths(self, m: int, n: int) -> int:
        row = [1] * n                           #: The first row: one path to every cell.
        for _ in range(1, m):                   #: The next row. || Every row is done.
            for c in range(1, n):               #: Column {c}. || This row is done: {row}.
                row[c] += row[c - 1]            #: Old value (from above) + the left neighbour = {row[c]}.
        return row[-1]                          #: The last value: {row[-1]} paths.
''', ["row ptr=c"], note="The value before the update is the cell above. So one row is enough.")
sol("Formula", "O(min(m, n))", "O(1)", '''
class Solution:
    def uniquePaths(self, m: int, n: int) -> int:
        return math.comb(m + n - 2, m - 1)      #: {m + n - 2} moves in total, and {m - 1} of them go down: choose which ones. That gives {ret}.
''', note="Every path is a sequence of m − 1 downs and n − 1 rights. Nice to mention at the end.")

p(1143, "Longest Common Subsequence", "longest-common-subsequence", "M", "longestCommonSubsequence(text1:str, text2:str)->int",
  tags="string, dynamic programming", pats="dp-two-strings",
  task="Return the length of the longest subsequence that both texts share. You may leave letters out, but not change their order.",
  limits="1 ≤ len(text1), len(text2) ≤ 1,000; lowercase letters only",
  means="The table has at most 1 million cells: fast enough.",
  idea="Compare the texts from the front, one letter each. If the letters are equal, they add 1 to the answer for the shorter texts. If not, leave out one letter from either text and take the better result.",
  plan=["`dp[i][j]` = answer for the first `i` letters of text1 and the first `j` of text2.", "Row 0 and column 0 are 0 (an empty text shares nothing).", "Equal letters: diagonal + 1.", "Different: the larger of above and left. The answer is in the last cell."],
  traps=["The table has one extra row and column for the empty text, so the letters are `text1[i - 1]` and `text2[j - 1]`.",
         "If the letters differ, take the max of above and left, not the diagonal.",
         "A subsequence may have gaps. A substring may not: that's another problem."],
  ex=[E("abcde", "ace", out=3, why="ace"), E("abc", "abc", out=3), E("abc", "def", out=0)],
  edge={"nothing in common": ("ab", "xy"), "one letter each": ("a", "a"), "the same text": ("abc", "abc"), "one is inside the other": ("abcba", "bcb"), "repeated letters": ("aab", "azaz")},
  gen="[g.word(1, 7, 'abc'), g.word(1, 7, 'abc')]", big="['abcde' * 100, 'badce' * 100]", show={"Example 1": ("abcde", "ace")},
  ask=["Subsequence or substring?", "Length or the text itself?", "Is it case-sensitive?"],
  follow=["Return the subsequence itself. (Walk back from the last cell.)", "Use only O(n) memory. (The second solution.)", "How does `git diff` use this?"])
sol("Table", "O(m · n)", "O(m · n)", '''
class Solution:
    def longestCommonSubsequence(self, text1: str, text2: str) -> int:
        m, n = len(text1), len(text2)
        dp = [[0] * (n + 1) for _ in range(m + 1)]              #: `dp[i][j]` = answer for the first i letters of text1 and the first j of text2.
        for i in range(1, m + 1):                               #: Row {i}: the letter {text1[i - 1]}. || The table is full.
            for j in range(1, n + 1):                           #: Column {j}: the letter {text2[j - 1]}. || Row {i} is done.
                if text1[i - 1] == text2[j - 1]:                #: The same letter. || {text1[i - 1]} and {text2[j - 1]} differ.
                    dp[i][j] = dp[i - 1][j - 1] + 1             #: Diagonal {dp[i - 1][j - 1]} + 1 = {dp[i][j]}.
                else:
                    dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])  #: The larger of above ({dp[i - 1][j]}) and left ({dp[i][j - 1]}): {dp[i][j]}.
        return dp[m][n]                                         #: The last cell is the answer: {dp[m][n]}.
''', ["dp dp rows=text1 cols=text2 ptr=i,j"])
sol("Two rows", "O(m · n)", "O(n)", '''
class Solution:
    def longestCommonSubsequence(self, text1: str, text2: str) -> int:
        prev = [0] * (len(text2) + 1)                       #: The row above. For the empty text everything is 0.
        for a in text1:                                     #: Next letter of text1: {a}. || Every letter of text1 is used.
            row = [0]                                       #: A new row, starting with 0.
            for j, b in enumerate(text2, 1):                #: Compare with {b}. || The row is done: {row}.
                if a == b:                                  #: The same letter. || {a} and {b} differ.
                    row.append(prev[j - 1] + 1)             #: Diagonal + 1 = {row[-1]}.
                else:
                    row.append(max(prev[j], row[-1]))       #: The larger of above and left: {row[-1]}.
            prev = row
        return prev[-1]                                     #: The last value is the answer: {prev[-1]}.
''', ["text1", "text2", "prev ptr=j", "row"], note="Each row only needs the row above it.")

p(72, "Edit Distance", "edit-distance", "M", "minDistance(word1:str, word2:str)->int",
  tags="string, dynamic programming", pats="dp-two-strings",
  task="You may insert, delete or replace one letter at a time. Return the fewest changes that turn `word1` into `word2`.",
  limits="0 ≤ len(word1), len(word2) ≤ 500; lowercase letters only",
  means="The table has at most 250,000 cells: fast enough.",
  idea="The same table as Longest Common Subsequence. If the two letters are equal, nothing has to change: take the diagonal. If not, pay 1 plus the cheapest of the three neighbours: replace, delete or insert.",
  plan=["`dp[i][j]` = changes to turn the first `i` letters of word1 into the first `j` of word2.", "First column: delete everything (`i`). First row: insert everything (`j`).", "Equal letters: `dp[i - 1][j - 1]`.", "Otherwise: 1 + the smallest of diagonal (replace), above (delete) and left (insert)."],
  traps=["The first row and column are 0, 1, 2, 3, …, not zeros.",
         "Know which neighbour is which change: diagonal = replace, above = delete, left = insert.",
         "If the letters are equal, don't add 1."],
  ex=[E("horse", "ros", out=3, why="horse → rorse → rose → ros"), E("intention", "execution", out=5)],
  edge={"both empty": ("", ""), "one is empty": ("abc", ""), "equal words": ("same", "same"), "only inserts": ("ac", "abc"), "all different": ("abc", "xyz")},
  gen="[g.word(0, 6, 'abc'), g.word(0, 6, 'abc')]", big="['abcde' * 80, 'badce' * 80]", show={"Example 1": ("horse", "ros"), "one insert": ("ct", "cat")},
  ask=["Do all three changes cost the same?", "Can a word be empty?", "Is it case-sensitive?"],
  follow=["Which changes do you make? (Walk back through the table.)", "Are the words at most one change apart? (No table needed: LeetCode 161.)", "Where is this used? (Spell checkers, comparing DNA.)"])
sol("Table", "O(m · n)", "O(m · n)", '''
class Solution:
    def minDistance(self, word1: str, word2: str) -> int:
        m, n = len(word1), len(word2)
        dp = [[i + j if i * j == 0 else 0 for j in range(n + 1)] for i in range(m + 1)]     #: First row: insert everything. First column: delete everything.
        for i in range(1, m + 1):                               #: Row {i}: the letter {word1[i - 1]} of word1. || The table is full.
            for j in range(1, n + 1):                           #: Column {j}: the letter {word2[j - 1]} of word2. || Row {i} is done.
                if word1[i - 1] == word2[j - 1]:                #: The same letter: nothing to change. || {word1[i - 1]} and {word2[j - 1]} differ: one change is needed.
                    dp[i][j] = dp[i - 1][j - 1]                 #: Take the diagonal: {dp[i][j]}.
                else:
                    dp[i][j] = 1 + min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1])    #: 1 + the smallest of replace ({dp[i - 1][j - 1]}), delete ({dp[i - 1][j]}) and insert ({dp[i][j - 1]}) = {dp[i][j]}.
        return dp[m][n]                                         #: The last cell is the answer: {dp[m][n]}.
''', ["dp dp rows=word1 cols=word2 ptr=i,j"])
sol("Recursion with a memo", "O(m · n)", "O(m · n)", '''
class Solution:
    def minDistance(self, word1: str, word2: str) -> int:
        @cache
        def cost(i, j):                                     #: Turn {word1[:i]} into {word2[:j]}.
            if i == 0 or j == 0:                            #: One of them is empty. || Compare the last letters, {word1[i - 1]} and {word2[j - 1]}.
                return i + j                                #: Insert or delete {i + j} letters.
            if word1[i - 1] == word2[j - 1]:                #: They're equal. || They differ.
                return cost(i - 1, j - 1)                   #: Nothing to change here: {ret}.
            return 1 + min(cost(i - 1, j - 1), cost(i - 1, j), cost(i, j - 1))      #: One change plus the cheapest rest: {ret}.
        return cost(len(word1), len(word2))                 #: The answer is {ret}.
''', ["calls {i},{j}"], note="The same rules, written as a function. `@cache` stores every result, so each pair (i, j) is worked out once.")

p(416, "Partition Equal Subset Sum", "partition-equal-subset-sum", "M", "canPartition(nums:int[])->bool",
  tags="array, dynamic programming, knapsack", pats="dp-knapsack",
  task="Can you split `nums` into two groups with the same sum? Every number must be used exactly once.",
  limits="1 ≤ len(nums) ≤ 200; 1 ≤ nums[i] ≤ 100",
  means="The total is at most 20,000, so the half is at most 10,000. 200 × 10,000 = 2 million steps: fine.",
  idea="Both groups must sum to half the total. So the question is: can **some** of the numbers add up to exactly that? Keep track of which sums are possible as you bring in the numbers one by one.",
  plan=["If the total is odd, return False.", "`half = total // 2`. At first only sum 0 is possible.", "For each number `x`: sum `s` becomes possible if `s - x` was.", "Return whether `half` is possible."],
  traps=["Go through the sums from **high to low**. From low to high you'd use the same number several times.",
         "An odd total can never be split. Check it first.",
         "Trying all 2ⁿ groups is too slow for 200 numbers. There are only a few different sums."],
  ex=[E([1, 5, 11, 5], out=True, why="1 + 5 + 5 = 11"), E([1, 2, 3, 5], out=False)],
  edge={"one number": ([2],), "two equal": ([3, 3],), "odd total": ([1, 2],), "one big number": ([1, 1, 1, 9],), "even total, not possible": ([1, 1, 1, 7],)},
  gen="[g.ints(1, 7, 1, 9)]", big="[[g.int(1, 60) for _ in range(120)] + [1]]", show={"possible": ([1, 3, 4, 2],), "not possible": ([1, 2, 5, 4],)},
  ask=["Are all numbers positive?", "Must every number be used?", "How large can the sum be?"],
  follow=["Return the two groups.", "Split into k groups with equal sums. (Backtracking: LeetCode 698.)", "In how many ways can you reach the half? (Count instead of True/False: LeetCode 494.)"])
sol("Possible sums", "O(n · sum)", "O(sum)", '''
class Solution:
    def canPartition(self, nums: List[int]) -> bool:
        total = sum(nums)
        if total % 2:                               #: The total {total} is odd: it can't be split. || The total {total} is even.
            return False
        half = total // 2                           #: Both groups must sum to {half}.
        can = [True] + [False] * half               #: `can[s]` = can we make sum s? At first only 0.
        for x in nums:                              #: Bring in {x}. || Every number has been used.
            for s in range(half, x - 1, -1):        #: Sum {s}, going down. || Done with {x}.
                if can[s - x]:                      #: {s - x} was possible, so {s} is too (add {x}). || {s - x} isn't possible.
                    can[s] = True                   #: Sum {s} is possible now.
        return can[half]                            #: Sum {half} is {="possible" if can[half] else "not possible"}.
''', ["nums", "can sieve yes=possible ptr=s"])
sol("Set of sums", "O(n · sum)", "O(sum)", '''
class Solution:
    def canPartition(self, nums: List[int]) -> bool:
        half, odd = divmod(sum(nums), 2)            #: Half of the total is {half}{=", and the total is odd" if odd else ""}.
        if odd:                                     #: An odd total can't be split. || The total is even.
            return False
        sums = {0}                                  #: At first only the sum 0 is possible.
        for x in nums:                              #: Bring in {x}. || Every number has been used.
            sums |= {s + x for s in sums}           #: Every old sum, with and without {x}: {len(sums)} different sums.
        return half in sums                         #: {half} is {="there" if half in sums else "not there"}.
''', ["nums", "sums"], note="Shorter, and the same idea. The new set is complete before it's added, so no number is used twice.")
