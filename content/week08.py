"""Week 8: heaps and graphs."""
from dsl import *

week(8, "Heaps & graphs", "Use a heap when you only need the best few, and see a grid as a graph: visit a cell, mark it, go to its neighbours.", "Heaps")

p(215, "Kth Largest Element in an Array", "kth-largest-element-in-an-array", "M", "findKthLargest(nums:int[], k:int)->int",
  tags="array, heap, quickselect", pats="heap-topk quick-partition",
  task="Return the k-th largest number in `nums`. Repeated numbers count each time.",
  limits="1 ≤ k ≤ len(nums) ≤ 100,000; -10,000 ≤ nums[i] ≤ 10,000",
  means="Sorting is fast enough, but LeetCode asks: can you do it without sorting?",
  idea="Keep a **min**-heap with only the `k` largest numbers seen so far. Its smallest item, on top, is then the k-th largest. **Quickselect** is quick sort that only follows the side with the answer.",
  plan=["Push each number on a min-heap.", "If the heap has more than `k` items, pop the smallest.", "At the end the top of the heap is the answer."],
  traps=["For the k **largest** you need a **min**-heap: the smallest of them has to be easy to throw out.",
         "`heapq` only offers a min-heap. For a max-heap, push negative numbers.",
         "Repeats count: in `[3, 3, 1]` the second largest is 3."],
  ex=[E([3, 2, 1, 5, 6, 4], 2, out=5), E([3, 2, 3, 1, 2, 4, 5, 5, 6], 4, out=4)],
  edge={"one number": ([7], 1), "k = 1": ([2, 9, 4], 1), "k = all": ([5, 3, 8], 3), "all equal": ([4, 4, 4], 2), "negatives": ([-1, -5, -3], 2)},
  gen="(lambda a: [a, g.int(1, len(a))])(g.ints(1, 9, -9, 9))", big="[g.ints(50000, 50000, -10000, 10000), 500]",
  show={"Example 1": ([3, 2, 1, 5, 6, 4], 2), "with repeats": ([3, 2, 3, 1, 2, 4], 3)},
  ask=["Do repeats count separately?", "Is k always valid?", "May I change the list?"],
  follow=["Without sorting, can you do it in O(n) on average? (Quickselect.)", "The numbers arrive as a stream. (LeetCode 703.)", "When is sorting good enough?"])
sol("Min-heap of size k", "O(n log k)", "O(k)", '''
class Solution:
    def findKthLargest(self, nums: List[int], k: int) -> int:
        heap = []                               #: A min-heap for the {k} largest numbers so far.
        for x in nums:                          #: Next number: {x}. || Every number has been offered.
            heapq.heappush(heap, x)             #: Push {x}. The smallest item is on top: {heap[0]}.
            if len(heap) > k:                   #: That's more than {k}: drop the smallest. || {len(heap)} in the heap, no need to drop any.
                heapq.heappop(heap)             #: The {k} largest so far: {sorted(heap)}.
        return heap[0]                          #: The smallest of the {k} largest is {heap[0]}.
''', ["nums", "heap"])
sol("Quickselect", "O(n) on average", "O(1)", '''
class Solution:
    def findKthLargest(self, nums: List[int], k: int) -> int:
        want = len(nums) - k                                #: In a sorted list the answer would be at index {want}.
        lo, hi = 0, len(nums) - 1
        while True:
            pivot = nums[random.randint(lo, hi)]            #: Look between index {lo} and {hi}, with pivot {pivot}.
            lt, i, gt = lo, lo, hi
            while i <= gt:                                  #: Look at {nums[i]}. || Smaller, equal and bigger numbers are separated.
                if nums[i] < pivot:                         #: Smaller than {pivot}: to the left. || Not smaller than {pivot}.
                    nums[lt], nums[i] = nums[i], nums[lt]
                    lt += 1
                    i += 1
                elif nums[i] > pivot:                       #: Bigger than {pivot}: to the right. || Equal to the pivot.
                    nums[gt], nums[i] = nums[i], nums[gt]
                    gt -= 1
                else:
                    i += 1
            if want < lt:                                   #: Index {want} is in the smaller part. || Index {want} isn't in the smaller part.
                hi = lt - 1                                 #: Continue up to index {hi}.
            elif want > gt:                                 #: Index {want} is in the bigger part. || Index {want} is in the pivot part.
                lo = gt + 1                                 #: Continue from index {lo}.
            else:
                return pivot                                #: So the answer is {pivot}.
''', ["nums ptr=lt,i,gt,want win=lo:hi+1"], note="Quick sort that only follows one side: n + n/2 + n/4 + … ≈ 2n steps on average, O(n²) in the worst case.")
sol("Sort", "O(n log n)", "O(1)", '''
class Solution:
    def findKthLargest(self, nums: List[int], k: int) -> int:
        nums.sort()         #: Sorted: {nums}.
        return nums[-k]     #: The {=nth(k)} from the end is {ret}.
''', ["nums"], note="Two lines. A fine first answer, then improve it. (Python's own sort may use up to O(n) memory inside.)")

p(703, "Kth Largest Element in a Stream", "kth-largest-element-in-a-stream", "E", "class KthLargest", cmp="ops",
  tags="heap, design, data stream", pats="heap-topk",
  task="Create a class with a number `k` and a starting list. Every call `add(val)` adds a number and returns the k-th largest so far.",
  limits="0 ≤ len(nums) ≤ 10,000; 1 ≤ k ≤ len(nums) + 1; -10,000 ≤ nums[i], val ≤ 10,000; at most 10,000 calls of `add`",
  means="Sorting the whole list again for each of 10,000 calls is too slow. A heap of size k takes only a few steps per call.",
  idea="Exactly the heap from the previous problem, kept alive between calls: a min-heap with the `k` largest numbers. Anything smaller can never matter again.",
  plan=["Store `k` and an empty heap.", "Add the starting numbers one by one.", "`add`: push the value, pop if there are more than `k`, return the top."],
  traps=["The starting list may have **fewer** than `k` numbers. Only pop when there are more than `k`.",
         "Reuse `add` in the constructor instead of writing the logic twice.",
         "Keeping the whole list sorted costs O(n) per call."],
  ex=[E(["KthLargest", "add", "add", "add", "add", "add"], [[3, [4, 5, 8, 2]], [3], [5], [10], [9], [4]], out=[None, 4, 5, 5, 8, 8]), E(["KthLargest", "add", "add", "add", "add"], [[4, [7, 7, 7, 7, 8, 3]], [2], [10], [9], [9]], out=[None, 7, 7, 7, 8])],
  edge={"starts empty": (["KthLargest", "add", "add", "add"], [[1, []], [-3], [-2], [-4]]), "k = 1": (["KthLargest", "add", "add"], [[1, [5]], [3], [9]]), "one short": (["KthLargest", "add", "add"], [[2, [0]], [-1], [1]])},
  gen="(lambda k, n: [['KthLargest'] + ['add'] * n, [[k, g.ints(k - 1, k + 4, -9, 9)]] + [[g.int(-9, 9)] for _ in range(n)]])(g.int(1, 4), g.int(1, 6))", big="(lambda n: [['KthLargest'] + ['add'] * n, [[200, list(range(1000))]] + [[i] for i in range(n)]])(10000)",
  show={"Example 1": (["KthLargest", "add", "add", "add", "add", "add"], [[3, [4, 5, 8, 2]], [3], [5], [10], [9], [4]])},
  ask=["Can the starting list be shorter than k?", "How many calls to add?", "Do repeats count separately?"],
  follow=["Also support removing a number.", "The median of a stream. (Two heaps: LeetCode 295.)", "k changes over time. What now?"])
sol("Min-heap of size k", "O(log k) per add", "O(k)", '''
class KthLargest:

    def __init__(self, k: int, nums: List[int]):
        self.k = k
        self.heap = []                              #: A min-heap for the {k} largest numbers.
        for x in nums:                              #: Add the starting number {x}. || The starting numbers are in.
            self.add(x)                             #: The heap is {self.heap}.

    def add(self, val: int) -> int:
        heapq.heappush(self.heap, val)              #: Push {val}.
        if len(self.heap) > self.k:                 #: More than {self.k} numbers: drop the smallest. || Only {len(self.heap)}, nothing to drop.
            heapq.heappop(self.heap)                #: The {self.k} largest are left.
        return self.heap[0]                         #: The smallest of them is on top: {ret}.
''', ["self.heap heap"])
sol("Sorted list", "O(n) per add", "O(n)", '''
class KthLargest:

    def __init__(self, k: int, nums: List[int]):
        self.k = k
        self.nums = sorted(nums)                    #: Keep every number, sorted: {self.nums}.

    def add(self, val: int) -> int:
        bisect.insort(self.nums, val)               #: Insert {val} in the right place: {self.nums}.
        return self.nums[-self.k]                   #: The {=nth(self.k)} from the end is {ret}.
''', ["self.nums"], note="`insort` finds the place in O(log n), but moving the other numbers takes O(n).")

p(973, "K Closest Points to Origin", "k-closest-points-to-origin", "M", "kClosest(points:int[][], k:int)->int[][]", cmp="kclose",
  tags="array, heap, sorting, math", pats="heap-topk",
  task="Return the `k` points closest to `(0, 0)`, in any order.",
  limits="1 ≤ k ≤ len(points) ≤ 10,000; -10,000 ≤ x, y ≤ 10,000",
  means="Sorting 10,000 points is fast enough. A heap of size k needs less memory.",
  idea="The same shape as Kth Largest: keep the `k` best in a heap. Here the best are the **smallest** distances, so the worst (largest) one must be easy to throw out: a max-heap, made with minus signs.",
  plan=["Compare `x² + y²`. The square root isn't needed.", "Push `(-distance, x, y)`.", "If there are more than `k`, pop. That removes the farthest point.", "Return the points that are left."],
  traps=["No square root needed: if a² < b² then a < b (for distances).",
         "`heapq` is a min-heap, so push the **negative** distance to throw out the farthest.",
         "`sorted(points, key=…)[:k]` is O(n log n). Fine to start with."],
  ex=[E([[1, 3], [-2, 2]], 1, out=[[-2, 2]], why="8 is less than 10"), E([[3, 3], [5, -1], [-2, 4]], 2, out=[[3, 3], [-2, 4]])],
  edge={"one point": ([[0, 0]], 1), "all points": ([[1, 1], [2, 2]], 2), "same distance": ([[1, 0], [0, 1]], 1), "negatives": ([[-5, -5], [-1, -1]], 1)},
  gen="(lambda a: [a, g.int(1, len(a))])([[g.int(-6, 6), g.int(-6, 6)] for _ in range(g.int(1, 7))])", big="[[[g.int(-10000, 10000), g.int(-10000, 10000)] for _ in range(20000)], 100]",
  show={"four points": ([[3, 3], [5, -1], [-2, 4], [1, 2]], 2)},
  ask=["Which points if there's a tie?", "Does the order matter?", "Can k equal the number of points?"],
  follow=["Use quickselect for O(n) on average.", "The points arrive as a stream.", "The points don't fit in memory. (Best k per chunk, then merge.)"])
sol("Max-heap of size k", "O(n log k)", "O(k)", '''
class Solution:
    def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:
        heap = []                                       #: The heap will hold the {k} closest points, farthest on top.
        for x, y in points:                             #: Next point: ({x}, {y}). || Every point has been offered.
            dist = x * x + y * y                        #: Its squared distance is {x}² + {y}² = {dist}.
            heapq.heappush(heap, (-dist, x, y))         #: Push it with −{dist}, so the farthest point is on top.
            if len(heap) > k:                           #: More than {k}: drop the farthest. || {len(heap)} in the heap, no need to drop any.
                heapq.heappop(heap)                     #: Left: {[(p[1], p[2]) for p in heap]}.
        return [[x, y] for _, x, y in heap]             #: The {k} closest: {ret}.
''', ["points", "heap"])
sol("Sort by distance", "O(n log n)", "O(n)", '''
class Solution:
    def kClosest(self, points: List[List[int]], k: int) -> List[List[int]]:
        points.sort(key=lambda p: p[0] ** 2 + p[1] ** 2)    #: Closest first: {points}.
        return points[:k]                                   #: Take the first {k}.
''', ["points row"], note="Short and clear. `heapq.nsmallest(k, points, key=…)` does the heap version in one line.")

p(23, "Merge k Sorted Lists", "merge-k-sorted-lists", "H", "mergeKLists(lists:list[])->list",
  tags="linked list, heap, divide and conquer", pats="heap-merge dummy-tail",
  task="Each of the `k` linked lists is sorted. Merge them all into one sorted list.",
  limits="0 ≤ len(lists) ≤ 10,000; 0 to 500 nodes in each list, 10,000 in total; -10,000 ≤ val ≤ 10,000; every list is sorted",
  means="Looking at all the front nodes for each result can take 50 million steps. A heap finds the smallest one in O(log k).",
  idea="The next node is always one of the `k` front nodes. A heap tells you which is smallest in O(log k). Take it, attach it, and push the node that comes after it.",
  plan=["Push the first node of every list on a heap.", "Pop the smallest, attach it to the result.", "Push its `next`, if there is one.", "Repeat until the heap is empty."],
  traps=["Two nodes can't be compared. Push `(value, list number, node)`, so ties are decided by the list number.",
         "Skip empty lists when you fill the heap.",
         "Merging the lists one after another into a growing result is O(n · k). The heap is O(n log k)."],
  ex=[E([[1, 4, 5], [1, 3, 4], [2, 6]], out=[1, 1, 2, 3, 4, 4, 5, 6]), E([], out=[]), E([[]], out=[])],
  edge={"no lists": ([],), "one empty list": ([[]],), "one list": ([[1, 2, 3]],), "some are empty": ([[], [1], []],), "different lengths": ([[1], [2, 3, 4, 5], [0]],)},
  gen="[[g.up(0, 4, -5, 9) for _ in range(g.int(0, 4))]]", big="[[list(range(i, 10000, 100)) for i in range(100)]]", show={"three lists": ([[1, 4], [1, 3], [2, 6]],)},
  ask=["Can a list be empty? Can there be no lists?", "How many lists, and how long in total?", "Should I reuse the nodes?"],
  follow=["Merge them in pairs, like merge sort. What does it cost? (Also O(n log k), with O(1) extra memory.)", "k sorted files that don't fit in memory. (The same heap: external sorting.)", "Find the smallest range that covers every list. (LeetCode 632.)"])
sol("Heap of front nodes", "O(n log k)", "O(k)", '''
class Solution:
    def mergeKLists(self, lists: List[Optional[ListNode]]) -> Optional[ListNode]:
        heap = []
        for i, node in enumerate(lists):                        #: List {i} starts with {node}. || All front nodes are in the heap.
            if node:                                            #: It isn't empty. || It's empty: skip it.
                heapq.heappush(heap, (node.val, i, node))       #: Push value {node.val}, list {i}.
        dummy = tail = ListNode()                               #: A dummy node to hang the result on.
        while heap:                                             #: {len(heap)} front node{="" if len(heap) == 1 else "s"} to choose from. || The heap is empty: every node is attached.
            _, i, node = heapq.heappop(heap)                    #: The smallest is {node}, from list {i}.
            tail.next = node                                    #: Attach it.
            tail = node
            if node.next:                                       #: {node.next} comes next in list {i}. || List {i} is used up.
                heapq.heappush(heap, (node.next.val, i, node.next)) #: Push it.
        return dummy.next                                       #: The merged list starts at {dummy.next}.
''', ["dummy", "heap"])
sol("Merge in pairs", "O(n log k)", "O(1)", '''
class Solution:
    def mergeKLists(self, lists: List[Optional[ListNode]]) -> Optional[ListNode]:
        def merge(a, b):                                #: Merge the lists that start at {a} and {b}.
            dummy = tail = ListNode()
            while a and b:                              #: Compare {a.val} with {b.val}. || One of them is used up.
                if a.val <= b.val:                      #: {a.val} goes first. || {b.val} goes first.
                    tail.next, a = a, a.next
                else:
                    tail.next, b = b, b.next
                tail = tail.next                        #: Attached {tail}.
            tail.next = a or b                          #: Attach the rest: {tail.next}.
            return dummy.next                           #: The merged list starts at {dummy.next}.

        while len(lists) > 1:                           #: {len(lists)} lists left: merge them two by two. || One list left.
            lists = [merge(lists[i], lists[i + 1] if i + 1 < len(lists) else None)
                     for i in range(0, len(lists), 2)]  #: {len(lists)} left now.
        return lists[0] if lists else None              #: The result starts at {ret}.
''', note="Every node takes part in log k merges, just like in merge sort.")

p(733, "Flood Fill", "flood-fill", "E", "floodFill(image:int[][], sr:int, sc:int, color:int)->int[][]", topic="Graphs",
  tags="matrix, depth-first search, breadth-first search", pats="grid-dfs grid-bfs",
  task="`image` is a grid of colours. Start at `(sr, sc)` and give that cell, and every cell connected to it with the same old colour (up, down, left, right), the new `color`.",
  limits="1 to 50 rows and columns; 0 ≤ image[i][j], color < 65,536",
  means="At most 2,500 cells. Visit each one once.", small="at most 50 × 50 cells",
  idea="The paint bucket of a drawing program. Colour the cell, then do the same for its four neighbours, as long as they still have the old colour.",
  plan=["Remember the old colour. If it already equals the new one, stop.", "Function `fill(r, c)`: return if outside the grid or not the old colour.", "Set the new colour.", "Call it for the four neighbours."],
  traps=["If the old and the new colour are the same, the recursion never ends. Check that first.",
         "Check the borders **before** you read `image[r][c]`. A negative index doesn't crash in Python, it reads from the other side.",
         "Diagonal neighbours don't count."],
  ex=[E([[1, 1, 1], [1, 1, 0], [1, 0, 1]], 1, 1, 2, out=[[2, 2, 2], [2, 2, 0], [2, 0, 1]]), E([[0, 0, 0], [0, 0, 0]], 0, 0, 0, out=[[0, 0, 0], [0, 0, 0]], why="already that colour")],
  edge={"one cell": ([[5]], 0, 0, 3), "same colour": ([[1, 1], [1, 1]], 0, 0, 1), "only the start cell": ([[1, 2], [2, 1]], 0, 0, 9), "one row": ([[0, 0, 1, 0]], 0, 1, 4)},
  gen="(lambda m: [m, g.int(0, len(m) - 1), g.int(0, len(m[0]) - 1), g.int(0, 3)])(g.grid(1, 4, [0, 1, 2]))", big="[[[i % 2] * 200 for i in range(200)], 0, 0, 5]",
  show={"Example 1": ([[1, 1, 1], [1, 1, 0], [1, 0, 1]], 1, 1, 2)},
  ask=["Do diagonal cells count as connected?", "May I change the image itself?", "Can the new colour equal the old one?"],
  follow=["Count the connected areas. (Number of Islands: LeetCode 200.)", "A very large area: what happens to the recursion? (Use a queue or a stack.)", "Colour only the border of the area. (LeetCode 1034.)"])
sol("Depth-first (recursion)", "O(m · n)", "O(m · n)", '''
class Solution:
    def floodFill(self, image: List[List[int]], sr: int, sc: int, color: int) -> List[List[int]]:
        rows, cols, old = len(image), len(image[0]), image[sr][sc]      #: The old colour is {old}.
        def fill(r, c):                                                 #: Look at cell ({r}, {c}).
            if not (0 <= r < rows and 0 <= c < cols) or image[r][c] != old:     #: {="Outside the image." if not (0 <= r < rows and 0 <= c < cols) else "It has colour " + str(image[r][c]) + ", not " + str(old) + "."} || It has the old colour {old}.
                return                                                  #: Nothing to do here.
            image[r][c] = color                                         #: Paint it {color}.
            fill(r + 1, c)                                              #: Below ({r}, {c}) is done.
            fill(r - 1, c)                                              #: Above ({r}, {c}) is done.
            fill(r, c + 1)                                              #: Right of ({r}, {c}) is done.
            fill(r, c - 1)                                              #: Left of ({r}, {c}) is done.
        if old != color:                                                #: The colours differ, so there's work to do. || Same colour: nothing changes.
            fill(sr, sc)                                                #: The whole area is painted.
        return image                                                    #: The finished image.
''', ["image grid ptr=r,c pal=0:none,1:a,2:b"])
sol("Breadth-first (queue)", "O(m · n)", "O(m · n)", '''
class Solution:
    def floodFill(self, image: List[List[int]], sr: int, sc: int, color: int) -> List[List[int]]:
        rows, cols, old = len(image), len(image[0]), image[sr][sc]      #: The old colour is {old}.
        if old == color:                                                #: Same colour. || The colours differ, so there's work to do.
            return image                                                #: Nothing changes.
        queue = deque([(sr, sc)])
        image[sr][sc] = color                                           #: Paint the start cell.
        while queue:                                                    #: {len(queue)} cell{="" if len(queue) == 1 else "s"} waiting. || No cells waiting: the area is painted.
            r, c = queue.popleft()                                      #: Take ({r}, {c}).
            for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):     #: Neighbour ({nr}, {nc}). || All four neighbours are checked.
                if 0 <= nr < rows and 0 <= nc < cols and image[nr][nc] == old:  #: It has the old colour. || {="Outside the image." if not (0 <= nr < rows and 0 <= nc < cols) else "It has another colour."}
                    image[nr][nc] = color                               #: Paint it now, so it isn't added twice.
                    queue.append((nr, nc))
        return image                                                    #: The finished image.
''', ["image grid ptr=r,c,nr,nc q=queue pal=0:none,1:a,2:b", "queue queue"], note="No recursion, so a huge area can't exceed Python's recursion limit.")

p(200, "Number of Islands", "number-of-islands", "M", "numIslands(grid:str[][])->int", topic="Graphs",
  tags="matrix, depth-first search, breadth-first search, union find", pats="grid-dfs grid-bfs",
  task="`grid` has `\"1\"` for land and `\"0\"` for water. Return how many islands there are: groups of land connected up, down, left or right.",
  limits="1 to 300 rows and columns; `grid[i][j]` is \"0\" or \"1\"",
  means="At most 90,000 cells. Visit each one once. One huge island makes the recursion very deep, so a queue is safer.",
  idea="Scan the grid. The first land cell you meet is a new island: count it, then mark **all** of it as visited (flood fill), so you never count it again.",
  plan=["Loop over every cell.", "Unvisited land: add 1 to the count.", "Mark the whole island with a depth-first or breadth-first walk.", "Return the count."],
  traps=["The cells are **strings**: `\"1\"`, not 1.",
         "Mark a cell as soon as you add it to the queue, not when you take it out. Otherwise it's added several times.",
         "Diagonals don't connect."],
  ex=[E([["1", "1", "1", "1", "0"], ["1", "1", "0", "1", "0"], ["1", "1", "0", "0", "0"], ["0", "0", "0", "0", "0"]], out=1), E([["1", "1", "0", "0", "0"], ["1", "1", "0", "0", "0"], ["0", "0", "1", "0", "0"], ["0", "0", "0", "1", "1"]], out=3)],
  edge={"only water": ([["0", "0"], ["0", "0"]],), "one cell of land": ([["1"]],), "only diagonal": ([["1", "0"], ["0", "1"]],), "all land": ([["1", "1"], ["1", "1"]],), "ring with a hole": ([["1", "1", "1"], ["1", "0", "1"], ["1", "1", "1"]],)},
  gen="[g.grid(1, 5, '1100')]", big="[[['1' if (i % 2 == 0) else '0'] * 200 for i in range(200)]]", show={"two islands": ([["1", "1", "0"], ["0", "1", "0"], ["1", "0", "0"]],), "a bent island": ([["0", "1", "1"], ["1", "0", "1"]],)},
  ask=["Do diagonal cells connect?", "May I change the grid?", "How large is the grid?"],
  follow=["Return the size of the largest island. (LeetCode 695.)", "Land is added one cell at a time. (Union-find: LeetCode 305.)", "Count the islands that don't touch the border. (LeetCode 1254.)"])
sol("Depth-first: mark the island", "O(m · n)", "O(m · n)", '''
class Solution:
    def numIslands(self, grid: List[List[str]]) -> int:
        rows, cols = len(grid), len(grid[0])
        def mark(r, c):                                     #: Look at cell ({r}, {c}).
            if not (0 <= r < rows and 0 <= c < cols) or grid[r][c] != "1":     #: {="Outside the grid." if not (0 <= r < rows and 0 <= c < cols) else "Water." if grid[r][c] == "0" else "Already visited."} || Unvisited land.
                return                                      #: Go back.
            grid[r][c] = "#"                                #: Mark it as visited.
            mark(r + 1, c)                                  #: Below ({r}, {c}) is done.
            mark(r - 1, c)                                  #: Above ({r}, {c}) is done.
            mark(r, c + 1)                                  #: Right of ({r}, {c}) is done.
            mark(r, c - 1)                                  #: Left of ({r}, {c}) is done.
        count = 0
        for r in range(rows):                               #: Row {r}. || Every row has been scanned.
            for c in range(cols):                           #: Cell ({r}, {c}). || Row {r} is done.
                if grid[r][c] == "1":                       #: Unvisited land: a new island! || {="Water." if grid[r][c] == "0" else "Land we've already visited."}
                    count += 1                              #: That's island number {count}.
                    mark(r, c)                              #: The whole island is marked.
        return count                                        #: There are {count} islands.
''', ["grid grid ptr=r,c pal=1:land,0:sea,#:c"])
sol("Breadth-first with a visited set", "O(m · n)", "O(m · n)", '''
class Solution:
    def numIslands(self, grid: List[List[str]]) -> int:
        rows, cols, seen, count = len(grid), len(grid[0]), set(), 0
        for sr in range(rows):                              #: Row {sr}. || Every row has been scanned.
            for sc in range(cols):                          #: Cell ({sr}, {sc}). || Row {sr} is done.
                if grid[sr][sc] == "0" or (sr, sc) in seen: #: {="Water." if grid[sr][sc] == "0" else "Already visited."} || Unvisited land: a new island!
                    continue
                count += 1                                  #: That's island number {count}.
                queue = deque([(sr, sc)])
                seen.add((sr, sc))
                while queue:                                #: {len(queue)} cell{="" if len(queue) == 1 else "s"} waiting. || The whole island is visited.
                    r, c = queue.popleft()                  #: Take ({r}, {c}).
                    for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):    #: Neighbour ({nr}, {nc}). || All four neighbours are checked.
                        if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == "1" and (nr, nc) not in seen:     #: New land. || {="Outside the grid." if not (0 <= nr < rows and 0 <= nc < cols) else "Water." if grid[nr][nc] == "0" else "Already visited."}
                            seen.add((nr, nc))              #: Mark it right away.
                            queue.append((nr, nc))
        return count                                        #: There are {count} islands.
''', ["grid grid ptr=r,c,nr,nc vis=seen q=queue pal=1:land,0:sea", "queue queue", "seen hide"], note="Leaves the grid unchanged and never goes deep into recursion.")

p(547, "Number of Provinces", "number-of-provinces", "M", "findCircleNum(isConnected:int[][])->int", topic="Graphs",
  tags="graph, depth-first search, union find", pats="graph-dfs union-find",
  task="`isConnected[i][j]` is 1 if city `i` and city `j` are directly connected. A province is a group of cities connected directly or through others. Return the number of provinces.",
  limits="1 ≤ n ≤ 200; `isConnected[i][j]` is 0 or 1; isConnected[i][i] = 1; isConnected[i][j] = isConnected[j][i]",
  means="Reading the whole table is 40,000 steps, so O(n²) is fine. It can't be faster: the input has n² entries.",
  idea="Number of Islands, but on a graph. Start from every city you haven't visited, walk to everything you can reach, and count how often you had to start.",
  plan=["Keep a set of visited cities.", "For each city that isn't visited: count a province.", "Visit all cities connected to it, then theirs, and so on."],
  traps=["The matrix is `n × n`, so going through one row finds all neighbours: O(n²) in total.",
         "Mark a city as visited before you visit its neighbours, or two cities keep calling each other.",
         "Don't treat the matrix like the islands grid. Here a row is a city, not a place on a map."],
  ex=[E([[1, 1, 0], [1, 1, 0], [0, 0, 1]], out=2), E([[1, 0, 0], [0, 1, 0], [0, 0, 1]], out=3)],
  edge={"one city": ([[1]],), "all connected": ([[1, 1], [1, 1]],), "connected through another": ([[1, 1, 0], [1, 1, 1], [0, 1, 1]],), "two pairs": ([[1, 0, 1, 0], [0, 1, 0, 1], [1, 0, 1, 0], [0, 1, 0, 1]],), "one city knows everyone": ([[1, 1, 1, 1, 1], [1, 1, 1, 0, 0], [1, 1, 1, 0, 0], [1, 0, 0, 1, 0], [1, 0, 0, 0, 1]],)},
  gen="[g.linked(g.int(1, 6), .3)]", big="[g.linked(200, .01)]", show={"four cities": ([[1, 1, 0, 0], [1, 1, 0, 0], [0, 0, 1, 1], [0, 0, 1, 1]],), "a chain": ([[1, 1, 0], [1, 1, 1], [0, 1, 1]],)},
  ask=["Is the matrix symmetric?", "Is a city connected to itself? (Yes, the diagonal is 1.)", "How many cities?"],
  follow=["Solve it with union-find. When is that better?", "The input is a list of edges instead. What does that change? (O(n + edges).)", "Connections are added over time, and you must report the count after each. (Union-find.)"])
sol("Depth-first search", "O(n²)", "O(n)", '''
class Solution:
    def findCircleNum(self, isConnected: List[List[int]]) -> int:
        n, seen, count = len(isConnected), set(), 0
        def visit(city):                                        #: Visit city {city}.
            seen.add(city)                                      #: Mark it as visited.
            for other in range(n):                              #: Is city {city} connected to city {other}? || Every city has been checked for {city}.
                if isConnected[city][other] and other not in seen:  #: Yes, and we haven't been there. || {="Not connected." if not isConnected[city][other] else "Connected, but already visited."}
                    visit(other)                                #: Everything beyond city {other} is visited.
        for city in range(n):                                   #: Start at city {city}? || Every city is visited.
            if city not in seen:                                #: Not visited yet: a new province. || Already part of a province.
                count += 1                                      #: Province number {count}.
                visit(city)                                     #: The whole province is visited.
        return count                                            #: There are {count} provinces.
''', ["isConnected graph from=matrix vis=seen ptr=city,other label=cities", "isConnected grid ptr=city,other idx=1 pal=1:yes", "seen"])
sol("Union-find", "O(n² · α(n))", "O(n)", '''
class Solution:
    def findCircleNum(self, isConnected: List[List[int]]) -> int:
        n = len(isConnected)
        parent = list(range(n))                         #: Every city starts as its own group: {parent}.
        def find(x):                                    #: Who leads the group of city {x}?
            while parent[x] != x:                       #: {x} isn't the leader. || {x} is the leader.
                parent[x] = parent[parent[x]]           #: Shorten the way: {x} now points to {parent[x]}.
                x = parent[x]                           #: Go to {x}.
            return x                                    #: The leader is {x}.
        groups = n                                      #: {groups} groups to begin with.
        for i in range(n):                              #: City {i}. || Every pair has been checked.
            for j in range(i + 1, n):                   #: Is it connected to city {j}? || City {i} is done.
                if isConnected[i][j]:                   #: Yes. || No.
                    a, b = find(i), find(j)             #: Their leaders are {a} and {b}.
                    if a != b:                          #: Two different groups: join them. || Already the same group.
                        parent[a] = b                   #: {a} now follows {b}.
                        groups -= 1                     #: One group fewer: {groups}.
        return groups                                   #: There are {groups} provinces.
''', ["isConnected graph from=matrix ptr=i,j label=cities", "parent ptr=x"], note="α(n) is practically constant. Union-find shines when connections arrive one at a time.")

p(994, "Rotting Oranges", "rotting-oranges", "M", "orangesRotting(grid:int[][])->int", topic="Graphs",
  tags="matrix, breadth-first search", pats="grid-bfs",
  task="0 is empty, 1 a fresh orange, 2 a rotten one. Every minute, fresh oranges next to a rotten one rot too. Return the minutes until none is fresh, or -1 if that never happens.",
  limits="1 to 10 rows and columns; `grid[i][j]` is 0, 1 or 2",
  means="At most 100 cells, so even going over the whole grid every minute passes. Aim for one visit per cell.", small="at most 10 × 10 cells",
  idea="The rot spreads one step per minute from **all** rotten oranges at once. That's breadth-first search with several starting points: every level of the queue is one minute.",
  plan=["Put all rotten oranges in the queue and count the fresh ones.", "Each round of the queue is one minute.", "Fresh neighbours rot: change them, count down, add them to the queue.", "At the end: any fresh ones left? Then -1."],
  traps=["Start with **all** rotten oranges in the queue. Doing one after another gives wrong times.",
         "Stop when no fresh orange is left, or you count one minute too many.",
         "No fresh oranges at the start: the answer is 0."],
  ex=[E([[2, 1, 1], [1, 1, 0], [0, 1, 1]], out=4), E([[2, 1, 1], [0, 1, 1], [1, 0, 1]], out=-1, why="the orange at the bottom left is never reached"), E([[0, 2]], out=0)],
  edge={"nothing fresh": ([[0, 2]],), "nothing rotten": ([[1, 1]],), "empty grid": ([[0]],), "two starting points": ([[2, 1, 1, 1, 2]],), "one unreachable": ([[2, 0, 1]],)},
  gen="[g.grid(1, 4, [0, 1, 1, 1, 2])]", big="[[[2 if i == j == 0 else 1 for j in range(200)] for i in range(150)]]", show={"small grid": ([[2, 1, 1], [0, 1, 0]],), "one unreachable": ([[2, 1], [0, 0], [1, 2]],)},
  brute='''
class Solution:
    def orangesRotting(self, grid):
        R, C, t = len(grid), len(grid[0]), 0
        while any(1 in row for row in grid):
            new = [(r, c) for r in range(R) for c in range(C) if grid[r][c] == 1 and any(0 <= a < R and 0 <= b < C and grid[a][b] == 2 for a, b in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)))]
            if not new:
                return -1
            for r, c in new:
                grid[r][c] = 2
            t += 1
        return t
''',
  ask=["Does it spread diagonally? (No.)", "What if there are no fresh oranges?", "May I change the grid?"],
  follow=["Which other problems start from many places at once? (Walls and Gates: LeetCode 286. 01 Matrix: LeetCode 542.)", "Return the orange that rots last.", "Why doesn't depth-first search work here?"])
sol("Breadth-first from every rotten one", "O(m · n)", "O(m · n)", '''
class Solution:
    def orangesRotting(self, grid: List[List[int]]) -> int:
        rows, cols = len(grid), len(grid[0])
        queue, fresh = deque(), 0
        for r in range(rows):                               #: Look through row {r}. || Counted: {fresh} fresh, {len(queue)} rotten.
            for c in range(cols):                           #: Cell ({r}, {c}). || Row {r} is done.
                if grid[r][c] == 2:                         #: A rotten orange: a starting point. || Not rotten.
                    queue.append((r, c))
                elif grid[r][c] == 1:                       #: A fresh orange. || Empty.
                    fresh += 1                              #: {fresh} fresh so far.
        minutes = 0
        while queue and fresh:                              #: {fresh} still fresh, and {len(queue)} rotten one{="" if len(queue) == 1 else "s"} can spread. || {="Nothing is fresh any more." if not fresh else "The rot can't spread any further."}
            minutes += 1                                    #: Minute {minutes} begins.
            for _ in range(len(queue)):                     #: One of the oranges that rotted last minute. || Minute {minutes} is over.
                r, c = queue.popleft()                      #: It's the one at ({r}, {c}).
                for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):     #: Neighbour ({nr}, {nc}). || All four neighbours are checked.
                    if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 1:     #: A fresh orange. || {="Outside the grid." if not (0 <= nr < rows and 0 <= nc < cols) else "Empty." if grid[nr][nc] == 0 else "Already rotten."}
                        grid[nr][nc] = 2                    #: It rots.
                        fresh -= 1                          #: {fresh} fresh left.
                        queue.append((nr, nc))
        return minutes if fresh == 0 else -1                #: {="All rotten after " + str(minutes) + " minute" + ("" if minutes == 1 else "s") + "." if fresh == 0 else str(fresh) + " can never be reached: return -1."}
''', ["grid grid ptr=r,c,nr,nc q=queue pal=0:none,1:fresh,2:rot", "queue queue"])

p(133, "Clone Graph", "clone-graph", "M", "cloneGraph(node:graph)->graph", topic="Graphs",
  tags="graph, hash map, depth-first search", pats="graph-copy graph-dfs",
  task="Each `Node` has a `val` and a list of `neighbors`. Make a deep copy of a connected graph: new nodes with the same values and the same connections.",
  limits="0 to 100 nodes; 1 ≤ val ≤ 100; all values are different; all nodes are connected; no double edges, no loops",
  means="Only 100 nodes. Visit every node and every edge once.", small="at most 100 nodes",
  idea="A graph has cycles, so you'll meet the same node again. Keep a map **original → copy**. If a node is already in the map, use that copy instead of making another one.",
  plan=["No node: return None.", "Node already in the map: return its copy.", "Otherwise create the copy and put it in the map **first**.", "Then copy its neighbours and connect them."],
  traps=["Put the copy in the map **before** you go to the neighbours. Otherwise a cycle never ends.",
         "Connect copies with copies. A link from a copy to an original is wrong.",
         "The graph can be empty (`None`)."],
  ex=[E([[2, 4], [1, 3], [2, 4], [1, 3]], out=[[2, 4], [1, 3], [2, 4], [1, 3]], why="node 1 is connected to 2 and 4, and so on"), E([[]], out=[[]], why="one node without neighbours"), E([], out=[])],
  edge={"no nodes": ([],), "one node": ([[]],), "two nodes": ([[2], [1]],), "triangle": ([[2, 3], [1, 3], [1, 2]],)},
  gen="[g.adj(1, 6)]", big="[g.adj(800, 800)]", show={"triangle": ([[2, 3], [1, 3], [1, 2]],), "Example 1": ([[2, 4], [1, 3], [2, 4], [1, 3]],)},
  ask=["Can the graph be empty?", "Is it connected?", "Are the values unique?"],
  follow=["Copy a linked list with random pointers. (The same map: LeetCode 138.)", "Without recursion? (The second solution.)", "What does Python's `copy.deepcopy` do about cycles? (It keeps the same kind of map.)"])
sol("Depth-first with a map", "O(n + e)", "O(n)", '''
class Solution:
    def cloneGraph(self, node: Optional['Node']) -> Optional['Node']:
        copies = {}                                     #: Map: original node → its copy.
        def clone(cur):                                 #: Get the copy of {cur}.
            if cur in copies:                           #: It has already been copied. || It hasn't been copied yet.
                return copies[cur]                      #: Use the existing copy.
            new = Node(cur.val)                         #: Create a new node {cur.val}.
            copies[cur] = new                           #: Remember it now, before going on. That's what stops the cycles.
            for nb in cur.neighbors:                    #: {cur} is connected to {nb}. || All neighbours of {cur} are connected.
                new.neighbors.append(clone(nb))         #: Connect the copy of {cur} to the copy of {nb}.
            return new                                  #: The copy of {cur} is ready.
        return clone(node) if node else None            #: The copy of the whole graph.
''', ["node", "copies"])
sol("Breadth-first with a map", "O(n + e)", "O(n)", '''
class Solution:
    def cloneGraph(self, node: Optional['Node']) -> Optional['Node']:
        if not node:                                    #: No graph. || Start with {node}.
            return None
        copies = {node: Node(node.val)}                 #: Copy the first node.
        queue = deque([node])
        while queue:                                    #: {len(queue)} waiting. || Every node is copied and connected.
            cur = queue.popleft()                       #: Take {cur}.
            for nb in cur.neighbors:                    #: Its neighbour {nb}. || All neighbours of {cur} are done.
                if nb not in copies:                    #: {nb} has no copy yet. || {nb} already has a copy.
                    copies[nb] = Node(nb.val)           #: Create it.
                    queue.append(nb)                    #: Its neighbours come later.
                copies[cur].neighbors.append(copies[nb])    #: Connect the copies of {cur} and {nb}.
        return copies[node]                             #: Return the copy of the first node.
''', ["node", "copies", "queue queue"])

p(207, "Course Schedule", "course-schedule", "M", "canFinish(numCourses:int, prerequisites:int[][])->bool", topic="Graphs",
  tags="graph, topological sort", pats="topo-sort graph-colors",
  task="There are `numCourses` courses, numbered from 0. A pair `[a, b]` means: take `b` before `a`. Return `True` if you can finish all of them.",
  limits="1 ≤ numCourses ≤ 2,000; 0 ≤ len(prerequisites) ≤ 5,000; all pairs are different",
  means="2,000 courses and 5,000 pairs: visiting each one once is about 7,000 steps.",
  idea="You can't finish if courses wait for each other in a circle. So take any course with nothing left to wait for, cross it off for the courses that need it, and repeat. If you get through all of them, there's no circle.",
  plan=["For each course: list what comes after it, and count how many it waits for.", "Put all courses that wait for nothing in a queue.", "Take one, and lower the count of every course after it.", "A count reaches 0: add it to the queue. At the end compare the number taken with `numCourses`."],
  traps=["Get the direction right: `[a, b]` means b → a.",
         "Don't forget courses that appear in no pair at all.",
         "A visited set alone doesn't find cycles in a directed graph. You need the counts, or three states."],
  ex=[E(2, [[1, 0]], out=True), E(2, [[1, 0], [0, 1]], out=False, why="each waits for the other")],
  edge={"no pairs": (3, []), "one course": (1, []), "a circle of three": (3, [[0, 1], [1, 2], [2, 0]]), "a chain": (4, [[1, 0], [2, 1], [3, 2]]), "a circle in one part only": (4, [[1, 0], [3, 2], [2, 3]])},
  gen="(lambda n: [n, g.edges(n, .3, r.random() < .5)])(g.int(1, 6))", big="[2000, [[i, i - 1] for i in range(1, 2000)] + [[i, i - 2] for i in range(2, 2000)]]",
  show={"possible": (5, [[1, 0], [2, 0], [3, 1], [3, 2], [4, 3]]), "with a circle": (4, [[1, 0], [2, 1], [1, 3], [3, 2]])},
  ask=["Can there be courses without prerequisites?", "Can a pair appear twice?", "Do I return the order or only yes/no?"],
  follow=["Return a valid order. (LeetCode 210.)", "How many terms do you need if you can take any number of courses at once? (Count the levels: LeetCode 1136.)", "Which courses are part of the circle?"])
sol("Take what's free (Kahn)", "O(n + e)", "O(n + e)", '''
class Solution:
    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:
        after = [[] for _ in range(numCourses)]             #: `after[b]` = the courses that need b.
        waits = [0] * numCourses                            #: `waits[a]` = how many courses a still waits for.
        for a, b in prerequisites:                          #: Course {a} needs course {b} first. || All pairs are in.
            after[b].append(a)                              #: Draw an arrow {b} → {a}.
            waits[a] += 1                                   #: Course {a} waits for {waits[a]}.
        queue = deque(c for c in range(numCourses) if waits[c] == 0)    #: These wait for nothing: {list(queue)}.
        done = 0
        while queue:                                        #: {len(queue)} course{="" if len(queue) == 1 else "s"} can be taken now. || Nothing can be taken any more.
            c = queue.popleft()                             #: Take course {c}.
            done += 1                                       #: {done} of {numCourses} done.
            for nxt in after[c]:                            #: Course {nxt} was waiting for {c}. || Nobody else was waiting for {c}.
                waits[nxt] -= 1                             #: Course {nxt} now waits for {waits[nxt]}.
                if waits[nxt] == 0:                         #: Nothing left to wait for. || It still has to wait.
                    queue.append(nxt)                       #: Course {nxt} can be taken.
        return done == numCourses                           #: {done} of {numCourses} done: {="possible" if done == numCourses else "the others wait for each other"}.
''', ["after graph dir badge=waits q=queue ptr=c,nxt n=numCourses label=courses", "queue queue", "waits ptr=c,nxt"], note="n courses and e pairs. This is a topological sort.")
sol("Depth-first, three states", "O(n + e)", "O(n + e)", '''
class Solution:
    def canFinish(self, numCourses: int, prerequisites: List[List[int]]) -> bool:
        needs = [[] for _ in range(numCourses)]         #: `needs[a]` = the courses a needs first.
        for a, b in prerequisites:                      #: Course {a} needs course {b}. || All pairs are in.
            needs[a].append(b)
        state = [0] * numCourses                        #: 0 = new, 1 = being checked, 2 = fine.
        def fine(c):                                    #: Can course {c} be finished?
            if state[c] == 1:                           #: We're still checking {c}: we came back to it, so there is a circle! || No circle here.
                return False
            if state[c] == 2:                           #: Checked before, and it was fine. || Not checked before.
                return True
            state[c] = 1                                #: Mark {c} as being checked.
            for b in needs[c]:                          #: Course {c} needs {b}. || Everything {c} needs is fine.
                if not fine(b):                         #: {b} is part of a circle, so {c} can't be finished. || {b} is fine.
                    return False
            state[c] = 2                                #: Course {c} is fine.
            return True
        return all(fine(c) for c in range(numCourses))  #: {="Every course is fine." if ret else "There is a circle."}
''', ["needs graph dir badge=state ptr=c,b n=numCourses label=courses", "state ptr=c"], note="State 1 means \"on the current path\". Meeting it again is exactly what a circle is.")
